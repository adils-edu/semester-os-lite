/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/
/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/

import { getGoogleAccessToken, invalidateGoogleToken } from "./google-auth.js";

async function googleGet(path, parameters = {}) {
  const token = getGoogleAccessToken();
  if (!token) {
    throw new Error("Connect Google Calendar first.");
  }

  const url = new URL(`https://www.googleapis.com/calendar/v3${path}`);
  for (const [name, value] of Object.entries(parameters)) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(name, String(value));
    }
  }

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (response.status === 401) {
    invalidateGoogleToken(token);
    throw new Error("Google access expired. Disconnect and connect again.");
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || `Google API error: ${response.status}`);
  }

  return response.json();
}

export async function getGoogleCalendars() {
  const calendars = [];
  let pageToken;

  do {
    const page = await googleGet("/users/me/calendarList", {
      maxResults: 250,
      pageToken
    });
    calendars.push(...(page.items || []).filter(item => !item.deleted));
    pageToken = page.nextPageToken;
    if (calendars.length > 2500) {
      throw new Error("Too many calendars. Please narrow your account list.");
    }
  } while (pageToken);

  return calendars.sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)));
}

const pad = number => String(number).padStart(2, "0");

function formatLocal(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function googleDateToLocal(field) {
  if (field?.dateTime) {
    const date = new Date(field.dateTime);
    return Number.isFinite(date.getTime()) ? formatLocal(date) : null;
  }
  if (field?.date && /^\d{4}-\d{2}-\d{2}$/.test(field.date)) {
    return `${field.date}T00:00`;
  }
  return null;
}

export async function getGoogleEvents(calendarId, from, to) {
  if (!calendarId || !(from instanceof Date) || !(to instanceof Date) ||
      !Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || to <= from) {
    throw new Error("Select a valid calendar and date range.");
  }

  const items = [];
  let pageToken;

  do {
    const page = await googleGet(
      `/calendars/${encodeURIComponent(calendarId)}/events`,
      {
        timeMin: from.toISOString(),
        timeMax: to.toISOString(),
        singleEvents: true,
        showDeleted: false,
        orderBy: "startTime",
        maxResults: 250,
        pageToken
      }
    );
    items.push(...(page.items || []));
    pageToken = page.nextPageToken;
    if (pageToken && items.length >= 2000) {
      throw new Error("More than 2000 events found. Select a shorter period.");
    }
  } while (pageToken);

  let skipped = 0;
  const events = [];

  for (const item of items) {
    if (item.status === "cancelled" || item.eventType === "workingLocation") {
      skipped++;
      continue;
    }

    const start = googleDateToLocal(item.start);
    const end = googleDateToLocal(item.end);
    if (!item.id || !start || !end || new Date(end) <= new Date(start)) {
      skipped++;
      continue;
    }

    events.push({
      googleCalendarId: calendarId,
      googleEventId: item.id,
      googleRecurringEventId: item.recurringEventId ?? null,
      title: item.summary || "Untitled Event",
      start,
      end,
      allDay: Boolean(item.start?.date && !item.start?.dateTime)
    });
  }

  return { events, skipped };
}

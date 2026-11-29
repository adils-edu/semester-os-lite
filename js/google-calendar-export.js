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

import { getGoogleCalendars } from "./google-calendar-api.js";
import {
  getGoogleAccessToken,
  invalidateGoogleToken,
  getGoogleWriteAccessToken,
  requestGoogleWriteAccess,
  isGoogleConnected
} from "./google-auth.js";
import { getState } from "./state.js";
import { expandRecurringEvent } from "./recurrence.js";

const element = id => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");
const localDay = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

function chooseRange(period, startValue, endValue) {
  let from = new Date();
  from.setHours(0, 0, 0, 0);
  let to = new Date(from);

  if (period === "custom") {
    from = new Date(`${startValue}T00:00`);
    to = new Date(`${endValue}T00:00`);
    to.setDate(to.getDate() + 1);
  } else {
    to.setDate(to.getDate() + Number(period));
  }

  const days = (to - from) / 86400000;

  if (!Number.isFinite(days) || days <= 0 || days > 366) {
    throw new Error("Choose a valid date range (up to 366 days).");
  }

  return { from, to };
}

function localItems(from, to, includeStudy) {
  const data = getState();
  const fromDate = localDay(from);
  const lastDate = new Date(to.getTime() - 1);
  const toDate = localDay(lastDate);
  const result = [];

  const pushItem = (item, key, source) => {
    const start = new Date(item.start);
    const end = new Date(item.end);

    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end <= start ||
      start >= to ||
      end <= from
    ) return;

    result.push({
      key,
      source,
      title: String(item.title || "Untitled Event"),
      start: item.start,
      end: item.end,
      startMs: start.getTime(),
      endMs: end.getTime(),
      allDay: item.allDay === true,
      originGoogleCalendarId: item.googleCalendarId || null,
      originGoogleEventId: item.googleEventId || null
    });
  };

  for (const event of data.events) {
    if (event.recurrence) {
      for (
        const instance of expandRecurringEvent(
          event, fromDate, toDate
        )
      ) {
        pushItem(
          instance,
          `event:${event.id}:${instance.originalStart}`,
          "Event"
        );
      }
    } else {
      pushItem(event, `event:${event.id}:single`, "Event");
    }
  }

  if (includeStudy) {
    for (const block of data.scheduleBlocks || []) {
      if (block.status === "cancelled") continue;
      pushItem(block, `study:${block.id}`, "Study block");
    }
  }

  result.sort((a, b) =>
    a.startMs - b.startMs ||
    a.title.localeCompare(b.title)
  );

  if (result.length > 100) {
    throw new Error(
      "Over 100 events found. Select a shorter period."
    );
  }

  return result;
}

function readGoogleStart(value) {
  if (value?.dateTime) {
    return new Date(value.dateTime).getTime();
  }

  if (value?.date) {
    return new Date(`${value.date}T00:00`).getTime();
  }

  return NaN;
}

function sameEvent(local, remote, targetCalendarId) {
  if (
    local.originGoogleCalendarId === targetCalendarId &&
    local.originGoogleEventId
  ) {
    return true;
  }

  if (
    remote.extendedProperties?.private?.semesterOsLiteKey ===
    local.key
  ) {
    return true;
  }

  return (
    local.title.trim().toLocaleLowerCase() ===
      String(remote.summary || "").trim().toLocaleLowerCase() &&
    Math.abs(local.startMs - readGoogleStart(remote.start)) < 60000 &&
    Math.abs(local.endMs - readGoogleStart(remote.end)) < 60000
  );
}

function hasOverlap(local, remote) {
  const start = readGoogleStart(remote.start);
  const end = readGoogleStart(remote.end);

  return (
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    local.startMs < end &&
    start < local.endMs
  );
}

function examine(local, remoteEvents, calendarId) {
  if (
    local.originGoogleCalendarId === calendarId &&
    local.originGoogleEventId
  ) {
    return { duplicate: true, conflict: null };
  }

  const duplicate = remoteEvents.some(event =>
    sameEvent(local, event, calendarId)
  );

  const conflict = duplicate
    ? null
    : remoteEvents.find(event => hasOverlap(local, event));

  return { duplicate, conflict };
}

async function listRemoteEvents(calendarId, from, to) {
  const token = getGoogleAccessToken();

  if (!token) {
    throw new Error("Connect Google Calendar first.");
  }

  const result = [];
  let pageToken;

  do {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`
    );

    url.searchParams.set("timeMin", from.toISOString());
    url.searchParams.set("timeMax", to.toISOString());
    url.searchParams.set("singleEvents", "true");
    url.searchParams.set("maxResults", "250");

    if (pageToken) {
      url.searchParams.set("pageToken", pageToken);
    }

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (response.status === 401) invalidateGoogleToken(token);
    if (!response.ok) {
      throw new Error(
        `Cannot check Google events (${response.status}).`
      );
    }

    const data = await response.json();

    result.push(
      ...(data.items || []).filter(
        event => event.status !== "cancelled"
      )
    );

    pageToken = data.nextPageToken;

    if (pageToken && result.length >= 2000) {
      throw new Error(
        "Too many Google events. Select a shorter period."
      );
    }
  } while (pageToken);

  return result;
}

async function googleId(calendarId, key) {
  if (!crypto.subtle) {
    throw new Error(
      "Use localhost or HTTPS for secure exporting."
    );
  }

  const buffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${calendarId}|${key}`)
  );

  return "sos" + [...new Uint8Array(buffer)]
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

async function insertGoogleEvent(calendarId, item, sessionToken) {
  const id = await googleId(calendarId, item.key);

  const url =
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`;

  const data = {
    id,
    summary: item.title,
    start: item.allDay
      ? { date: item.start.slice(0, 10) }
      : { dateTime: new Date(item.startMs).toISOString() },
    end: item.allDay
      ? { date: item.end.slice(0, 10) }
      : { dateTime: new Date(item.endMs).toISOString() },
    extendedProperties: {
      private: {
        semesterOsLiteKey: item.key
      }
    }
  };

  if (getGoogleAccessToken() !== sessionToken) {
    throw new Error("Google session changed. Connect again before exporting.");
  }
  const token = getGoogleWriteAccessToken();
  if (!token) throw new Error("Google write access expired. Authorize export again.");

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });

  if (response.status === 401) invalidateGoogleToken(token, true);

  if (response.status === 409) {
    return null;
  }

  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));

    throw new Error(
      detail.error?.message || `Google error ${response.status}`
    );
  }

  return response.json();
}

export function setupGoogleCalendarExport() {
  const loadCalendars = element("google-export-load-calendars");
  if (!loadCalendars) return;

  const calendar = element("google-export-calendar");
  const period = element("google-export-period");
  const customDates = element("google-export-custom-dates");
  const fromInput = element("google-export-from");
  const toInput = element("google-export-to");
  const includeStudy = element("google-export-include-study");
  const previewButton = element("google-export-preview-button");
  const preview = element("google-export-preview");
  const itemsElement = element("google-export-items");
  const sendButton = element("google-export-send");
  const cancel = element("google-export-cancel");
  const status = element("google-export-status");

  let candidates = [];
  let currentRange = null;
  let sending = false;
  let previewRequest = 0;

  const message = value => {
    status.textContent = value;
  };

  fromInput.value = localDay(new Date());

  const future = new Date();
  future.setDate(future.getDate() + 29);
  toInput.value = localDay(future);

  function reset() {
    previewRequest++;
    candidates = [];
    currentRange = null;
    itemsElement.replaceChildren();
    preview.hidden = true;
  }

  period.addEventListener("change", () => {
    customDates.hidden = period.value !== "custom";
    reset();
  });

  for (
    const control of [calendar, fromInput, toInput, includeStudy]
  ) {
    control.addEventListener("change", reset);
  }

  loadCalendars.addEventListener("click", async () => {
    if (!isGoogleConnected()) {
      message("Connect your Google account first.");
      return;
    }

    reset();
    calendar.replaceChildren();
    calendar.disabled = true;
    previewButton.disabled = true;
    loadCalendars.disabled = true;
    const token = getGoogleAccessToken();
    message("Loading writable calendars...");

    try {
      const calendars = (await getGoogleCalendars())
        .filter(item =>
          [
            "owner",
            "writer",
            "writerWithoutPrivateAccess"
          ].includes(item.accessRole)
        );

      if (getGoogleAccessToken() !== token) return;
      for (const item of calendars) {
        calendar.add(
          new Option(
            `${item.summaryOverride || item.summary || item.id}${item.primary ? " (Primary)" : ""}`,
            item.id
          )
        );
      }

      calendar.disabled = calendars.length === 0;
      previewButton.disabled = calendars.length === 0;

      message(
        calendars.length
          ? `${calendars.length} writable calendars found.`
          : "No writable calendars available."
      );
    } catch (error) {
      message(error.message);
    } finally {
      loadCalendars.disabled = false;
    }
  });

  previewButton.addEventListener("click", async () => {
    if (sending) return;
    reset();
    const request = previewRequest;

    try {
      if (!isGoogleConnected()) {
        throw new Error("Connect Google Calendar first.");
      }

      if (!calendar.value) {
        throw new Error("Choose a destination calendar.");
      }

      currentRange = chooseRange(
        period.value,
        fromInput.value,
        toInput.value
      );

      candidates = localItems(
        currentRange.from,
        currentRange.to,
        includeStudy.checked
      );

      if (!candidates.length) {
        message("No local events in this period.");
        return;
      }

      const remote = await listRemoteEvents(
        calendar.value,
        currentRange.from,
        currentRange.to
      );

      if (request !== previewRequest || !isGoogleConnected()) return;
      for (const item of candidates) {
        const {
          duplicate,
          conflict: googleConflict
        } = examine(item, remote, calendar.value);

        const localConflict = candidates.find(other =>
          other.key !== item.key &&
          item.startMs < other.endMs &&
          other.startMs < item.endMs
        );

        const conflict = googleConflict || localConflict;

        const row = document.createElement("article");
        row.className = "google-export-row";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = !duplicate && !conflict;
        checkbox.disabled = duplicate;
        checkbox.className = "google-export-select";

        const label = document.createElement("label");
        label.append(
          checkbox,
          document.createTextNode(` ${item.title}`)
        );

        const info = document.createElement("p");
        info.textContent =
          `${item.source} · ` +
          `${new Date(item.startMs).toLocaleString()} — ` +
          `${new Date(item.endMs).toLocaleString()}`;

        const warning = document.createElement("p");
        warning.className = "google-export-warning";

        warning.textContent = duplicate
          ? "Already exists in this Google calendar — skipped."
          : conflict
            ? `Overlaps with "${googleConflict?.summary || localConflict?.title || "another event"}". Select to allow the overlap.`
            : "Ready to export.";

        row.append(label, info, warning);

        row.dataset.index = String(itemsElement.children.length);
        row.dataset.previewConflict = conflict
          ? "true"
          : "false";

        itemsElement.append(row);
      }

      preview.hidden = false;

      const already = [
        ...itemsElement.querySelectorAll(
          ".google-export-select:disabled"
        )
      ].length;

      message(
        `${candidates.length} local items found; ` +
        `${already} duplicates skipped. Review the selection.`
      );
    } catch (error) {
      if (request !== previewRequest) return;
      reset();
      message(error.message);
    }
  });

  cancel.addEventListener("click", () => {
    reset();
    message("Export cancelled.");
  });

  sendButton.addEventListener("click", async () => {
    if (sending || !currentRange) return;

    const checkedRows = [
      ...itemsElement.querySelectorAll(".google-export-row")
    ].filter(
      row => row.querySelector(".google-export-select").checked
    );

    if (!checkedRows.length) {
      message("Select at least one event.");
      return;
    }

    if (
      !window.confirm(
        `Create ${checkedRows.length} events in the selected Google calendar?`
      )
    ) {
      return;
    }

    sending = true;
    sendButton.disabled = true;
    cancel.disabled = true;

    const targetCalendarId = calendar.value;
    const targetRange = currentRange;
    const sessionToken = getGoogleAccessToken();
    const selection = checkedRows.map(row => ({
      item: candidates[Number(row.dataset.index)],
      allowOverlap: row.dataset.previewConflict === "true"
    }));

    let created = 0;
    let duplicates = 0;
    let conflicts = 0;

    try {
      const fresh = new Map(
        localItems(
          targetRange.from,
          targetRange.to,
          includeStudy.checked
        ).map(item => [item.key, item])
      );

      for (const { item } of selection) {
        const live = fresh.get(item.key);

        if (
          !live ||
          live.title !== item.title ||
          live.startMs !== item.startMs ||
          live.endMs !== item.endMs ||
          live.allDay !== item.allDay
        ) {
          throw new Error(
            "Local events changed. Refresh the export preview before sending."
          );
        }
      }

      message(
        "Requesting permission to create Google Calendar events..."
      );

      await requestGoogleWriteAccess();

      message("Checking Google Calendar before export...");

      const remote = await listRemoteEvents(
        targetCalendarId,
        targetRange.from,
        targetRange.to
      );

      for (const { item, allowOverlap } of selection) {
        if (!sessionToken || getGoogleAccessToken() !== sessionToken) {
          throw new Error("Google session changed. Connect again before exporting.");
        }
        const examined = examine(
          item,
          remote,
          targetCalendarId
        );

        if (examined.duplicate) {
          duplicates++;
          continue;
        }

        if (
          examined.conflict &&
          !allowOverlap
        ) {
          conflicts++;
          continue;
        }

        const inserted = await insertGoogleEvent(
          targetCalendarId,
          item,
          sessionToken
        );

        if (inserted) {
          created++;
          remote.push(inserted);
        } else {
          duplicates++;
        }

        message(
          `Creating events: ${created} added, ` +
          `${duplicates} duplicates skipped...`
        );
      }

      message(
        `Export completed: ${created} created, ` +
        `${duplicates} duplicates skipped, ` +
        `${conflicts} conflicts skipped.`
      );

      reset();
    } catch (error) {
      message(
        `Export stopped after ${created} successful events: ` +
        `${error.message}. You can retry; duplicates are protected.`
      );
    } finally {
      sending = false;
      sendButton.disabled = false;
      cancel.disabled = false;
    }
  });

  document.addEventListener(
    "semester-google-disconnected",
    () => {
      reset();
      calendar.replaceChildren();
      calendar.disabled = true;
      previewButton.disabled = true;
      message("Google Calendar disconnected.");
    }
  );
}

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

import { getGoogleCalendars, getGoogleEvents } from "./google-calendar-api.js";
import { isGoogleConnected, getGoogleAccessToken } from "./google-auth.js";
import { getState, updateState } from "./state.js";
import { createEvent } from "./data.js";
import { validateEventInput } from "./validation.js";
import { expandRecurringEvent } from "./recurrence.js";

const byId = id => document.getElementById(id);

function dateOnly(date) {
  const pad = n => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function timeRange(period, fromInput, toInput) {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from);

  if (period === "custom") {
    if (!fromInput.value || !toInput.value || fromInput.value > toInput.value) {
      throw new Error("Choose a valid start and end date.");
    }
    const customFrom = new Date(`${fromInput.value}T00:00`);
    const customTo = new Date(`${toInput.value}T00:00`);
    customTo.setDate(customTo.getDate() + 1);
    if ((customTo - customFrom) / 86400000 > 366) {
      throw new Error("Select a period of up to 366 days.");
    }
    return { from: customFrom, to: customTo };
  }

  to.setDate(to.getDate() + Number(period));
  return { from, to };
}

function overlaps(a, b) {
  const aStart = new Date(a.start).getTime();
  const aEnd = new Date(a.end).getTime();
  const bStart = new Date(b.start).getTime();
  const bEnd = new Date(b.end).getTime();
  return [aStart, aEnd, bStart, bEnd].every(Number.isFinite) &&
    aStart < bEnd && bStart < aEnd;
}

function duplicate(a, b) {
  if (a.googleCalendarId && a.googleEventId &&
      a.googleCalendarId === b.googleCalendarId &&
      a.googleEventId === b.googleEventId) return true;

  return a.title.trim().toLowerCase() === String(b.title || "").trim().toLowerCase() &&
    a.start === b.start && a.end === b.end;
}

function conflictsWithLocal(candidate, state) {
  const conflicts = [];
  const before = new Date(candidate.start);
  const after = new Date(candidate.end);
  before.setDate(before.getDate() - 1);
  after.setDate(after.getDate() + 1);

  for (const event of state.events) {
    const occurrences = event.recurrence
      ? expandRecurringEvent(event, dateOnly(before), dateOnly(after))
      : [event];
    for (const item of occurrences) {
      if (overlaps(candidate, item)) {
        conflicts.push(item.title);
        break;
      }
    }
  }

  for (const block of state.scheduleBlocks ?? []) {
    if (overlaps(candidate, block)) {
      conflicts.push(block.title || "Study block");
    }
  }

  return conflicts;
}

function labeled(text, control) {
  const label = document.createElement("label");
  const caption = document.createElement("span");
  caption.textContent = text;
  label.append(caption, control);
  return label;
}

function makeSelect(options, selected) {
  const select = document.createElement("select");
  for (const [value, label] of options) {
    select.add(new Option(label, value));
  }
  select.value = selected;
  return select;
}

export function setupGoogleCalendarImport() {
  const loadCalendars = byId("google-import-load-calendars");
  if (!loadCalendars) return;

  const calendar = byId("google-import-calendar");
  const period = byId("google-import-period");
  const customDates = byId("google-import-custom-dates");
  const fromInput = byId("google-import-from");
  const toInput = byId("google-import-to");
  const fetchEvents = byId("google-import-fetch-events");
  const previewSection = byId("google-import-preview");
  const previewList = byId("google-import-list");
  const status = byId("google-import-status");
  const importButton = byId("google-import-confirm");
  const cancelButton = byId("google-import-cancel");
  const selectAll = byId("google-import-select-all");
  const bulkType = byId("google-import-bulk-type");
  const bulkPriority = byId("google-import-bulk-priority");
  const applyBulk = byId("google-import-apply-bulk");
  let pending = [];
  let previewRequest = 0;

  const today = new Date();
  const monthLater = new Date(today);
  monthLater.setDate(monthLater.getDate() + 29);
  fromInput.value = dateOnly(today);
  toInput.value = dateOnly(monthLater);

  const message = text => { status.textContent = text; };

  function resetPreview() {
    previewRequest++;
    pending = [];
    previewList.replaceChildren();
    previewSection.hidden = true;
  }

  period.addEventListener("change", () => {
    customDates.hidden = period.value !== "custom";
    resetPreview();
  });
  calendar.addEventListener("change", resetPreview);
  fromInput.addEventListener("change", resetPreview);
  toInput.addEventListener("change", resetPreview);

  loadCalendars.addEventListener("click", async () => {
    if (!isGoogleConnected()) {
      message("Connect Google Calendar using the Connect button first.");
      return;
    }
    loadCalendars.disabled = true;
    resetPreview();
    calendar.replaceChildren();
    calendar.disabled = true;
    fetchEvents.disabled = true;
    const token = getGoogleAccessToken();
    message("Loading calendars...");
    try {
      const calendars = await getGoogleCalendars();
      if (getGoogleAccessToken() !== token) return;
      calendar.replaceChildren();
      for (const item of calendars) {
        calendar.add(new Option(
          `${item.summaryOverride || item.summary || item.id}${item.primary ? " (Primary)" : ""}`,
          item.id
        ));
      }
      calendar.disabled = calendars.length === 0;
      fetchEvents.disabled = calendars.length === 0;
      message(calendars.length
        ? `${calendars.length} calendars loaded. Choose a calendar and press Load Events.`
        : "No calendars found.");
    } catch (error) {
      message(error.message);
    } finally {
      loadCalendars.disabled = false;
    }
  });

  function renderPreview() {
    previewList.replaceChildren();
    selectAll.checked = true;
    for (const [index, source] of pending.entries()) {
      const card = document.createElement("article");
      card.className = "google-import-card";
      card.dataset.index = String(index);
      const include = document.createElement("input");
      include.type = "checkbox";
      include.className = "google-import-include";
      include.checked = true;
      const title = document.createElement("input");
      title.type = "text";
      title.maxLength = 120;
      title.value = source.title;
      title.className = "google-import-title";
      const start = document.createElement("input");
      start.type = "datetime-local";
      start.value = source.start;
      start.className = "google-import-start";
      const end = document.createElement("input");
      end.type = "datetime-local";
      end.value = source.end;
      end.className = "google-import-end";
      const type = makeSelect([["fixed", "Fixed"], ["flexible", "Flexible"]], "fixed");
      type.className = "google-import-type";
      const priority = makeSelect(
        [["1", "Urgent"], ["2", "High"], ["3", "Medium"], ["4", "Low"]],
        "3"
      );
      priority.className = "google-import-priority";
      priority.disabled = true;
      type.addEventListener("change", () => {
        priority.disabled = type.value !== "flexible";
      });
      const allowOverlap = document.createElement("input");
      allowOverlap.type = "checkbox";
      allowOverlap.className = "google-import-allow-overlap";
      const note = document.createElement("p");
      note.className = "google-import-warning";
      const fields = document.createElement("div");
      fields.className = "google-import-fields";
      fields.append(
        labeled("Title", title),
        labeled("Start", start),
        labeled("End", end),
        labeled("Type", type),
        labeled("Priority", priority)
      );
      const heading = document.createElement("div");
      heading.className = "google-import-heading";
      heading.append(labeled("Import", include));
      if (source.allDay) {
        const allDay = document.createElement("span");
        allDay.textContent = "All-day event";
        heading.append(allDay);
      }
      const overlapLabel = labeled("Allow time overlap", allowOverlap);
      overlapLabel.className = "google-import-overlap";
      card.append(heading, fields, overlapLabel, note);
      previewList.append(card);
    }
    previewSection.hidden = false;
    updateWarnings();
  }

  function evaluate(showWarnings = true) {
    const state = getState();
    const accepted = [];
    const issues = [];
    let duplicates = 0;
    let selected = 0;
    for (const card of previewList.querySelectorAll(".google-import-card")) {
      const include = card.querySelector(".google-import-include");
      const warning = card.querySelector(".google-import-warning");
      if (showWarnings) warning.textContent = "";
      if (!include.checked) continue;
      selected++;
      const source = pending[Number(card.dataset.index)];
      const type = card.querySelector(".google-import-type").value;
      const candidate = {
        ...source,
        title: card.querySelector(".google-import-title").value.trim(),
        start: card.querySelector(".google-import-start").value,
        end: card.querySelector(".google-import-end").value,
        type,
        priority: type === "flexible"
          ? Number(card.querySelector(".google-import-priority").value)
          : null
      };
      const validation = validateEventInput(candidate);
      if (!validation.isValid) {
        const reason = Object.values(validation.errors).join(" ");
        issues.push(reason);
        if (showWarnings) warning.textContent = reason;
        continue;
      }
      if ([...state.events, ...accepted].some(other => duplicate(candidate, other))) {
        duplicates++;
        if (showWarnings) warning.textContent = "Duplicate — will be skipped.";
        continue;
      }
      const collisions = [
        ...conflictsWithLocal(candidate, state),
        ...accepted.filter(other => overlaps(candidate, other)).map(item => item.title)
      ];
      if (collisions.length && !card.querySelector(".google-import-allow-overlap").checked) {
        const reason = `Time overlap: ${collisions.slice(0, 3).join(", ")}. Check Allow time overlap or deselect this event.`;
        issues.push(reason);
        if (showWarnings) warning.textContent = reason;
        continue;
      }
      if (collisions.length && showWarnings) warning.textContent = "Overlap allowed.";
      accepted.push(candidate);
    }
    return { accepted, issues, duplicates, selected };
  }

  function updateWarnings() {
    if (pending.length) evaluate(true);
  }

  previewList.addEventListener("input", updateWarnings);
  previewList.addEventListener("change", updateWarnings);
  selectAll.addEventListener("change", () => {
    for (const box of previewList.querySelectorAll(".google-import-include")) {
      box.checked = selectAll.checked;
    }
    updateWarnings();
  });

  applyBulk.addEventListener("click", () => {
    for (const card of previewList.querySelectorAll(".google-import-card")) {
      if (!card.querySelector(".google-import-include").checked) continue;
      const type = card.querySelector(".google-import-type");
      const priority = card.querySelector(".google-import-priority");
      type.value = bulkType.value;
      priority.value = bulkPriority.value;
      priority.disabled = type.value !== "flexible";
    }
    updateWarnings();
  });

  fetchEvents.addEventListener("click", async () => {
    if (!isGoogleConnected()) {
      message("Connect Google Calendar first.");
      return;
    }
    fetchEvents.disabled = true;
    resetPreview();
    const request = previewRequest;
    message("Loading Google events...");
    try {
      const { from, to } = timeRange(period.value, fromInput, toInput);
      const result = await getGoogleEvents(calendar.value, from, to);
      if (request !== previewRequest || !isGoogleConnected()) return;
      if (result.events.length > 300) {
        throw new Error("More than 300 events found. Choose a shorter period.");
      }
      pending = result.events;
      if (pending.length) renderPreview();
      message(`${pending.length} events loaded; ${result.skipped} unsupported events skipped.`);
    } catch (error) {
      if (request === previewRequest) message(error.message);
    } finally {
      fetchEvents.disabled = !calendar.value;
    }
  });

  importButton.addEventListener("click", () => {
    if (!pending.length) return;
    const { accepted, issues, duplicates, selected } = evaluate(true);
    if (issues.length) {
      message(`${issues.length} selected events need attention. Review the warnings below.`);
      return;
    }
    if (!accepted.length) {
      message(selected ? "All selected events already exist." : "No events selected.");
      return;
    }
    if (!window.confirm(`Import ${accepted.length} new events? ${duplicates} duplicates will be skipped.`)) {
      return;
    }
    const now = new Date().toISOString();
    const saved = updateState(state => {
      for (const candidate of accepted) {
        if (state.events.some(other => duplicate(candidate, other))) continue;
        state.events.push({
          ...createEvent(candidate),
          allDay: candidate.allDay &&
            candidate.start.endsWith("T00:00") && candidate.end.endsWith("T00:00"),
          googleCalendarId: candidate.googleCalendarId,
          googleEventId: candidate.googleEventId,
          googleRecurringEventId: candidate.googleRecurringEventId,
          googleImportedAt: now
        });
      }
    });
    if (saved) resetPreview();
    message(saved
      ? `${accepted.length} events imported. ${duplicates} duplicates skipped.`
      : "Browser storage failed. Events were not imported.");
  });

  cancelButton.addEventListener("click", () => {
    resetPreview();
    message("Import cancelled.");
  });

  document.addEventListener("semester-google-disconnected", () => {
    resetPreview();
    calendar.replaceChildren();
    calendar.disabled = true;
    fetchEvents.disabled = true;
    message("Google Calendar disconnected.");
  });
}

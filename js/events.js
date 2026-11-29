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

import { createEvent } from "./data.js";
import { getState, updateState } from "./state.js";
import { validateEventInput } from "./validation.js";

import {
  expandRecurringEvent,
  parseLocal,
  formatLocal
} from "./recurrence.js";

function validationResult(input) {
  const result = validateEventInput(input);

  if (!result.isValid) {
    return { ok: false, errors: result.errors };
  }

  return null;
}

function sameEvent(a, b) {
  return (
    a.title.trim().toLowerCase() ===
      b.title.trim().toLowerCase() &&
    a.start === b.start &&
    a.end === b.end
  );
}

function overlaps(a, b) {
  return a.start < b.end && b.start < a.end;
}

function occurrencesFor(event, from, to) {
  if (!event.recurrence) {
    return overlaps(event, { start: from, end: to })
      ? [event]
      : [];
  }

  return expandRecurringEvent(
    event,
    from.slice(0, 10),
    to.slice(0, 10)
  ).filter(item => overlaps(item, {
    start: from,
    end: to
  }));
}

function checkConflicts(candidate, excludedId = null, excludedOccurrenceId = null, existingEvents = getState().events) {
  const conflicts = [];
  let duplicate = false;

  // Check a two-year planning horizon.
  const start = parseLocal(candidate.start);
  const horizon = new Date(start);

  horizon.setFullYear(horizon.getFullYear() + 2);

  const endRange = candidate.recurrence ? formatLocal(horizon) : candidate.end;

  const candidates = candidate.recurrence
    ? expandRecurringEvent(
        candidate,
        candidate.start.slice(0, 10),
        endRange.slice(0, 10)
      )
    : [candidate];

  for (const event of existingEvents) {
    if (event.id === excludedId) continue;

    const existing = occurrencesFor(
      event,
      candidate.start,
      endRange
    );

    for (const a of candidates) {
      for (const b of existing) {
        if (b.id === excludedOccurrenceId) continue;
        if (sameEvent(a, b)) {
          duplicate = true;
        } else if (overlaps(a, b)) {
          conflicts.push(b);
        }
      }
    }
  }

  if (duplicate) {
    return {
      ok: false,
      code: "duplicate",
      message: "An identical event already exists."
    };
  }

  if (conflicts.length > 0) {
    return {
      ok: false,
      code: "conflict",
      message: "Event overlaps with existing events.",
      conflicts
    };
  }

  return null;
}

export function addEvent(
  input,
  { allowOverlap = false } = {}
) {
  const invalid = validationResult(input);
  if (invalid) return invalid;

  const event = createEvent({
    ...input,
    recurrence: input.recurrence ?? null
  });

  const issue = checkConflicts(event);

  if (issue && (
    issue.code === "duplicate" || !allowOverlap
  )) return issue;

  const saved = updateState(data => {
    data.events.push(event);
  });

  return { ok: true, saved, event };
}

export function editEvent(
  eventId,
  input,
  { allowOverlap = false } = {}
) {
  const invalid = validationResult(input);
  if (invalid) return invalid;

  const original = getState().events.find(
    item => item.id === eventId
  );

  if (!original) {
    return { ok: false, message: "Event not found." };
  }

  const candidate = {
    ...original,
    ...input,
    recurrence: input.recurrence ?? null
  };
  if (candidate.recurrence) {
    const exceptions = original.recurrenceExceptions ?? [];
    candidate.recurrenceExceptions = remapExceptions(exceptions, original, candidate);
    if (!candidate.recurrenceExceptions) return incompatibleExceptions();
  } else {
    candidate.recurrenceExceptions = [];
  }

  const issue = checkConflicts(candidate, eventId);

  if (issue && (
    issue.code === "duplicate" || !allowOverlap
  )) return issue;

  const saved = updateState(data => {
    const event = data.events.find(
      item => item.id === eventId
    );

    Object.assign(event, {
      title: input.title,
      type: input.type,
      start: input.start,
      end: input.end,
      priority: input.priority,
      recurrence: input.recurrence ?? null,
      recurrenceExceptions: candidate.recurrenceExceptions,
      allDay: original.allDay === true &&
        input.start.endsWith("T00:00") && input.end.endsWith("T00:00"),
      updatedAt: new Date().toISOString()
    });
  });

  return { ok: true, saved };
}

export function deleteEvent(eventId) {
  const exists = getState().events.some(
    item => item.id === eventId
  );

  if (!exists) {
    return { ok: false, message: "Event not found." };
  }

  const saved = updateState(data => {
    data.events = data.events.filter(
      item => item.id !== eventId
    );
  });

  return { ok: true, saved };
}

export function deleteOccurrence(
  seriesId,
  originalStart,
  scope = "single"
) {
  const series = getState().events.find(
    item => item.id === seriesId
  );

  if (!series?.recurrence) {
    return { ok: false, message: "Series not found." };
  }

  if (scope === "all") {
    return deleteEvent(seriesId);
  }

  if (!["single", "following"].includes(scope)) {
    return { ok: false, message: "Invalid scope." };
  }

  if (!findOccurrence(series, originalStart)) {
    return { ok: false, message: "Occurrence not found." };
  }

  const saved = updateState(data => {
    const event = data.events.find(
      item => item.id === seriesId
    );

    if (scope === "single") {
      event.recurrenceExceptions =
        event.recurrenceExceptions.filter(
          item => item.originalStart !== originalStart
        );

      event.recurrenceExceptions.push({
        originalStart,
        type: "cancelled"
      });
    } else {
      const preceding = truncateSeries(event, originalStart);
      if (!preceding) {
        data.events = data.events.filter(item => item.id !== seriesId);
        return;
      }
      Object.assign(event, preceding);
    }

    event.updatedAt = new Date().toISOString();
  });

  return { ok: true, saved };
}

function truncateSeries(series, originalStart) {
  const previous = parseLocal(originalStart);
  previous.setDate(previous.getDate() - 1);
  const until = formatLocal(previous).slice(0, 10);
  if (until < series.start.slice(0, 10)) return null;
  return {
    ...series,
    recurrence: { ...series.recurrence, endType: "until", until, count: null },
    recurrenceExceptions: (series.recurrenceExceptions ?? [])
      .filter(item => item.originalStart < originalStart)
  };
}

function wallTime(value) {
  return Date.parse(`${value}:00Z`);
}

function shiftLocal(value, delta) {
  return new Date(wallTime(value) + delta).toISOString().slice(0, 16);
}

function shiftRule(recurrence, oldDay, newDay) {
  const delta = wallTime(newDay + "T00:00") - wallTime(oldDay + "T00:00");
  const dayDelta = delta / 86400000;
  const rule = { ...recurrence };
  if (rule.frequency === "weekly") {
    rule.daysOfWeek = rule.daysOfWeek
      .map(day => ((day - 1 + dayDelta) % 7 + 7) % 7 + 1)
      .sort((a, b) => a - b);
  }
  if (rule.endType === "until") {
    rule.until = shiftLocal(rule.until + "T00:00", delta).slice(0, 10);
  }
  return rule;
}

function remapExceptions(exceptions, previous, next) {
  const delta = wallTime(next.start) - wallTime(previous.start);
  const unmodified = { ...next, recurrenceExceptions: [] };
  const mapped = [];
  for (const exception of exceptions) {
    const originalStart = shiftLocal(exception.originalStart, delta);
    if (!findOccurrence(unmodified, originalStart)) return null;
    mapped.push({ ...exception, originalStart });
  }
  return mapped;
}

function incompatibleExceptions() {
  return {
    ok: false,
    message: "This change would remove existing occurrence edits. Adjust the series rule or edit those occurrences individually."
  };
}

function findOccurrence(series, originalStart) {
  if (!parseLocal(originalStart)) return null;
  const exception = series.recurrenceExceptions?.find(item =>
    item.originalStart === originalStart && item.type === "modified"
  );
  const day = (exception?.start ?? originalStart).slice(0, 10);
  return expandRecurringEvent(series, day, day)
    .find(item => item.originalStart === originalStart);
}

export function editOccurrence(
  seriesId,
  originalStart,
  changes,
  scope = "single",
  { allowOverlap = false } = {}
) {
  const series = getState().events.find(
    item => item.id === seriesId
  );

  if (!series?.recurrence) {
    return { ok: false, message: "Series not found." };
  }

  if (!["single", "following", "all"].includes(scope)) {
    return { ok: false, message: "Invalid scope." };
  }

  const occurrence = findOccurrence(series, originalStart);
  if (!occurrence) return { ok: false, message: "Occurrence not found." };

  const invalidChanges = validationResult({ ...occurrence, ...changes });
  if (invalidChanges) return invalidChanges;

  if (scope === "all") {
    const start = changes.start
      ? shiftLocal(series.start, wallTime(changes.start) - wallTime(occurrence.start))
      : series.start;
    const end = changes.end
      ? shiftLocal(series.end, wallTime(changes.end) - wallTime(occurrence.end))
      : series.end;
    const recurrence = shiftRule(series.recurrence, series.start.slice(0, 10), start.slice(0, 10));
    return editEvent(seriesId, { ...series, ...changes, start, end, recurrence }, { allowOverlap });
  }

  if (scope === "single") {
    const updated = { ...occurrence, ...changes };
    const issue = checkConflicts({ ...updated, recurrence: null }, null, occurrence.id);
    if (issue && (issue.code === "duplicate" || !allowOverlap)) return issue;

    const saved = updateState(data => {
      const event = data.events.find(
        item => item.id === seriesId
      );

      event.recurrenceExceptions =
        event.recurrenceExceptions.filter(
          item => item.originalStart !== originalStart
        );

      event.recurrenceExceptions.push({
        originalStart,
        type: "modified",
        title: updated.title,
        start: updated.start,
        end: updated.end
      });

      event.updatedAt = new Date().toISOString();
    });

    return { ok: true, saved };
  }

  const day = originalStart.slice(0, 10);
  const originalOccurrence = findOccurrence({ ...series, recurrenceExceptions: [] }, originalStart);
  if (!originalOccurrence) return incompatibleExceptions();
  const newSeriesInput = {
    ...series,
    ...changes,
    start: changes.start ?? originalOccurrence.start,
    end: changes.end ?? originalOccurrence.end
  };

  const invalid = validationResult(newSeriesInput);
  if (invalid) return invalid;

  const recurrence = { ...series.recurrence };
  if (recurrence.endType === "count") {
    const preceding = expandRecurringEvent(
      { ...series, recurrenceExceptions: [] }, series.start.slice(0, 10), day
    ).filter(item => item.originalStart < originalStart).length;
    recurrence.count -= preceding;
  }
  const updatedRule = shiftRule(recurrence, day, newSeriesInput.start.slice(0, 10));

  const newSeries = createEvent({ ...newSeriesInput, recurrence: updatedRule });
  newSeries.allDay = series.allDay === true &&
    newSeries.start.endsWith("T00:00") && newSeries.end.endsWith("T00:00");
  const futureExceptions = (series.recurrenceExceptions ?? [])
    .filter(item => item.originalStart > originalStart);
  newSeries.recurrenceExceptions = remapExceptions(futureExceptions, originalOccurrence, newSeries);
  if (!newSeries.recurrenceExceptions) return incompatibleExceptions();

  const previous = truncateSeries(series, originalStart);
  const otherEvents = getState().events.filter(item => item.id !== seriesId);
  if (previous) otherEvents.push(previous);
  const issue = checkConflicts(newSeries, null, null, otherEvents);
  if (issue && (issue.code === "duplicate" || !allowOverlap)) return issue;

  const saved = updateState(data => {
    const index = data.events.findIndex(item => item.id === seriesId);
    const replacement = previous
      ? [{ ...previous, updatedAt: new Date().toISOString() }, newSeries]
      : [newSeries];
    data.events.splice(index, 1, ...replacement);
  });

  return { ok: true, saved, event: newSeries };
}

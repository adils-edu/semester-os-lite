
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

function checkConflicts(candidate, excludedId = null) {
  const state = getState();
  const conflicts = [];
  let duplicate = false;

  // Check a two-year planning horizon.
  const start = parseLocal(candidate.start);
  const horizon = new Date(start);

  horizon.setFullYear(horizon.getFullYear() + 2);

  const endRange = formatLocal(horizon);

  const candidates = candidate.recurrence
    ? expandRecurringEvent(
        candidate,
        candidate.start.slice(0, 10),
        endRange.slice(0, 10)
      )
    : [candidate];

  for (const event of state.events) {
    if (event.id === excludedId) continue;

    const existing = occurrencesFor(
      event,
      candidate.start,
      endRange
    );

    for (const a of candidates) {
      for (const b of existing) {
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
    recurrence: input.recurrence ?? null,
    recurrenceExceptions: []
  };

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
      recurrenceExceptions: [],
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
      const previous = new Date(originalStart);
      previous.setDate(previous.getDate() - 1);

      const cutoff = formatLocal(previous).slice(0, 10);

      event.recurrence = {
        ...event.recurrence,
        endType: "until",
        until: cutoff,
        count: null
      };

      event.recurrenceExceptions =
        event.recurrenceExceptions.filter(
          item => item.originalStart < originalStart
        );
    }

    event.updatedAt = new Date().toISOString();
  });

  return { ok: true, saved };
}

export function editOccurrence(
  seriesId,
  originalStart,
  changes,
  scope = "single"
) {
  const series = getState().events.find(
    item => item.id === seriesId
  );

  if (!series?.recurrence) {
    return { ok: false, message: "Series not found." };
  }

  if (scope === "all") {
    return editEvent(seriesId, {
      ...series,
      ...changes
    });
  }

  if (scope === "single") {
    const occurrence = expandRecurringEvent(
      series,
      originalStart.slice(0, 10),
      originalStart.slice(0, 10)
    ).find(item => item.originalStart === originalStart);

    if (!occurrence) {
      return { ok: false, message: "Occurrence not found." };
    }

    const updated = { ...occurrence, ...changes };
    const invalid = validationResult(updated);

    if (invalid) return invalid;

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

  if (scope === "following") {
    const occurrence = expandRecurringEvent(
      series,
      originalStart.slice(0, 10),
      originalStart.slice(0, 10)
    ).find(item => item.originalStart === originalStart);

    if (!occurrence) {
      return { ok: false, message: "Occurrence not found." };
    }

    const newStart = changes.start ?? occurrence.start;
    const newEnd = changes.end ?? occurrence.end;

    const newSeriesInput = {
      ...series,
      ...changes,
      start: newStart,
      end: newEnd
    };

    const invalid = validationResult(newSeriesInput);
    if (invalid) return invalid;

    const newSeries = createEvent({
      ...newSeriesInput,
      recurrence: {
        ...series.recurrence,
        endType: series.recurrence.endType === "count"
          ? "never"
          : series.recurrence.endType,
        count: null
      }
    });

    const saved = updateState(data => {
      const original = data.events.find(
        item => item.id === seriesId
      );

      const cutoffDate = new Date(originalStart);
      cutoffDate.setDate(cutoffDate.getDate() - 1);

      original.recurrence = {
        ...original.recurrence,
        endType: "until",
        until: formatLocal(cutoffDate).slice(0, 10),
        count: null
      };

      original.recurrenceExceptions =
        original.recurrenceExceptions.filter(
          item => item.originalStart < originalStart
        );

      original.updatedAt = new Date().toISOString();

      data.events.push(newSeries);
    });

    return { ok: true, saved, event: newSeries };
  }

  return { ok: false, message: "Invalid scope." };
}

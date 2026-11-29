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

export const RECURRENCE_FREQUENCIES = [
  "daily", "weekly", "monthly", "yearly"
];

export function parseLocal(value) {
  if (typeof value !== "string") return null;

  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
  );

  if (!match) return null;

  const [, y, m, d, h, min] = match.map(Number);
  const date = new Date(y, m - 1, d, h, min);

  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d ||
    date.getHours() !== h ||
    date.getMinutes() !== min
  ) return null;

  return date;
}

export function formatLocal(date) {
  const pad = value => String(value).padStart(2, "0");

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())}T${pad(date.getHours())}:` +
    `${pad(date.getMinutes())}`
  );
}

function dayNumber(date) {
  return Math.floor(
    Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    ) / 86400000
  );
}

function weekday(date) {
  return date.getDay() || 7;
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function dateOnly(value) {
  return value.slice(0, 10);
}

function validDateOnly(value) {
  const date = parseLocal(`${value}T12:00`);
  return date !== null;
}

export function createRecurrenceRule({
  frequency,
  interval = 1,
  daysOfWeek = [],
  endType = "never",
  until = null,
  count = null
}) {
  if (!RECURRENCE_FREQUENCIES.includes(frequency)) {
    throw new Error("Invalid recurrence frequency.");
  }

  if (
    !Number.isSafeInteger(interval) ||
    interval < 1 ||
    interval > 999
  ) {
    throw new Error("Interval must be between 1 and 999.");
  }

  if (
    !Array.isArray(daysOfWeek) ||
    daysOfWeek.some(day =>
      !Number.isInteger(day) || day < 1 || day > 7
    )
  ) {
    throw new Error("Invalid weekdays.");
  }

  if (frequency === "weekly" && daysOfWeek.length === 0) {
    throw new Error("Select at least one weekday.");
  }

  if (!["never", "until", "count"].includes(endType)) {
    throw new Error("Invalid ending type.");
  }

  if (
    endType === "until" &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(until ?? "") ||
      !validDateOnly(until))
  ) {
    throw new Error("Enter a valid ending date.");
  }

  if (
    endType === "count" &&
    (!Number.isSafeInteger(count) || count < 1)
  ) {
    throw new Error("Count must be a positive integer.");
  }

  return {
    frequency,
    interval,
    daysOfWeek: [...new Set(daysOfWeek)].sort(),
    endType,
    until: endType === "until" ? until : null,
    count: endType === "count" ? count : null
  };
}

function matches(date, start, rule) {
  const days = dayNumber(date) - dayNumber(start);

  if (days < 0) return false;

  if (rule.frequency === "daily") {
    return days % rule.interval === 0;
  }

  if (rule.frequency === "weekly") {
    const startWeek = dayNumber(start) - weekday(start) + 1;
    const currentWeek = dayNumber(date) - weekday(date) + 1;

    return (
      ((currentWeek - startWeek) / 7) % rule.interval === 0 &&
      rule.daysOfWeek.includes(weekday(date))
    );
  }

  const months =
    (date.getFullYear() - start.getFullYear()) * 12 +
    date.getMonth() - start.getMonth();

  if (rule.frequency === "monthly") {
    return (
      months % rule.interval === 0 &&
      date.getDate() === start.getDate()
    );
  }

  const years = date.getFullYear() - start.getFullYear();

  return (
    years % rule.interval === 0 &&
    date.getMonth() === start.getMonth() &&
    date.getDate() === start.getDate()
  );
}

export function expandRecurringEvent(
  event,
  rangeStart,
  rangeEnd
) {
  if (!event.recurrence) return [];

  const first = parseLocal(event.start);
  const last = parseLocal(event.end);
  const rangeFrom = parseLocal(`${rangeStart}T00:00`);
  const rangeTo = parseLocal(`${rangeEnd}T23:59`);

  if (!first || !last || !rangeFrom || !rangeTo) {
    return [];
  }

  if (last <= first || rangeTo < rangeFrom) {
    return [];
  }

  const rule = event.recurrence;
  const exceptions = event.recurrenceExceptions ?? [];
  const result = [];

  // Iterate from the first event to count occurrences correctly.
  let current = new Date(first);
  let matched = 0;

  // A bounded expansion protects the browser from huge series.
  const MAX_DAYS = 36600;

  for (let i = 0; i < MAX_DAYS; i++) {
    if (current > rangeTo) break;

    if (matches(current, first, rule)) {
      const originalStart = formatLocal(current);

      if (
        rule.endType === "until" &&
        dateOnly(originalStart) > rule.until
      ) break;

      matched++;

      if (
        rule.endType === "count" &&
        matched > rule.count
      ) break;

      const dayDifference =
        dayNumber(last) - dayNumber(first);

      const occurrenceEnd = new Date(
        current.getFullYear(),
        current.getMonth(),
        current.getDate() + dayDifference,
        last.getHours(),
        last.getMinutes()
      );

      const exception = exceptions.find(
        item => item.originalStart === originalStart
      );

      if (exception?.type !== "cancelled") {
        const start = exception?.type === "modified"
          ? exception.start
          : originalStart;

        const end = exception?.type === "modified"
          ? exception.end
          : formatLocal(occurrenceEnd);

        const item = {
          ...event,
          id: `${event.id}:${originalStart}`,
          seriesId: event.id,
          originalStart,
          start,
          end,
          title: exception?.type === "modified"
            ? exception.title
            : event.title,
          isOccurrence: true
        };

        if (end >= formatLocal(rangeFrom) &&
            start <= formatLocal(rangeTo)) {
          result.push(item);
        }
      }
    }

    current = addDays(current, 1);
  }

  // Include modified occurrences moved into the requested range.
  for (const exception of exceptions) {
    if (exception.type !== "modified") continue;

    const exists = result.some(
      item => item.originalStart === exception.originalStart
    );

    if (
      !exists &&
      exception.end >= formatLocal(rangeFrom) &&
      exception.start <= formatLocal(rangeTo)
    ) {
      result.push({
        ...event,
        id: `${event.id}:${exception.originalStart}`,
        seriesId: event.id,
        originalStart: exception.originalStart,
        title: exception.title,
        start: exception.start,
        end: exception.end,
        isOccurrence: true
      });
    }
  }

  for (const item of result) {
    if (item.allDay && (!item.start.endsWith("T00:00") || !item.end.endsWith("T00:00"))) {
      item.allDay = false;
    }
  }
  return result.sort((a, b) => a.start.localeCompare(b.start));
}

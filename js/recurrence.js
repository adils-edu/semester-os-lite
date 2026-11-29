
export const RECURRENCE_FREQUENCIES = [
  "daily",
  "weekly",
  "monthly",
  "yearly"
];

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

  if (!Number.isSafeInteger(interval) || interval < 1) {
    throw new Error("Interval must be a positive integer.");
  }

  if (
    !Array.isArray(daysOfWeek) ||
    daysOfWeek.some(day =>
      !Number.isInteger(day) || day < 1 || day > 7
    )
  ) {
    throw new Error("Invalid weekdays.");
  }

  if (
    frequency === "weekly" &&
    daysOfWeek.length === 0
  ) {
    throw new Error("Select at least one weekday.");
  }

  if (!["never", "until", "count"].includes(endType)) {
    throw new Error("Invalid recurrence ending.");
  }

  if (
    endType === "until" &&
    (typeof until !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(until))
  ) {
    throw new Error("Select an ending date.");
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


function parseDate(dateText) {
  const [year, month, day] = dateText
    .split("-")
    .map(Number);

  return new Date(year, month - 1, day);
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function addDays(date, amount) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

function dayNumber(date) {
  return Math.floor(Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ) / 86400000);
}

function weekday(date) {
  return date.getDay() === 0 ? 7 : date.getDay();
}


function matchesRecurrence(date, startDate, rule) {
  const daysBetween =
    dayNumber(date) - dayNumber(startDate);

  if (daysBetween < 0) {
    return false;
  }

  if (rule.frequency === "daily") {
    return daysBetween % rule.interval === 0;
  }

  if (rule.frequency === "weekly") {
    const startWeek =
      dayNumber(startDate) - (weekday(startDate) - 1);

    const currentWeek =
      dayNumber(date) - (weekday(date) - 1);

    const weeksBetween =
      (currentWeek - startWeek) / 7;

    return (
      weeksBetween % rule.interval === 0 &&
      rule.daysOfWeek.includes(weekday(date))
    );
  }

  const monthsBetween =
    (date.getFullYear() - startDate.getFullYear()) * 12 +
    date.getMonth() - startDate.getMonth();

  if (rule.frequency === "monthly") {
    return (
      monthsBetween % rule.interval === 0 &&
      date.getDate() === startDate.getDate()
    );
  }

  if (rule.frequency === "yearly") {
    const yearsBetween =
      date.getFullYear() - startDate.getFullYear();

    return (
      yearsBetween % rule.interval === 0 &&
      date.getMonth() === startDate.getMonth() &&
      date.getDate() === startDate.getDate()
    );
  }

  return false;
}



function formatLocalDateTime(date) {
  return (
    formatDate(date) + "T" +
    String(date.getHours()).padStart(2, "0") + ":" +
    String(date.getMinutes()).padStart(2, "0")
  );
}

export function expandRecurringEvent(
  event,
  rangeStart,
  rangeEnd
) {
  if (!event.recurrence) {
    return [];
  }

  const rule = event.recurrence;
  const originalStart = new Date(event.start);
  const originalEnd = new Date(event.end);

  const durationMs =
    originalEnd.getTime() - originalStart.getTime();

  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return [];
  }

  const startDate = parseDate(event.start.slice(0, 10));
  const lastDate = parseDate(rangeEnd);

  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(lastDate.getTime()) ||
    startDate > lastDate
  ) {
    return [];
  }

  const occurrences = [];
  const exceptions = event.recurrenceExceptions ?? [];

  let matchedCount = 0;
  let date = new Date(startDate);

  // Prevent excessive calculations.
  const MAX_DAYS = 36600;
  let inspectedDays = 0;

  while (date <= lastDate && inspectedDays < MAX_DAYS) {
    inspectedDays++;

    if (!matchesRecurrence(date, startDate, rule)) {
      date = addDays(date, 1);
      continue;
    }

    const dateText = formatDate(date);

    if (rule.endType === "until" && dateText > rule.until) {
      break;
    }

    matchedCount++;

    if (rule.endType === "count" && matchedCount > rule.count) {
      break;
    }

    const occurrenceStart = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      originalStart.getHours(),
      originalStart.getMinutes()
    );

    // Preserve the event's original wall-clock duration.
    const occurrenceEnd = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() +
        Math.floor(
          (dayNumber(originalEnd) -
           dayNumber(originalStart))
        ),
      originalEnd.getHours(),
      originalEnd.getMinutes()
    );

    const originalStartText =
      formatLocalDateTime(occurrenceStart);

    const exception = exceptions.find(
      item => item.originalStart === originalStartText
    );

    if (exception?.type === "cancelled") {
      date = addDays(date, 1);
      continue;
    }

    const occurrence = {
      ...event,
      id: `${event.id}:${originalStartText}`,
      seriesId: event.id,
      originalStart: originalStartText,
      start: exception?.type === "modified"
        ? exception.start
        : originalStartText,
      end: exception?.type === "modified"
        ? exception.end
        : formatLocalDateTime(occurrenceEnd),
      title: exception?.type === "modified"
        ? exception.title
        : event.title,
      isOccurrence: true
    };

    if (
      occurrence.start.slice(0, 10) <= rangeEnd &&
      occurrence.end.slice(0, 10) >= rangeStart
    ) {
      occurrences.push(occurrence);
    }

    date = addDays(date, 1);
  }

  return occurrences;
}

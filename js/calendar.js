/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/

import { expandRecurringEvent } from "./recurrence.js";

export function formatDate(date) {
  const pad = number => String(number).padStart(2, "0");

  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())}`
  );
}

export function getWeekStart(date = new Date()) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);

  const day = result.getDay() || 7;
  result.setDate(result.getDate() - day + 1);

  return result;
}

export function getWeekDays(weekStart) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + index);
    return date;
  });
}

export function getWeekEvents(events, weekStart) {
  const days = getWeekDays(weekStart);
  const from = formatDate(days[0]);
  const to = formatDate(days[6]);

  const result = [];

  for (const event of events) {
    if (event.recurrence) {
      result.push(
        ...expandRecurringEvent(event, from, to)
      );
    } else {
      result.push(event);
    }
  }

  const rangeStart = new Date(`${from}T00:00`);
  const rangeEnd = new Date(days[6]);
  rangeEnd.setDate(rangeEnd.getDate() + 1);
  rangeEnd.setHours(0, 0, 0, 0);

  return result
    .filter(event => {
      const start = new Date(event.start);
      const end = new Date(event.end);

      return start < rangeEnd && end > rangeStart;
    })
    .sort((a, b) => a.start.localeCompare(b.start));
}

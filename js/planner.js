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

import { expandRecurringEvent } from "./recurrence.js";

const DAY_MS = 86400000;
const MINUTE_MS = 60000;

function parseTime(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function localDate(date) {
  const pad = n => String(n).padStart(2, "0");

  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())}`
  );
}

function atMinutes(date, minutes) {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  result.setMinutes(minutes);
  return result;
}

function getBusyIntervals(events, from, to) {
  const fromText = localDate(from);
  const toText = localDate(to);

  const expanded = events.flatMap(event => {
    if (!event.recurrence) return [event];

    return expandRecurringEvent(event, fromText, toText);
  });

  return expanded
    .map(event => ({
      start: new Date(event.start).getTime(),
      end: new Date(event.end).getTime()
    }))
    .filter(item =>
      Number.isFinite(item.start) &&
      Number.isFinite(item.end) &&
      item.start < item.end
    );
}

function overlaps(start, end, busy) {
  return busy.some(item =>
    start < item.end && item.start < end
  );
}

function findSlot({
  from,
  deadline,
  duration,
  busy,
  settings
}) {
  const workingStart = parseTime(settings.workingStart);
  const workingEnd = parseTime(settings.workingEnd);
  const preferredStart = parseTime(settings.preferredStart);
  const preferredEnd = parseTime(settings.preferredEnd);

  const buffer = Number(settings.dailyBufferMinutes);
  const breakMinutes = Number(settings.breakMinutes);

  const firstDay = new Date(from);
  firstDay.setHours(0, 0, 0, 0);

  const lastDay = new Date(deadline);
  lastDay.setHours(0, 0, 0, 0);

  // Prefer preferred hours, then other working hours.
  const windows = [
    [
      Math.max(workingStart, preferredStart),
      Math.min(workingEnd - buffer, preferredEnd)
    ],
    [workingStart, workingEnd - buffer]
  ];

  for (const [windowStart, windowEnd] of windows) {
    if (windowEnd <= windowStart) continue;

    for (
      let day = new Date(firstDay);
      day <= lastDay;
      day.setDate(day.getDate() + 1)
    ) {
      const dayStart = atMinutes(day, windowStart);
      const dayEnd = atMinutes(day, windowEnd);

      const earliest = Math.max(
        dayStart.getTime(),
        from.getTime()
      );

      const latest = Math.min(
        dayEnd.getTime(),
        deadline.getTime()
      );

      for (
        let start = earliest;
        start + duration * MINUTE_MS <= latest;
        start += 5 * MINUTE_MS
      ) {
        const end = start + duration * MINUTE_MS;

        if (!overlaps(start, end, busy)) {
          return {
            start,
            end,
            reservedUntil: end + breakMinutes * MINUTE_MS
          };
        }
      }
    }
  }

  return null;
}

export function generateStudyPlan(data, now = new Date()) {
  const settings = data.settings;

  const blockSize = Math.max(
    1,
    Number(settings.studyBlockMinutes) || 60
  );

  const busy = [];
  const blocks = [];
  const unscheduled = [];

  const tasks = [...data.tasks]
    .filter(task =>
      Number(task.estimatedMinutes) >
      Number(task.completedMinutes)
    )
    .sort((a, b) =>
      a.priority - b.priority ||
      a.deadline.localeCompare(b.deadline)
    );

  const deadlines = tasks
    .map(task => new Date(task.deadline))
    .filter(date => Number.isFinite(date.getTime()));

  const latestDeadline = deadlines.length
    ? new Date(Math.max(...deadlines.map(d => d.getTime())))
    : new Date(now);

  // Limit the first planner version to 30 days.
  const horizon = new Date(now);
  horizon.setDate(horizon.getDate() + 30);

  const planEnd = new Date(
    Math.min(latestDeadline.getTime(), horizon.getTime())
  );

  busy.push(
    ...getBusyIntervals(
      data.events,
      now,
      planEnd >= now ? planEnd : now
    )
  );

  for (const task of tasks) {
    let remaining =
      Number(task.estimatedMinutes) -
      Number(task.completedMinutes);

    const deadline = new Date(task.deadline);

    if (
      !Number.isFinite(deadline.getTime()) ||
      deadline <= now
    ) {
      unscheduled.push({
        taskId: task.id,
        title: task.title,
        remainingMinutes: remaining,
        reason: "Deadline has passed."
      });
      continue;
    }

    const effectiveDeadline = new Date(
      Math.min(deadline.getTime(), horizon.getTime())
    );

    while (remaining > 0) {
      const duration = Math.min(blockSize, remaining);

      const slot = findSlot({
        from: now,
        deadline: effectiveDeadline,
        duration,
        busy,
        settings
      });

      if (!slot) break;

      blocks.push({
        id: crypto.randomUUID(),
        taskId: task.id,
        title: task.title,
        type: "study",
        start: new Date(slot.start).toISOString(),
        end: new Date(slot.end).toISOString(),
        durationMinutes: duration,
        priority: task.priority,
        status: "planned"
      });

      // Reserve the break after the allocated block.
      busy.push({
        start: slot.start,
        end: slot.reservedUntil
      });

      remaining -= duration;
    }

    if (remaining > 0) {
      unscheduled.push({
        taskId: task.id,
        title: task.title,
        remainingMinutes: remaining,
        reason: "Not enough available time."
      });
    }
  }

  blocks.sort((a, b) =>
    a.start.localeCompare(b.start)
  );

  return {
    blocks,
    unscheduled,
    scheduledMinutes: blocks.reduce(
      (sum, block) => sum + block.durationMinutes,
      0
    )
  };
}

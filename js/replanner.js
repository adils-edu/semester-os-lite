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

import { generateStudyPlan } from "./planner.js";

export function isProtectedBlock(block) {
  return block.status === "completed" ||
    block.locked === true;
}

function blockKey(block) {
  return [
    block.taskId,
    new Date(block.start).getTime(),
    new Date(block.end).getTime()
  ].join("|");
}

export function buildReplanPreview(data, now = new Date()) {
  const existing = data.scheduleBlocks ?? [];

  // Preserve completed, locked and past blocks.
  const preserved = existing.filter(block =>
    isProtectedBlock(block) ||
    new Date(block.start).getTime() < now.getTime()
  );

  const replaceable = existing.filter(
    block => !preserved.includes(block)
  );

  // Protected blocks occupy time in the calendar.
  const occupiedEvents = preserved.map(block => ({
    id: block.id,
    title: block.title,
    type: "fixed",
    start: block.start,
    end: block.end,
    recurrence: null
  }));

  // Locked future blocks already cover part of a task.
  // Completed minutes are already stored in the task.
  const lockedMinutes = new Map();

  for (const block of preserved) {
    if (
      block.locked === true &&
      block.status !== "completed" &&
      new Date(block.start) >= now
    ) {
      lockedMinutes.set(
        block.taskId,
        (lockedMinutes.get(block.taskId) ?? 0) +
          Number(block.durationMinutes || 0)
      );
    }
  }

  const adjustedTasks = data.tasks.map(task => {
    const reserved = lockedMinutes.get(task.id) ?? 0;

    return {
      ...task,
      estimatedMinutes: Math.max(
        Number(task.completedMinutes || 0),
        Number(task.estimatedMinutes || 0) - reserved
      )
    };
  });

  const generated = generateStudyPlan(
    {
      ...data,
      events: [...data.events, ...occupiedEvents],
      tasks: adjustedTasks,
      scheduleBlocks: []
    },
    now
  );

  // Compare blocks by task and time, not generated ID.
  const oldKeys = new Set(replaceable.map(blockKey));
  const newKeys = new Set(generated.blocks.map(blockKey));

  const added = generated.blocks.filter(
    block => !oldKeys.has(blockKey(block))
  );

  const removed = replaceable.filter(
    block => !newKeys.has(blockKey(block))
  );

  return {
    blocks: [...preserved, ...generated.blocks].sort(
      (a, b) =>
        new Date(a.start).getTime() -
        new Date(b.start).getTime()
    ),
    preserved,
    added,
    removed,
    unscheduled: generated.unscheduled,
    scheduledMinutes: generated.scheduledMinutes
  };
}

/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/
import { DEFAULT_SETTINGS } from "./data.js";
import { validateTaskInput, validateEventInput } from "./validation.js";
import { createRecurrenceRule, parseLocal } from "./recurrence.js";

export function normalizeBackup(data, { legacy = false } = {}) {
  const isObject = value =>
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);

  const isId = value =>
    typeof value === "string" &&
    value.trim().length > 0;

  const isTime = value =>
    typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

  const isDate = value =>
    typeof value === "string" &&
    Number.isFinite(new Date(value).getTime());

  if (
    !isObject(data) ||
    data.schemaVersion !== 1 ||
    !Array.isArray(data.events) ||
    !Array.isArray(data.tasks) ||
    !Array.isArray(data.scheduleBlocks) ||
    !isObject(data.settings)
  ) {
    return null;
  }

  data = structuredClone(data);
  if (legacy) {
    data.settings = { ...DEFAULT_SETTINGS, ...data.settings };
    for (const event of data.events) {
      if (!isObject(event)) return null;
      event.recurrence ??= null;
      event.recurrenceExceptions ??= [];
      if (event.type === "flexible") event.priority = Number(event.priority);
    }
    for (const task of data.tasks) {
      if (!isObject(task)) return null;
      task.estimatedMinutes = Number(task.estimatedMinutes);
      task.priority = Number(task.priority);
    }
    // Older planner previews could recreate blocks for a deleted task.
    const taskIds = new Set(data.tasks.map(task => task.id));
    data.scheduleBlocks = data.scheduleBlocks.filter(block =>
      !isObject(block) || taskIds.has(block.taskId)
    );
  }

  const eventIds = new Set();
  const taskIds = new Set();
  const blockIds = new Set();

  for (const event of data.events) {
    if (
      !isObject(event) ||
      !isId(event.id) ||
      eventIds.has(event.id) ||
      typeof event.title !== "string" ||
      !validateEventInput(event).isValid ||
      !parseLocal(event.start) ||
      !parseLocal(event.end) ||
      (event.type === "flexible" && !Number.isSafeInteger(event.priority)) ||
      !Array.isArray(event.recurrenceExceptions)
    ) {
      return null;
    }

    eventIds.add(event.id);

    if (event.recurrence !== null) {
      try {
        event.recurrence = createRecurrenceRule(event.recurrence);
      } catch {
        return null;
      }
    }

    const exceptionKeys = new Set();
    for (const exception of event.recurrenceExceptions) {
      if (
        !isObject(exception) ||
        !parseLocal(exception.originalStart) ||
        exceptionKeys.has(exception.originalStart) ||
        !["cancelled", "modified"].includes(exception.type)
      ) {
        return null;
      }

      exceptionKeys.add(exception.originalStart);

      if (
        exception.type === "modified" &&
        (typeof exception.title !== "string" ||
          !parseLocal(exception.start) ||
          !parseLocal(exception.end) ||
          !validateEventInput({
            ...event,
            title: exception.title,
            start: exception.start,
            end: exception.end
          }).isValid)
      ) {
        return null;
      }
    }
  }

  for (const task of data.tasks) {
    if (
      !isObject(task) ||
      !isId(task.id) ||
      taskIds.has(task.id) ||
      typeof task.title !== "string" ||
      !validateTaskInput(task).isValid ||
      !parseLocal(task.deadline) ||
      !Number.isSafeInteger(task.estimatedMinutes) ||
      !Number.isSafeInteger(task.priority) ||
      !Number.isSafeInteger(task.completedMinutes) ||
      task.completedMinutes < 0 ||
      task.completedMinutes > task.estimatedMinutes ||
      !["todo", "in_progress", "done"].includes(task.status)
    ) {
      return null;
    }

    taskIds.add(task.id);
  }

  for (const block of data.scheduleBlocks) {
    if (
      !isObject(block) ||
      !isId(block.id) ||
      blockIds.has(block.id) ||
      !taskIds.has(block.taskId) ||
      !isDate(block.start) ||
      !isDate(block.end) ||
      new Date(block.end) <= new Date(block.start) ||
      !Number.isSafeInteger(block.durationMinutes) ||
      block.durationMinutes <= 0 ||
      (new Date(block.end) - new Date(block.start)) / 60000 !== block.durationMinutes
    ) {
      return null;
    }

    blockIds.add(block.id);
  }

  const settings = data.settings;

  if (
    !isTime(settings.workingStart) ||
    !isTime(settings.workingEnd) ||
    !isTime(settings.preferredStart) ||
    !isTime(settings.preferredEnd) ||
    settings.workingStart >= settings.workingEnd ||
    settings.preferredStart >= settings.preferredEnd ||
    settings.preferredStart < settings.workingStart ||
    settings.preferredEnd > settings.workingEnd ||
    !Number.isSafeInteger(settings.studyBlockMinutes) ||
    settings.studyBlockMinutes <= 0 ||
    !Number.isSafeInteger(settings.breakMinutes) ||
    settings.breakMinutes < 0 ||
    !Number.isSafeInteger(settings.dailyBufferMinutes) ||
    settings.dailyBufferMinutes < 0 ||
    typeof settings.weatherCity !== "string"
  ) {
    return null;
  }

  return data;
}

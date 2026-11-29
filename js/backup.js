
import { getState, updateState } from "./state.js";

import {
  validateTaskInput,
  validateEventInput
} from "./validation.js";

import {
  createRecurrenceRule
} from "./recurrence.js";

export function exportData() {
  const data = getState();

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "semester-os-backup.json";

  document.body.append(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

export function validateBackup(data) {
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
    return false;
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
      !Array.isArray(event.recurrenceExceptions)
    ) {
      return false;
    }

    eventIds.add(event.id);

    if (event.recurrence !== null) {
      try {
        createRecurrenceRule(event.recurrence);
      } catch {
        return false;
      }
    }

    for (const exception of event.recurrenceExceptions) {
      if (
        !isObject(exception) ||
        !isDate(exception.originalStart) ||
        !["cancelled", "modified"].includes(exception.type)
      ) {
        return false;
      }

      if (
        exception.type === "modified" &&
        !validateEventInput({
          ...event,
          ...exception
        }).isValid
      ) {
        return false;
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
      !Number.isSafeInteger(task.completedMinutes) ||
      task.completedMinutes < 0 ||
      task.completedMinutes > task.estimatedMinutes ||
      !["todo", "in_progress", "done"].includes(task.status)
    ) {
      return false;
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
      block.durationMinutes <= 0
    ) {
      return false;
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
    return false;
  }

  return true;
}

export async function importData(file) {
  if (!file) {
    return { ok: false, message: "No file selected." };
  }

  try {
    const text = await file.text();
    const data = JSON.parse(text);

    if (!validateBackup(data)) {
      return {
        ok: false,
        message: "Invalid backup structure."
      };
    }

    const confirmed = window.confirm(
      "Importing this backup will replace your current data. Continue?"
    );

    if (!confirmed) {
      return {
        ok: false,
        message: "Import cancelled."
      };
    }

    const saved = updateState(state => {
      state.events = data.events;
      state.tasks = data.tasks;
      state.scheduleBlocks = data.scheduleBlocks;
      state.settings = data.settings;
    });

    return {
      ok: saved,
      message: saved
        ? "Data imported successfully."
        : "Data changed, but browser storage failed."
    };
  } catch {
    return {
      ok: false,
      message: "Unable to read backup file."
    };
  }
}

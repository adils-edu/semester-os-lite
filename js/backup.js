/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/

import { getState, updateState } from "./state.js";

import { normalizeBackup } from "./backup-schema.js";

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
  return normalizeBackup(data) !== null;
}

export async function importData(file) {
  if (!file) {
    return { ok: false, message: "No file selected." };
  }

  try {
    const text = await file.text();
    const data = normalizeBackup(JSON.parse(text));

    if (!data) {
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
        : "Backup was not imported because browser storage failed."
    };
  } catch {
    return {
      ok: false,
      message: "Unable to read backup file."
    };
  }
}

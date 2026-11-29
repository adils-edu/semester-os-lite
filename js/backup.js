
import { getState, updateState } from "./state.js";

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
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return false;
  }

  if (
    !Array.isArray(data.events) ||
    !Array.isArray(data.tasks) ||
    !Array.isArray(data.scheduleBlocks) ||
    !data.settings ||
    typeof data.settings !== "object" ||
    Array.isArray(data.settings)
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

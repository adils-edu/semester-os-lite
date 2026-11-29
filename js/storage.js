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
// id 240116068, 240116058
// Nuraiym Mukhambetova, Adil Seisagatov
//storage data adding
import { createInitialData } from "./data.js";
import { normalizeBackup } from "./backup-schema.js";

const STORAGE_KEY = "semester-os-lite:data:v1";
let recoveryPending = false;

export function saveData(data) {
  try {
    if (recoveryPending) {
      const original = localStorage.getItem(STORAGE_KEY);
      if (original !== null) {
        localStorage.setItem(`${STORAGE_KEY}:recovery:${Date.now()}`, original);
      }
      recoveryPending = false;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error("Failed to save data:", error);
    return false;
  }
}

export function loadData() {
  try {
    const savedJson = localStorage.getItem(STORAGE_KEY);
    if (savedJson === null) return createInitialData();

    const original = JSON.parse(savedJson);
    const data = normalizeBackup(original, { legacy: true });
    if (!data) throw new Error("Invalid saved data structure");
    recoveryPending = data.scheduleBlocks.length !== original.scheduleBlocks.length;
    return data;
  } catch (error) {
    recoveryPending = true;
    console.error("Failed to load data:", error);
    return createInitialData();
  }
}

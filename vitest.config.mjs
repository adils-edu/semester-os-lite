/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: 05P
Assignment: Midterm 2 Project
*/
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: { TZ: "Asia/Qyzylorda" },
    setupFiles: ["./tests/storage.setup.mjs"]
  }
});

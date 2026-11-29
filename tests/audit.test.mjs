/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/
import { beforeEach, afterEach, expect, test, vi } from "vitest";
import { createInitialData, createEvent, createTask } from "../js/data.js";
import { resetState, getState, updateState, subscribe } from "../js/state.js";
import { loadData, saveData } from "../js/storage.js";
import { addTask, editTask, deleteTask, addTaskProgress } from "../js/tasks.js";
import { addEvent, editEvent, editOccurrence, deleteOccurrence } from "../js/events.js";
import { createRecurrenceRule, expandRecurringEvent } from "../js/recurrence.js";
import { validateBackup, importData } from "../js/backup.js";
import { generateStudyPlan } from "../js/planner.js";
import { buildReplanPreview } from "../js/replanner.js";
import { createIcs, readIcs, createCsv, readCsv } from "../js/calendar-file-format.js";
import { fetchWeather } from "../js/weather.js";
import { connectGoogleCalendar, disconnectGoogleCalendar, initializeGoogleAuth, isGoogleConnected } from "../js/google-auth.js";
import { getGoogleEvents, getGoogleCalendars } from "../js/google-calendar-api.js";

const event = { title: "Lecture", type: "fixed", start: "2026-11-30T10:00", end: "2026-11-30T11:00" };
const task = { title: "Essay", priority: 1, deadline: "2026-12-02T20:00", estimatedMinutes: 90 };
const rule = (frequency = "daily", extra = {}) => createRecurrenceRule({ frequency, interval: 1, endType: "count", count: 3, daysOfWeek: [1], ...extra });
const expansion = (series, from = "2026-11-30", to = "2026-12-31") => expandRecurringEvent(series, from, to);
const response = data => ({ ok: true, json: async () => data });

beforeEach(() => {
  vi.stubGlobal("localStorage", { setItem: vi.fn(), getItem: () => null });
  resetState();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test("task CRUD, progress limits, completion", () => {
  const created = addTask(task);
  expect(created.ok).toBe(true);
  expect(addTaskProgress(created.task.id, 91).ok).toBe(false);
  expect(addTaskProgress(created.task.id, 30).ok).toBe(true);
  expect(editTask(created.task.id, { ...task, estimatedMinutes: 20 }).ok).toBe(false);
  expect(editTask(created.task.id, { ...task, title: "Updated", estimatedMinutes: 40 }).ok).toBe(true);
  expect(addTaskProgress(created.task.id, 10).ok).toBe(true);
  expect(getState().tasks[0]).toMatchObject({ status: "done", title: "Updated" });
  expect(deleteTask(created.task.id).ok).toBe(true);
});
test("invalid task fields are rejected", () => {
  expect(addTask({ ...task, title: " ", priority: 0, deadline: "2026-02-30T10:00", estimatedMinutes: -1 }).ok).toBe(false);
});
test("event duplicates and overlapping flexible events", () => {
  expect(addEvent(event).ok).toBe(true);
  expect(addEvent(event, { allowOverlap: true }).code).toBe("duplicate");
  expect(addEvent({ ...event, type: "flexible", priority: 2, title: "Other" }).code).toBe("conflict");
  expect(addEvent({ ...event, type: "flexible", priority: 2, title: "Other" }, { allowOverlap: true }).ok).toBe(true);
});
test.each([
  ["daily", {}, ["11-30", "12-01", "12-02"]],
  ["weekly", {}, ["11-30", "12-07", "12-14"]],
  ["daily", { interval: 2 }, ["11-30", "12-02", "12-04"]],
  ["monthly", {}, ["11-30", "12-30"]],
  ["yearly", {}, ["11-30"]],
  ["daily", { endType: "until", until: "2026-12-01" }, ["11-30", "12-01"]]
])("%s recurrence with %j", (frequency, extra, dates) => {
  expect(expansion(createEvent({ ...event, recurrence: rule(frequency, extra) })).map(row => row.start.slice(5, 10))).toEqual(dates);
});
test("single cancellation and delete following", () => {
  const series = addEvent({ ...event, recurrence: rule() }).event;
  expect(deleteOccurrence(series.id, event.start).ok).toBe(true);
  expect(expansion(getState().events[0])).toHaveLength(2);
  expect(deleteOccurrence(series.id, "2026-12-02T10:00", "following").ok).toBe(true);
  expect(expansion(getState().events[0])).toHaveLength(1);
  expect(deleteOccurrence(series.id, event.start, "all").ok).toBe(true);
});
test("moved instance can be edited again", () => {
  const series = addEvent({ ...event, recurrence: rule() }).event;
  expect(editOccurrence(series.id, event.start, { start: "2026-12-03T12:00", end: "2026-12-03T13:00" }).ok).toBe(true);
  expect(editOccurrence(series.id, event.start, { title: "Renamed" }).ok).toBe(true);
});
test("edit following keeps original count limit", () => {
  const series = addEvent({ ...event, recurrence: rule() }).event;
  expect(editOccurrence(series.id, "2026-12-01T10:00", { title: "Renamed" }, "following").ok).toBe(true);
  expect(getState().events.flatMap(series => expansion(series))).toHaveLength(3);
});
test("single edit detects duplicate occurrences", () => {
  const series = addEvent({ ...event, recurrence: rule() }).event;
  expect(editOccurrence(series.id, event.start, { start: "2026-12-01T10:00", end: "2026-12-01T11:00" }).ok).toBe(false);
});
test("backup accepts own data and rejects duplicate IDs", () => {
  const data = createInitialData();
  data.tasks.push(createTask(task));
  expect(validateBackup(data)).toBe(true);
  data.tasks.push(data.tasks[0]);
  expect(validateBackup(data)).toBe(false);
});
test("backup rejects nonnumeric task duration", () => {
  const data = createInitialData();
  data.tasks.push(createTask({ ...task, estimatedMinutes: "90" }));
  expect(validateBackup(data)).toBe(false);
});
test("corrupt file leaves state intact", async () => {
  addTask(task);
  const before = getState();
  expect((await importData({ text: async () => "{" })).ok).toBe(false);
  expect(getState()).toEqual(before);
});
test("planner prefers configured hours, avoids events, reserves breaks and flags overdue", () => {
  const data = createInitialData();
  const now = new Date("2026-11-30T07:00");
  data.tasks.push(createTask(task), createTask({ ...task, deadline: "2026-11-29T20:00" }));
  data.events.push(createEvent({ ...event, start: "2026-11-30T09:00", end: "2026-11-30T10:00" }));
  const result = generateStudyPlan(data, now);
  expect(result.blocks.map(block => new Date(block.start).getHours())).toEqual([10, 11]);
  expect(new Date(result.blocks[1].start).getMinutes()).toBe(10);
  expect(result.unscheduled[0].reason).toBe("Deadline has passed.");
});
test("replanner preserves protected blocks and deducts future locked minutes", () => {
  const data = createInitialData();
  const now = new Date("2026-11-30T07:00");
  data.tasks.push(createTask(task));
  const existing = generateStudyPlan(data, now).blocks;
  data.scheduleBlocks = [{ ...existing[0], locked: true }, { ...existing[1], status: "completed" }];
  data.tasks[0].completedMinutes = 30;
  const preview = buildReplanPreview(data, now);
  expect(preview.blocks).toEqual(data.scheduleBlocks);
  expect(preview.scheduledMinutes).toBe(0);
});
test.each([[createIcs, readIcs], [createCsv, readCsv]])("calendar file Unicode, quotes and exclusive all-day end", (write, read) => {
  const row = { title: 'Зачёт, "A";', start: "2026-11-30T00:00", end: "2026-12-02T00:00", allDay: true, uid: "test" };
  expect(read(write([row])).events[0]).toMatchObject({ ...row, uid: write === createCsv ? null : row.uid });
});
test("ICS rejects nonexistent UTC calendar date", () => {
  const raw = "BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Test\nDTSTART:20260230T090000Z\nDTEND:20260230T100000Z\nEND:VEVENT\nEND:VCALENDAR";
  expect(readIcs(raw).events).toHaveLength(0);
});
test("weather forecast and network errors use mocked responses", async () => {
  const mock = vi.fn()
    .mockResolvedValueOnce(response({ results: [{ name: "Test", latitude: 1, longitude: 2 }] }))
    .mockResolvedValueOnce(response({ daily: { time: ["2026-11-30"], weather_code: [0], temperature_2m_min: [0], temperature_2m_max: [5] } }))
    .mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", mock);
  expect((await fetchWeather("Test")).forecast[0].maxTemperature).toBe(5);
  await expect(fetchWeather("Test")).rejects.toThrow("offline");
});
function mockGoogle() {
  const oauth2 = { initTokenClient(config) {
    return { ...config, requestAccessToken() { this.callback({ access_token: "test", expires_in: 120, scope: config.scope }); } };
  }, revoke: vi.fn() };
  vi.stubGlobal("window", { google: { accounts: { oauth2 } } });
  vi.stubGlobal("google", window.google);
  initializeGoogleAuth();
  return oauth2;
}
test("mock Google import normalizes offsets and all-day dates; timeout and disconnect", async () => {
  vi.useFakeTimers();
  const oauth = mockGoogle();
  await connectGoogleCalendar();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(response({ items: [
    { id: "1", start: { dateTime: "2026-11-30T13:00:00+05:00" }, end: { dateTime: "2026-11-30T14:00:00+05:00" } },
    { id: "2", start: { date: "2026-11-30" }, end: { date: "2026-12-01" } }
  ] })));
  const result = await getGoogleEvents("mock", new Date("2026-11-30"), new Date("2026-12-02"));
  expect(result.events[0].start).toBe("2026-11-30T13:00");
  expect(result.events[1]).toMatchObject({ allDay: true, end: "2026-12-01T00:00" });
  vi.advanceTimersByTime(61000);
  expect(isGoogleConnected()).toBe(false);
  disconnectGoogleCalendar();
  expect(oauth.revoke).toHaveBeenCalledTimes(1);
});
test("mock Google HTTP 401 invalidates connected state", async () => {
  mockGoogle();
  await connectGoogleCalendar();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ status: 401, ok: false }));
  await expect(getGoogleCalendars()).rejects.toThrow("expired");
  expect(isGoogleConnected()).toBe(false);
});
test("untouched backup records survive a JSON round trip", async () => {
  addTask(task);
  addEvent(event);
  const first = getState();
  const payload = JSON.stringify(first);
  resetState();
  vi.stubGlobal("window", { confirm: () => true });
  expect((await importData({ text: async () => payload })).ok).toBe(true);
  expect(getState()).toEqual(first);
});
test("planner orders equal-priority tasks by deadline and honors daily buffer", () => {
  const data = createInitialData();
  Object.assign(data.settings, { workingStart: "09:00", workingEnd: "10:30", preferredStart: "09:00", preferredEnd: "10:30", dailyBufferMinutes: 30 });
  data.tasks = [
    createTask({ ...task, priority: 2, title: "Lower priority", deadline: "2026-11-30T10:00", estimatedMinutes: 60 }),
    createTask({ ...task, title: "Later", deadline: "2026-11-30T12:00", estimatedMinutes: 60 }),
    createTask({ ...task, title: "Sooner", deadline: "2026-11-30T10:00", estimatedMinutes: 60 })
  ];
  const result = generateStudyPlan(data, new Date("2026-11-30T08:00"));
  expect(result.blocks.map(block => block.title)).toEqual(["Sooner"]);
});
test("empty state generates an empty plan", () => {
  expect(generateStudyPlan(createInitialData())).toEqual({ blocks: [], unscheduled: [], scheduledMinutes: 0 });
});
test("editing a series and splitting it preserves cancelled and modified exceptions", () => {
  const series = addEvent({ ...event, recurrence: rule("daily", { count: 5 }) }).event;
  expect(deleteOccurrence(series.id, "2026-12-02T10:00").ok).toBe(true);
  expect(editOccurrence(series.id, "2026-12-03T10:00", { title: "Lab" }).ok).toBe(true);
  expect(editEvent(series.id, { ...series, title: "Course" }).ok).toBe(true);
  expect(editOccurrence(series.id, "2026-12-01T10:00", { title: "New course" }, "following").ok).toBe(true);
  const data = getState();
  expect(data.events.flatMap(item => expansion(item)).map(item => item.title)).toEqual([
    "Course", "New course", "Lab", "New course"
  ]);
  expect(validateBackup(data)).toBe(true);
});
test("editing all from a later occurrence keeps the first date", () => {
  const series = addEvent({ ...event, recurrence: rule() }).event;
  expect(editOccurrence(series.id, "2026-12-01T10:00", {
    title: "Updated",
    start: "2026-12-01T12:00",
    end: "2026-12-01T13:00"
  }, "all").ok).toBe(true);
  expect(expansion(getState().events[0])[0]).toMatchObject({
    title: "Updated", start: "2026-11-30T12:00"
  });
});
test("deleting first and following removes the empty series", () => {
  const series = addEvent({ ...event, recurrence: rule() }).event;
  expect(deleteOccurrence(series.id, event.start, "following").ok).toBe(true);
  expect(getState().events).toEqual([]);
});
test("invalid CSV end date is rejected rather than defaulting to the start date", () => {
  const csv = "Subject,Start Date,Start Time,End Date,End Time\nExample,02/28/2026,10:00,02/30/2026,11:00";
  expect(readCsv(csv)).toEqual({ events: [], skipped: 1 });
});
test("backup rejects duplicate occurrence keys and mismatched block duration", () => {
  const data = createInitialData();
  const series = createEvent({ ...event, recurrence: rule() });
  const exception = { originalStart: event.start, type: "cancelled" };
  series.recurrenceExceptions.push(exception, { ...exception });
  data.events.push(series);
  expect(validateBackup(data)).toBe(false);
  series.recurrenceExceptions.pop();
  data.tasks.push(createTask(task));
  data.scheduleBlocks = generateStudyPlan(data, new Date("2026-11-30T07:00")).blocks;
  data.scheduleBlocks[0].durationMinutes++;
  expect(validateBackup(data)).toBe(false);
});
test("state and subscribers keep their last committed data on storage failure", () => {
  const listener = vi.fn();
  const unsubscribe = subscribe(listener);
  const before = getState();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  localStorage.setItem.mockImplementationOnce(() => { throw new Error("quota"); });
  try {
    expect(updateState(state => { state.tasks.push(createTask(task)); })).toBe(false);
    expect(getState()).toEqual(before);
    expect(listener).not.toHaveBeenCalled();
  } finally {
    unsubscribe();
    log.mockRestore();
  }
});
test("legacy localStorage is normalized and corrupted source is archived before replacement", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const original = createInitialData();
  original.tasks.push(createTask({ ...task, estimatedMinutes: "90" }));
  localStorage.getItem = () => JSON.stringify(original);
  expect(loadData().tasks[0].estimatedMinutes).toBe(90);
  localStorage.getItem = () => "{broken";
  try {
    const recovered = loadData();
    expect(recovered.tasks).toEqual([]);
    expect(saveData(recovered)).toBe(true);
    expect(localStorage.setItem.mock.calls.at(-2)).toEqual([
      expect.stringMatching(/^semester-os-lite:data:v1:recovery:/), "{broken"
    ]);
  } finally {
    log.mockRestore();
  }
});
test("Google rejects a token without the requested read scope", async () => {
  mockGoogle();
  window.google.accounts.oauth2.initTokenClient = config => ({
    ...config,
    requestAccessToken() {
      this.callback({ access_token: "test", expires_in: 120, scope: "profile" });
    }
  });
  initializeGoogleAuth();
  await expect(connectGoogleCalendar()).rejects.toThrow("read permission");
  expect(isGoogleConnected()).toBe(false);
});

test.each([
  ["missing daily data", null],
  ["empty arrays", { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [] }],
  ["missing weather codes", { time: ["2026-11-30"], temperature_2m_max: [10], temperature_2m_min: [1] }],
  ["misaligned arrays", { time: ["2026-11-30", "2026-12-01"], weather_code: [0], temperature_2m_max: [10, 11], temperature_2m_min: [1, 2] }],
  ["invalid date", { time: ["2026-02-30"], weather_code: [0], temperature_2m_max: [10], temperature_2m_min: [1] }],
  ["non-integer weather code", { time: ["2026-11-30"], weather_code: ["0"], temperature_2m_max: [10], temperature_2m_min: [1] }],
  ["missing temperature", { time: ["2026-11-30"], weather_code: [0], temperature_2m_max: [10] }],
  ["null temperature", { time: ["2026-11-30"], weather_code: [0], temperature_2m_max: [null], temperature_2m_min: [1] }],
  ["inverted temperature bounds", { time: ["2026-11-30"], weather_code: [0], temperature_2m_max: [-2], temperature_2m_min: [4] }]
])("rejects Open-Meteo %s", async (_reason, daily) => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(response({ results: [{ name: "Test", latitude: 1, longitude: 2 }] }))
    .mockResolvedValueOnce(response({ daily })));
  await expect(fetchWeather("Test")).rejects.toThrow("Invalid weather response.");
});

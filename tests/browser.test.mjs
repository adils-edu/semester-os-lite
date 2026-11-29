/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/
import { beforeAll, afterAll, beforeEach, afterEach, expect, test } from "vitest";
import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { createServer } from "vite";

let browser, server, baseUrl, context, page, writes, errors, forecastFails;
beforeAll(async () => {
  const executablePath = process.env.CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath });
  server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
  await server.listen();
  const address = server.httpServer.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
}, 15000);
afterAll(async () => {
  await browser?.close();
  await server?.close();
});
beforeEach(async () => {
  writes = [];
  errors = [];
  forecastFails = false;
  context = await browser.newContext({ timezoneId: "Asia/Qyzylorda" });
  page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.clock.setFixedTime(new Date("2026-11-30T02:00:00Z"));
  await page.route("https://accounts.google.com/**", route => route.fulfill({ contentType: "application/javascript", body:
    'window.google={accounts:{oauth2:{initTokenClient(c){return {...c,requestAccessToken(){queueMicrotask(()=>this.callback({access_token:"mock",expires_in:3600,scope:c.scope}));}}},revoke(){}}}};' }));
  await page.route("https://**open-meteo.com/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname.includes("search")) return route.fulfill({ json: url.searchParams.get("name") ? { results: [{ name: url.searchParams.get("name"), country: "Test", latitude: 1, longitude: 2 }] } : {} });
    return forecastFails ? route.fulfill({ status: 503, body: "{}" }) : route.fulfill({ json: { daily: { time: ["2026-11-30"], weather_code: [0], temperature_2m_max: [8], temperature_2m_min: [2] } } });
  });
  await page.route("https://www.googleapis.com/calendar/v3/**", route => {
    const request = route.request();
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      writes.push(body);
      return route.fulfill({ json: body });
    }
    if (request.url().includes("calendarList")) return route.fulfill({ json: { items: [{ id: "mock", summary: "Mock", primary: true, accessRole: "owner" }] } });
    return route.fulfill({ json: { items: writes } });
  });
  await page.goto(baseUrl);
  await page.locator("#weather-status").filter({ hasText: "Weather loaded" }).waitFor();
}, 10000);
afterEach(async () => { await context?.close(); });
const click = selector => page.locator(selector).click({ timeout: 1800 });
const fill = (selector, value) => page.locator(selector).fill(value);
const select = (selector, value) => page.locator(selector).selectOption(value, { timeout: 1800 });
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem("semester-os-lite:data:v1")));
const status = (selector, hasText) => page.locator(selector).filter({ hasText }).waitFor({ timeout: 1800 });
async function task() {
  await fill("#task-title", "Essay");
  await select("#task-priority", "1");
  await fill("#task-deadline", "2026-12-02T20:00");
  await fill("#task-duration", "120");
  await click("#task-submit-button");
}
async function event(title = "Lecture", start = "2026-11-30T10:00", end = "2026-11-30T11:00") {
  await fill("#event-title", title);
  await select("#event-type", "fixed");
  await fill("#event-start", start);
  await fill("#event-end", end);
  await click("#event-submit-button");
}

test("app boots, tasks persist and calendar splits an overnight event", async () => {
  await task();
  await event("Overnight", "2026-11-30T23:00", "2026-12-01T01:00");
  expect(await page.locator("#weekly-calendar").getByText("Overnight", { exact: true }).count()).toBe(2);
  const week = await page.locator("#calendar-week-label").textContent();
  await click("#calendar-next");
  expect(await page.locator("#calendar-week-label").textContent()).not.toBe(week);
  await click("#calendar-prev");
  expect(await page.locator("#calendar-week-label").textContent()).toBe(week);
  await click("#calendar-next");
  await click("#calendar-today");
  expect(await page.locator("#calendar-week-label").textContent()).toBe(week);
  await page.reload();
  expect((await state()).tasks[0].title).toBe("Essay");
  expect((await state()).events[0].title).toBe("Overnight");
  expect(errors).toEqual([]);
});
test("planner save, replan preview and cancel/apply, local clear confirmation", async () => {
  await task();
  await event();
  await click("#generate-plan-button");
  await click("#save-plan-button");
  const before = await state();
  expect(before.scheduleBlocks.length).toBeGreaterThan(0);
  await click("#replan-button");
  await click("#cancel-replan-button");
  expect((await state()).scheduleBlocks).toEqual(before.scheduleBlocks);
  await click("#replan-button");
  await click("#apply-replan-button");
  await status("#planner-status", "Schedule updated");
  page.once("dialog", dialog => dialog.dismiss());
  await click("#calendar-clear-all");
  expect((await state()).events).toHaveLength(1);
  page.on("dialog", dialog => dialog.accept(dialog.type() === "prompt" ? "DELETE" : undefined));
  await click("#calendar-clear-all");
  const after = await state();
  expect(after.events).toEqual([]);
  expect(after.scheduleBlocks).toEqual([]);
  expect(after.tasks).toEqual(before.tasks);
  expect(after.settings).toEqual(before.settings);
  expect(writes).toEqual([]);
});
test("saving stale planner preview after task deletion cannot create orphan blocks", async () => {
  await task();
  await click("#generate-plan-button");
  page.on("dialog", dialog => dialog.accept());
  await page.locator("#task-list button[data-action=delete]").click();
  expect((await state()).tasks).toEqual([]);
  if (await page.locator("#save-plan-button").isEnabled()) await click("#save-plan-button");
  expect((await state()).scheduleBlocks).toEqual([]);
});
test("reset settings refreshes weather default", async () => {
  await click("#weather-city-button");
  await fill("#weather-city-input", "Astana");
  await page.locator("#weather-form button[type=submit]").click();
  await status("#weather-status", "Weather loaded for Astana");
  await click("#reset-settings");
  await status("#settings-status", "Settings restored");
  expect(await page.locator("#weather-city-label").textContent()).toBe("Almaty");
  expect(await page.locator("#weather-today-temp").textContent()).toContain("8°");
});
test("Google mock export uses write permission and skips duplicates; import another event", async () => {
  await event();
  await click("#google-connect");
  await status("#google-auth-status", "connected");
  await click("#google-export-load-calendars");
  await select("#google-export-calendar", "mock");
  await click("#google-export-preview-button");
  page.on("dialog", dialog => dialog.accept());
  await click("#google-export-send");
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0].start.dateTime).toBe("2026-11-30T05:00:00.000Z");
  await click("#google-export-preview-button");
  await expect.poll(() => page.locator(".google-export-select:disabled").count()).toBe(1);
  await click("#google-import-load-calendars");
  await select("#google-import-calendar", "mock");
  writes.push({ id: "remote-demo", summary: "Remote", start: { dateTime: "2026-12-01T15:00:00+05:00" }, end: { dateTime: "2026-12-01T16:00:00+05:00" } });
  await click("#google-import-fetch-events");
  await click("#google-import-confirm");
  expect((await state()).events.map(event => event.title)).toEqual(["Lecture", "Remote"]);
  await click("#google-disconnect");
});
test("file import skips a duplicate and downloaded backup restores original state", async () => {
  await task();
  const download = page.waitForEvent("download");
  await click("#export-data-button");
  const backup = await download;
  const file = { name: "mock.csv", mimeType: "text/csv", buffer: Buffer.from("Subject,Start Date,Start Time,End Date,End Time\nImported,11/30/2026,10:00 AM,11/30/2026,11:00 AM\n") };
  page.on("dialog", dialog => dialog.accept());
  await page.locator("#calendar-file-input").setInputFiles(file);
  await click("#calendar-file-import");
  expect((await state()).events).toHaveLength(1);
  await page.locator("#calendar-file-input").setInputFiles(file);
  await status("#calendar-file-preview", "Duplicate");
  const reload = page.waitForEvent("load");
  await page.locator("#import-data-file").setInputFiles(await backup.path());
  await reload;
  expect((await state()).events).toEqual([]);
  expect((await state()).tasks).toHaveLength(1);
});
test("failed default weather request clears stale city and current conditions", async () => {
  await click("#weather-city-button");
  await fill("#weather-city-input", "Astana");
  await page.locator("#weather-form button[type=submit]").click();
  await status("#weather-status", "Weather loaded for Astana");
  forecastFails = true;
  await click("#reset-settings");
  await status("#settings-status", "Settings restored");
  expect({
    city: await page.locator("#weather-city-label").textContent(),
    temp: await page.locator("#weather-today-temp").textContent()
  }).toEqual({ city: "Almaty", temp: "--°" });
});
test("Google all-day import preserves event type for later exports", async () => {
  writes.push({ id: "remote-all-day", summary: "All day", start: { date: "2026-12-01" }, end: { date: "2026-12-02" } });
  await click("#google-connect");
  await click("#google-import-load-calendars");
  await select("#google-import-calendar", "mock");
  await click("#google-import-fetch-events");
  page.on("dialog", dialog => dialog.accept());
  await click("#google-import-confirm");
  expect((await state()).events[0]).toMatchObject({ allDay: true });
});
test("settings reject preferred hours outside work and persist valid change", async () => {
  await page.locator("#preferred-start").fill("05:00");
  await page.locator("#settings-form button[type=submit]").click();
  await status("#settings-status", "must be within working hours");
  await page.locator("#preferred-start").fill("11:00");
  await page.locator("#settings-form button[type=submit]").click();
  await status("#settings-status", "Settings saved");
  await page.reload();
  expect((await state()).settings.preferredStart).toBe("11:00");
});
test("Google export keeps an imported ICS all-day event date-only", async () => {
  const file = { name: "mock.ics", mimeType: "text/calendar", buffer: Buffer.from(
    "BEGIN:VCALENDAR\nBEGIN:VEVENT\nUID:mock\nSUMMARY:All day\nDTSTART;VALUE=DATE:20261201\nDTEND;VALUE=DATE:20261202\nEND:VEVENT\nEND:VCALENDAR"
  ) };
  page.on("dialog", dialog => dialog.accept());
  await page.locator("#calendar-file-input").setInputFiles(file);
  await click("#calendar-file-import");
  expect((await state()).events[0].allDay).toBe(true);
  await click("#google-connect");
  await click("#google-export-load-calendars");
  await select("#google-export-calendar", "mock");
  await click("#google-export-preview-button");
  await click("#google-export-send");
  await expect.poll(() => writes.length).toBe(1);
  expect(writes[0].start).toEqual({ date: "2026-12-01" });
  expect(writes[0].end).toEqual({ date: "2026-12-02" });
});
test("weekly grid places confirmed overlapping events side by side", async () => {
  page.on("dialog", dialog => dialog.accept());
  await event("First");
  await event("Second", "2026-11-30T10:30", "2026-11-30T11:30");
  const blocks = page.locator("#weekly-calendar .calendar-event");
  expect(await blocks.count()).toBe(2);
  const boxes = await Promise.all([blocks.nth(0).boundingBox(), blocks.nth(1).boundingBox()]);
  expect(boxes[1].x).toBeGreaterThan(boxes[0].x);
});
test("Google import ignores a response arriving after disconnect", async () => {
  await click("#google-connect");
  await click("#google-import-load-calendars");
  let releaseResponse;
  let finishResponse;
  const responseFinished = new Promise(resolve => { finishResponse = resolve; });
  await page.route("https://www.googleapis.com/calendar/v3/calendars/**", async route => {
    await new Promise(resolve => { releaseResponse = resolve; });
    try {
      await route.fulfill({ json: { items: [
        { id: "late", summary: "Late result", start: { date: "2026-12-01" }, end: { date: "2026-12-02" } }
      ] } });
    } finally {
      finishResponse();
    }
  });
  await click("#google-import-fetch-events");
  await expect.poll(() => typeof releaseResponse).toBe("function");
  try {
    await click("#google-disconnect");
  } finally {
    releaseResponse();
  }
  await responseFinished;
  expect(await page.locator("#google-import-preview").isHidden()).toBe(true);
  await status("#google-import-status", "disconnected");
});
test("Clear Calendar preserves records when browser storage rejects the write", async () => {
  await task();
  await event();
  const before = await state();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Quota exceeded", "QuotaExceededError"); };
  });
  page.on("dialog", dialog => dialog.accept(dialog.type() === "prompt" ? "DELETE" : undefined));
  await click("#calendar-clear-all");
  await status("#calendar-clear-status", "calendar was not cleared");
  expect(await state()).toEqual(before);
  expect(await page.locator("#weekly-calendar").getByText("Lecture", { exact: true }).count()).toBe(1);
});
test("occurrence editor applies the selected following scope and keeps the series count", async () => {
  await fill("#event-title", "Lecture");
  await select("#event-type", "fixed");
  await fill("#event-start", "2026-11-30T10:00");
  await fill("#event-end", "2026-11-30T11:00");
  await select("#event-repeat", "daily");
  await select("#repeat-end-type", "count");
  await fill("#repeat-count", "3");
  await click("#event-submit-button");
  await page.locator('#occurrence-list button[data-action="edit-occurrence"]').nth(1).click();
  await fill("#occurrence-edit-title", "Lab");
  await click("#occurrence-edit-form button[type=submit]");
  await page.locator('#occurrence-dialog input[value="following"]').check();
  await click('#occurrence-dialog button[value="confirm"]');
  await status("#status-message", "Occurrence updated successfully");
  const { events } = await state();
  expect(events.map(item => item.title)).toEqual(["Lecture", "Lab"]);
  expect(events[1].recurrence).toMatchObject({ endType: "count", count: 2 });
});

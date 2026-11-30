
/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: 05P
Assignment: Midterm 2 Project

Visual navigation and dashboard metrics only.
All task, event, planner, Google Calendar, file and storage logic remains in app.js / js/.
*/
import { getState, subscribe } from "./js/state.js";
import { getWeekStart } from "./js/calendar.js";

const pages = [
  { id: "weekly-calendar-section", label: "Calendar" },
  { id: "dashboard", label: "Tasks" },
  { id: "events-page", label: "Events" },
  { id: "smart-planner-section", label: "Smart Planner" },
  { id: "google-calendar-section", label: "Google Calendar" },
  { id: "calendar-files-section", label: "Calendar Files" },
  { id: "settings-section", label: "Settings" }
];

const sidebar = document.querySelector("#site-sidebar");
const toggle = document.querySelector("#so-menu-toggle");
const overlay = document.querySelector("#so-menu-overlay");
const activeTitle = document.querySelector("#so-active-page");
const navLinks = [...document.querySelectorAll("#site-sidebar .so-nav-link")];
const byId = id => document.getElementById(id);

function closeSidebar() {
  document.body.classList.remove("so-menu-open");
  if (overlay) overlay.hidden = true;
  toggle?.setAttribute("aria-expanded", "false");
}

function showPage() {
  const requested = decodeURIComponent(location.hash.replace(/^#/, ""));

  // Preserve old bookmarks such as #backup-section.
  const requestedId =
    requested === "backup-section" ? "settings-section" : requested;

  const page = pages.find(entry => entry.id === requestedId) ?? pages[0];

  for (const entry of pages) {
    const section = byId(entry.id);
    if (section) section.hidden = entry.id !== page.id;
  }

  if (activeTitle) activeTitle.textContent = page.label;

  for (const link of navLinks) {
    if (link.getAttribute("href") === `#${page.id}`) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }

  closeSidebar();
  window.scrollTo({ top: 0, behavior: "instant" });
}

for (const link of navLinks) {
  link.addEventListener("click", () => {
    if (location.hash === link.getAttribute("href")) showPage();
  });
}

window.addEventListener("hashchange", showPage);
window.addEventListener("popstate", showPage);

toggle?.addEventListener("click", () => {
  const opened = document.body.classList.toggle("so-menu-open");
  if (overlay) overlay.hidden = !opened;
  toggle.setAttribute("aria-expanded", String(opened));
});

overlay?.addEventListener("click", closeSidebar);

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeSidebar();
});

showPage();

// Dashboard values are taken directly from the application's real state.
function refreshMetrics() {
  const data = getState();

  const values = {
    "metric-tasks": data.tasks.length,
    "metric-events": data.events.length,
    "metric-blocks": data.scheduleBlocks.length,
    "metric-completed": data.tasks.filter(
      task => task.status === "done"
    ).length
  };

  for (const [id, value] of Object.entries(values)) {
    const node = byId(id);
    if (node) node.textContent = String(value);
  }
}

subscribe(refreshMetrics);
refreshMetrics();

// Mini calendar. Clicking a date navigates the EXISTING weekly calendar.
const monthTitle = byId("so-month-label");
const monthGrid = byId("so-month-grid");
const weekLabel = byId("calendar-week-label");

let displayedMonth = new Date();
displayedMonth.setDate(1);

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function displayedWeekStart() {
  const match = weekLabel?.textContent?.match(
    /^(\d{4})-(\d{2})-(\d{2})/
  );

  return match
    ? new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3])
      )
    : getWeekStart();
}

function daysBetween(a, b) {
  return Math.round(
    (
      Date.UTC(
        b.getFullYear(),
        b.getMonth(),
        b.getDate()
      ) -
      Date.UTC(
        a.getFullYear(),
        a.getMonth(),
        a.getDate()
      )
    ) / 86400000
  );
}

function changeToWeek(date) {
  const destination = getWeekStart(date);
  const current = displayedWeekStart();

  const weekDifference = Math.round(
    daysBetween(current, destination) / 7
  );

  const control = byId(
    weekDifference < 0 ? "calendar-prev" : "calendar-next"
  );

  // Clicking the original controls preserves the existing app.js calendar logic.
  for (
    let i = 0;
    i < Math.abs(weekDifference) && i < 520;
    i++
  ) {
    control?.click();
  }

  if (location.hash !== "#weekly-calendar-section") {
    location.hash = "weekly-calendar-section";
  } else {
    showPage();
  }
}

function drawMiniMonth() {
  if (!monthGrid || !monthTitle) return;

  const year = displayedMonth.getFullYear();
  const month = displayedMonth.getMonth();

  const first = new Date(year, month, 1);
  const leadingDays = (first.getDay() + 6) % 7;

  const selectedWeek = displayedWeekStart();
  const weekEnd = new Date(selectedWeek);
  weekEnd.setDate(weekEnd.getDate() + 7);

  const today = new Date();

  monthTitle.textContent = displayedMonth.toLocaleDateString(
    "en-US",
    {
      month: "long",
      year: "numeric"
    }
  );

  monthGrid.replaceChildren();

  for (let index = 0; index < 42; index++) {
    const date = new Date(
      year,
      month,
      1 + index - leadingDays
    );

    const day = document.createElement("button");
    day.type = "button";
    day.className = "so-mini-day";
    day.textContent = String(date.getDate());
    day.setAttribute("aria-label", date.toDateString());

    if (date.getMonth() !== month) {
      day.classList.add("so-outside");
    }

    if (date >= selectedWeek && date < weekEnd) {
      day.classList.add("so-in-week");
    }

    if (sameDay(date, today)) {
      day.classList.add("so-today");
    }

    day.addEventListener("click", () => changeToWeek(date));

    monthGrid.append(day);
  }
}

byId("so-month-back")?.addEventListener("click", () => {
  displayedMonth.setMonth(displayedMonth.getMonth() - 1);
  drawMiniMonth();
});

byId("so-month-forward")?.addEventListener("click", () => {
  displayedMonth.setMonth(displayedMonth.getMonth() + 1);
  drawMiniMonth();
});

if (weekLabel) {
  new MutationObserver(drawMiniMonth).observe(
    weekLabel,
    {
      childList: true,
      characterData: true,
      subtree: true
    }
  );
}

drawMiniMonth();

/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/
import { fetchWeather } from "./js/weather.js";

import { generateStudyPlan } from "./js/planner.js";

import {
  exportData,
  importData
} from "./js/backup.js";

import { 
  getState, 
  updateState, 
  subscribe 
} from "./js/state.js";

import {
  validateTaskInput,
  validateEventInput
} from "./js/validation.js";

import {
  addTask,
  editTask,
  deleteTask,
  addTaskProgress
} from "./js/tasks.js";

import {
  addEvent,
  editEvent,
  deleteEvent,
  deleteOccurrence,
  editOccurrence
} from "./js/events.js";

import {
  createRecurrenceRule,
  expandRecurringEvent
} from "./js/recurrence.js";

import {
  formatDate,
  getWeekStart,
  getWeekDays,
  getWeekEvents
} from "./js/calendar.js";

import {
  buildReplanPreview,
  isProtectedBlock
} from "./js/replanner.js";

import {
  initializeGoogleAuth,
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  isGoogleConnected
} from "./js/google-auth.js";

import {
  setupGoogleCalendarImport
} from "./js/google-calendar-import.js";

import {
  setupGoogleCalendarExport
} from "./js/google-calendar-export.js";
import {
  setupCalendarFiles
} from "./js/calendar-files.js";
// Elements

let weatherForecast = [];

const statusMessage = document.querySelector("#status-message");
const dataSummary = document.querySelector("#data-summary");

const taskForm = document.querySelector("#task-test-form");
const taskList = document.querySelector("#task-list");
const taskSubmitButton = document.querySelector("#task-submit-button");
const cancelEditButton = document.querySelector("#cancel-edit-button");

const eventForm = document.querySelector("#event-test-form");
const eventList = document.querySelector("#event-list");
const eventSubmitButton = document.querySelector("#event-submit-button");
const cancelEventEditButton = document.querySelector(
  "#cancel-event-edit-button"
);

const eventTypeSelect = eventForm.elements.namedItem("type");
const eventPrioritySelect = eventForm.elements.namedItem("priority");
const eventPriorityField = eventPrioritySelect.closest(".form-field");

const repeatSelect = document.querySelector("#event-repeat");
const repeatOptions = document.querySelector("#recurrence-options");
const repeatInterval = document.querySelector("#repeat-interval");
const repeatUnit = document.querySelector("#repeat-unit");
const repeatWeekdays = document.querySelector("#repeat-weekdays");
const repeatEndType = document.querySelector("#repeat-end-type");
const repeatUntilField = document.querySelector("#repeat-until-field");
const repeatCountField = document.querySelector("#repeat-count-field");
const repeatUntilInput = document.querySelector("#repeat-until");
const repeatCountInput = document.querySelector("#repeat-count");
const recurrenceError = document.querySelector("#recurrence-error");

const occurrenceList = document.querySelector("#occurrence-list");
const occurrenceDialog = document.querySelector("#occurrence-dialog");

let editingTaskId = null;
let editingEventId = null;

// =====================================================
// COMMON HELPERS
// =====================================================

function createActionButton(text, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.dataset.action = action;
  return button;
}

function showErrors(form, errors) {
  form.querySelectorAll("[data-error-for]").forEach(element => {
    const fieldName = element.dataset.errorFor;
    const message = errors[fieldName] ?? "";

    element.textContent = message;

    const input = form.elements.namedItem(fieldName);

    if (input) {
      input.setAttribute(
        "aria-invalid",
        message ? "true" : "false"
      );
    }
  });
}

function renderSummary() {
  const data = getState();

  dataSummary.textContent =
    `Events: ${data.events.length} | Tasks: ${data.tasks.length}`;
}

subscribe(renderSummary);
renderSummary();

// =====================================================
// TASK MANAGEMENT
// =====================================================

function renderTasks() {
  const tasks = [...getState().tasks];

  taskList.replaceChildren();

  if (tasks.length === 0) {
    const message = document.createElement("p");
    message.textContent = "No tasks yet.";
    taskList.append(message);
    return;
  }

  tasks.sort((a, b) =>
    a.priority - b.priority ||
    a.deadline.localeCompare(b.deadline)
  );

  for (const task of tasks) {
    const card = document.createElement("article");
    card.className = "task-card";
    card.dataset.taskId = task.id;

    const title = document.createElement("h4");
    title.textContent = task.title;

    const details = document.createElement("p");
    details.textContent =
      `Priority: ${task.priority} | ` +
      `Deadline: ${task.deadline.replace("T", " ")}`;

    const remaining =
      task.estimatedMinutes - task.completedMinutes;

    const progressText = document.createElement("p");
    progressText.textContent =
      `${task.completedMinutes} / ${task.estimatedMinutes} minutes | ` +
      `Remaining: ${remaining} | Status: ${task.status}`;

    const progress = document.createElement("progress");
    progress.max = task.estimatedMinutes;
    progress.value = task.completedMinutes;
    progress.setAttribute(
      "aria-label",
      `Progress for ${task.title}`
    );

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editButton = createActionButton("Edit", "edit");
    const deleteButton = createActionButton("Delete", "delete");

    const minutesLabel = document.createElement("label");
    minutesLabel.textContent = "Add minutes: ";

    const minutesInput = document.createElement("input");
    minutesInput.type = "number";
    minutesInput.min = "1";
    minutesInput.max = String(remaining);
    minutesInput.step = "1";
    minutesInput.className = "progress-input";

    minutesLabel.append(minutesInput);

    const progressButton = createActionButton(
      "Add Minutes",
      "progress"
    );

    const completeButton = createActionButton(
      "Complete",
      "complete"
    );

    if (remaining === 0) {
      minutesInput.disabled = true;
      progressButton.disabled = true;
      completeButton.disabled = true;
    }

    actions.append(
      editButton,
      deleteButton,
      minutesLabel,
      progressButton,
      completeButton
    );

    card.append(
      title,
      details,
      progressText,
      progress,
      actions
    );

    taskList.append(card);
  }
}

subscribe(renderTasks);
renderTasks();

function resetTaskEditor() {
  editingTaskId = null;

  taskForm.reset();
  showErrors(taskForm, {});

  taskSubmitButton.textContent = "Add Task";
  cancelEditButton.hidden = true;
}

taskForm.addEventListener("submit", event => {
  event.preventDefault();

  const input = Object.fromEntries(
    new FormData(taskForm).entries()
  );

  const validation = validateTaskInput(input);
  showErrors(taskForm, validation.errors);

  if (!validation.isValid) {
    statusMessage.textContent =
      "Please correct the task form errors.";
    return;
  }

  const isEditing = editingTaskId !== null;

  const result = isEditing
    ? editTask(editingTaskId, validation.data)
    : addTask(validation.data);

  if (!result.ok) {
    showErrors(taskForm, result.errors ?? {});
    statusMessage.textContent =
      result.message ?? "Please correct the task errors.";
    return;
  }

  if (!result.saved) {
    statusMessage.textContent = "Browser storage failed. Your task was not saved.";
    return;
  }

  resetTaskEditor();
  statusMessage.textContent = isEditing
    ? "Task updated successfully!"
    : "Task added successfully!";
});

cancelEditButton.addEventListener("click", () => {
  resetTaskEditor();
  statusMessage.textContent = "Editing cancelled.";
});

taskList.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const card = button.closest("[data-task-id]");
  if (!card) return;

  const taskId = card.dataset.taskId;
  const action = button.dataset.action;

  const task = getState().tasks.find(
    item => item.id === taskId
  );

  if (!task) {
    statusMessage.textContent = "Task not found.";
    return;
  }

  if (action === "edit") {
    editingTaskId = taskId;

    taskForm.elements.namedItem("title").value =
      task.title;

    taskForm.elements.namedItem("priority").value =
      String(task.priority);

    taskForm.elements.namedItem("deadline").value =
      task.deadline;

    taskForm.elements.namedItem("estimatedMinutes").value =
      String(task.estimatedMinutes);

    showErrors(taskForm, {});

    taskSubmitButton.textContent = "Save Changes";
    cancelEditButton.hidden = false;

    taskForm.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    statusMessage.textContent = `Editing: ${task.title}`;
    return;
  }

  if (action === "delete") {
    const confirmed = window.confirm(
      `Delete task "${task.title}"?`
    );

    if (!confirmed) return;

    const result = deleteTask(taskId);

    if (result.ok && editingTaskId === taskId) {
      resetTaskEditor();
    }

    statusMessage.textContent = result.ok
      ? result.saved
        ? "Task deleted successfully!"
        : "Browser storage failed. Changes were not saved."
      : result.message;

    return;
  }

  if (action === "progress" || action === "complete") {
    const input = card.querySelector(".progress-input");

    const remaining =
      task.estimatedMinutes - task.completedMinutes;

    const minutes = action === "complete"
      ? remaining
      : input.value;

    const result = addTaskProgress(taskId, minutes);

    statusMessage.textContent = result.ok
      ? result.saved
        ? "Task progress updated!"
        : "Browser storage failed. Changes were not saved."
      : result.message;
  }
});

// =====================================================
// EVENT TYPE AND PRIORITY
// =====================================================

function syncEventPriority() {
  const isFlexible = eventTypeSelect.value === "flexible";

  eventPriorityField.hidden = !isFlexible;
  eventPrioritySelect.disabled = !isFlexible;

  if (!isFlexible) {
    eventPrioritySelect.value = "";
    eventPrioritySelect.setAttribute("aria-invalid", "false");

    const errorElement = eventForm.querySelector(
      '[data-error-for="priority"]'
    );

    if (errorElement) errorElement.textContent = "";
  }
}

eventTypeSelect.addEventListener("change", syncEventPriority);
syncEventPriority();

// =====================================================
// RECURRENCE FORM
// =====================================================

function updateRecurrenceFields() {
  const repeat = repeatSelect.value;
  const active = repeat !== "none";

  repeatOptions.hidden = !active;

  if (repeat !== "custom" && active) {
    repeatUnit.value = repeat;
    repeatInterval.value = "1";
  }

  repeatUnit.disabled = repeat !== "custom";
  repeatInterval.disabled = repeat !== "custom";

  repeatWeekdays.hidden =
    !active || repeatUnit.value !== "weekly";

  repeatUntilField.hidden =
    !active || repeatEndType.value !== "until";

  repeatCountField.hidden =
    !active || repeatEndType.value !== "count";
}


repeatSelect.addEventListener(
  "change",
  updateRecurrenceFields
);

repeatUnit.addEventListener(
  "change",
  updateRecurrenceFields
);

repeatEndType.addEventListener(
  "change",
  updateRecurrenceFields
);

updateRecurrenceFields();

function readRecurrenceRule() {
  if (repeatSelect.value === "none") {
    return null;
  }

  const frequency = repeatUnit.value;

  let daysOfWeek = [
    ...repeatWeekdays.querySelectorAll(
      'input[type="checkbox"]:checked'
    )
  ].map(input => Number(input.value));

  if (frequency === "weekly" && daysOfWeek.length === 0) {
    const startValue =
      eventForm.elements.namedItem("start").value;

    if (startValue) {
      const day = new Date(startValue).getDay();
      daysOfWeek = [day || 7];
    }
  }

  const endType = repeatEndType.value;

  const rule = createRecurrenceRule({
    frequency,
    interval: Number(repeatInterval.value),
    daysOfWeek,
    endType,
    until: endType === "until"
      ? repeatUntilInput.value
      : null,
    count: endType === "count"
      ? Number(repeatCountInput.value)
      : null
  });

  const startDate =
    eventForm.elements.namedItem("start").value.slice(0, 10);

  if (
    rule.endType === "until" &&
    rule.until < startDate
  ) {
    throw new Error(
      "Ending date cannot precede start date."
    );
  }

  return rule;
}

function resetRecurrenceFields() {
  repeatSelect.value = "none";
  repeatUnit.value = "daily";
  repeatInterval.value = "1";
  repeatEndType.value = "never";

  repeatUntilInput.value = "";
  repeatCountInput.value = "10";

  repeatWeekdays.querySelectorAll(
    'input[type="checkbox"]'
  ).forEach(input => {
    input.checked = false;
  });

  recurrenceError.textContent = "";
  updateRecurrenceFields();
}

function fillRecurrenceFields(rule) {
  if (!rule) {
    resetRecurrenceFields();
    return;
  }

  const isStandard =
    rule.interval === 1 &&
    ["daily", "weekly", "monthly", "yearly"].includes(
      rule.frequency
    );

  repeatSelect.value = isStandard
    ? rule.frequency
    : "custom";

  repeatUnit.value = rule.frequency;
  repeatInterval.value = String(rule.interval);

  repeatWeekdays.querySelectorAll(
    'input[type="checkbox"]'
  ).forEach(checkbox => {
    checkbox.checked = (rule.daysOfWeek ?? []).includes(
      Number(checkbox.value)
    );
  });

  repeatEndType.value = rule.endType;
  repeatUntilInput.value = rule.until ?? "";
  repeatCountInput.value = String(rule.count ?? 10);

  updateRecurrenceFields();
  recurrenceError.textContent = "";
}

function renderEvents() {
  const events = [...getState().events];

  eventList.replaceChildren();

  if (events.length === 0) {
    const message = document.createElement("p");
    message.textContent = "No events yet.";
    eventList.append(message);
    return;
  }

  events.sort((a, b) =>
    a.start.localeCompare(b.start)
  );

  for (const event of events) {
    const card = document.createElement("article");
    card.className = "event-card";
    card.dataset.eventId = event.id;

    const title = document.createElement("h4");
    title.textContent = event.title;

    const type = document.createElement("p");
    type.textContent = event.type === "fixed"
      ? "Type: Fixed"
      : `Type: Flexible | Priority: ${event.priority}`;

    const time = document.createElement("p");
    time.textContent =
      `Start: ${event.start.replace("T", " ")} | ` +
      `End: ${event.end.replace("T", " ")}`;

    card.append(title, type, time);

    if (event.recurrence) {
      const repeatInfo = document.createElement("p");

      repeatInfo.textContent =
        `Repeats: ${event.recurrence.frequency}, ` +
        `every ${event.recurrence.interval}`;

      card.append(repeatInfo);
    }

    const hasConflict = events.some(other => {
      return (
        other.id !== event.id &&
        event.start < other.end &&
        other.start < event.end
      );
    });

    if (hasConflict) {
      const warning = document.createElement("p");
      warning.className = "event-warning";
      warning.textContent =
        "Warning: overlaps with another event.";
      card.append(warning);
    }

    const actions = document.createElement("div");
    actions.className = "event-actions";

    actions.append(
      createActionButton("Edit", "edit"),
      createActionButton("Delete", "delete")
    );

    card.append(actions);
    eventList.append(card);
  }
}

subscribe(renderEvents);
renderEvents();

function resetEventEditor() {
  editingEventId = null;

  eventForm.reset();
  resetRecurrenceFields();
  showErrors(eventForm, {});

  eventSubmitButton.textContent = "Add Event";
  cancelEventEditButton.hidden = true;

  syncEventPriority();
}

cancelEventEditButton.addEventListener("click", () => {
  resetEventEditor();

  statusMessage.textContent =
    "Event editing cancelled.";
});

eventForm.addEventListener("submit", event => {
  event.preventDefault();

  const input = Object.fromEntries(
    new FormData(eventForm).entries()
  );

  try {
    input.recurrence = readRecurrenceRule();
    recurrenceError.textContent = "";
  } catch (error) {
    recurrenceError.textContent = error.message;

    statusMessage.textContent =
      "Please correct recurrence settings.";

    return;
  }

  const validation = validateEventInput(input);
  showErrors(eventForm, validation.errors);

  if (!validation.isValid) {
    statusMessage.textContent =
      "Please correct the event form errors.";
    return;
  }

  const isEditing = editingEventId !== null;

  const eventData = {
    ...validation.data,
    recurrence: input.recurrence
  };

  let result = isEditing
    ? editEvent(editingEventId, eventData)
    : addEvent(eventData);

  if (result.code === "conflict") {
    const conflictNames = result.conflicts
      .slice(0, 3)
      .map(item => item.title)
      .join(", ");

    const extra = result.conflicts.length > 3
      ? " and other events"
      : "";

    const confirmed = window.confirm(
      `Time conflict with: ${conflictNames}${extra}.\n` +
      "Save this event anyway?"
    );

    if (!confirmed) {
      statusMessage.textContent =
        "Event not saved: time conflict.";
      return;
    }

    result = isEditing
      ? editEvent(editingEventId, eventData, {
          allowOverlap: true
        })
      : addEvent(eventData, {
          allowOverlap: true
        });
  }

  if (!result.ok) {
    showErrors(eventForm, result.errors ?? {});

    statusMessage.textContent =
      result.message ?? "Unable to save event.";

    return;
  }

  if (!result.saved) {
    statusMessage.textContent = "Browser storage failed. Your event was not saved.";
    return;
  }

  resetEventEditor();
  statusMessage.textContent = isEditing
    ? "Event updated successfully!"
    : "Event added successfully!";
});

eventList.addEventListener("click", event => {
  const button = event.target.closest(
    "button[data-action]"
  );

  if (!button) return;

  const card = button.closest("[data-event-id]");
  if (!card) return;

  const eventId = card.dataset.eventId;
  const action = button.dataset.action;

  const currentEvent = getState().events.find(
    item => item.id === eventId
  );

  if (!currentEvent) {
    statusMessage.textContent = "Event not found.";
    return;
  }

  if (action === "edit") {
    editingEventId = eventId;

    eventForm.elements.namedItem("title").value =
      currentEvent.title;

    eventForm.elements.namedItem("type").value =
      currentEvent.type;

    eventForm.elements.namedItem("start").value =
      currentEvent.start;

    eventForm.elements.namedItem("end").value =
      currentEvent.end;

    syncEventPriority();

    if (currentEvent.type === "flexible") {
      eventPrioritySelect.value =
        String(currentEvent.priority);
    }

    fillRecurrenceFields(currentEvent.recurrence);

    showErrors(eventForm, {});

    eventSubmitButton.textContent = "Save Changes";
    cancelEventEditButton.hidden = false;

    eventForm.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    statusMessage.textContent =
      `Editing event: ${currentEvent.title}`;

    return;
  }

  if (action === "delete") {
    const confirmed = window.confirm(
      `Delete event "${currentEvent.title}"?`
    );

    if (!confirmed) return;

    const result = deleteEvent(eventId);

    if (result.ok && editingEventId === eventId) {
      resetEventEditor();
    }

    statusMessage.textContent = result.ok
      ? result.saved
        ? "Event deleted successfully!"
        : "Browser storage failed. Changes were not saved."
      : result.message;
  }
});


function localDateOnly(date) {
  const pad = value => String(value).padStart(2, "0");

  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())}`
  );
}

function renderOccurrences() {
  if (!occurrenceList) return;

  occurrenceList.replaceChildren();

  const today = new Date();
  const lastDay = new Date(today);

  lastDay.setDate(lastDay.getDate() + 13);

  const from = localDateOnly(today);
  const to = localDateOnly(lastDay);

  const occurrences = getState().events
    .filter(event => event.recurrence)
    .flatMap(event =>
      expandRecurringEvent(event, from, to)
    )
    .sort((a, b) => a.start.localeCompare(b.start));

  if (occurrences.length === 0) {
    const message = document.createElement("p");
    message.textContent =
      "No recurring events in the next 14 days.";

    occurrenceList.append(message);
    return;
  }

  for (const occurrence of occurrences) {
    const card = document.createElement("article");
    card.className = "event-card";

    card.dataset.seriesId = occurrence.seriesId;
    card.dataset.originalStart = occurrence.originalStart;

    const title = document.createElement("h4");
    title.textContent = occurrence.title;

    const time = document.createElement("p");
    time.textContent =
      `${occurrence.start.replace("T", " ")} — ` +
      `${occurrence.end.replace("T", " ")}`;

    const actions = document.createElement("div");
    actions.className = "event-actions";

   const editButton = createActionButton(
  "Edit Occurrence",
  "edit-occurrence"
);

    const deleteButton = createActionButton(
      "Delete Occurrence",
      "delete-occurrence"
    );

    actions.append(editButton, deleteButton);

    card.append(title, time, actions);
    occurrenceList.append(card);
  }
}

subscribe(renderOccurrences);
renderOccurrences();
const occurrenceEditDialog = document.querySelector(
  "#occurrence-edit-dialog"
);

const occurrenceEditForm = document.querySelector(
  "#occurrence-edit-form"
);

const occurrenceEditTitle = document.querySelector(
  "#occurrence-edit-title"
);

const occurrenceEditStart = document.querySelector(
  "#occurrence-edit-start"
);

const occurrenceEditEnd = document.querySelector(
  "#occurrence-edit-end"
);

const occurrenceEditError = document.querySelector(
  "#occurrence-edit-error"
);

let activeOccurrence = null;

function openOccurrenceEditor(seriesId, originalStart) {
  const series = getState().events.find(
    item => item.id === seriesId
  );

  if (!series?.recurrence) return;

  const today = new Date();
  const lastDay = new Date(today);

  lastDay.setDate(lastDay.getDate() + 13);

  const occurrence = expandRecurringEvent(
    series,
    localDateOnly(today),
    localDateOnly(lastDay)
  ).find(item => item.originalStart === originalStart);

  if (!occurrence) return;

  activeOccurrence = {
    seriesId,
    originalStart,
    occurrence
  };

  occurrenceEditTitle.value = occurrence.title;
  occurrenceEditStart.value = occurrence.start;
  occurrenceEditEnd.value = occurrence.end;
  occurrenceEditError.textContent = "";

  occurrenceEditDialog.showModal();
}

document.querySelector("#occurrence-edit-cancel")
  .addEventListener("click", () => {
    occurrenceEditDialog.close();
    activeOccurrence = null;
  });

occurrenceEditForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!activeOccurrence) return;

  const changes = {
    title: occurrenceEditTitle.value.trim(),
    start: occurrenceEditStart.value,
    end: occurrenceEditEnd.value
  };

  const validation = validateEventInput({
    ...activeOccurrence.occurrence,
    ...changes
  });

  if (!validation.isValid) {
    occurrenceEditError.textContent =
      Object.values(validation.errors).join(" ");

    return;
  }

  const { seriesId, originalStart } = activeOccurrence;
  const scope = await askOccurrenceScope();
  if (!scope) return;

  let result = editOccurrence(seriesId, originalStart, changes, scope);
  if (result.code === "conflict" && window.confirm(
    "This change overlaps other events. Save anyway?"
  )) {
    result = editOccurrence(seriesId, originalStart, changes, scope, { allowOverlap: true });
  }

  if (!result.ok || !result.saved) {
    occurrenceEditError.textContent =
      result.message ||
      Object.values(result.errors ?? {}).join(" ") ||
      (result.ok ? "Browser storage failed. Try saving again." : "Unable to update event.");

    return;
  }

  occurrenceEditDialog.close();
  activeOccurrence = null;

  statusMessage.textContent = "Occurrence updated successfully.";
});

function askOccurrenceScope() {
  return new Promise(resolve => {
    if (!occurrenceDialog || occurrenceDialog.open) {
      resolve(null);
      return;
    }

    const defaultScope = occurrenceDialog.querySelector(
      'input[name="occurrence-scope"][value="single"]'
    );

    if (defaultScope) {
      defaultScope.checked = true;
    }

    occurrenceDialog.addEventListener(
      "close",
      () => {
        if (occurrenceDialog.returnValue !== "confirm") {
          resolve(null);
          return;
        }

        const selected = occurrenceDialog.querySelector(
          'input[name="occurrence-scope"]:checked'
        );

        resolve(selected?.value ?? "single");
      },
      { once: true }
    );

    occurrenceDialog.returnValue = "";
    occurrenceDialog.showModal();
  });
}

if (occurrenceList) {
  occurrenceList.addEventListener("click", async event => {
    const button = event.target.closest(
      "button[data-action]"
    );

    if (!button || button.disabled) return;

    const card = button.closest("[data-series-id]");
    if (!card) return;

    const seriesId = card.dataset.seriesId;
    const originalStart = card.dataset.originalStart;

    if (button.dataset.action === "edit-occurrence") {
  openOccurrenceEditor(seriesId, originalStart);
  return;
}

    if (button.dataset.action === "delete-occurrence") {
      const scope = await askOccurrenceScope();

      if (!scope) return;

      const result = deleteOccurrence(
        seriesId,
        originalStart,
        scope
      );

      statusMessage.textContent = result.ok
        ? result.saved
          ? "Recurring event updated."
          : "Browser storage failed. Changes were not saved."
        : result.message;

      return;
    }
  });
}

const calendarElement = document.querySelector(
  "#weekly-calendar"
);

const calendarWeekLabel = document.querySelector(
  "#calendar-week-label"
);

const calendarDetails = document.querySelector(
  "#calendar-event-details"
);

let selectedWeekStart = getWeekStart();

const CALENDAR_START_HOUR = 0;
const CALENDAR_END_HOUR = 24;
const HOUR_HEIGHT = 60;

function renderCalendar() {
  if (!calendarElement || !calendarWeekLabel) return;

  const days = getWeekDays(selectedWeekStart);
  const state = getState();

  const events = getWeekEvents(
    [
      ...state.events,
      ...state.scheduleBlocks.map(block => ({
        ...block,
        type: "study",
        recurrence: null
      }))
    ],
    selectedWeekStart
  );

  calendarElement.replaceChildren();

  calendarWeekLabel.textContent =
    `${formatDate(days[0])} — ${formatDate(days[6])}`;

  const header = document.createElement("div");
  header.className = "calendar-header";

  const emptyHeader = document.createElement("div");
  header.append(emptyHeader);

  for (const day of days) {
    const cell = document.createElement("div");
    cell.className = "calendar-day-header";

    
const dateLabel = document.createElement("div");

dateLabel.textContent = day.toLocaleDateString("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short"
});

cell.append(dateLabel);


const weather = getWeatherForDate(day);

if (weather) {
  const weatherInfo = document.createElement("div");
  weatherInfo.className = "calendar-weather";

  const code = weather.code;

  let icon = "☀️";

  if ([1, 2].includes(code)) {
    icon = "🌤️";
  } else if (code === 3) {
    icon = "☁️";
  } else if ([45, 48].includes(code)) {
    icon = "🌫️";
  } else if (
    [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)
  ) {
    icon = "🌧️";
  } else if (
    [71, 73, 75, 77, 85, 86].includes(code)
  ) {
    icon = "❄️";
  } else if ([95, 96, 99].includes(code)) {
    icon = "⛈️";
  }

  const condition = document.createElement("div");
  condition.className = "weather-condition";
  condition.textContent = `${icon} ${weather.description}`;

  const temperature = document.createElement("div");
  temperature.className = "weather-temperature";
  temperature.textContent =
    `${Math.round(weather.maxTemperature)}° / ` +
    `${Math.round(weather.minTemperature)}°`;

  weatherInfo.append(condition, temperature);
  cell.append(weatherInfo);
}



    header.append(cell);
  }

  calendarElement.append(header);

  const grid = document.createElement("div");
  grid.className = "calendar-grid";

  const height =
    (CALENDAR_END_HOUR - CALENDAR_START_HOUR) *
    HOUR_HEIGHT;

  const timeColumn = document.createElement("div");
  timeColumn.className = "calendar-time-column";
  timeColumn.style.height = `${height}px`;

  for (
    let hour = CALENDAR_START_HOUR;
    hour < CALENDAR_END_HOUR;
    hour++
  ) {
    const label = document.createElement("span");
    label.className = "calendar-hour-label";

    label.textContent =
      `${String(hour).padStart(2, "0")}:00`;

    label.style.top =
      `${(hour - CALENDAR_START_HOUR) * HOUR_HEIGHT}px`;

    timeColumn.append(label);
  }

  grid.append(timeColumn);

  for (const day of days) {
    const column = document.createElement("div");
    column.className = "calendar-day-column";
    column.style.height = `${height}px`;

    const dayStart = new Date(day);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const dayEvents = events.filter(event => {
      const start = new Date(event.start);
      const end = new Date(event.end);

      return start < dayEnd && end > dayStart;
    });

    const segments = dayEvents.map(event => {
      const start = new Date(event.start);
      const end = new Date(event.end);

      const visibleStart = Math.max(
        start.getTime(),
        dayStart.getTime()
      );

      const visibleEnd = Math.min(
        end.getTime(),
        dayEnd.getTime()
      );

      return {
        event,
        start: visibleStart,
        end: visibleEnd,
        column: 0,
        totalColumns: 1
      };
    });

    segments.sort((a, b) =>
      a.start - b.start || a.end - b.end
    );

    const groups = [];
    let currentGroup = [];
    let groupEnd = -Infinity;

    for (const segment of segments) {
      if (
        currentGroup.length > 0 &&
        segment.start >= groupEnd
      ) {
        groups.push(currentGroup);
        currentGroup = [];
        groupEnd = -Infinity;
      }

      currentGroup.push(segment);
      groupEnd = Math.max(groupEnd, segment.end);
    }

    if (currentGroup.length) {
      groups.push(currentGroup);
    }

    for (const group of groups) {
      const columnEnds = [];

      for (const segment of group) {
        let index = columnEnds.findIndex(
          end => end <= segment.start
        );

        if (index === -1) {
          index = columnEnds.length;
          columnEnds.push(segment.end);
        } else {
          columnEnds[index] = segment.end;
        }

        segment.column = index;
      }

      for (const segment of group) {
        segment.totalColumns = columnEnds.length;
      }
    }

    for (const segment of segments) {
      const event = segment.event;

      const minutesFromStart =
        (segment.start - dayStart.getTime()) / 60000;

      const durationMinutes =
        (segment.end - segment.start) / 60000;

      const top =
        (minutesFromStart / 60) * HOUR_HEIGHT;

      const eventHeight = Math.max(
        2,
        (durationMinutes / 60) * HOUR_HEIGHT
      );

      const block = document.createElement("button");
      block.type = "button";

      block.className =
        `calendar-event ${event.type}`;

      block.textContent = event.title;
      block.title =
        `${event.title}\n${event.start} — ${event.end}`;

      block.style.top = `${top}px`;
      block.style.height = `${eventHeight}px`;

      block.style.left =
        `${(segment.column / segment.totalColumns) * 100}%`;

      block.style.width =
        `${100 / segment.totalColumns}%`;

      block.addEventListener("click", () => {
        showCalendarEventDetails(event);
      });

      column.append(block);
    }

    grid.append(column);
  }

  calendarElement.append(grid);
}

function showCalendarEventDetails(event) {
  if (!calendarDetails) return;

  calendarDetails.hidden = false;
  calendarDetails.replaceChildren();

  const title = document.createElement("h3");
  title.textContent = event.title;

  const type = document.createElement("p");
  type.textContent = `Type: ${event.type}`;

  const time = document.createElement("p");
  time.textContent =
    `Start: ${event.start}\nEnd: ${event.end}`;

  const repeat = document.createElement("p");
  repeat.textContent = event.recurrence
    ? `Repeat: ${event.recurrence.frequency}`
    : "Does not repeat";

  calendarDetails.append(title, type, time, repeat);
}

document.querySelector("#calendar-prev")
  ?.addEventListener("click", () => {
    selectedWeekStart.setDate(
      selectedWeekStart.getDate() - 7
    );
    renderCalendar();
  });

document.querySelector("#calendar-next")
  ?.addEventListener("click", () => {
    selectedWeekStart.setDate(
      selectedWeekStart.getDate() + 7
    );
    renderCalendar();
  });

document.querySelector("#calendar-today")
  ?.addEventListener("click", () => {
    selectedWeekStart = getWeekStart();
    renderCalendar();
  });

subscribe(renderCalendar);
renderCalendar();


const plannerSection = document.querySelector(
  "#smart-planner-section"
);

const generatePlanButton = document.querySelector(
  "#generate-plan-button"
);

const savePlanButton = document.querySelector(
  "#save-plan-button"
);

const clearPlanButton = document.querySelector(
  "#clear-plan-button"
);

const plannerStatus = document.querySelector(
  "#planner-status"
);

const plannerSummary = document.querySelector(
  "#planner-summary"
);

const plannerBlockList = document.querySelector(
  "#planner-block-list"
);

const plannerUnscheduledList = document.querySelector(
  "#planner-unscheduled-list"
);

let proposedPlan = null;
let proposedPlanSource = null;

function plannerSource({ tasks, events, settings, scheduleBlocks }) {
  const { weatherCity, ...plannerSettings } = settings;
  return JSON.stringify({ tasks, events, settings: plannerSettings, scheduleBlocks });
}

function formatPlanTime(value) {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}

function renderPlannerResult(plan) {
  if (!plannerSummary || !plannerBlockList ||
      !plannerUnscheduledList) {
    return;
  }

  plannerSummary.textContent =
    `Scheduled: ${plan.scheduledMinutes} minutes | ` +
    `Blocks: ${plan.blocks.length} | ` +
    `Unscheduled tasks: ${plan.unscheduled.length}`;

  plannerBlockList.replaceChildren();
  plannerUnscheduledList.replaceChildren();

  if (plan.blocks.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No study blocks generated.";
    plannerBlockList.append(empty);
  }

  for (const block of plan.blocks) {
    const card = document.createElement("article");
    card.className = "task-card";

    const title = document.createElement("h4");
    title.textContent = block.title;

    const duration = document.createElement("p");
    duration.textContent =
      `${formatPlanTime(block.start)} — ` +
      `${formatPlanTime(block.end)} | ` +
      `${block.durationMinutes} minutes`;

    const lockLabel = document.createElement("label");
    const lockCheckbox = document.createElement("input");

    lockCheckbox.type = "checkbox";
    lockCheckbox.checked = block.locked === true;

    lockCheckbox.addEventListener("change", () => {
      block.locked = lockCheckbox.checked;
    });

    lockLabel.append(lockCheckbox, " Lock block");

    card.append(title, duration, lockLabel);
    plannerBlockList.append(card);
  }

  if (plan.unscheduled.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "All tasks scheduled.";
    plannerUnscheduledList.append(empty);
  }

  for (const item of plan.unscheduled) {
    const card = document.createElement("article");
    card.className = "task-card";

    const title = document.createElement("h4");
    title.textContent = item.title;

    const details = document.createElement("p");
    details.textContent =
      `${item.remainingMinutes} minutes remaining. ` +
      `${item.reason}`;

    card.append(title, details);
    plannerUnscheduledList.append(card);
  }
}

function resetPlannerPreview() {
  proposedPlan = null;
  proposedPlanSource = null;

  if (savePlanButton) {
    savePlanButton.disabled = true;
  }

  if (plannerSummary) {
    plannerSummary.textContent = "";
  }

  plannerBlockList?.replaceChildren();
  plannerUnscheduledList?.replaceChildren();
}

if (generatePlanButton) {
  generatePlanButton.addEventListener("click", () => {
    try {
      const source = getState();
      proposedPlan = generateStudyPlan(source);
      proposedPlanSource = plannerSource(source);

      renderPlannerResult(proposedPlan);

      if (savePlanButton) {
        savePlanButton.disabled =
          proposedPlan.blocks.length === 0;
      }

      if (plannerStatus) {
        plannerStatus.textContent =
          "Plan generated. Review before saving.";
      }
    } catch (error) {
      resetPlannerPreview();

      if (plannerStatus) {
        plannerStatus.textContent =
          `Unable to generate plan: ${error.message}`;
      }
    }
  });
}

if (savePlanButton) {
  savePlanButton.addEventListener("click", () => {
    if (!proposedPlan) return;

    const now = Date.now();
    const current = getState();

    if (plannerSource(current) !== proposedPlanSource) {
      resetPlannerPreview();
      plannerStatus.textContent = "Data changed. Generate a new plan.";
      return;
    }

    const preserved = current.scheduleBlocks.filter(block =>
      isProtectedBlock(block) ||
      new Date(block.start).getTime() < now
    );

    const newBlocks = proposedPlan.blocks.filter(block =>
      !preserved.some(existing =>
        existing.taskId === block.taskId &&
        existing.start === block.start &&
        existing.end === block.end
      )
    );

    const allBlocks = [...preserved, ...newBlocks];

    const hasConflict = newBlocks.some(block =>
      preserved.some(existing =>
        new Date(block.start) < new Date(existing.end) &&
        new Date(existing.start) < new Date(block.end)
      )
    );

    if (hasConflict) {
      if (plannerStatus) {
        plannerStatus.textContent =
          "Plan conflicts with protected blocks. Use Replan.";
      }
      return;
    }

    const saved = updateState(data => {
      data.scheduleBlocks = allBlocks;
    });

    if (plannerStatus) {
      plannerStatus.textContent = saved
        ? "Study plan saved successfully."
        : "Browser storage failed. Changes were not saved.";
    }

    if (saved) resetPlannerPreview();
  });
}

if (clearPlanButton) {
  clearPlanButton.addEventListener("click", () => {
    const current = getState();
    const now = Date.now();

    const removable = current.scheduleBlocks.filter(block =>
      !isProtectedBlock(block) &&
      new Date(block.start).getTime() >= now
    );

    if (removable.length === 0) {
      if (plannerStatus) {
        plannerStatus.textContent =
          "No removable future blocks.";
      }
      return;
    }

    const confirmed = window.confirm(
      `Remove ${removable.length} planned blocks?`
    );

    if (!confirmed) return;

    const saved = updateState(data => {
      data.scheduleBlocks = data.scheduleBlocks.filter(block =>
        isProtectedBlock(block) ||
        new Date(block.start).getTime() < now
      );
    });

    if (plannerStatus) {
      plannerStatus.textContent = saved
        ? "Future study blocks cleared."
        : "Browser storage failed. Changes were not saved.";
    }

    resetPlannerPreview();
  });
}

const savedBlockControls = document.querySelector(
  "#saved-block-controls"
);

function renderSavedBlockControls() {
  if (!savedBlockControls) return;

  savedBlockControls.replaceChildren();

  const blocks = [...getState().scheduleBlocks].sort(
    (a, b) => a.start.localeCompare(b.start)
  );

  if (blocks.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No saved study blocks.";
    savedBlockControls.append(empty);
    return;
  }

  for (const block of blocks) {
    const row = document.createElement("div");
    row.className = "saved-block-row";

    const label = document.createElement("label");
    const checkbox = document.createElement("input");

    checkbox.type = "checkbox";
    checkbox.checked = block.locked === true;
    checkbox.disabled = block.status === "completed";

    checkbox.addEventListener("change", () => {
      updateState(data => {
        const target = data.scheduleBlocks.find(
          item => item.id === block.id
        );

        if (target) {
          target.locked = checkbox.checked;
        }
      });
    });

    label.append(
      checkbox,
      ` ${block.title} — ${formatPlanTime(block.start)}`
    );

    row.append(label);
    savedBlockControls.append(row);
  }
}

subscribe(renderSavedBlockControls);
renderSavedBlockControls();

const replanButton = document.querySelector(
  "#replan-button"
);

const applyReplanButton = document.querySelector(
  "#apply-replan-button"
);

const cancelReplanButton = document.querySelector(
  "#cancel-replan-button"
);

const replanPreviewElement = document.querySelector(
  "#replan-preview"
);

let pendingReplan = null;
let replanSource = null;

function setReplanButtons(active) {
  if (applyReplanButton) {
    applyReplanButton.disabled = !active;
  }

  if (cancelReplanButton) {
    cancelReplanButton.disabled = !active;
  }
}

function addPreviewSection(title, blocks) {
  if (!replanPreviewElement) return;

  const section = document.createElement("section");

  const heading = document.createElement("h4");
  heading.textContent = `${title} (${blocks.length})`;
  section.append(heading);

  if (blocks.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "None";
    section.append(empty);
  }

  for (const block of blocks) {
    const item = document.createElement("p");
    item.className = "replan-item";

    item.textContent =
      `${block.title}: ` +
      `${formatPlanTime(block.start)} — ` +
      `${formatPlanTime(block.end)}`;

    section.append(item);
  }

  replanPreviewElement.append(section);
}

function showReplanPreview(preview) {
  if (!replanPreviewElement) return;

  replanPreviewElement.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "Replanning Preview";
  replanPreviewElement.append(heading);

  addPreviewSection("Preserved Blocks", preview.preserved);
  addPreviewSection("New Blocks", preview.added);
  addPreviewSection("Removed Blocks", preview.removed);

  const warning = document.createElement("p");
  warning.textContent =
    `${preview.unscheduled.length} tasks ` +
    "have unscheduled work.";

  replanPreviewElement.append(warning);
}

if (replanButton) {
  replanButton.addEventListener("click", () => {
    try {
      const source = getState();

      pendingReplan = buildReplanPreview(source);
      replanSource = JSON.stringify(source);

      showReplanPreview(pendingReplan);
      setReplanButtons(true);

      if (plannerStatus) {
        plannerStatus.textContent =
          "Review the changes before applying them.";
      }
    } catch (error) {
      pendingReplan = null;
      replanSource = null;
      setReplanButtons(false);

      if (plannerStatus) {
        plannerStatus.textContent =
          `Unable to replan: ${error.message}`;
      }
    }
  });
}

if (applyReplanButton) {
  applyReplanButton.addEventListener("click", () => {
    if (!pendingReplan) return;

    if (JSON.stringify(getState()) !== replanSource) {
      if (plannerStatus) {
        plannerStatus.textContent =
          "Data changed. Generate a new preview.";
      }

      pendingReplan = null;
      replanSource = null;
      setReplanButtons(false);
      replanPreviewElement?.replaceChildren();
      return;
    }

    const saved = updateState(data => {
      data.scheduleBlocks = pendingReplan.blocks;
    });

    if (plannerStatus) {
      plannerStatus.textContent = saved
        ? "Schedule updated successfully."
        : "Browser storage failed. Changes were not saved.";
    }

    if (!saved) return;
    resetPlannerPreview();

    pendingReplan = null;
    replanSource = null;
    setReplanButtons(false);
    replanPreviewElement?.replaceChildren();
  });
}

if (cancelReplanButton) {
  cancelReplanButton.addEventListener("click", () => {
    pendingReplan = null;
    replanSource = null;

    setReplanButtons(false);
    replanPreviewElement?.replaceChildren();

    if (plannerStatus) {
      plannerStatus.textContent =
        "Replanning cancelled. Schedule unchanged.";
    }
  });
}


const weatherForm = document.querySelector("#weather-form");
const weatherCityInput = document.querySelector("#weather-city-input");
const weatherCityButton = document.querySelector("#weather-city-button");
const weatherCityCancel = document.querySelector("#weather-city-cancel");
const weatherCityLabel = document.querySelector("#weather-city-label");
const weatherStatus = document.querySelector("#weather-status");
const weatherTodayIcon = document.querySelector("#weather-today-icon");
const weatherTodayTemp = document.querySelector("#weather-today-temp");
const weatherTodayDescription = document.querySelector(
  "#weather-today-description"
);

let weatherRequestId = 0;

function getWeatherForDate(date) {
  const dateString = localDateOnly(date);

  return weatherForecast.find(
    item => item.date === dateString
  );
}

function getWeatherIcon(code) {
  if (code === 0) return "☀️";
  if ([1, 2].includes(code)) return "🌤️";
  if (code === 3) return "☁️";
  if ([45, 48].includes(code)) return "🌫️";

  if (
    [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]
      .includes(code)
  ) {
    return "🌧️";
  }

  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return "❄️";
  }

  if ([95, 96, 99].includes(code)) {
    return "⛈️";
  }

  return "🌤️";
}

function renderTodayWeather() {
  const today = getWeatherForDate(new Date());

  weatherCityLabel.textContent =
    getState().settings.weatherCity || "Almaty";

  if (!today) {
    weatherTodayIcon.textContent = "";
    weatherTodayTemp.textContent = "--°";
    weatherTodayDescription.textContent = "Forecast unavailable";
    return;
  }

  weatherTodayIcon.textContent = getWeatherIcon(today.code);

  weatherTodayTemp.textContent =
    `${Math.round(today.maxTemperature)}° / ` +
    `${Math.round(today.minTemperature)}°`;

  weatherTodayDescription.textContent = today.description;
}

function setWeatherEditorOpen(open) {
  weatherForm.hidden = !open;
  weatherCityButton.setAttribute(
    "aria-expanded",
    String(open)
  );

  if (open) {
    weatherCityInput.value =
      getState().settings.weatherCity || "Almaty";

    weatherCityInput.focus();
  }
}

async function loadWeather(city, { persist = false } = {}) {
  const requestId = ++weatherRequestId;

  weatherStatus.textContent = "Loading weather...";

  try {
    const result = await fetchWeather(city);

    if (requestId !== weatherRequestId) return false;

    if (persist && !updateState(data => {
      data.settings.weatherCity = city;
    })) {
      weatherStatus.textContent = "Browser storage failed. The city was not changed.";
      return false;
    }

    weatherForecast = result.forecast;

    weatherStatus.textContent =
      `Weather loaded for ${result.city}, ${result.country}.`;

    renderTodayWeather();
    renderCalendar();

    return true;
  } catch (error) {
    if (requestId !== weatherRequestId) return false;

    weatherStatus.textContent = error.message;
    return false;
  }
}

weatherCityButton.addEventListener("click", () => {
  setWeatherEditorOpen(weatherForm.hidden);
});

weatherCityCancel.addEventListener("click", () => {
  setWeatherEditorOpen(false);
});

weatherForm.addEventListener("submit", async event => {
  event.preventDefault();

  const city = weatherCityInput.value.trim();

  if (!city) return;

  const success = await loadWeather(city, { persist: true });

  if (success) {
    setWeatherEditorOpen(false);
  }
});

const savedWeatherCity =
  getState().settings.weatherCity || "Almaty";

weatherCityLabel.textContent = savedWeatherCity;
loadWeather(savedWeatherCity);



const exportDataButton = document.querySelector(
  "#export-data-button"
);

const importDataFile = document.querySelector(
  "#import-data-file"
);

const backupStatus = document.querySelector(
  "#backup-status"
);

exportDataButton.addEventListener("click", () => {
  exportData();
  backupStatus.textContent = "Backup downloaded.";
});

importDataFile.addEventListener("change", async event => {
  const file = event.target.files[0];

  const result = await importData(file);

  backupStatus.textContent = result.message;

  if (result.ok) {
    window.location.reload();
  }

  importDataFile.value = "";
});

const settingsForm = document.querySelector("#settings-form");
const settingsStatus = document.querySelector("#settings-status");

const settingsFields = {
  workingStart: document.querySelector("#working-start"),
  workingEnd: document.querySelector("#working-end"),
  preferredStart: document.querySelector("#preferred-start"),
  preferredEnd: document.querySelector("#preferred-end"),
  studyBlockMinutes: document.querySelector("#study-block"),
  breakMinutes: document.querySelector("#break-minutes"),
  dailyBufferMinutes: document.querySelector("#daily-buffer")
};

const defaultSettings = {
  workingStart: "07:00",
  workingEnd: "22:00",
  preferredStart: "09:00",
  preferredEnd: "18:00",
  studyBlockMinutes: 60,
  breakMinutes: 10,
  dailyBufferMinutes: 30,
  weatherCity: "Almaty"
};

function renderSettings() {
  const settings = getState().settings;

  for (const [key, field] of Object.entries(settingsFields)) {
    const value = settings[key] ?? defaultSettings[key];

    if (value !== undefined && value !== null) {
      field.value = String(value);
    }
  }
}

subscribe(renderSettings);

function validateSettings(settings) {
  if (settings.workingStart >= settings.workingEnd) {
    return "Working start must be before working end.";
  }

  if (settings.preferredStart >= settings.preferredEnd) {
    return "Preferred start must be before preferred end.";
  }

  if (
    settings.preferredStart < settings.workingStart ||
    settings.preferredEnd > settings.workingEnd
  ) {
    return "Preferred hours must be within working hours.";
  }

  if (
    !Number.isInteger(settings.studyBlockMinutes) ||
    settings.studyBlockMinutes < 1 ||
    !Number.isInteger(settings.breakMinutes) ||
    settings.breakMinutes < 0 ||
    !Number.isInteger(settings.dailyBufferMinutes) ||
    settings.dailyBufferMinutes < 0
  ) {
    return "Please enter valid durations.";
  }

  return null;
}

settingsForm.addEventListener("submit", event => {
  event.preventDefault();

  const settings = {};

  for (const [key, field] of Object.entries(settingsFields)) {
    settings[key] = field.value;
  }

  settings.studyBlockMinutes = Number(settings.studyBlockMinutes);
  settings.breakMinutes = Number(settings.breakMinutes);
  settings.dailyBufferMinutes = Number(settings.dailyBufferMinutes);

  const error = validateSettings(settings);

  if (error) {
    settingsStatus.textContent = error;
    return;
  }

  const saved = updateState(data => {
    data.settings = {
      ...data.settings,
      ...settings
    };
  });

  settingsStatus.textContent = saved
    ? "Settings saved successfully."
    : "Browser storage failed. Settings were not saved.";
});

document.querySelector("#reset-settings")
  .addEventListener("click", async () => {
    const saved = updateState(data => {
      data.settings = {
        ...data.settings,
        ...defaultSettings
      };
    });

    if (!saved) {
      settingsStatus.textContent = "Browser storage failed. Settings were not reset.";
      return;
    }

    weatherForecast = [];
    renderTodayWeather();
    renderCalendar();

    await loadWeather(defaultSettings.weatherCity);

    settingsStatus.textContent = "Settings restored to default.";
  });

renderSettings();


const googleConnectButton = document.querySelector("#google-connect");
const googleDisconnectButton = document.querySelector("#google-disconnect");
const googleAuthStatus = document.querySelector("#google-auth-status");

function renderGoogleAuthStatus() {
  const connected = isGoogleConnected();

  googleConnectButton.hidden = connected;
  googleDisconnectButton.hidden = !connected;

  googleAuthStatus.textContent = connected
    ? "Google Calendar connected"
    : "Connect your Google account to access your calendar";
}

async function waitForGoogleIdentity() {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (window.google?.accounts?.oauth2) {
      return;
    }

    await new Promise(resolve => setTimeout(resolve, 100));
  }

  throw new Error("Google Identity Services could not be loaded.");
}

async function setupGoogleAuth() {
  try {
    await waitForGoogleIdentity();
    initializeGoogleAuth();

    googleConnectButton.disabled = false;
    renderGoogleAuthStatus();
  } catch (error) {
    googleAuthStatus.textContent = error.message;
    googleConnectButton.disabled = true;
  }
}

googleConnectButton.addEventListener("click", async () => {
  googleConnectButton.disabled = true;
  googleAuthStatus.textContent = "Connecting to Google...";

  try {
    await connectGoogleCalendar();
    previousGoogleConnection = isGoogleConnected();
    renderGoogleAuthStatus();
  } catch (error) {
    googleAuthStatus.textContent = error.message;
  } finally {
    googleConnectButton.disabled = false;
  }
});

googleDisconnectButton.addEventListener("click", () => {
  disconnectGoogleCalendar();
  previousGoogleConnection = false;
  renderGoogleAuthStatus();

  document.dispatchEvent(
    new Event("semester-google-disconnected")
  );
});

document.addEventListener("semester-google-expired", () => {
  previousGoogleConnection = isGoogleConnected();
  renderGoogleAuthStatus();
  googleAuthStatus.textContent = previousGoogleConnection
    ? "Google write access expired. Authorize export again."
    : "Google session expired. Please reconnect.";
});

setupGoogleAuth();
setupGoogleCalendarImport();
setupGoogleCalendarExport();
setupCalendarFiles();


const clearCalendarButton = document.querySelector(
  "#calendar-clear-all"
);

const clearCalendarStatus = document.querySelector(
  "#calendar-clear-status"
);

function updateClearCalendarButton() {
  const state = getState();

  const total =
    state.events.length +
    state.scheduleBlocks.length;

  clearCalendarButton.disabled = total === 0;
}

subscribe(updateClearCalendarButton);
updateClearCalendarButton();

clearCalendarButton.addEventListener("click", () => {
  const state = getState();

  const eventCount = state.events.length;
  const blockCount = state.scheduleBlocks.length;

  if (eventCount === 0 && blockCount === 0) {
    clearCalendarStatus.textContent =
      "Calendar is already empty.";
    return;
  }

  const confirmed = window.confirm(
    `Clear the entire calendar?\n\n` +
    `Events: ${eventCount}\n` +
    `Study blocks: ${blockCount}\n\n` +
    `Tasks, settings and Google Calendar will not be affected.\n` +
    `This action cannot be undone.`
  );

  if (!confirmed) return;

  const confirmation = window.prompt(
    "Type DELETE to confirm calendar clearing:"
  );

  if (confirmation !== "DELETE") {
    clearCalendarStatus.textContent =
      "Calendar clearing cancelled.";
    return;
  }

  const saved = updateState(data => {
    data.events = [];
    data.scheduleBlocks = [];
  });
  if (!saved) {
    clearCalendarStatus.textContent = "Browser storage failed. The calendar was not cleared.";
    return;
  }

  resetEventEditor();
  resetPlannerPreview();

  pendingReplan = null;
  replanSource = null;

  setReplanButtons(false);
  replanPreviewElement.replaceChildren();

  calendarDetails.hidden = true;
  calendarDetails.replaceChildren();

  clearCalendarStatus.textContent =
    `Calendar cleared. Removed ${eventCount} events and ${blockCount} study blocks.`;
});


let previousGoogleConnection = isGoogleConnected();

setInterval(() => {
  const connected = isGoogleConnected();

  if (previousGoogleConnection && !connected) {
    renderGoogleAuthStatus();

    disconnectGoogleCalendar({ revoke: false });
    googleAuthStatus.textContent =
      "Google session expired. Please reconnect.";

    document.dispatchEvent(
      new Event("semester-google-disconnected")
    );
  }

  previousGoogleConnection = connected;
}, 1000);
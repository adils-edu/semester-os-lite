import { generateStudyPlan } from "./js/planner.js";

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
  deleteOccurrence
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


// =====================================================
// ELEMENTS
// =====================================================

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

  resetTaskEditor();

  statusMessage.textContent = result.saved
    ? isEditing
      ? "Task updated successfully!"
      : "Task added successfully!"
    : "Task changed, but browser storage failed.";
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
        : "Task deleted, but browser storage failed."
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
        : "Progress changed, but browser storage failed."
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

// =====================================================
// EVENT LIST
// =====================================================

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

// =====================================================
// EVENT FORM RESET
// =====================================================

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

// =====================================================
// EVENT SUBMIT - RECURRENCE FIX
// =====================================================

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

  // IMPORTANT:
  // Keep recurrence when passing validated data.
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

    // IMPORTANT:
    // Use eventData here too, not validation.data.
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

  resetEventEditor();

  statusMessage.textContent = result.saved
    ? isEditing
      ? "Event updated successfully!"
      : "Event added successfully!"
    : "Event changed, but browser storage failed.";
});

// =====================================================
// EVENT EDIT / DELETE
// =====================================================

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

    // Restore the saved recurrence settings.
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
        : "Event deleted, but browser storage failed."
      : result.message;
  }
});

// =====================================================
// UPCOMING RECURRING EVENTS
// =====================================================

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
      "Edit Occurrence (coming soon)",
      "edit-occurrence"
    );

    // Editing a single occurrence is not implemented yet.
    editButton.disabled = true;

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

// =====================================================
// OCCURRENCE ACTIONS
// =====================================================

function askOccurrenceScope() {
  return new Promise(resolve => {
    if (!occurrenceDialog) {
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
          : "Event changed, but browser storage failed."
        : result.message;

      return;
    }
  });
}



// Calendar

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
  const days = getWeekDays(selectedWeekStart);

  
const state = getState();

const studyBlocks = state.scheduleBlocks.map(block => {
  const startDate = new Date(block.start);
  const endDate = new Date(block.end);

  const toLocal = date => {
    const pad = n => String(n).padStart(2, "0");

    return (
      `${date.getFullYear()}-` +
      `${pad(date.getMonth() + 1)}-` +
      `${pad(date.getDate())}T` +
      `${pad(date.getHours())}:` +
      `${pad(date.getMinutes())}`
    );
  };

  return {
    ...block,
    type: "study",
    start: toLocal(startDate),
    end: toLocal(endDate),
    recurrence: null
  };
});

const events = getWeekEvents(
  [...state.events, ...studyBlocks],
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

    cell.textContent = day.toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short"
    });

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

    // Allocate overlapping events to separate columns.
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
  .addEventListener("click", () => {
    selectedWeekStart.setDate(
      selectedWeekStart.getDate() - 7
    );
    renderCalendar();
  });

document.querySelector("#calendar-next")
  .addEventListener("click", () => {
    selectedWeekStart.setDate(
      selectedWeekStart.getDate() + 7
    );
    renderCalendar();
  });

document.querySelector("#calendar-today")
  .addEventListener("click", () => {
    selectedWeekStart = getWeekStart();
    renderCalendar();
  });

subscribe(renderCalendar);
renderCalendar();



// Smart Planner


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

const plannerBlockList = document.querySelector(
  "#planner-block-list"
);

const plannerUnscheduledList = document.querySelector(
  "#planner-unscheduled-list"
);

let proposedPlan = null;

function formatPlanTime(value) {
  return new Date(value).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function renderPlannerResult(plan) {
  plannerBlockList.replaceChildren();
  plannerUnscheduledList.replaceChildren();

  for (const block of plan.blocks) {
    const card = document.createElement("article");
    card.className = "planner-block";

    const title = document.createElement("strong");
    title.textContent = block.title;

    const time = document.createElement("p");
    time.textContent =
      `${formatPlanTime(block.start)} — ` +
      `${formatPlanTime(block.end)}`;

    const duration = document.createElement("p");
    duration.textContent =
      `Duration: ${block.durationMinutes} minutes`;

    card.append(title, time, duration);
    plannerBlockList.append(card);
  }

  for (const task of plan.unscheduled) {
    const card = document.createElement("article");
    card.className = "planner-unscheduled";

    const title = document.createElement("strong");
    title.textContent = task.title;

    const details = document.createElement("p");
    details.textContent =
      `${task.remainingMinutes} minutes remaining. ` +
      task.reason;

    card.append(title, details);
    plannerUnscheduledList.append(card);
  }
}

generatePlanButton.addEventListener("click", () => {
  proposedPlan = generateStudyPlan(getState());

  renderPlannerResult(proposedPlan);

  savePlanButton.disabled =
    proposedPlan.blocks.length === 0;

  plannerStatus.textContent =
    `Scheduled ${proposedPlan.scheduledMinutes} minutes ` +
    `in ${proposedPlan.blocks.length} blocks.`;
});

savePlanButton.addEventListener("click", () => {
  if (!proposedPlan) return;

  const result = updateState(data => {
    data.scheduleBlocks = [...proposedPlan.blocks];
  });

  plannerStatus.textContent = result
    ? "Plan saved successfully."
    : "Unable to save plan.";

  if (result) {
    proposedPlan = null;
    savePlanButton.disabled = true;
  }
});

clearPlanButton.addEventListener("click", () => {
  const confirmed = window.confirm(
    "Clear all saved study blocks?"
  );

  if (!confirmed) return;

  const result = updateState(data => {
    data.scheduleBlocks = [];
  });

  proposedPlan = null;
  savePlanButton.disabled = true;

  plannerBlockList.replaceChildren();
  plannerUnscheduledList.replaceChildren();

  plannerStatus.textContent = result
    ? "Saved plan cleared."
    : "Unable to clear saved plan.";
});

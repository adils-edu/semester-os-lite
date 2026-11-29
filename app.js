

import {
  getState,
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
  deleteEvent
} from "./js/events.js";


import {
  createRecurrenceRule,
  expandRecurringEvent
} from "./js/recurrence.js";



const statusMessage = document.querySelector("#status-message");
const dataSummary = document.querySelector("#data-summary");


const taskForm = document.querySelector("#task-test-form");


const taskList = document.querySelector("#task-list");

const taskSubmitButton = document.querySelector(
  "#task-submit-button"
);

const cancelEditButton = document.querySelector(
  "#cancel-edit-button"
);

let editingTaskId = null;


const eventForm = document.querySelector("#event-test-form");


const eventList = document.querySelector("#event-list");

const eventSubmitButton = document.querySelector(
  "#event-submit-button"
);

const cancelEventEditButton = document.querySelector(
  "#cancel-event-edit-button"
);

let editingEventId = null;



function renderSummary() {
  const data = getState();

  dataSummary.textContent =
    `Events: ${data.events.length} | ` +
    `Tasks: ${data.tasks.length}`;
}

subscribe(renderSummary);

renderSummary();


function createActionButton(text, action) {
  const button = document.createElement("button");

  button.type = "button";
  button.textContent = text;
  button.dataset.action = action;

  return button;
}


function renderTasks() {
  const tasks = [...getState().tasks];

  taskList.replaceChildren();

  if (tasks.length === 0) {
    const message = document.createElement("p");
    message.textContent = "No tasks yet.";

    taskList.append(message);
    return;
  }

  tasks.sort((a, b) => {
    return (
      a.priority - b.priority ||
      a.deadline.localeCompare(b.deadline)
    );
  });

  tasks.forEach((task) => {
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
      `${task.completedMinutes} / ` +
      `${task.estimatedMinutes} minutes | ` +
      `Remaining: ${remaining} | ` +
      `Status: ${task.status}`;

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
    const deleteButton = createActionButton(
      "Delete",
      "delete"
    );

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
  });
}


subscribe(renderTasks);

renderTasks();


function showErrors(form, errors) {
  const errorElements = form.querySelectorAll(
    "[data-error-for]"
  );

  errorElements.forEach((element) => {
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


function resetTaskEditor() {
  editingTaskId = null;

  taskForm.reset();

  showErrors(taskForm, {});

  taskSubmitButton.textContent = "Add Task";
  cancelEditButton.hidden = true;
}


taskForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(taskForm);
  const input = Object.fromEntries(formData.entries());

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



eventForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(eventForm);
  const input = Object.fromEntries(formData.entries());

  const validation = validateEventInput(input);

  showErrors(eventForm, validation.errors);

  if (!validation.isValid) {
    statusMessage.textContent =
      "Please correct the event form errors.";
    return;
  }

  const isEditing = editingEventId !== null;

  let result = isEditing
    ? editEvent(editingEventId, validation.data)
    : addEvent(validation.data);

  if (result.code === "conflict") {
    const conflictNames = result.conflicts
      .slice(0, 3)
      .map((item) => item.title)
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
      ? editEvent(editingEventId, validation.data, {
          allowOverlap: true
        })
      : addEvent(validation.data, {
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


taskList.addEventListener("click", (event) => {
  const button = event.target.closest(
    "button[data-action]"
  );

  if (!button) {
    return;
  }

  const card = button.closest("[data-task-id]");

  if (!card) {
    return;
  }

  const taskId = card.dataset.taskId;
  const action = button.dataset.action;

  const task = getState().tasks.find(
    (item) => item.id === taskId
  );

  if (!task) {
    statusMessage.textContent = "Task not found.";
    return;
  }

  // Edit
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

    statusMessage.textContent =
      `Editing: ${task.title}`;

    return;
  }

  // Delete
  if (action === "delete") {
    const confirmed = window.confirm(
      `Delete task "${task.title}"?`
    );

    if (!confirmed) {
      return;
    }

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

  // Progress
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


const eventTypeSelect =
  eventForm.elements.namedItem("type");

const eventPrioritySelect =
  eventForm.elements.namedItem("priority");

const eventPriorityField =
  eventPrioritySelect.closest(".form-field");

function syncEventPriority() {
  const isFlexible = eventTypeSelect.value === "flexible";

  eventPriorityField.hidden = !isFlexible;
  eventPrioritySelect.disabled = !isFlexible;

  if (!isFlexible) {
    eventPrioritySelect.value = "";
    eventPrioritySelect.setAttribute(
      "aria-invalid",
      "false"
    );

    const errorElement = eventForm.querySelector(
      '[data-error-for="priority"]'
    );

    errorElement.textContent = "";
  }
}

eventTypeSelect.addEventListener(
  "change",
  syncEventPriority
);

syncEventPriority();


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

  events.forEach((event) => {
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

    const actions = document.createElement("div");
    actions.className = "event-actions";

    const editButton = createActionButton(
      "Edit",
      "edit"
    );

    const deleteButton = createActionButton(
      "Delete",
      "delete"
    );

    actions.append(editButton, deleteButton);

    card.append(title, type, time);

    const hasConflict = events.some((other) => {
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

    card.append(actions);
    eventList.append(card);
  });
}


subscribe(renderEvents);

renderEvents();


function resetEventEditor() {
  editingEventId = null;

  eventForm.reset();

  showErrors(eventForm, {});

  eventSubmitButton.textContent = "Add Event";
  cancelEventEditButton.hidden = true;

  syncEventPriority();
}


cancelEventEditButton.addEventListener("click", () => {
  resetEventEditor();

  statusMessage.textContent = "Event editing cancelled.";
});


eventList.addEventListener("click", (event) => {
  const button = event.target.closest(
    "button[data-action]"
  );

  if (!button) {
    return;
  }

  const card = button.closest("[data-event-id]");

  if (!card) {
    return;
  }

  const eventId = card.dataset.eventId;
  const action = button.dataset.action;

  const currentEvent = getState().events.find(
    (item) => item.id === eventId
  );

  if (!currentEvent) {
    statusMessage.textContent = "Event not found.";
    return;
  }

  // Edit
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

  // Delete
  if (action === "delete") {
    const confirmed = window.confirm(
      `Delete event "${currentEvent.title}"?`
    );

    if (!confirmed) {
      return;
    }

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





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

  const result = validateEventInput(input);

  showErrors(eventForm, result.errors);

  if (result.isValid) {
    statusMessage.textContent =
      "Event data is valid! Not saved yet.";

    console.log("Validated event:", result.data);
  } else {
    statusMessage.textContent =
      "Please correct the event form errors.";
  }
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

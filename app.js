

import {
  getState,
  subscribe
} from "./js/state.js";

import {
  validateTaskInput,
  validateEventInput
} from "./js/validation.js";



const statusMessage = document.querySelector("#status-message");
const dataSummary = document.querySelector("#data-summary");


const taskForm = document.querySelector("#task-test-form");

const eventForm = document.querySelector("#event-test-form");


function renderSummary() {
  const data = getState();

  dataSummary.textContent =
    `Events: ${data.events.length} | ` +
    `Tasks: ${data.tasks.length}`;
}

subscribe(renderSummary);

renderSummary();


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


taskForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(taskForm);

  const input = Object.fromEntries(formData.entries());

  const result = validateTaskInput(input);

  showErrors(taskForm, result.errors);

  if (result.isValid) {
    statusMessage.textContent =
      "Task data is valid! Not saved yet.";

    console.log("Validated task:", result.data);
  } else {
    statusMessage.textContent =
      "Please correct the task form errors.";
  }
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

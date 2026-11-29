/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/

const MAX_TITLE_LENGTH = 120;

function validateTitle(title) {
  const value = String(title ?? "").trim();

  if (value.length === 0) {
    return "Title is required.";
  }

  if (value.length > MAX_TITLE_LENGTH) {
    return "Title must be 120 characters or fewer.";
  }

  return null;
}


function isValidPriority(priority) {
  const allowedPriorities = [1, 2, 3, 4];

  return allowedPriorities.includes(Number(priority));
}


function parseLocalDateTime(value) {
  if (typeof value !== "string") {
    return null;
  }

  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
  );

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  const date = new Date(
    year,
    month - 1,
    day,
    hour,
    minute
  );

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null;
  }

  return date;
}



export function validateTaskInput(input) {
  const errors = {};

  const title = String(input.title ?? "").trim();
  const priority = input.priority ?? "";
  const deadline = String(input.deadline ?? "").trim();
  const estimatedMinutes = Number(input.estimatedMinutes);

  const titleError = validateTitle(title);

  if (titleError) {
    errors.title = titleError;
  }

  if (!isValidPriority(priority)) {
    errors.priority = "Select a valid priority.";
  }

  if (!parseLocalDateTime(deadline)) {
    errors.deadline = "Enter a valid deadline.";
  }

  if (
    !Number.isSafeInteger(estimatedMinutes) ||
    estimatedMinutes <= 0
  ) {
    errors.estimatedMinutes =
      "Duration must be a positive whole number.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      priority: Number(priority),
      deadline,
      estimatedMinutes
    }
  };
}


export function validateEventInput(input) {
  const errors = {};

  const title = String(input.title ?? "").trim();
  const type = String(input.type ?? "");
  const start = String(input.start ?? "").trim();
  const end = String(input.end ?? "").trim();
  const priority = input.priority ?? "";

  const titleError = validateTitle(title);

  if (titleError) {
    errors.title = titleError;
  }

  if (!["fixed", "flexible"].includes(type)) {
    errors.type = "Select a valid event type.";
  }

  const startDate = parseLocalDateTime(start);
  const endDate = parseLocalDateTime(end);

  if (!startDate) {
    errors.start = "Enter a valid start date and time.";
  }

  if (!endDate) {
    errors.end = "Enter a valid end date and time.";
  }

  if (startDate && endDate && endDate <= startDate) {
    errors.end = "End must be after start.";
  }

  if (type === "flexible" && !isValidPriority(priority)) {
    errors.priority =
      "Priority is required for flexible events.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      type,
      start,
      end,
      priority: type === "flexible"
        ? Number(priority)
        : null
    }
  };
}
    

import { createEvent } from "./data.js";

import {
  getState,
  updateState
} from "./state.js";

import {
  validateEventInput
} from "./validation.js";


function findConflicts(candidate, excludedId = null) {
  return getState().events.filter((event) => {
    if (event.id === excludedId) {
      return false;
    }

    return (
      candidate.start < event.end &&
      event.start < candidate.end
    );
  });
}


function findDuplicate(candidate, excludedId = null) {
  return getState().events.find((event) => {
    if (event.id === excludedId) {
      return false;
    }

    return (
      event.title.trim().toLowerCase() ===
        candidate.title.trim().toLowerCase() &&
      event.start === candidate.start &&
      event.end === candidate.end
    );
  });
}


function checkEventBeforeSave(
  candidate,
  excludedId = null,
  allowOverlap = false
) {
  const duplicate = findDuplicate(candidate, excludedId);

  if (duplicate) {
    return {
      ok: false,
      code: "duplicate",
      message: "An identical event already exists."
    };
  }

  const conflicts = findConflicts(candidate, excludedId);

  if (conflicts.length > 0 && !allowOverlap) {
    return {
      ok: false,
      code: "conflict",
      message: "Event overlaps with existing events.",
      conflicts
    };
  }

  return null;
}


export function addEvent(
  input,
  { allowOverlap = false } = {}
) {
  const validation = validateEventInput(input);

  if (!validation.isValid) {
    return {
      ok: false,
      errors: validation.errors
    };
  }

  const issue = checkEventBeforeSave(
    validation.data,
    null,
    allowOverlap
  );

  if (issue) {
    return issue;
  }

  const event = createEvent(validation.data);

  const saved = updateState((data) => {
    data.events.push(event);
  });

  return {
    ok: true,
    saved,
    event
  };
}


export function editEvent(
  eventId,
  input,
  { allowOverlap = false } = {}
) {
  const validation = validateEventInput(input);

  if (!validation.isValid) {
    return {
      ok: false,
      errors: validation.errors
    };
  }

  const existingEvent = getState().events.find(
    (event) => event.id === eventId
  );

  if (!existingEvent) {
    return {
      ok: false,
      message: "Event not found."
    };
  }

  const issue = checkEventBeforeSave(
    validation.data,
    eventId,
    allowOverlap
  );

  if (issue) {
    return issue;
  }

  const saved = updateState((data) => {
    const event = data.events.find(
      (item) => item.id === eventId
    );

    Object.assign(event, {
      title: validation.data.title,
      type: validation.data.type,
      start: validation.data.start,
      end: validation.data.end,
      priority: validation.data.priority,
      updatedAt: new Date().toISOString()
    });
  });

  return {
    ok: true,
    saved
  };
}


export function deleteEvent(eventId) {
  const exists = getState().events.some(
    (event) => event.id === eventId
  );

  if (!exists) {
    return {
      ok: false,
      message: "Event not found."
    };
  }

  const saved = updateState((data) => {
    data.events = data.events.filter(
      (event) => event.id !== eventId
    );
  });

  return {
    ok: true,
    saved
  };
}



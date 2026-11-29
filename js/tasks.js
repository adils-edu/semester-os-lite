/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/
// id 240116068, 240116058
// Nuraiym Mukhambetova, Adil Seisagatov
//tasks data adding

import { createTask } from "./data.js";

import {
  getState,
  updateState
} from "./state.js";

import {
  validateTaskInput
} from "./validation.js";


export function addTask(input) {
  const validation = validateTaskInput(input);

  if (!validation.isValid) {
    return {
      ok: false,
      errors: validation.errors
    };
  }

  const task = createTask(validation.data);

  const saved = updateState((data) => {
    data.tasks.push(task);
  });

  return {
    ok: true,
    saved,
    task
  };
}


export function editTask(taskId, input) {
  const validation = validateTaskInput(input);

  if (!validation.isValid) {
    return {
      ok: false,
      errors: validation.errors
    };
  }

  const existingTask = getState().tasks.find(
    (task) => task.id === taskId
  );

  if (!existingTask) {
    return {
      ok: false,
      message: "Task not found."
    };
  }

  if (
    validation.data.estimatedMinutes <
    existingTask.completedMinutes
  ) {
    return {
      ok: false,
      errors: {
        estimatedMinutes:
          "Duration cannot be shorter than completed time."
      }
    };
  }

  const saved = updateState((data) => {
    const task = data.tasks.find(
      (item) => item.id === taskId
    );

    Object.assign(task, validation.data);

    if (task.completedMinutes === task.estimatedMinutes) {
      task.status = "done";
    } else if (task.completedMinutes > 0) {
      task.status = "in_progress";
    } else {
      task.status = "todo";
    }

    task.updatedAt = new Date().toISOString();
  });

  return {
    ok: true,
    saved
  };
}


export function deleteTask(taskId) {
  const exists = getState().tasks.some(
    (task) => task.id === taskId
  );

  if (!exists) {
    return {
      ok: false,
      message: "Task not found."
    };
  }

  const saved = updateState((data) => {
    data.tasks = data.tasks.filter(
      (task) => task.id !== taskId
    );

    data.scheduleBlocks = data.scheduleBlocks.filter(
      (block) => block.taskId !== taskId
    );
  });

  return {
    ok: true,
    saved
  };
}



export function addTaskProgress(taskId, minutes) {
  const minutesToAdd = Number(minutes);

  if (
    !Number.isSafeInteger(minutesToAdd) ||
    minutesToAdd <= 0
  ) {
    return {
      ok: false,
      message: "Enter a positive whole number of minutes."
    };
  }

  const task = getState().tasks.find(
    (item) => item.id === taskId
  );

  if (!task) {
    return {
      ok: false,
      message: "Task not found."
    };
  }

  const remainingMinutes =
    task.estimatedMinutes - task.completedMinutes;

  if (minutesToAdd > remainingMinutes) {
    return {
      ok: false,
      message: `Only ${remainingMinutes} minutes remain.`
    };
  }

  const saved = updateState((data) => {
    const currentTask = data.tasks.find(
      (item) => item.id === taskId
    );

    currentTask.completedMinutes += minutesToAdd;

    if (
      currentTask.completedMinutes ===
      currentTask.estimatedMinutes
    ) {
      currentTask.status = "done";
    } else {
      currentTask.status = "in_progress";
    }

    currentTask.updatedAt = new Date().toISOString();
  });

  return {
    ok: true,
    saved
  };
}


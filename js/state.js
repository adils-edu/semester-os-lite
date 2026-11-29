/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/
/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/
// id

import { createInitialData } from "./data.js";

import {
  loadData,
  saveData
} from "./storage.js";

let state = loadData();

const subscribers = new Set();


export function getState() {
  return structuredClone(state);
}


function commit(nextState) {
  if (!saveData(nextState)) return false;
  state = nextState;

  subscribers.forEach((callback) => {
    callback(getState());
  });

  return true;
}


export function updateState(changeFunction) {
  const nextState = getState();

  changeFunction(nextState);

  return commit(nextState);
};

export function subscribe(callback) {
  subscribers.add(callback);

  return () => {
    subscribers.delete(callback);
  };
}

export function resetState() {
  return commit(createInitialData());
}



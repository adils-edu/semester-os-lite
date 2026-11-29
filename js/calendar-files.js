/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/

import { getState, updateState } from "./state.js";
import { createEvent } from "./data.js";
import { validateEventInput } from "./validation.js";
import { expandRecurringEvent } from "./recurrence.js";

import {
  calendarRows,
  createIcs,
  readIcs,
  createCsv,
  readCsv
} from "./calendar-file-format.js";

const el = id => document.getElementById(id);

const formatDay = date =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function intersects(a, b) {
  return (
    new Date(a.start) < new Date(b.end) &&
    new Date(b.start) < new Date(a.end)
  );
}

function sameEvent(a, b) {
  if (
    a.uid &&
    b.fileImportUid &&
    a.uid === b.fileImportUid
  ) return true;

  return (
    String(a.title).trim().toLowerCase() ===
      String(b.title).trim().toLowerCase() &&
    a.start === b.start &&
    a.end === b.end
  );
}

function collisions(candidate, state) {
  const from = new Date(candidate.start);
  from.setDate(from.getDate() - 2);

  const to = new Date(candidate.end);
  to.setDate(to.getDate() + 2);

  const all = state.events.flatMap(event =>
    event.recurrence
      ? expandRecurringEvent(
          event,
          formatDay(from),
          formatDay(to)
        )
      : [event]
  );

  return [...all, ...state.scheduleBlocks]
    .filter(event => intersects(candidate, event))
    .map(event => event.title || "Study block");
}

function labeled(name, input) {
  const label = document.createElement("label");
  const text = document.createElement("span");

  text.textContent = name;
  label.append(text, input);

  return label;
}

function select(options, value) {
  const field = document.createElement("select");

  for (const [optionValue, name] of options) {
    field.add(new Option(name, optionValue));
  }

  field.value = value;
  return field;
}

function saveFile(text, filename, type) {
  const url = URL.createObjectURL(
    new Blob([text], { type })
  );

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function setupCalendarFiles() {
  const fileInput = el("calendar-file-input");
  if (!fileInput) return;

  const fileStatus = el("calendar-file-status");
  const list = el("calendar-file-preview-list");
  const preview = el("calendar-file-preview");
  const importButton = el("calendar-file-import");
  const cancelButton = el("calendar-file-cancel");
  const exportButton = el("calendar-file-export");
  const exportFormat = el("calendar-file-format");
  const fromInput = el("calendar-file-from");
  const toInput = el("calendar-file-to");
  const selection = el("calendar-file-select-all");

  let pending = [];

  const today = new Date();
  fromInput.value = formatDay(today);

  const next = new Date(today);
  next.setDate(next.getDate() + 29);
  toInput.value = formatDay(next);

  const message = text => {
    fileStatus.textContent = text;
  };

  const reset = () => {
    pending = [];
    list.replaceChildren();
    preview.hidden = true;
    fileInput.value = "";
  };

  exportButton.addEventListener("click", () => {
    try {
      const rows = calendarRows(
        getState(),
        fromInput.value,
        toInput.value
      );

      if (!rows.length) {
        message("No events in the selected period.");
        return;
      }

      const ics = exportFormat.value === "ics";

      saveFile(
        ics ? createIcs(rows) : createCsv(rows),
        `semester-os-calendar.${ics ? "ics" : "csv"}`,
        ics
          ? "text/calendar;charset=utf-8"
          : "text/csv;charset=utf-8"
      );

      message(
        `${rows.length} events exported as ${ics ? "ICS" : "CSV"}.`
      );
    } catch (error) {
      message(error.message);
    }
  });

  function render() {
    list.replaceChildren();
    selection.checked = true;

    for (const [index, source] of pending.entries()) {
      const card = document.createElement("article");
      card.className = "calendar-file-event";
      card.dataset.index = String(index);

      const choose = document.createElement("input");
      choose.type = "checkbox";
      choose.className = "file-choose";
      choose.checked = true;

      const title = document.createElement("input");
      title.className = "file-title";
      title.type = "text";
      title.maxLength = 120;
      title.value = source.title;

      const start = document.createElement("input");
      start.className = "file-start";
      start.type = "datetime-local";
      start.value = source.start;

      const end = document.createElement("input");
      end.className = "file-end";
      end.type = "datetime-local";
      end.value = source.end;

      const type = select(
        [["fixed", "Fixed"], ["flexible", "Flexible"]],
        "fixed"
      );
      type.className = "file-type";

      const priority = select(
        [
          ["1", "Urgent"],
          ["2", "High"],
          ["3", "Medium"],
          ["4", "Low"]
        ],
        "3"
      );

      priority.className = "file-priority";
      priority.disabled = true;

      type.addEventListener("change", () => {
        priority.disabled = type.value !== "flexible";
      });

      const allow = document.createElement("input");
      allow.type = "checkbox";
      allow.className = "file-allow";

      const heading = labeled("Import", choose);
      heading.className = "file-check";

      const fields = document.createElement("div");
      fields.className = "calendar-file-fields";

      fields.append(
        labeled("Title", title),
        labeled("Start", start),
        labeled("End", end),
        labeled("Type", type),
        labeled("Priority", priority)
      );

      const warning = document.createElement("p");
      warning.className = "file-warning";

      const flag = document.createElement("p");
      flag.textContent = source.allDay ? "All-day event" : "";

      card.append(
        heading,
        flag,
        fields,
        labeled("Allow time overlap", allow),
        warning
      );

      list.append(card);
    }

    preview.hidden = false;
    check();
  }

  function check() {
    const state = getState();
    const accepted = [];
    const issues = [];
    let duplicates = 0;

    for (
      const card of list.querySelectorAll(".calendar-file-event")
    ) {
      const warning = card.querySelector(".file-warning");
      warning.textContent = "";

      if (!card.querySelector(".file-choose").checked) {
        continue;
      }

      const source = pending[Number(card.dataset.index)];
      const type = card.querySelector(".file-type").value;

      const candidate = {
        ...source,
        title: card.querySelector(".file-title").value.trim(),
        start: card.querySelector(".file-start").value,
        end: card.querySelector(".file-end").value,
        type,
        priority: type === "flexible"
          ? Number(card.querySelector(".file-priority").value)
          : null
      };

      const validation = validateEventInput(candidate);

      if (!validation.isValid) {
        warning.textContent = Object.values(
          validation.errors
        ).join(" ");

        issues.push(candidate);
        continue;
      }

      if (
        [...state.events, ...accepted].some(
          event => sameEvent(candidate, event)
        )
      ) {
        duplicates++;
        warning.textContent = "Duplicate — will be skipped.";
        continue;
      }

      const conflicts = [
        ...collisions(candidate, state),
        ...accepted
          .filter(event => intersects(candidate, event))
          .map(event => event.title)
      ];

      if (
        conflicts.length &&
        !card.querySelector(".file-allow").checked
      ) {
        warning.textContent =
          `Overlap: ${conflicts.slice(0, 3).join(", ")}. ` +
          "Allow overlap or deselect.";

        issues.push(candidate);
        continue;
      }

      if (conflicts.length) {
        warning.textContent = "Overlap allowed.";
      }

      accepted.push(candidate);
    }

    return { accepted, issues, duplicates };
  }

  list.addEventListener("change", check);
  list.addEventListener("input", check);

  selection.addEventListener("change", () => {
    for (
      const checkbox of list.querySelectorAll(".file-choose")
    ) {
      checkbox.checked = selection.checked;
    }

    check();
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    reset();

    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      message("File is too large (maximum 2 MB).");
      return;
    }

    try {
      const content = await file.text();

      const result = file.name.toLowerCase().endsWith(".ics")
        ? readIcs(content)
        : file.name.toLowerCase().endsWith(".csv")
          ? readCsv(content)
          : null;

      if (!result) {
        throw new Error("Choose an ICS or CSV file.");
      }

      if (result.events.length > 300) {
        throw new Error(
          "More than 300 events. Use a smaller file."
        );
      }

      pending = result.events;

      if (pending.length) render();

      message(
        `${pending.length} events ready for review; ` +
        `${result.skipped} unsupported or invalid entries skipped.`
      );
    } catch (error) {
      reset();
      message(error.message);
    }
  });

  importButton.addEventListener("click", () => {
    if (!pending.length) return;

    const { accepted, issues, duplicates } = check();

    if (issues.length) {
      message(
        `Review ${issues.length} events with errors or conflicts.`
      );
      return;
    }

    if (!accepted.length) {
      message("No new events selected.");
      return;
    }

    if (!window.confirm(
      `Import ${accepted.length} events? ` +
      `${duplicates} duplicates will be skipped.`
    )) return;

    const saved = updateState(state => {
      for (const candidate of accepted) {
        if (
          state.events.some(
            event => sameEvent(candidate, event)
          )
        ) continue;

        state.events.push({
          ...createEvent(candidate),
          allDay: candidate.allDay &&
            candidate.start.endsWith("T00:00") && candidate.end.endsWith("T00:00"),
          fileImportUid: candidate.uid
        });
      }
    });

    if (saved) {
      reset();
      message(
        `${accepted.length} events imported; ` +
        `${duplicates} duplicates skipped.`
      );
    } else {
      message(
        "Browser storage failed. Events were not imported."
      );
    }
  });

  cancelButton.addEventListener("click", () => {
    reset();
    message("Import cancelled.");
  });
}

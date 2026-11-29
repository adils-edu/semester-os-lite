/*
Student Names: Nuraiym Mukhambetova, Adil Seisagatov
Student IDs: 240116068, 240116058
Course: PED 379 — Web Programming
Section: [TO BE CONFIRMED]
Assignment: Midterm 2 Project
*/

import { expandRecurringEvent } from "./recurrence.js";

const pad = n => String(n).padStart(2, "0");

const localString = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

const datePart = date => localString(date).slice(0, 10);

export function calendarRows(data, startDate, endDate) {
  const from = new Date(`${startDate}T00:00`);
  const to = new Date(`${endDate}T00:00`);

  if (
    !Number.isFinite(from.getTime()) ||
    !Number.isFinite(to.getTime()) ||
    to < from ||
    to - from > 366 * 86400000
  ) {
    throw new Error("Select a valid period up to 366 days.");
  }

  to.setDate(to.getDate() + 1);

  const rows = [];

  const add = (event, key) => {
    const begin = new Date(event.start);
    const end = new Date(event.end);

    if (
      !Number.isFinite(begin.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end <= begin ||
      begin >= to ||
      end <= from
    ) return;

    rows.push({
      title: event.title,
      start: event.start,
      end: event.end,
      uid: `semester-os-${encodeURIComponent(key)}@semester-os-lite.local`,
      allDay: event.allDay === true
    });
  };

  for (const event of data.events) {
    if (event.recurrence) {
      const rangeFrom = new Date(from);
      rangeFrom.setDate(rangeFrom.getDate() - 7);

      for (const occ of expandRecurringEvent(
        event,
        datePart(rangeFrom),
        datePart(to)
      )) {
        add(occ, `${event.id}:${occ.originalStart}`);
      }
    } else {
      add(event, event.id);
    }
  }

  if (rows.length > 500) {
    throw new Error("Too many events. Choose a shorter period.");
  }

  return rows.sort((a, b) => a.start.localeCompare(b.start));
}

function escapeIcs(value) {
  return String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldIcs(line) {
  const lines = [];
  let chunk = "";
  let length = 0;
  const encoder = new TextEncoder();

  for (const char of line) {
    const bytes = encoder.encode(char).length;

    if (length + bytes > 75) {
      lines.push(chunk);
      chunk = " ";
      length = 1;
    }

    chunk += char;
    length += bytes;
  }

  lines.push(chunk);
  return lines.join("\r\n");
}

const utcIcs = value =>
  new Date(value)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

export function createIcs(rows) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Semester OS Lite//EN",
    "CALSCALE:GREGORIAN"
  ];

  const icsDay = date =>
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;

  for (const row of rows) {
    const start = new Date(row.start);
    const end = new Date(row.end);

    lines.push(
      "BEGIN:VEVENT",
      `UID:${row.uid}`,
      `DTSTAMP:${utcIcs(new Date())}`,
      row.allDay
        ? `DTSTART;VALUE=DATE:${icsDay(start)}`
        : `DTSTART:${utcIcs(row.start)}`,
      row.allDay
        ? `DTEND;VALUE=DATE:${icsDay(end)}`
        : `DTEND:${utcIcs(row.end)}`,
      `SUMMARY:${escapeIcs(row.title)}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");

  return lines.map(foldIcs).join("\r\n") + "\r\n";
}

function validDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseIcsDate(line) {
  if (!line) return null;

  const colon = line.indexOf(":");
  const key = line.slice(0, colon);
  const value = line.slice(colon + 1);

  if (key.toUpperCase().includes("TZID=")) return null;

  if (/^\d{8}$/.test(value)) {
    const date = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
    return validDate(date) ? { value: `${date}T00:00`, allDay: true } : null;
  }

  const match = value.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/
  );

  if (!match) return null;

  const [, y, m, d, h, min, second = "00", z] = match;

  if (!validDate(`${y}-${m}-${d}`) || +h > 23 || +min > 59 || +second > 59) return null;

  const date = z
    ? new Date(`${y}-${m}-${d}T${h}:${min}:${second}Z`)
    : new Date(`${y}-${m}-${d}T${h}:${min}:${second}`);

  if (!Number.isFinite(date.getTime())) return null;

  return {
    value: localString(date),
    allDay: false
  };
}

function icsText(value) {
  return String(value ?? "").replace(
    /\\([\\,;nN])/g,
    (_match, char) => char.toLowerCase() === "n" ? "\n" : char
  );
}

export function readIcs(text) {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");

  if (!unfolded.includes("BEGIN:VCALENDAR")) {
    throw new Error("Invalid ICS file.");
  }

  const lines = unfolded.split(/\r?\n/);
  const events = [];
  let current = null;
  let skipped = 0;

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      current = [];
      continue;
    }

    if (line === "END:VEVENT" && current) {
      const get = key =>
        current.find(item =>
          item.toUpperCase().startsWith(`${key}:`) ||
          item.toUpperCase().startsWith(`${key};`)
        );

      const start = parseIcsDate(get("DTSTART"));
      const end = parseIcsDate(get("DTEND"));
      const summary = get("SUMMARY");

      const unsupported = [
        "RRULE",
        "RDATE",
        "EXDATE",
        "RECURRENCE-ID"
      ].some(key => Boolean(get(key)));

      if (
        start &&
        end &&
        start.allDay === end.allDay &&
        summary &&
        !unsupported &&
        end.value > start.value
      ) {
        events.push({
          title: icsText(
            summary.slice(summary.indexOf(":") + 1)
          ),
          start: start.value,
          end: end.value,
          uid: get("UID")?.split(":").slice(1).join(":") || null,
          allDay: start.allDay
        });
      } else {
        skipped++;
      }

      current = null;
      continue;
    }

    if (current) current.push(line);
  }

  return { events, skipped };
}

function csvQuote(value) {
  let text = String(value ?? "");

  if (/^[=+\-@\t\r]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function csvDate(date) {
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())}/${date.getFullYear()}`;
}

function csvTime(date) {
  const hour = date.getHours();

  return `${hour % 12 || 12}:${pad(date.getMinutes())} ${hour < 12 ? "AM" : "PM"}`;
}

export function createCsv(rows) {
  const output = [[
    "Subject",
    "Start Date",
    "Start Time",
    "End Date",
    "End Time",
    "All Day Event",
    "Description",
    "Location",
    "Private"
  ]];

  for (const row of rows) {
    const start = new Date(row.start);
    const end = new Date(row.end);

    if (row.allDay) {
      const last = new Date(end);
      last.setDate(last.getDate() - 1);

      output.push([
        row.title,
        csvDate(start),
        "",
        csvDate(last),
        "",
        "True",
        "",
        "",
        "False"
      ]);
    } else {
      output.push([
        row.title,
        csvDate(start),
        csvTime(start),
        csvDate(end),
        csvTime(end),
        "False",
        "",
        "",
        "False"
      ]);
    }
  }

  return "\uFEFF" +
    output.map(row => row.map(csvQuote).join(",")).join("\r\n") +
    "\r\n";
}

function csvRecords(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < source.length; i++) {
    const char = source[i];

    if (char === '"') {
      if (quoted && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && source[i + 1] === "\n") i++;

      row.push(cell);
      if (row.some(value => value.trim())) rows.push(row);

      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (quoted) {
    throw new Error("CSV contains an unclosed quoted field.");
  }

  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function parseCsvDate(value) {
  const text = String(value ?? "").trim();

  const match = text.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
  );

  const date = match ? `${match[3]}-${pad(match[1])}-${pad(match[2])}` : text;
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && validDate(date) ? date : null;
}

function parseCsvTime(value) {
  const text = String(value ?? "").trim();

  const match = text.match(
    /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i
  );

  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2]);

  if (minute > 59 || hour > 23) return null;

  if (match[3]) {
    if (hour < 1 || hour > 12) return null;

    hour = (hour % 12) +
      (match[3].toUpperCase() === "PM" ? 12 : 0);
  }

  return `${pad(hour)}:${pad(minute)}`;
}

export function readCsv(text) {
  const rows = csvRecords(text);

  const headers = rows.shift()?.map(
    value => value.trim().toLowerCase()
  );

  if (
    !headers ||
    !headers.includes("subject") ||
    !headers.includes("start date")
  ) {
    throw new Error(
      "CSV headers must include Subject and Start Date."
    );
  }

  const get = (row, key) =>
    row[headers.indexOf(key)] ?? "";

  let skipped = 0;
  const events = [];

  for (const row of rows) {
    const title = get(row, "subject").trim();
    const from = parseCsvDate(get(row, "start date"));
    const endDate = get(row, "end date").trim();
    const last = endDate ? parseCsvDate(endDate) : from;

    const allDay = /^(true|yes|1)$/i.test(
      get(row, "all day event").trim()
    );

    const startTime = allDay
      ? "00:00"
      : parseCsvTime(get(row, "start time"));

    const endTime = allDay
      ? "00:00"
      : parseCsvTime(get(row, "end time"));

    if (
      !title ||
      !from ||
      !last ||
      !startTime ||
      !endTime
    ) {
      skipped++;
      continue;
    }

    let end = `${last}T${endTime}`;

    if (allDay) {
      const date = new Date(`${last}T00:00`);
      date.setDate(date.getDate() + 1);
      end = localString(date);
    }

    const start = `${from}T${startTime}`;

    if (new Date(end) <= new Date(start)) {
      skipped++;
      continue;
    }

    events.push({
      title,
      start,
      end,
      uid: null,
      allDay
    });
  }

  return { events, skipped };
}

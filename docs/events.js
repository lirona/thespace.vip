import ICAL from "./vendor/ical-2.2.1.min.js";

const FEED_URL = "api/calendar";

// Events are shown in the venue's local time, wherever the visitor is.
const TIME_ZONE = "Asia/Jerusalem";
const DAYS_AHEAD = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

// The en-CA date format is YYYY-MM-DD, so day keys compare and sort as text.
const dayKeyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});
// Day labels are made from a day key read as a UTC date.
const dayLabelOptions = {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
};
const dayLabelFormats = {
  he: new Intl.DateTimeFormat("he", dayLabelOptions),
  // Palestinian Arabic month names, with the same digits as the Hebrew label.
  ar: new Intl.DateTimeFormat("ar-PS-u-nu-latn", dayLabelOptions),
};

// The day (YYYY-MM-DD) a calendar time falls on at the venue.
function dayKey(time) {
  // An all-day event carries a plain date, with no time zone to convert.
  return time.isDate ? time.toString() : dayKeyFormat.format(time.toJSDate());
}

// The days an occurrence is listed under: every day of an all-day event,
// otherwise only the day it starts.
function listedDays(start, end) {
  const days = [];
  const day = start.clone();
  do {
    days.push(dayKey(day));
    day.adjust(1, 0, 0, 0);
  } while (start.isDate && day.compare(end) < 0);
  return days;
}

// Every occurrence of an event. A repeating event may never end, so its
// occurrences stop after lastDay.
function occurrencesOf(event, lastDay) {
  if (!event.isRecurring()) {
    return [
      { item: event, startDate: event.startDate, endDate: event.endDate },
    ];
  }
  const occurrences = [];
  const starts = event.iterator();
  for (
    let start = starts.next();
    start && dayKey(start) <= lastDay;
    start = starts.next()
  ) {
    // The details account for an occurrence that was edited on its own.
    occurrences.push(event.getOccurrenceDetails(start));
  }
  return occurrences;
}

// Reads the calendar feed into one entry per event per listed day, for the
// days firstDay to lastDay, in display order.
function listEntries(feedText, firstDay, lastDay) {
  const calendar = new ICAL.Component(ICAL.parse(feedText));
  const vevents = calendar.getAllSubcomponents("vevent");
  const uidOf = (vevent) => vevent.getFirstPropertyValue("uid");
  // An occurrence of a repeating event that was edited on its own is a
  // separate VEVENT, which shares the UID of its series.
  const isEdit = (vevent) => vevent.hasProperty("recurrence-id");
  const edits = vevents.filter(isEdit);
  const mains = vevents.filter((vevent) => !isEdit(vevent));
  const mainUids = new Set(mains.map(uidOf));
  const events = [
    ...mains.map((main) => {
      const exceptions = edits.filter((edit) => uidOf(edit) === uidOf(main));
      return new ICAL.Event(main, { exceptions });
    }),
    // An edit whose series is not in the feed is an event of its own.
    ...edits
      .filter((edit) => !mainUids.has(uidOf(edit)))
      .map((edit) => new ICAL.Event(edit)),
  ];

  const entries = [];
  for (const event of events) {
    for (const { item, startDate, endDate } of occurrencesOf(event, lastDay)) {
      if (item.component.getFirstPropertyValue("status") === "CANCELLED") {
        continue;
      }
      for (const day of listedDays(startDate, endDate)) {
        if (day < firstDay || day > lastDay) {
          continue;
        }
        entries.push({
          day,
          title: item.summary,
          // All-day events have no clock times.
          start: startDate.isDate ? null : startDate.toJSDate(),
          end: startDate.isDate ? null : endDate.toJSDate(),
        });
      }
    }
  }
  // By day, then by start time, with all-day events first.
  return entries.sort(
    (a, b) => a.day.localeCompare(b.day) || (a.start ?? 0) - (b.start ?? 0),
  );
}

function timeLabel({ start, end }) {
  if (!start) {
    return "";
  }
  const from = timeFormat.format(start);
  const to = timeFormat.format(end);
  return from === to ? from : `${from}–${to}`;
}

// Adds a card per day to the page. The entries must be in display order.
function renderDays(entries, container) {
  const dayTemplate = document.getElementById("day-template");
  const eventTemplate = document.getElementById("event-template");
  let lastDay;
  let eventList;
  for (const entry of entries) {
    if (entry.day !== lastDay) {
      lastDay = entry.day;
      const dayCard = dayTemplate.content.cloneNode(true);
      const date = new Date(entry.day);
      for (const [language, format] of Object.entries(dayLabelFormats)) {
        dayCard.querySelector(`h2 [lang="${language}"]`).textContent =
          format.format(date);
      }
      eventList = dayCard.querySelector("ul");
      container.append(dayCard);
    }
    const eventRow = eventTemplate.content.cloneNode(true);
    eventRow.querySelector(".time").textContent = timeLabel(entry);
    eventRow.querySelector(".title").textContent = entry.title;
    eventList.append(eventRow);
  }
}

async function showEvents() {
  const container = document.getElementById("days");
  try {
    const response = await fetch(FEED_URL);
    if (!response.ok) {
      throw new Error(`Calendar feed request failed: ${response.status}`);
    }
    const now = Date.now();
    const entries = listEntries(
      await response.text(),
      dayKeyFormat.format(now),
      dayKeyFormat.format(now + DAYS_AHEAD * DAY_MS),
    );
    renderDays(entries, container);
    document.getElementById("empty").hidden = entries.length > 0;
  } catch (error) {
    console.error(error);
    document.getElementById("error").hidden = false;
  } finally {
    container.setAttribute("aria-busy", "false");
  }
}

showEvents();

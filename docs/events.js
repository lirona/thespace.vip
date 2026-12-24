import ICAL from "./vendor/ical-2.2.1.min.js";

const FEED_URL = "api/calendar";

// Events are shown in the venue's local time, wherever the visitor is.
const TIME_ZONE = "Asia/Jerusalem";
// The Intl locale of each language on the page: Hebrew, and Palestinian
// Arabic with the same digits as Hebrew.
const LOCALES = { he: "he", ar: "ar-PS-u-nu-latn" };

// The en-CA date format is YYYY-MM-DD, so day keys compare and sort as text.
const dayKeyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});
const weekdayFormats = dayFormats({ weekday: "long" });
const monthFormats = dayFormats({ month: "long", year: "numeric" });

// A format per page language for day keys, which are read as UTC dates.
function dayFormats(options) {
  return Object.entries(LOCALES).map(([language, locale]) => [
    language,
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options }),
  ]);
}

// The day key that is `count` days after a day key.
function addDays(day, count) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

// The Sunday that starts the week of a day.
function weekStart(day) {
  return addDays(day, -new Date(day).getUTCDay());
}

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

// Reads the calendar feed into its events.
function readEvents(feedText) {
  const calendar = new ICAL.Component(ICAL.parse(feedText));
  const vevents = calendar.getAllSubcomponents("vevent");
  const uidOf = (vevent) => vevent.getFirstPropertyValue("uid");
  // An occurrence of a repeating event that was edited on its own is a
  // separate VEVENT, which shares the UID of its series.
  const isEdit = (vevent) => vevent.hasProperty("recurrence-id");
  const edits = vevents.filter(isEdit);
  const mains = vevents.filter((vevent) => !isEdit(vevent));
  const mainUids = new Set(mains.map(uidOf));
  return [
    ...mains.map((main) => {
      const exceptions = edits.filter((edit) => uidOf(edit) === uidOf(main));
      return new ICAL.Event(main, { exceptions });
    }),
    // An edit whose series is not in the feed is an event of its own.
    ...edits
      .filter((edit) => !mainUids.has(uidOf(edit)))
      .map((edit) => new ICAL.Event(edit)),
  ];
}

// One entry per event per listed day, for the days firstDay to lastDay, in
// display order.
function listEntries(events, firstDay, lastDay) {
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

// Fills the Hebrew and Arabic parts of a label, each from its own format.
function setLabels(label, formats, textFrom) {
  for (const [language, format] of formats) {
    label.querySelector(`[lang="${language}"]`).textContent = textFrom(format);
  }
}

// Shows the week that starts on firstDay: its month, and a column per day
// with that day's events.
function renderWeek(events, firstDay) {
  const days = Array.from({ length: 7 }, (_, index) =>
    addDays(firstDay, index),
  );
  const entries = listEntries(events, days[0], days[6]);
  const today = dayKeyFormat.format(Date.now());
  const dayTemplate = document.getElementById("day-template");
  const eventTemplate = document.getElementById("event-template");

  // A week that spans two months is labelled with both.
  setLabels(document.getElementById("week-label"), monthFormats, (format) =>
    format.formatRange(new Date(days[0]), new Date(days[6])),
  );
  const dayColumns = days.map((day) => {
    const dayColumn = dayTemplate.content.cloneNode(true);
    setLabels(dayColumn, weekdayFormats, (format) =>
      format.format(new Date(day)),
    );
    dayColumn.querySelector(".date").textContent = Number(day.slice(-2));
    if (day === today) {
      dayColumn.querySelector(".day").setAttribute("aria-current", "date");
    }
    for (const entry of entries.filter((entry) => entry.day === day)) {
      const eventCard = eventTemplate.content.cloneNode(true);
      eventCard.querySelector(".time").textContent = timeLabel(entry);
      eventCard.querySelector(".title").textContent = entry.title;
      dayColumn.querySelector("ul").append(eventCard);
    }
    return dayColumn;
  });
  document.getElementById("week").replaceChildren(...dayColumns);
}

async function showCalendar() {
  const week = document.getElementById("week");
  try {
    const response = await fetch(FEED_URL);
    if (!response.ok) {
      throw new Error(`Calendar feed request failed: ${response.status}`);
    }
    const events = readEvents(await response.text());
    const thisWeek = weekStart(dayKeyFormat.format(Date.now()));
    const thisWeekButton = document.getElementById("this-week");
    let shownWeek;
    const showWeek = (firstDay) => {
      shownWeek = firstDay;
      renderWeek(events, firstDay);
      thisWeekButton.disabled = firstDay === thisWeek;
    };
    document
      .getElementById("previous-week")
      .addEventListener("click", () => showWeek(addDays(shownWeek, -7)));
    document
      .getElementById("next-week")
      .addEventListener("click", () => showWeek(addDays(shownWeek, 7)));
    thisWeekButton.addEventListener("click", () => showWeek(thisWeek));
    showWeek(thisWeek);
    document.getElementById("week-nav").hidden = false;
  } catch (error) {
    console.error(error);
    document.getElementById("error").hidden = false;
  } finally {
    week.setAttribute("aria-busy", "false");
  }
}

showCalendar();

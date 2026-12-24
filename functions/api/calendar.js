// Serves the public Google Calendar feed from this site's own address.
// Browsers refuse to read it from calendar.google.com directly, because
// Google sends it without CORS headers.

const CALENDAR_ID =
  "cf07f8cb7a35f81b410fc1bcfe33e8559f1fa0f179f97f9e0ffbde4d1fd7ccdd@group.calendar.google.com";
const FEED_URL = `https://calendar.google.com/calendar/ical/${encodeURIComponent(CALENDAR_ID)}/public/basic.ics`;

// How long a fetched copy of the feed may be reused. Edits made in Google
// Calendar show up on the site within this time.
const CACHE_SECONDS = 60;

export async function onRequestGet() {
  const feed = await fetch(FEED_URL, { cf: { cacheTtl: CACHE_SECONDS } });
  if (!feed.ok) {
    return new Response("Calendar feed unavailable", { status: 502 });
  }
  return new Response(feed.body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": `public, max-age=${CACHE_SECONDS}`,
    },
  });
}

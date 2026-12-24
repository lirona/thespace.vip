# The Space

A lightweight, self-contained static website for thespace.vip consisting of the artwork, a bilingual Hebrew/Arabic menu, and an events calendar. No framework, package manager, or build step is needed.

## Deploy to Cloudflare Pages (recommended)

In the Cloudflare dashboard, create a Pages project and connect this GitHub repository.

- Production branch: main
- Framework preset: None
- Build command: exit 0
- Build output directory: docs

After deploying, add thespace.vip as a custom domain to the Pages project. Remove only conflicting DNS records from the previous hosting provider if needed. Do not remove unrelated DNS records.

Cloudflare serves the 302 redirects in docs/_redirects and runs the Pages Function in functions/, and pushes to main trigger deployments.

Documentation: https://developers.cloudflare.com/pages/framework-guides/deploy-anything/

## Alternative: GitHub Pages

In repository Settings > Pages select Deploy from a branch, main, /docs. Configure the custom domain if desired. GitHub Pages uses the individual redirect HTML files rather than docs/_redirects; those are client-side redirects, not HTTP 302 redirects. GitHub Pages cannot run the Pages Function, so /events shows a link to Google Calendar instead of the events.

## Local preview

Run npx wrangler pages dev docs, then open http://localhost:8788. This serves the site the way Cloudflare Pages does, including /events and the Pages Function.

## Links

- /member - monthly membership
- /entry - one-time entry
- /one - one-time donation
- /events - events calendar

Edit the Drove destination in both docs/_redirects and the matching redirect HTML file when changing a donation URL.

## Events calendar

/events (docs/events.html) shows the public Google Calendar of The Space one week at a time, Sunday to Saturday, starting on the current week. It reads the calendar on every visit, so edits made in Google Calendar show up on the site within about a minute, with no deployment.

- functions/api/calendar.js is a Cloudflare Pages Function that serves the calendar's public iCalendar feed at /api/calendar. Browsers cannot read the feed from Google directly. To show a different calendar, change CALENDAR_ID there and the three calendar links in docs/events.html. The calendar must be public.
- docs/events.js turns the feed into the week on screen and handles moving between weeks.
- The links under the week let visitors add the calendar to their own. Google Calendar only accepts its link in a computer browser, not in its phone apps. The Apple Calendar link is a webcal subscription, which iPhone, iPad and Mac open directly.
- docs/vendor/ical-2.2.1.min.js is an unmodified copy of ical.js 2.2.1 (https://github.com/kewisch/ical.js, MPL-2.0), which reads the feed and works out repeating events.

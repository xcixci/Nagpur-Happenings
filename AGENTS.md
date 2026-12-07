# AGENTS.md — Happenings (city events calendars)

Read this before every task. If a request conflicts with these rules, stop and ask.
If a request is ambiguous, ask one question instead of guessing.

## What this is
A free events calendar for one city at a time: nagpurhappenings.in first, more cities
later, plus a national hub that lists the cities. It helps small communities (book clubs,
board games, hobby groups, workshops, meetups) find their audience.
It lists events. It never sells tickets.

## Never build
- Logins, sign-ups, user accounts, passwords or OTPs.
- Ticketing, carts, payments or registrations for events. Link to the organiser's own page.
- Comments, ratings or reviews.
- Supabase or any database, AI intake, push notifications (later phases, not v2).
- Tracking cookies, or any analytics other than Umami.
- Stock photos, or invented events, communities, numbers or testimonials.

## Stack
- Astro with static output. Every page shows its full content with JavaScript turned off.
- Tailwind CSS v4. Brand values live only in the theme tokens.
- Small islands of plain JS for filters, share and add-to-calendar. No React unless asked.
- Hosting: Cloudflare Pages. `.github/workflows/deploy.yml` builds on every push
  to any branch, on the schedule below, and from the Run workflow button, then
  deploys with Wrangler. `--branch` is that branch's name. `main` is production
  (nagpurhappenings.in). Any other branch is a preview at
  `<branch>.nagpur-happenings.pages.dev`. A scheduled run builds `main`.
  Runs of the same branch wait for each other. Different branches can run together.
- The schedule rebuilds every day at 00:05 IST, so the no-JavaScript calendar
  matches the day in Asia/Kolkata, and every 3 hours to pick up new events.
  With JavaScript, today is worked out in the visitor's browser. GitHub runs
  the schedule from the repository's default branch, which is `main`.
- Analytics: Umami, website ID from the city config.

## One codebase, many cities
- Never hard-code a city's name, domain, phone number, colours, Sheet or analytics ID.
  They live in `cities/<city>.json`.
- The build reads `CITY` (e.g. `CITY=nagpur`). Each city is its own Cloudflare Pages
  project built from this repo. `CITY=hub` builds the national hub.
- Each city has its own Google Sheet. City-specific design is a small override in its
  config, never a copied file.

`cities/nagpur.json` holds: `slug`, `name`, `name_local` (नागपूर), `domain`, `id_prefix`
(Nagpur keeps NH because NH links are already shared; new cities get a 3-letter code,
e.g. NSK for Nashik, so prefixes never clash),
`whatsapp_number`, `whatsapp_channel_url`, `instagram_url`, `contact_email`,
`organiser_form_url` (directory sign-up form; empty hides the button), `feed_url`,
`umami_website_id`, `timezone` (Asia/Kolkata), `app_short_name` (the name under the
home-screen icon, about 12 characters at most; "Happenings" if empty), `theme` overrides, `footer` (the
"Made by Arinjay" credit and its links only; no "Also by" box).

## Data
Source of truth: the city's Google Sheet, served as JSON by its Apps Script feed.
The build saves a snapshot to `data/<city>/`. If the feed fails, build from the last
snapshot. Never publish an empty calendar.

Sheet headers stay human-readable ("Start Time"). The mapping to field names lives in one
file, `src/lib/sheet-map.ts`. All JSON fields are snake_case, so they can move to Supabase
later without renaming. Categories, sub-categories and tags come from the Sheet's Lists
tab (A Category on every row, B Sub-category, D Tag, E Tag group), served by the feed.
There is no separate `categories.json`; the directory form reads the same tab.

Dates and times are stored as `YYYY-MM-DD` and 24-hour `HH:MM` (for sorting and schema),
but are never shown that way. See Design for how they are shown.

events: `id` (NH-025, never changes) · `slug` · `city` · `title` · `category` ·
`sub_category` · `date` · `start_time` · `end_time` ·
`venue_id` · `area` · `organiser_id` · `organiser_name` · `organiser_contact` ·
`description` · `registration_url` ·
`price_type` (free | paid) · `ticket_price` (INR) · `cover_image_url` ·
`who_can_join` [] · `vibe_tags` [] · `status` (published | draft | cancelled) · `featured`

organisers (public): `id` (ORG-001) · `slug` · `name` ·
`type` (community | chapter | ngo | organisation) · `category` · `sub_category` · `tagline`
(max 100 characters, shown on cards) · `description` (about 100 words) · `logo_url` ·
`instagram_url` · `whatsapp_url` · `other_links` · `founded` (shown as "Since August 2026",
the sheet's own words, not the year alone) ·
`languages` [] · `meeting_frequency` · `usual_time` · `area` · `turnout` · `price_type`
(free | paid | mixed) · `typical_price` · `alcohol` (never | sometimes | usually) ·
`how_to_join` · `tags` [] (max 5, from the Lists tab) · `founders` · `other_cities` ·
`status` (listed | hidden) · `verified` (bool)

organisers (private, never on pages, feeds or the API): `meetups_last_6_months` ·
`contact_name` · `contact_whatsapp` · `contact_email` · `contact_role` · `backup_contact` ·
`open_to` []. In the Sheet their headers end in "(private)", and the feed's allowlist
never includes them.

The directory is called Communities on the site. Data, the Sheet tab, field names and
`/api/organisers.json` stay organisers. Each profile
shows its `type` under the name. `alcohol` of sometimes or usually shows an "Alcohol
served" label. `founders` shows only when filled in. No logo → category tile. The build
saves each logo into `public/logos/<id>.jpg` (gitignored). A failed download uses the
category tile and does not fail the build.
Nobody gets a profile they didn't ask for. `verified` means they filled in the form or
confirmed. Only a listed organiser with `verified` true has a page. On events, any other
organiser stays a plain name.
Organisers sign up through the form; NH copies approved rows into the Organisers tab by
hand and marks them verified. Nothing from the form publishes by itself.

venues: `id` (V-001) · `slug` · `name` · `area` · `address` · `maps_url` · `website_url` ·
`instagram_url`

sponsors: `id` (S-001) · `name` · `logo_url` · `link_url` · `placement` (site | weekend) ·
`start_date` · `end_date` · `status` (live | off)

Rules:
- The build makes slugs. Nobody types them. Event slug = title (first 6 words) + date +
  ID: `book-club-evening-28-nov-2026-nh025`. The ID at the end is what keeps old links
  working when an event is renamed or postponed.
- Cancelled events stay on the calendar and on their event page, in their place,
  with the title struck through and marked Cancelled. Drafts never appear.
- Only `listed` organisers are stored. A profile on `/communities/`, in feeds and in the
  sitemap also needs `verified`. Unverified organisers stay plain text on events.
- Events are alcohol-free unless `vibe_tags` contains "Alcohol served".
- If an event's organiser or venue isn't in its tab yet, show the plain name without a
  link. Never fail the build over it.

## Pages and URLs
- `/` calendar: opens on the Month view. Today, Weekend and 7 days stay one tap away.
  "Today" uses the day layout and "7 days" the week layout described below. The home
  band reads "What's on in <city>", with "<N> events in <Month> · <N> today". Under
  the grid, a phone shows "Earlier in <Month>" folded, then today in full and the
  next day that has events as its first card plus "See all N events on <weekday>".
  From 1024px the grid sits on the left and that today list sits in a right-hand
  column, with a link to the next day. If today has no events, the list says
  "Nothing listed today" on one line and starts with the next day that has events.
- `/calendar/<yyyy>-<mm>/`: one page per month ("Events in Nagpur, December 2026").
  Month navigation goes back to the first month with events and forward to the last
  month with a listed event, at most 12 months ahead. Never hard-code an end date, and
  never show empty future months. Every date in the month view links to its day page.
  A day with events shows its number in bold green; empty days use a lighter, muted
  number. Today stays the filled green circle with the orange dot. Under 640px a day
  shows up to 3 dots and the grid has no inner cell borders; weekend shading and the
  outer edge stay. From 640px the cell shows its first two event names and a green
  underlined "+N more", and hovering a day with events gives the cell a subtle green
  border. The whole cell links to the day.
- `/calendar/<yyyy>-<mm>-<dd>/`: one page per day with at least one listed event
  ("Events in Nagpur on Saturday, 28 November 2026"). The visible title is the date
  ("Sunday, 29 November", with the year when it is not this year). Events in
  start-time order. From 640px the time sits in its own column, in Eczar, with
  "2 events" under a shared time, and the cards sit to the right, two per row.
  A time that was never set is a quiet "Time to be confirmed" in that column.
  Every card still shows its time range so overlaps are visible.
  Previous/next arrows jump to the nearest day with events. Filters and Free entry
  work here. The band links to the month ("← November 2026") and "See the whole
  week". The same two links sit under the list, the month one as "All of November".
- `/calendar/week/<yyyy>-<mm>-<dd>/` (the date is that week's Monday): Monday to Sunday
  as a list grouped by day, never a 7-column grid. Each day heading links to its day
  page and shows the event count; a day with no events is one quiet line ("No events
  listed"). Only weeks with at least one listed event get a page; previous/next arrows
  skip empty weeks and follow the same range limits as months. Filters and Free entry
  work here. Under the title, a small link goes to the month page. A week that runs
  into a second month links to each of those months that has a page.
- Past months, weeks and days are the archive. They are public, linked from the footer
  ("Past events"), not from the main menu.
- `/events/<slug>/`: one page per event. Past events keep their page, marked as ended.
  A small link above the category line goes to that event's day page
  ("← Sunday, 29 November"). Never `history.back()`: someone arriving from WhatsApp
  has no page to return to. The main button follows the registration link and still
  records `register_click`: Instagram is "See on Instagram", WhatsApp is "Ask on
  WhatsApp", a Google Form is "Register", a ticket site is "Get tickets", and any
  other website is "Event details". An empty registration link shows no button.
  The outlined share button says "Share on WhatsApp".
- `/e/<ID>/` stays the short share link and redirects to the event page. Links already
  shared on WhatsApp (e.g. `/e/NH-019/`) must keep working.
- `/communities/` and `/communities/<slug>/`: listed organisers with `verified` true.
  `/organisers`, `/organisers/` and `/organisers/<slug>/` 301 to the new addresses.
  The index says "Every listing on Nagpur Happenings is expected to welcome everyone.",
  links "List your community" to `/register/` when `organiser_form_url` is set, and
  filters by category. Upcoming and past events are split in the visitor's browser;
  the build-time split is what you get with JavaScript off. The profile band holds
  the logo in a cream circle, the type, and "Since August 2026" when founded is
  filled in. "Notify me about new events" is a demand test, not real notifications:
  a tap records `notify_interest` in Umami and shows "Coming soon. Meanwhile, follow
  our WhatsApp channel" with the channel link. "Irregular" is shown as "No fixed
  schedule", with "usually <usual time>" on the next line when that is filled in.
  Cost is a scale from the lowest number in the price: Free, Free + ₹ when mixed
  ("Paid meetups about ₹200" on the profile), ₹ under ₹300, ₹₹ under ₹1,000, and
  ₹₹₹ from ₹1,000. Directory cards show only the symbol. With nothing upcoming:
  "Nothing listed right now. New meetups are usually announced on their Instagram first."
- `/about/`: what the calendar lists, how to submit an event on WhatsApp, how a
  community signs up, and the privacy notes. Linked from the footer.
- `/register/` redirects to `organiser_form_url`, so shared sign-up links
  keep working when the form changes.
- `404.html` (from `src/pages/404.astro`): "Page not found" with links to the calendar,
  This weekend and Communities. Cloudflare Pages serves it with a 404 status. Without
  it, Pages would answer every unknown address with the home page and a 200.
- `/offline/`: shown by the service worker when there is no connection and the page
  was never opened before. `noindex`, not in the sitemap.
- `/venues/` and `/venues/<slug>/`: address, a Maps link, and the upcoming and past
  events held there, split in the visitor's browser the same way.
- `/this-weekend/`: Saturday and Sunday, worked out in the browser like Today, with
  the built page as the fallback. Rebuilt automatically with every build.
- `/blog/` and `/blog/<slug>/` from Markdown in `src/content/blog/`. A post with a future
  `date` stays hidden until that date.
- `/api/events.json`, `/api/organisers.json`, `/api/venues.json`: public upcoming data
  for the PWA and a future app.

## Design
- The new brand lives on the unmerged `brand-refresh` branch; v1 keeps the old look until
  v2 launches. Take colours, fonts, icons, favicon, the link-preview card and the date
  badge from there (`git show origin/brand-refresh:<path>`). Never merge that branch.
- Brand source files live in `brand/`: the vector logo (full, icon, one-line; green and
  cream), the jaali and tiles patterns, and the category icons. Use these for the header,
  favicon, PWA icons and preview cards. Never use the retired orange `NH Logo.png` or
  `NH icon.png`.
- Header: the logo on the left, and "Communities" as a yellow pill with a people icon
  on the right. "This weekend" stays in the footer and as the Weekend view. If that
  row would wrap, leave the wordmark off and keep the icon. The drawn milestone is
  about 36px tall on phones and 40px from 640px. Venues stays in the footer. The
  footer also shows the full green milestone logo, about 120px wide, and a "Submit
  an event" link. Under the header, every page has a green band with the jaali at 8%, a cream Eczar title and a short cream subline. The site
  sponsor strip stays between the header and the band. The home band holds the view
  switch; the selected view is yellow with green text. Text is left-aligned everywhere.
- Patterns: jaali only as a quiet background (about 6% on cream, 8% on green), never
  behind event lists; tiles only as corner accents, never behind text.
- Mobile-first. Check every change at 390px wide, then at 1280px.
- Cards: one fixed 1:1 media frame. A list card crops the poster to fill the square
  (`object-cover`, centred). An event page shows the whole poster (`object-contain`)
  on brand green. Organiser logos are never cropped. Never lay anything on a picture:
  no date badge, no price tag. No poster → organiser logo → category tile. On an
  event page with neither a poster nor a logo, that tile is a short full-width strip,
  about 120px tall. List cards keep the square. The category tile uses that
  category's icon, cream on green. A category icon sits beside the category name.
  Titles are Eczar. A list card is a row. Below 640px the thumbnail is 88px, and
  beside it sit the category, title (2 lines), time range, place, organiser, and the
  price or "Free entry". The description stays off that tight row. From 640px a day
  or week page uses a 168px frame and two cards per row. Other lists keep the larger
  frame, the same text, the short date, and a two-line description. A day page leaves
  that date off, because the page is that day. On an event page the milestone date
  badge sits to the left of the title, not on the picture.
- Card titles and descriptions: `line-clamp-2`.
- Filters: a "Filters" button, with a count when categories are selected ("Filters (2)"),
  and a "Free entry" switch that fills green when on. On the home page the view switch
  (Today, Weekend, 7 days, Month) sits in the green band. Under 640px it is one
  full-width segmented control. From 640px it sits on the right of the band. The
  selected segment is yellow with green text. Filters and Free entry stay on the cream
  under the band. Filters opens a bottom sheet on phones and a dropdown from 640px up. The panel holds categories, each with
  its icon, as checkboxes so several can be picked, in one group so tags can be added
  later as a second group. A button at the bottom says "Show N events" ("Show N
  communities" on the directory) with the live count and closes the panel. Tapping
  outside or pressing Esc closes it too. The chips and the Filters count update when
  it closes. A selected chip is filled green with cream text, the same as Free entry
  when it is on. Each chip has ✕, and there is a "Clear all". With JavaScript off,
  every event stays listed.
- Dates: "Sat, 28 Nov" on cards (add the year only if it isn't the current year),
  except on a day page, which shows only the time. "Saturday, 28 November 2026" on
  event pages. Never `2026-11-28` or `28/11/2026`.
- Times: 12-hour with AM/PM, "8:00 AM", no leading zero on the hour, ranges
  "6:30 – 8:00 PM". Tabular figures so the times line up. Never 24-hour.
- Sponsors: at most one live sponsor per placement. `site` is a thin "Supported by" strip
  under the header on every page; `weekend` is one card on `/this-weekend/`. Always
  labelled "Sponsor", links use `rel="sponsored noopener"`, never styled like an event.
  No live sponsor: the slot disappears, and the footer keeps a small "Sponsor
  <city> Happenings" link to WhatsApp.
- Colours: green #0E451C, cream #F9EDD2, yellow #F2B705. Yellow is only a fill with
  green text, or an accent on the green band: the Communities pill, the selected view,
  and the main buttons (List your community, Notify me, Submit an event). Never yellow
  text on cream. Weekend cells use the deeper cream. Orange #F16E03 is allowed only
  for the city dot in the logo and the small dot on the top-right edge of today's
  date circle in the month grid. Never for text or backgrounds. All text meets WCAG AA
  contrast.
- Fonts, self-hosted: Eczar (semibold) for headings, Mukta for body text. Marathi and
  Hindi must render. Light theme only (`color-scheme: only light`).
- Category icons: green line icons (Tabler Icons, MIT), cream when they sit on the
  green category tile. No tiger stripes.
- Keep everything v1 does: the milestone-shaped date badge, Add to calendar (Google + .ics), WhatsApp and native share,
  "Who can join" tags, the quiet look for memorials, vigils and protests, and the
  "Made by Arinjay" footer credit. Drop v1's "Also by" box (Orange Hunter, ABS, xci.cx).
  Phones keep a green bottom bar with one full-width yellow button, "Get weekly
  events on WhatsApp", recording `channel_click`. From 640px that same button is the
  floating pill. "Submit an event" (WhatsApp, `whatsapp_click`) sits in the footer
  and in the "Run a community, club or NGO in <city>?" box, beside "List your
  community". Outlined buttons fill green on hover and keyboard focus, with cream
  text and icon.
- Anyone can submit an event through the WhatsApp button, including new or solo
  organisers who aren't in the directory. Their events show the organiser's plain name.
- PWA: web manifest, home-screen icons, a small service worker (`public/sw.js`) and
  an "Add <city> Happenings to your home screen" box in the footer. On Android the
  box opens the browser's install prompt (the browser's own prompt is never
  suppressed); on iPhone, or when there is no prompt, it opens the steps. It is
  hidden when the site already runs from the home screen. No push notifications.

## Service worker
- Pages (navigations) are always network first, so new events show up as soon as
  they are deployed. The last copy of a page is used only offline, then `/offline/`.
  Never serve HTML cache first.
- Only `/_astro/` (hashed) and `/fonts/` are cache first. Never touch other sites'
  requests (Umami, posters, Google, WhatsApp) or anything that isn't GET.
- When `sw.js` changes, bump `VERSION` in it so old caches are deleted.
- Emergency switch-off: replace the whole of `public/sw.js` with the lines below and
  push to `main`. Every visitor's browser clears the caches and drops the worker on
  its next visit.

  ```js
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => event.waitUntil(
    caches.keys().then((names) => Promise.all(names.map((name) => caches.delete(name))))
      .then(() => self.registration.unregister())));
  ```

## SEO and sharing
- JSON-LD: `Event` on event pages (`location` as Place, `organizer` as Organization,
  `offers` in INR, `isAccessibleForFree`, `eventStatus`); `Organization` on organiser
  pages; `Place` on venue pages; `BreadcrumbList` on all inner pages.
- OpenGraph and Twitter tags on every page. Each event gets a 1200×630 preview card;
  memorials and protests get the quiet design.
- Canonical URL on every page. The build generates `sitemap.xml` and `robots.txt`.
  Don't block AI crawlers.
- UTM tags only on links to organisers' own websites:
  `utm_source=<city>happenings&utm_medium=referral&utm_campaign=<event-slug>`.
  Never on wa.me, Instagram, Google Forms or payment links.

## Analytics (Umami)
Custom events: `register_click`, `share_click`, `whatsapp_click`, `calendar_add`, each
with `event_id` or `organiser_id`; `notify_interest` with `organiser_id`; `sponsor_click`
with `sponsor_id`; `channel_click` for the WhatsApp channel button; `install_click`
when someone opens the home-screen box and `app_installed` when the browser confirms an
install. Nothing personal.

## How to work
- Small fixes go straight to `main`. Bigger changes go on a branch, are checked on
  its preview, then merged.
- Before any change bigger than a small fix: state its size (small/medium/large) and
  rough time, offer the cheapest option, and wait for a go-ahead.
- No new dependency without saying why.
- Before saying "done": the build passes, pages are checked at 390px and 1280px,
  JSON-LD validates, and there are no console errors.

## Later, not now
- Sub-category filter, once a category has 10 or more upcoming events.
- Tag filter.
- "Most viewed", from Umami, after launch, once there is real traffic.

# FX4 Logistics: notes for Claude

The website for FX4 Logistics Inc., a locally owned trucking carrier (flatbed, step deck, dry van; no hopper or farm loads) with a new 25,000 sq ft warehouse, based at 23605 NE Halsey St, Ste C, Wood Village, Oregon, off I-84 exit 16. Robert Lazau (Golden Boy Productions) builds and runs it for the owner, Daniel. Read this before changing anything.

## Status: live

Live at **https://www.fx4logistics.com** (launch PR Nov 23, 2026). `DRAFT = false` in `src/data/business.ts`, so the draft banner is gone, search engines are allowed in, and the canonical, sitemap, share image and structured data are on.

- **Domain:** `www.fx4logistics.com` is the main address (`SITE_URL` in `src/seo.ts`). `fx4logistics.com` redirects to it (set in the Vercel project), and `vercel.json` redirects `fx-4-logistics.vercel.app` there too. DNS is at Squarespace Domains (A @ 76.76.21.21, CNAME www cname.vercel-dns.com). Never touch the Google Workspace email records there (MX, SPF, DKIM, the google verification CNAME).
- **Quote form:** sends through Robert's Web3Forms account to dispatch@fx4logistics.com. The access key is the `VITE_WEB3FORMS_ACCESS_KEY` environment variable in the Vercel project, set by Robert; it never goes in the code. Without it the form shows a "call or email us" message instead of pretending to send. Never submit the form as a test.
- **Photo slots:** the warehouse photo, the crew photo and the Warehousing and Driver Jobs hero photos are still missing. In draft mode they show as labeled gray frames; live, the frames are hidden and those heroes show the drawn scene. When a real photo arrives, add it to `src/data/photos.ts` and pass it to the page (`photo=` on `PageHero`, or replace the frame).
- **Safety numbers** (`SAFETY` in `business.ts`): re-checked on FMCSA SAFER on Nov 23, 2026 (24 months to Nov 17, 2026): 33 inspections, 0 driver out-of-service orders, 0 crashes, 8 power units, and a Satisfactory safety rating (compliance review, rated Apr 9, 2024; shown on Trucking and About). Re-check them every few months. Say exactly what the numbers say: the vehicle out-of-service rate is above the national average, so never call the record "clean" or "perfect" as a whole.
- **Analytics:** Vercel Web Analytics (`<Analytics />` in `src/main.tsx`; it has to be switched on in the Vercel project) with the same lead events as Robert's other client sites (`src/leadEvents.ts`): Call Click and Email Click (page + where on the page), Form Sent (page + what the request was for) and Form Error. Never send names, numbers, emails or message text.
- **IndexNow:** after a merge to main that changes the public site, `.github/workflows/indexnow.yml` runs `scripts/indexnow.py`: it waits for Vercel's deploy of that commit (the "Vercel" commit status), checks the key file is live, then sends every page in the live sitemap to IndexNow (Bing and the others that use it). Portal-only changes don't trigger it; run it by hand from the Actions tab (IndexNow, Run workflow). The key is `public/76fe6292451ecd6610d4ebb4e4a60190.txt` and is public by design: it only proves the site owns the submissions. Google doesn't use IndexNow; it reads the sitemap.
- **Google Business Profile:** Daniel sets it up under his own Google account and adds Robert as a manager (steps in his client hub, clients.robertlazau.com/fx4-vzfw).
- `<Ph>` placeholders: none left. With `DRAFT` off the build stops if one is added.

## How Robert works

- **Never commit to `main`.** Use a feature branch and open a pull request; Robert merges.
- **Keep commits few.** Vercel caps builds per day, so bundle related changes into one PR.
- **Show the change first.** For anything visual, send screenshots or a short video before opening the PR.
- **Don't invent facts.** No made-up prices, equipment counts, lanes, transit times, customer names, quotes or certifications. If something is unknown, it stays a `<Ph>` until Daniel answers. A quote on the site must be a real shipper's or broker's words, used with their permission; Daniel's own words are FX4 speaking, never a testimonial.
- **Never handle passwords, codes, keys or tokens.**

## Stack

- Vite, React 19, React Router 7 and Tailwind CSS 4.
- Vercel project `fx-4-logistics` (robertlazau-design's projects), linked to this repo; it's the only one that builds on every push (the old `fx4-logistics` project was deleted). A second project, `fx4-portal-demo`, isn't linked to the repo: it serves the old portal demo at `fx4-portal-demo.vercel.app/portal` (from the `portal-demo` branch) for showing Daniel without a Vercel login. Production branch is `main` and every pushed branch gets a preview build. Standard Protection is on: preview and per-build links need a Vercel login, but the production address `fx-4-logistics.vercel.app` is open to anyone with the link (draft mode keeps search engines out).
- Eight pages, each its own route and prerendered file: `/` (Home), `/trucking`, `/warehousing`, `/about`, `/service-area`, `/driver-jobs`, `/contact`, and `/privacy` (footer link only). To add one: a page in `src/pages/`, a `<Route>` in `src/App.tsx`, a title and description in `PAGE_META` (`src/seo.ts`) and, for the menu, an entry in `src/data/pages.ts`.
- Links between pages use React Router `<Link>`, so moving between pages doesn't reload; `App.tsx` scrolls to the top, updates the tab title and moves focus to the new page.
- The quote form lives on `/contact` only. Buttons elsewhere link there with some fields filled in through router state (`quoteFor()` in `src/data/quote.ts`), never through the address bar.
- `npm run build` builds the client, builds `src/entry-server.tsx` for the server and runs `scripts/prerender.mjs`, which writes one HTML file per page in `PAGE_META` (plus `404.html`) with its title, description and full text. Each page needs exactly one `<h1>`, and a page in `PAGE_META` without a route stops the build.
- `npm run lint` type-checks the site and the portal server; `npm test` runs the portal server's tests. `npm run dev` runs a local server (no prerender, no `/api`, so the portal runs as the demo).
- Fonts are served from the site itself, from the Fontsource packages (`src/fonts.ts`: Latin letters only, only the weights `index.css` uses), not from Google Fonts. `scripts/prerender.mjs` preloads Zilla Slab 700 and Source Sans 3 400; if headings or body text change weight, change the preload too.
- Every page shares one picture for link previews, `public/og-image.jpg` (1200x630, the night Peterbilt cropped past the roadside billboard), set in `SHARE_IMAGE` (`src/seo.ts`).

| File | What's in it |
| --- | --- |
| `src/data/business.ts` | `DRAFT` switch, contact and carrier details (USDOT, MC, phone, address), safety numbers, states, hauls, form choices |
| `src/data/pages.ts` | The menu: page paths and labels in order |
| `src/data/photos.ts` | FX4's own truck photos: file, alt text and crop for each; `srcSet()` for the full and half-size copies |
| `src/data/quote.ts` | Quote form fields and `quoteFor()`, which other pages use to prefill the Contact form |
| `src/seo.ts` | Titles and descriptions for every page, `SITE_URL`, the share image, and the structured data (live mode only): one connected graph per page (the page, the site, the company with its FMCSA record, the warehouse as a department, a Service on Trucking and Warehousing, breadcrumbs), typed with `schema-dts`. No prices, reviews or ratings in it until they're real |
| `src/fonts.ts` | The self-hosted brand fonts |
| `src/leadEvents.ts` | Call, email and quote-form events for Vercel Web Analytics |
| `src/pages/Home.tsx` | Short overview: hero with the quick quote, safety strip, one highway sign per page, call-to-delivery steps, quote band |
| `src/pages/Trucking.tsx` | Trailer cards, what we haul, why shippers stay, carrier packet |
| `src/pages/Warehousing.tsx` | Warehouse photo, facility data sheet, trucking + storage, imported freight (after customs only) |
| `src/pages/About.tsx` | Owner's note, company data sheet, FX4's day-or-night line (Daniel's words in FX4's voice; no customer quote yet) |
| `src/pages/ServiceArea.tsx` | States, local towns, main lanes, route map |
| `src/pages/DriverJobs.tsx` | Why drive for FX4, pay and home time, apply button |
| `src/pages/Contact.tsx` | Contact box and the request-for-quote form |
| `src/pages/Privacy.tsx` | Privacy and text messages: what the site and the portal keep, and the sign-in texts. Change it whenever what's collected changes |
| `src/pages/NotFound.tsx` | 404 page |
| `src/components/` | Header, Footer, PhoneBar, RouteMap, Ph, PageParts (page hero with breadcrumb and optional kicker line, quote band), Pic (a photo as WebP with a JPG fallback), Graphics (scene, shield, trailer drawings, exit arrow, icons), Logo (FX4's logo) |
| `src/effects.tsx` | Motion effects (see below) |
| `src/portal/`, `api/portal.ts` | The team portal under `/portal` and its server (see Team portal below) |
| `src/index.css` | Brand tokens and all styles |

## Team portal

The FX4 team portal (Option C in Robert's pitch deck; Daniel okayed the full build on Nov 23, 2026, due Mon Nov 30) at `www.fx4logistics.com/portal`. It lives in this repo but is not part of the public site. Until the server's settings are in Vercel it runs as the in-browser demo with sample data; the finish list, call agenda and shot list are in Robert's "FX4 Driver Portal: Finish List" sheet.

- **Back end (Robert's picks, Nov 23, 2026).** One Vercel Function, `api/portal.ts`: records in Neon Postgres (Vercel Marketplace, `DATABASE_URL`), report photos in a private Vercel Blob store, opened only through the function. Connect the store from the project's Storage tab: Vercel now connects it with its own short-lived OIDC credentials (`BLOB_STORE_ID`, no token to keep), and the function lets the Blob library sign in that way; an older `BLOB_READ_WRITE_TOKEN` works too (`photosOn()` turns photos on for either). Tables are created on the first request (`migrate()`, schema version in `portal_meta`). The free Neon database switches off when idle; a query that arrives while it's waking gets Neon's retryable error, and `whileWaking()` waits and asks again (up to 3 more tries, about 6 seconds). The file imports only npm packages, so Vercel runs it as is; `src/portal/types.ts` is shared types only.
- **Fills itself in as it's used (Robert, Nov 30, 2026).** Nothing waits on a list from Daniel: drivers ask to join, drivers add units, and Daniel keeps or changes each standard answer whenever he has a minute. A blank or empty database is a working portal.
- **Asking to join.** On the sign-in screen, "Not on the list? Ask to join" (`/portal/join`): name, cell, and whether to show the number to the team. The texted code proves the number (`join-send`, `join-check`, same limits as sign-in, at most 25 waiting at once). If that number is already on the list, the same code just signs that person in. Otherwise the person is saved with `pending` and the phone gets a cookie, but the server treats them like a signed-out phone (guides only) until the office taps "OK, they're FX4" on the Team list (`join-ok`) or "Not with FX4" (`join-no`: the row stays, the phone is switched off). The office gets an email when someone asks (if alerts are on) and a red line on the office home.
- **Units drivers add.** A signed-in driver adds a truck or trailer by the number painted on it, from the Units list, from a scanned sticker number that isn't listed, or from the report form (`unit-add`). It starts with the usual lock note, guides and blank specs for its kind (`UNIT_START` in `api/portal.ts`, kept equal to `UNIT_DEFAULTS` in `data.ts` by a test) and shows "New" until the office taps "Looks right" (`unit-ok`) or saves an edit. At most 30 unchecked at once, 10 a day per driver.
- **FX4's answers** (`src/portal/answers.tsx`). Every "Standard, to confirm" or "From Daniel" spot has a key (`start.<id>`, `guide.<slug>.<step title>`, `guide.<slug>`, `q.<name>`). On Questions for Daniel the office taps Keep it, Change it (FX4's own words; codes refused) or Back to standard; the `answers` table keeps every answer and the newest wins. Answers go only to signed-in phones. `hold` on a step (the crash-scene wording) means drivers see "ask David" instead of the standard answer until Daniel answers; those are listed first.
- **No pay in the portal (Robert, Nov 30, 2026).** The portal is for getting documents and problems to Daniel and David, not payroll: no payday, pay rates, time off or pay-back rules. Receipts stay, as photos sent in (the Receipts guide).
- **Guided tours on a practice copy (Robert, Nov 30, 2026).** "Show me how" buttons (office home, office sign-in, driver home, Start here) start a 2–3 minute tour: everything but one spot is dimmed and can't be tapped, a red ring pulses round the button to tap, an arrow bounces at it, and a card says what to do in a sentence or two, made so a grandma could follow it. The tours run on a practice copy (`startPractice` in `store.ts`): the demo's sample data plus a join request and a driver-added trailer, kept in that browser tab only (sessionStorage), with a green "Practice copy" bar. Nothing a trainee taps reaches the server; "Leave practice" loads the real portal again (the sign-in cookie is untouched). Steps are in `tours.ts` (a CSS selector and the button's words for each target, and what to do there: tap, change, type or look); `Tour.tsx` draws them and follows the motion rules (transform and opacity only, a still ring and arrow with reduce motion). Change a screen's buttons and the tour may lose its target: `tests/tour.test.ts` checks the wording, and the browser run-through checks every target is on its screen.
- **First time in (Robert, Nov 30, 2026, from the ease-of-use audit).** A driver's first visit on a phone shows a welcome card on Home (Take the tour, Start your first week, "I’ve got it"), remembered per person in `fx4-portal-welcome-v1:<id>`; a signed-out phone gets a "First time here?" card (Sign in or ask to join, the tour, the first-week page). The office home opens with a "Getting set up" checklist (tour, crash answer, send drivers the link, OK join requests, rules, units) until every step is done or someone taps Hide (`fx4-portal-setup-hidden-v1`); urgent and crash reports sit above it. Taking a tour is remembered in `fx4-portal-tour-taken-<office|driver>`. Drivers see a standard answer as "Usually … Not sure? Ask David." (never the office's "Standard, to confirm" notes); the office sees driver screens under a blue "this is what drivers see" bar with a way back. Names on screen: Problems (was Maintenance board), Rules and sign-offs (was Handbook and sign-offs), My truck or trailer (was Scan my trailer), Add photos, Sign out their phone (was Switch off).
- **Step photos.** A step's photo is `img` in `guides.ts`. Live, a step without one shows no photo spot; the demo still shows the labeled frame so Daniel sees what's left to shoot.
- **After a scan.** A signed-out phone that opens a unit from its sticker is asked to sign in, then lands back on that unit. On iPhone, a sticker scan opens Safari, and a portal saved to the home screen keeps its own sign-in, so a driver may sign in once in each.
- **Signing in.** Drivers: once per phone, a 6-digit code from Twilio Verify (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SID`; no A2P registration needed for Verify). The settings are trimmed, and a failed text logs Twilio's HTTP status and error code (never the number) in the function's runtime logs: 401 with error 20003 means the auth token in Vercel is wrong. A number Twilio rejects gets "doesn’t look right" instead of "try again". A text Twilio refuses doesn't count toward the 3-codes limit for that name or number, only toward the per-network one (20 an hour). A code goes out only when the driver taps "Text me the code", and sends are limited per name and per network. Office (`/portal/office`): Google sign-in, only the accounts in `OFFICE_EMAILS` (Daniel's and David's), checked on the server with `GOOGLE_CLIENT_ID`; the site's address must be an authorized JavaScript origin on that Google client, so office sign-in doesn't work on preview links. Sessions are a signed, HttpOnly cookie (`SESSION_SECRET`, 32+ characters): drivers' last 400 days, the office's 7. The office can switch off a driver's phones; leaving FX4 or a new number switches them off too.
- **Who sees what.** Signed out, or waiting for the office's OK: the guides, the first-week page and the sign-in names only (and standard answers, not FX4's). Drivers: units, the handbook, listed numbers, announcements, their own records, and open everyday problems on any unit (never others' crashes or inspections). The office: everything. Every office action is checked on the server.
- **Nothing is deleted.** Drivers add records; the office updates them; every change goes in the `changes` log. Each report shows the least time FX4 must keep it (`keepUntil` in `store.ts`: crashes 3 years, 49 CFR 390.15; roadside inspections 12 months, 396.9(d); everyday reports 3 months, like a daily inspection report, 396.11). The office can export the accident register, inspections, all reports and the sign-off record as CSV.
- **Alerts (Robert, Nov 23, 2026: email now, texts later).** Urgent reports and crashes email `ALERT_TO` from `ALERT_FROM` through Resend (`RESEND_API_KEY`); sending from an fx4logistics.com address needs Resend's DNS records on a subdomain, which Robert adds at Squarespace (never touch the Google Workspace records). Without them the office home says alerts aren't on. Alert texts need a registered number (A2P 10DLC) and the privacy page (`/privacy`).
- **The data layer** (`src/portal/store.ts`): every screen reads `usePortal()` and saves through `actions`. Live, actions change the screen, save on the server and refetch; errors show in a red bar. A driver's last copy is kept on the phone (`fx4-portal-live-v1`), and the offline worker (`portal-sw.js`, written by `scripts/prerender.mjs`) keeps the shell and built files, so guides, units and the team list open with no signal. Reports and sign-offs need signal. Demo: `localStorage` key `fx4-portal-demo-v3`, sample people, units and rules from `data.ts`, the yellow bar (which lists the settings live mode still needs).
- **Private by design.** Never linked from the public pages or the menu. `portal.html` has `noindex, nofollow` and the home-screen manifest; `vercel.json` sends every `/portal/...` address to it and adds `X-Robots-Tag`; `robots.txt` disallows `/portal`. Analytics and lead events skip `/portal` (`main.tsx`, `leadEvents.ts`): drivers aren't tracked.
- **Loads only when opened.** `App.tsx` lazy-loads `src/portal/PortalApp.tsx` for `/portal` paths, so the public pages don't download it. Its styles are `src/portal/portal.css`, and `index.css` has `@source not "./portal"`. The QR library loads only on the stickers screen; Google's sign-in script only on the office sign-in screen.
- **Never** put lock codes in the portal, sample or real: drivers get them from Daniel or David by phone (the server refuses a unit lock note that looks like a code). Never present sample people, units or rules as real, and never invent FX4 policy: unknowns show as "To fill in" or "From Daniel". The handbook goes in through the office side once FX4's lawyer has reviewed it.
- **Standard handbook (Robert, Nov 30, 2026).** `src/portal/handbook.ts` holds a starter driver handbook: 14 rules in FX4's plain voice, each with its source (49 CFR, U.S. Code, ORS) and an `ask` list of what only FX4 or its lawyer can answer. It shows on the office's Handbook and sign-offs screen, tagged "Standard, to confirm", with "Download it for the lawyer" (plain text). Drivers see none of it until the office taps "Use this rule", edits it and publishes it (then it's an ordinary rule with versions and sign-offs). Never publish it for Daniel. Check a fact at its source before changing it; `ask` lines never go in the rule text, and no pay.
- **Standard answers (Robert, Nov 16, 2026).** Where a "From Daniel" question has an industry-standard answer, the portal shows that answer, tagged "Standard, to confirm" (`std` on guide steps and Start steps, `fx4Std` on guides, `std` in `PORTAL_QUESTIONS`). Daniel keeps or changes each one. Base them on the federal rule or common fleet practice, never on a guess about FX4. Questions with no standard answer stay "Open".
- **Guides** (`src/portal/guides.ts`) name their source on screen (49 CFR, U.S. Code, Oregon DMV CDL manual, ODOT, IFTA, Schneider). Check a fact at its source before changing it. A `daniel` line shows as "From Daniel". Each step has a photo slot to shoot on FX4's equipment (106 slots; the shot list is in Robert's sheet). The tiedown calculator covers general freight (393.110) and sends logs, metal coils, machinery and other special loads to their own rule and to David.
- **Phones while driving.** Every driver screen opens with a one-line pull-over reminder (49 CFR 392.80 and 392.82). Never add anything that asks a driver to reply while driving.
- **Crashes and roadside inspections.** A crash report asks for the accident register's fields (49 CFR 390.15) and a roadside inspection report asks for the result; both fill `/portal/office/records` (DOT accident or not per 390.5, police and insurer copies filed, the 15-day repair sign-off per 396.9(d)).
- **Tests.** `npm test` runs `tests/portal-api.test.ts` (the server against a real Postgres in memory, PGlite, with fake texts, Google, photo storage and email: sign-in, joining, units, answers, reports, photos, exports, rules), `tests/portal-answers.test.ts` (every question has its own key; the held one; no pay) `tests/tour.test.ts` (the tours' wording: short sentences, the exact button named, a way out) and `tests/portal-handbook.test.ts` (the standard handbook fits the server's limits, names its sources and keeps pay, codes and open questions out; a failed text logs Twilio's code, never the number; the database wake-up retry).
- **Database changes.** `migrate()` runs every statement in `DDL` when `SCHEMA` changes, so each one must be safe to run again (`IF NOT EXISTS`). Schema 2 (Nov 30, 2026) added `pending` and `declined_at` on people, `checked` and `added_by` on units, and the `answers` table.
- QR stickers (`/portal/office/stickers`) point at `SITE_URL/portal/unit/<number>`.

| File | What's in it |
| --- | --- |
| `api/portal.ts` | The server: tables, sign-in, who may do what, reports and photos, alerts, CSV exports |
| `src/portal/types.ts` | Shapes shared by the screens and the server |
| `src/portal/store.ts` | The data layer: live, demo or practice, actions, keep-until dates |
| `src/portal/PortalApp.tsx` | Start-up, routes, header, tabs (signed in as the office: Office and Problems, with the count not fixed, in place of Home), the offline, error and demo bars |
| `src/portal/tours.ts`, `Tour.tsx` | The guided tours: steps for the office and driver tours; the dimmed screen, ring, arrow and card; the practice bar and "Show me how" buttons |
| `src/portal/Driver.tsx` | Home (with the first-visit welcome card), signing in on a phone, asking to join and waiting, trailer and truck pages (and adding one), report a problem, team, announcements |
| `src/portal/handbook.ts` | The standard handbook to start from: rules, sources, open questions, and the plain-text copy for the lawyer |
| `src/portal/answers.tsx` | The keys for every question only FX4 can answer, the held ones, and how a driver screen shows FX4's answer |
| `src/portal/Start.tsx` | New here? Start here: a new driver's first week |
| `src/portal/GuideScreens.tsx` | Guide list, one guide, the tiedown calculator |
| `src/portal/Rules.tsx` | Handbook with versioned sign-off |
| `src/portal/Admin.tsx` | Office: Google sign-in gate, overview (alerts, the "Getting set up" checklist, the driver link to share) and announcements, team list (join requests, add or edit people, sign out phones, leaving checklist), trucks and trailers (checking units drivers added), rules and sign-offs, the Problems board, crashes and inspections, questions for Daniel (keep or change) |
| `src/portal/Stickers.tsx` | Printable QR stickers |
| `src/portal/data.ts`, `guides.ts`, `ui.tsx`, `portal.css` | Sample data and unit defaults, guide steps, shared pieces, styles |

## Photos

- FX4's own truck photos (from Daniel, Nov 2026) live in `public/photos/`, each at full size and half size (`-sm`), as JPG and as a WebP copy (quality 72, about a third lighter), with GPS and camera data stripped. `src/data/photos.ts` lists them with alt text and crop; `<Pic>` shows one. A new photo needs all four files.
- Where they are: the Home hero (night Peterbilt), the Trucking hero (loaded flatbed) and its "On the road" row, the About and Service Area heroes, and the Driver Jobs frame (Peterbilt in snow).
- `PageHero` takes `photo={PHOTOS.x}` in place of `slot`; the hero then shows the photo under a darker gradient (`.has-photo`) instead of the drawn scene. Hero photos load first (`fetchPriority="high"`); everything else lazy-loads.
- Never caption a photo with a place, load or trailer type Daniel hasn't confirmed.

## Brand

- Logo: Daniel's FX4 logo (sent Nov 11, 2026), redrawn as a vector from his image files in `src/components/Logo.tsx`. `FX4Logo` is the full lockup with LOGISTICS (footer); `FX4Mark` is the letters alone for small spaces (header, favicon), where LOGISTICS would be too small to read, so the header sets "Logistics" as text beside it. Both take their colour from `currentColor`: ink on white, white on navy or ink. Don't stretch it or redraw its shapes; if Daniel sends the original vector file, swap in its paths. The favicon (`public/favicon.svg`, `favicon.ico`) and `apple-touch-icon.png` are the white mark on navy.
- Colors (CSS variables in `src/index.css`): ink `#0f1a2b`, navy `#1d3150`, navy-dark `#15243b`, Interstate red `#a8332a`, cream `#f6f3ec`, paper `#fffdf8`.
- Type: Zilla Slab for headings, Source Sans 3 for reading, IBM Plex Mono for the numbers a shipper checks (USDOT, MC, safety data, specs, labels).
- Trucking details are part of the look: the I-84 shield, USDOT/MC set like cab-door lettering, the bill-of-lading quick quote, the carrier packet, the facility and company data sheets, the highway guide signs on Home ("Exit 1–4") and the interstate route map. Keep new sections in that vernacular.

## Motion rules (the Golden Boy kit, same as RobertLazau.com)

- Only `transform` and `opacity` move (plus SVG stroke offsets and small paint-only touches). Never animate layout.
- Easing: `--ease` (`cubic-bezier(.16,1,.3,1)`) for reveals, `--ease-cut` for things that open or close.
- Every effect has a `prefers-reduced-motion` fallback that shows the finished state.
- Mouse-only effects sit behind `(hover: hover) and (pointer: fine)`.
- All text stays in the prerendered HTML. Never hide content until JavaScript runs, and never hide something that was on screen at load.
- No animation libraries. On phones, nothing may make the page scroll sideways.

## Effects (`src/effects.tsx`, styles in `index.css`)

| Effect | Where | What it does |
| --- | --- | --- |
| Headlight sweep (`.sweep`, CSS only) | Home hero scene | Warm light passes across the scene once at load, under the text. |
| Magnetic buttons (`.magnetic`, `usePageEffects`) | Quote, storage and apply buttons | The button leans toward the cursor. |
| Sign lift (`.sign`, CSS only) | Home page signs | On mouse hover the sign rises a little and its exit arrow nudges up and right. |
| Card light (`.rig`, `usePageEffects`) | Trailer cards | A soft red light follows the mouse; the truck nudges forward on hover. |
| Widescreen bars (`.lb`, `usePlayOnScroll`) | Warehousing photo | Bars open the first time it scrolls into view. |
| Route draw-in (`.map`, `usePlayOnScroll`) | Service Area route map | The interstate lines draw themselves, then the states and shields appear. |

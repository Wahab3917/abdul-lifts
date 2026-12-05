<h1 align="center">Abdul Lifts</h1>

<p align="center">
  <b>Powerlifting training, filmed and coached.</b><br>
  A mobile-first app where a lifter films their main lifts and a coach reviews them in the browser.
</p>

<p align="center">
  <a href="https://abdul-lifts.vercel.app"><b>Live app</b></a> ·
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#security">Security</a>
</p>

<p align="center">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-EDEAE3?style=flat-square&labelColor=141414">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-EDEAE3?style=flat-square&labelColor=141414&logo=nextdotjs&logoColor=EDEAE3">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-EDEAE3?style=flat-square&labelColor=141414&logo=typescript&logoColor=EDEAE3">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-RLS-EDEAE3?style=flat-square&labelColor=141414&logo=supabase&logoColor=EDEAE3">
  <img alt="Cloudflare R2" src="https://img.shields.io/badge/Cloudflare-R2%20%2B%20Workers-EDEAE3?style=flat-square&labelColor=141414&logo=cloudflare&logoColor=EDEAE3">
  <img alt="Runs on free tiers" src="https://img.shields.io/badge/cost-%240%2Fmonth-E8392E?style=flat-square&labelColor=141414">
</p>

<p align="center">
  <img src="docs/screenshots/hero.png" alt="Abdul Lifts on a phone: Home, Training week, a lift with video and coach markers, and Peaks" width="100%">
</p>

## Why this exists

I train three days a week and film my squat, bench and deadlift. My coach writes the plan in a spreadsheet and used to get my videos over WhatsApp. They were compressed to nothing, lost in the chat, and impossible to match to the right set.

Abdul Lifts replaces that. The plan comes straight from the coach's spreadsheet, every video is attached to the exact set it belongs to, and the coach's feedback comes back on the same screen.

It is a personal project for two people, not a product. It is open so others can read it, learn from it, or fork it for their own training.

## What it does

**For the lifter**
- Reads the coach's training spreadsheet from Dropbox and turns it into weeks, days and sets. Re-syncs daily, or on a button.
- Films a set, compresses the video on the phone, and uploads it straight to storage. Uploads keep going while you move around the app.
- Logs what was actually lifted (kg, reps, RPE) next to what the sheet planned, plus a note for the coach.
- Plays videos with 10 second skip, 0.5x to 2x speed, full screen, and the coach's markers on the timeline.
- Tracks meet-style peaks: three attempts per lift, made or missed, with the best total and the bodyweight multiple worked out from the attempts.
- Flags sheet typos. If a weight is more than 1.5x the training max, it shows the value divided by ten with a warning instead of a nonsense number.

**For the coach**
- A review queue of everything sent and not yet reviewed.
- A review screen with three lights, technique score 1 to 10, tags, a written remark, timestamped markers and an idea for next session. Editing a review marks it as new again.
- A desktop three-column view for reviewing at a desk.
- Read-only access to the programme and peaks. The coach can write reviews and nothing else.

**For anyone with the link**
- A public home page with the peak bests, bodyweight, height, DOTS and this week's training days. No videos, no notes, no reviews, no progress status.

## Screens

Everything below is the running app on a phone.

<table>
  <tr>
    <td align="center" valign="top" width="25%"><img src="docs/screenshots/01-home.png" alt="Home"><br><b>Home</b><br><sub>Training maxes, total and the week at a glance</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/screenshots/02-week.png" alt="Training week"><br><b>Training week</b><br><sub>The current week in red, with each day's status</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/screenshots/03-day.png" alt="Day"><br><b>Day</b><br><sub>Every set with its video, lights and plan</sub></td>
    <td align="center" valign="top" width="25%"><img src="docs/screenshots/04-lift.png" alt="Lift with video"><br><b>Lift</b><br><sub>Player with 10 second skip, speeds and full screen</sub></td>
  </tr>
  <tr>
    <td align="center" valign="top"><img src="docs/screenshots/05-review.png" alt="Coach review on a lift"><br><b>Coach review</b><br><sub>Lights, score, tags and timestamped markers</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/06-peaks.png" alt="Peaks"><br><b>Peaks</b><br><sub>Planned attempts, results and bests</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/07-upload.png" alt="Upload"><br><b>Upload</b><br><sub>Pick a set, add numbers, send to coach</sub></td>
    <td align="center" valign="top"><img src="docs/screenshots/08-public-home.png" alt="Public home"><br><b>Public home</b><br><sub>What a visitor sees without logging in</sub></td>
  </tr>
</table>

### Coach screens

The coach's accounts are private, so these are the approved designs the screens were built from.

<table>
  <tr>
    <td align="center" valign="top" width="50%"><img src="docs/screenshots/coach-queue.png" alt="Coach review queue design" width="300"><br><b>Review queue</b></td>
    <td align="center" valign="top" width="50%"><img src="design/Coach%20review.png" alt="Coach review screen design" width="300"><br><b>Review a lift</b></td>
  </tr>
</table>

<p align="center">
  <img src="design/Desktop%20coach%20view.png" alt="Desktop three-column review design" width="100%"><br>
  <b>Desktop review</b>
</p>

## How it works

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 70, "rankSpacing": 90, "padding": 24, "curve": "basis"}}}%%
flowchart TB
  Phone["Lifter's phone<br/>films, compresses to 720p<br/>and draws a poster frame"]
  Sheet["Coach's spreadsheet<br/>Dropbox link"]
  API["Next.js on Vercel"]
  DB[("Supabase Postgres<br/>row-level security")]
  R2[("Cloudflare R2<br/>video storage")]
  W["Cloudflare Worker<br/>checks the signature"]
  C["Coach's browser"]

  Phone -->|"(1) create row, then confirm"| API
  Phone -->|"(2) presigned PUT<br/>video and poster"| R2
  Sheet -->|"daily cron or Sync"| API
  API <-->|"every read and write"| DB
  API -->|"(3) signed, expiring link"| C
  C -->|"(4) plays with<br/>Range requests"| W
  W -->|"reads the file"| R2
```

**The video path.** The phone makes the video row through `/api/uploads`, compresses the file with [mediabunny](https://mediabunny.dev) (WebCodecs, about 720p) and draws a poster frame. It then asks for presigned URLs from `/api/uploads/[id]/urls` and PUTs the video and poster straight to R2, so the file never goes through the server. `/api/uploads/[id]/complete` confirms the file is in storage and only then marks the video as uploaded. A finished upload replaces the older video for that set.

**Playback.** The server only signs a link after Supabase's row-level security has let that user read the video. The link is an HMAC-SHA256 of the object key and an expiry time, valid for six hours. A small Cloudflare Worker checks the signature, supports HTTP Range requests so the player can seek, and streams from R2.

**The spreadsheet.** Weeks are found from tab names (`W1`, `C2W3`, `Deload 1`, peak tabs `P1`, `P2`). Anything else is skipped. Weights are formulas in the sheet, so the parser reads cached values and never re-evaluates them. A main lift's first row is the top set and the next row of the same lift is the follow-up. Sets are matched by day, name, role and occurrence rather than row number, so inserting a row in the sheet can't move a video to the wrong set. Rows that leave the sheet but have a video, note or review are kept and marked `removed_at`, never deleted.

**Peaks.** The coach plans attempts in a `P<n>` tab as text like `70/77.5/85`. A fourth number is a backup choice for the third attempt. Sync only writes the plan. The lifter records what was taken and whether it was made. The best lift per movement is calculated by a database trigger from made attempts only, so there are no hard-coded numbers anywhere.

## Security

A personal app can still hold private video, so access is enforced in the database and not only in the UI.

- **Row-level security on every table.** The lifter can read and write everything. The coach can read the programme and sent videos and can write only their own reviews. Visitors who aren't logged in can call a single function, `public_home()`, and nothing else. A SQL test suite ([`supabase/tests/rls_check.sql`](supabase/tests/rls_check.sql)) checks these rules, including that anonymous users and coaches can't read or write what they shouldn't.
- **No public signup.** The lifter account is created by hand and the lifter adds the coach from Settings. Roles can't be edited by the user.
- **Videos are never public.** Links are signed, expire, and are only issued after an access check. The coach sees a video only once it has been sent and fully uploaded.
- **Secrets stay on the server.** The Supabase service key, R2 keys and the signing secret are never sent to the browser. The cron endpoint compares its secret in constant time.
- **Hardened responses.** The app sends a frame-blocking policy, `nosniff`, a strict referrer policy and a locked-down permissions policy, and doesn't advertise its framework.

The page's JavaScript can be downloaded and read like any website's. It contains no keys or data.

## Tech stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript |
| Styling | Tailwind CSS 4 with the "Chalk & Iron" design tokens |
| Auth and data | Supabase (Auth, Postgres, row-level security) |
| Video storage | Cloudflare R2, served by a Cloudflare Worker |
| In-browser video | WebCodecs through mediabunny, presigned uploads with aws4fetch |
| Spreadsheet | SheetJS (`xlsx`) |
| Hosting | Vercel, with a daily cron job |

Everything runs inside the free tiers of Vercel, Supabase and Cloudflare.

## Design

The look is called **Chalk & Iron**, and the approved screens are in [`design/`](design). It uses a small, fixed palette:

| Colour | Hex | Use |
| --- | --- | --- |
| Chalk | `#EDEAE3` | Text, white lights, main buttons |
| Iron | `#141414` | Background |
| Steel | `#1C1C1C` `#2A2A2A` `#9C9A95` `#C9C6BF` | Surfaces, lines, muted and soft text |
| Red | `#E8392E` | One thing per screen: warnings, red lights, coach markers, the current week |

Barlow Condensed is used for numbers and one big title per screen, Inter for everything else. Lifts are told apart by name, never by colour. Tap targets are at least 44 px and safe areas are respected.

## Run it yourself

You need your own accounts: Supabase, Cloudflare (R2 and Workers), Vercel and a Dropbox share link to a spreadsheet. All have free plans.

> The parser expects a specific spreadsheet layout, described in [How it works](#how-it-works). To use your own template, adapt [`src/lib/sync/parse.ts`](src/lib/sync/parse.ts).

**1. Install**

```bash
git clone https://github.com/Wahab3917/abdul-lifts.git
cd abdul-lifts
pnpm install
cp .env.example .env.local
```

Node 20.9 or newer and [pnpm](https://pnpm.io) are required. Every variable in `.env.example` is explained in the file.

**2. Supabase**

1. Create a project, then switch off new signups under Authentication.
2. Link the CLI and apply the migrations and seed: `pnpm exec supabase link` then `pnpm db:push`.
3. Create the lifter in Authentication, then give them the role in the SQL editor:
   ```sql
   update public.profiles set role = 'lifter', name = 'Your name' where id = '<the new user id>';
   ```
4. Copy the project URL, publishable key and secret key into `.env.local`. The secret key bypasses row-level security and belongs only on the server.

**3. Video storage**

1. Create an R2 bucket named `abdul-lifts-videos` and an Object Read and Write API token for it.
2. Add a CORS rule on the bucket that allows `PUT` from your app's origin, so phones can upload directly.
3. Deploy the Worker from `worker/` and give it the signing secret (the same value as `VIDEO_URL_SECRET` in `.env.local`):
   ```bash
   cd worker
   pnpm dlx wrangler deploy
   pnpm dlx wrangler secret put VIDEO_URL_SECRET
   ```
4. Put the Worker's `workers.dev` address in `VIDEO_WORKER_URL`.

**4. Spreadsheet and cron**

Set `DROPBOX_SHEET_URL` to the share link of the spreadsheet and `CRON_SECRET` to a long random string (`openssl rand -hex 32`). Vercel calls `/api/sync` daily with that secret, and the lifter can also press **Sync** in the app.

**5. Run**

```bash
pnpm dev          # http://localhost:3000
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

To deploy, import the repo into Vercel and add the same environment variables there.

## Project layout

```
src/app/(app)/        Lifter screens: home, training, upload, peaks, videos, settings
src/app/coach/        Coach screens: queue, review, program, peaks, settings
src/app/api/          Uploads, poster repair, and the sync endpoint
src/components/       Shared UI: player, tables, nav, upload provider
src/lib/sync/         Spreadsheet download, parser, and sync runner
src/lib/              Auth, Supabase clients, R2 and signed video links
supabase/migrations/  Schema, row-level security, and the sync functions
supabase/tests/       SQL access-rule checks
worker/               Cloudflare Worker that serves videos with Range support
design/               The approved "Chalk & Iron" screens
```

## What's next

- A Stats tab (it's a placeholder today).
- Notifications when a review lands.
- Cleaning up storage for deleted or replaced videos.

## Contributing

This is a personal project, so I'm not looking for feature requests. Bug reports and fixes are welcome, and so are forks for your own training. Open an issue first for anything big.

## License

[MIT](LICENSE). Use it, change it, learn from it.

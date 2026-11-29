# Abdul Lifts

Personal powerlifting app for Abdul (lifter) and Wasiq (coach). Abdul uploads videos of his main lifts three days a week; Wasiq watches them in the browser and reviews them. Replaces sending videos over WhatsApp. Not commercial. MIT licensed.

Live URL: https://abdul-lifts.vercel.app
Mobile first. Desktop is a wider layout of the same app, not a separate product.

## Stack

- Next.js (App Router) + TypeScript + Tailwind, deployed on Vercel (free plan)
- Supabase: auth, Postgres, row-level security (free plan)
- Cloudflare R2 for video storage, served through a Cloudflare Worker on workers.dev (free plan)
- SheetJS (`xlsx`) to read the training spreadsheet

Keep everything inside free tiers. Ask before adding any paid service or new dependency that isn't listed here.

## Commands

Package manager is pnpm (npm isn't installed on this machine). Next.js 16 with `cacheComponents` on.
- dev: `pnpm dev`
- lint / typecheck: `pnpm lint` and `pnpm exec tsc --noEmit`
- build: `pnpm build`
- database: migrations in `supabase/migrations`, seed in `supabase/seed.sql`. Apply with `pnpm db:push` (linked remote project, includes seed). The user runs this, not Claude.
- Access rules are in `supabase/migrations/*_rls.sql`. Anonymous visitors only get `public_home()`.
- Run lint and typecheck before saying a task is done.

## Roles and access

- **Lifter (Abdul):** full read/write on everything.
- **Coach (Wasiq):** invite-only. Reads everything Abdul shares; writes only reviews (lights, technique score, tags, remark, timestamp markers, idea for next session).
- **Public (no login):** home page only. Shows Peak bests, bodyweight, height, DOTS, and this week's days and lifts (no filmed or not-started status). No videos, notes or reviews.
- Enforce all of this with Supabase RLS, not just in the UI.

## The training spreadsheet

- Lives in Wasiq's Dropbox. Abdul has a view-only shared link. Download it server-side by changing the link to `dl=1`. Store the link in `DROPBOX_SHEET_URL`.
- Sheet (tab) names: `W1`–`W6` (cycle 1), `C2W1`–`C2W6`, `C3W1`–`C3W6`, `Deload 1`–`Deload 3`, and `Notes ` (trailing space). `W4 (2)` is an old tab: skip it. The plan keeps changing, so derive blocks from tab names (`W<n>`, `C<c>W<n>`, `Deload <n>`) and skip anything else.
- Peak tabs `P<n>` (or `Peak <n>`) hold Wasiq's planned meet attempts: header `Exercise | Weight | RPE`, rows Squat / Bench / Deadlift with Weight as text like `70/77.5/85` (numbers after the third are backup choices for the 3rd, e.g. `85/95/105/115`), and notes rows below. Sync writes only the plan (`planned_kg`, `planned_alt_kg`, `peaks.notes`); Abdul records what happened (kg taken, made or missed, video) in the app. Peaks are personal milestones, not judged meets: no judges' lights. A peak whose tab disappears is left as it is. Bests come only from attempts: the heaviest made attempt per lift becomes `peaks.<lift>_kg` via the `peak_bests` trigger (null when none).
- Maxes are per tab (deloads already use the next cycle's maxes). Cycle 1 has none, so show its percentages instead of weights.
- Each week tab has blocks starting with a row whose column A is `Day 1`, `Day 2` or `Day 3`, followed by a header row: `Exercise | Weight | RPE | Set | Rep | Notes | Tonneage`. Day 3 in some tabs has a shorter header row; don't rely on it.
- Training maxes are in columns I–J ("Data entry"): `Squat max`, `Bench max`, `Deadlift max`.
- Weights are formulas (percent × max, back-offs as a percent off the top set). Read cached values; do not re-evaluate formulas.
- **Main lifts** have a Weight. They come in pairs: the first row is the **top set** (Set = 1), the next row with the same exercise is the **follow-up** (Set > 1).
- **Accessories** have no Weight and an RPE (usually 9).
- `Rep` can be text (`AMRAP`). Keep it as a string.
- Round displayed weights to 1 decimal; keep the raw value too.
- **Sanity check:** if a main-lift weight is more than 1.5× that lift's training max, flag it, store the raw value, and show the value ÷ 10 with a warning. Known case: C3W2 Day 1 squat has `=(650/100)*J3` instead of 65.
- Sync: a "Sync now" button plus a daily Vercel cron (`/api/sync`, `CRON_SECRET`). Upsert weeks by sheet name, days by week + number, and exercises by day + name + role + occurrence (not row position, so inserted rows can't move videos). Never delete or overwrite videos, notes or reviews: rows that leave the sheet but have them are kept with `removed_at`.
- Parser tests run on the real sheet from a scratch folder; the sheet's contents never go in the repo.

## Data (Supabase)

Suggested tables, adjust if there's a better shape:
- `profiles` (id, role `lifter` | `coach`, name)
- `blocks` (cycle 1–3, deloads, peaks) and `weeks` (sheet_name, block, number)
- `days` (week, number, lifter_note, session_rpe)
- `exercises` (day, position, name, weight_kg, weight_raw, rpe, sets, reps, notes, role `top` | `followup` | `accessory`, flagged)
- `videos` (exercise, r2_key, poster_key, duration_s, actual_kg, actual_reps, actual_rpe, lifter_note)
- `reviews` (video, coach, lights bool[3], technique 1–10, tags text[], remark, next_idea, markers jsonb `[{t, text}]`)
- `maxes` (block, squat, bench, deadlift)
- `peaks` (name, date, bodyweight_kg) and `peak_attempts` (peak, lift, attempt 1–3, planned kg, kg taken, made, video)

Known facts: Peak bests are worked out from the recorded attempts (not fixed numbers). Bodyweight 53 kg, height 165 cm (5′5″). Cycle 3 maxes 100 / 87.5 / 115; next block 110 / 95 / 125.

## Video

- Compress on the phone before upload (target 720p, roughly 20 MB per minute) using WebCodecs; fall back to uploading the original if the browser can't.
- Upload straight to R2 with a presigned PUT URL from a Next.js route handler. Uploads must keep going if the screen changes.
- Make files faststart (metadata at the front) and generate a poster image so playback starts instantly.
- Serve through the Worker with HTTP Range support. Only signed-in users can get video URLs.
- Player needs: 0.5× / 1× / 1.5× / 2× speed, 10-second back and forward, full screen, timestamp markers from coach reviews. (Frame stepping was dropped at Abdul's request.)
- How it's built: `/api/uploads` creates the `videos` row, `/api/uploads/[id]/urls` presigns PUTs (aws4fetch), the phone compresses with mediabunny (`src/lib/compress.ts`) and uploads from `UploadProvider` in the `(app)` layout, then `/api/uploads/[id]/complete` sets `uploaded_at`. The coach only sees videos that are sent and uploaded. One video per set: a finished upload replaces the older one and its review.
- Keys: `videos/<id>` and `posters/<id>` (no extension; content type is in R2 metadata). Playback links are signed per request (`src/lib/video-urls.ts`, HMAC with `VIDEO_URL_SECRET`) and checked by the Worker in `worker/` (deploy with `pnpm dlx wrangler deploy` from that folder).

## Design: "Chalk & Iron"

The approved designs are screenshots in `design/` — match them.

Colours (only these):
- Chalk `#EDEAE3`: text, white lights, main buttons
- Iron `#141414`: background. Steel greys: surface `#1C1C1C`, lines `#2A2A2A`, muted text `#9C9A95`, soft text `#C9C6BF`
- Red `#E8392E`: one thing per screen (warnings, red lights, coach markers, current week, Log in, Send to coach)

Type: Barlow Condensed (700/800) for numbers and one big uppercase title per screen. Inter for everything else, sentence case.

Rules:
- No card around every section. Use thin dividers; boxes only for videos, inputs and buttons.
- No small uppercase grey labels above sections.
- No middle-dot separators in text.
- Plain copy ("Log in", "Send to coach", "2 to review").
- One way of showing status per screen.
- One dominant number per screen; supporting numbers smaller.
- Lifts are told apart by name, never by colour. Meet lights are white or red.
- Tap targets at least 44 px. Respect safe areas on phones.

## Screens

Lifter: Home (lifter), Home (public), Log in, Training week, Day, Lift (with the Day sheet panel that slides up over the lower half while the video keeps playing), Upload, Peaks, Peak attempt.
Coach: Review queue, Review a lift (three lights, technique 1–10, tags, remark, markers, idea for next session), Desktop three-column review view.
- Coach lands on `/coach/home` (Abdul's Home, read-only, with "N to review"). Other coach routes live under `/coach` (`src/app/coach`, guarded by `requireCoach()` in its layout): `/coach` queue, `/coach/review/[id]`, `/coach/program/...` (read-only, same `WeekView`/`DayView` as Abdul's Training with `coach`), `/coach/peaks`. `/queue` redirects to `/coach`.
- Reviews: one per coach and video, saved with `saveReview` (upsert). Editing a review clears `seen_at` so it shows as new again; Abdul marks reviews seen through `mark_reviews_seen()` (he can't edit reviews). The player is shared (`src/components/player/Player.tsx`); `seekPlayer(t)` jumps it from review markers.

## Working style

- Build in phases; finish and check one before starting the next.
- Use plan mode for anything touching more than a couple of files.
- Never commit secrets. Keep them in `.env.local` and list the names in `.env.example`.
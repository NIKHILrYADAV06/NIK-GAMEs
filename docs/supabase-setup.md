# NIK RACE — Supabase setup (accounts, global records, dashboard)

The game is a static site, so real-world ("global") high records need a small
online database. NIK RACE uses [Supabase](https://supabase.com) (free tier is
plenty): player accounts via Supabase Auth, records in Postgres, leaderboards
through REST views with Row Level Security.

Until these variables are set, the game works exactly as before — the
dashboard shows on-device stats and the Global tab explains this setup.

## 1. Create the Supabase project

1. Sign up at <https://supabase.com> and click **New project**.
2. Pick a name/region, set a database password, wait for provisioning.

## 2. Create the tables

1. Open your project → **SQL Editor** → **New query**.
2. Paste the whole contents of [`supabase/schema.sql`](../supabase/schema.sql) and **Run**.
   This creates `profiles`, `scores`, `drive_scores`, the auto-profile trigger,
   RLS policies, and the `leaderboard_best` / `drive_leaderboard_best` views.

## 3. Enable email accounts

1. Go to **Authentication → Providers → Email**: enable it.
2. **Confirm email (recommended ON):** new players confirm via a link in their
   mailbox, then sign in inside the game. If you turn it OFF, sign-up signs the
   player in immediately (handy for testing).
3. (Optional later) Add Google/GitHub OAuth providers in the same screen —
   the game currently ships email + password sign-in.

## 4. Connect the game (URL + anon key)

1. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
   The anon key is designed to be public: RLS only allows signed-in users to
   insert *their own* rows and anyone to read leaderboards. Never use the
   `service_role` key in the website.
> The game also ships with this project's public anon key built in as a fallback (`src/cloud/supabase.ts`), so the deployed game connects out of the box. The env vars below override that fallback (useful for staging/other projects).

2. Set these environment variables:

   | Where | How |
   | --- | --- |
   | Local dev | Copy `.env.example` to `.env.local` and fill in the values |
   | Netlify | Site settings → Environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), then redeploy |
   | Vercel | Project → Settings → Environment Variables, then redeploy |
   | GitHub Pages | Repo → Settings → Secrets → Actions: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the deploy workflow passes them to the build), then push/redeploy |

3. Redeploy the site. Vite embeds `VITE_*` variables at build time, so a
   rebuild is required after changing them.

## 5. Test it

1. Open the game → Dashboard button (top-right on the start screen) → **Account** tab.
2. Create an account (email + password + driver name).
3. Finish a Typing GP or Drive GP race — the result submits to your board automatically.
4. Open the **Global** tab: your record should appear on the leaderboard.
5. In Supabase → **Table Editor**, confirm rows in `scores` / `drive_scores`.

Existing on-device records are not uploaded automatically. After signing in,
open **Global → Sync my local bests** once to publish your current personal
bests. (Only your own non-seeded records are synced; the built-in CPU records
to beat are never uploaded.)

## How it works / security notes

- Signed-in players submit results with their own JWT. RLS policies
  (`auth.uid() = user_id`) reject inserts for anyone else, all updates, and
  all deletes — records are append-only. The client also clamps every value
  (WPM ≤ 400, accuracy ≤ 100, score bounds, …) and the schema re-checks them
  with `CHECK` constraints.
- Leaderboards read from views that keep each player's best score per
  mode+difficulty (typing) and best time per track (Drive).
- Accounts, sessions, and refresh tokens live in Supabase Auth; the browser
  only stores the session in `localStorage` (`nik-race.cloud.session.v1`).
- This keeps records tamper-resistant for a casual leaderboard, but the
  client still reports its own results (competitive anti-cheat would need a
  server that replays/validates runs).

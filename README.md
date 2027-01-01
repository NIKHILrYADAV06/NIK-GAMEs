# APEX GP — Racing

A fast 3D arcade racing game built with **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Three.js**. Race Grands Prix offline against AI rivals, jump into one-tap **quick matches**, or host **private rooms** and **1v1 duels** with friends over public MQTT relays. Earn coins, grow your garage, and chase global circuit records.

---

## Features

- **Offline Grand Prix** — multi-lap races against 5 AI rivals with corner braking, traffic avoidance and gentle rubber-banding.
- **Quick Match** — one tap pairs you with another real racer (host auto-launches the race); **Quick 1V1 Duel** does the same head-to-head.
- **Private rooms & 1v1 duels** — host or join with a 5-letter code or an invite link (`?drive=CODE&duel=1`). Rooms hold up to 6 racers; duels are exactly two cars, winner takes all.
- **Nitro system** — hold to boost (drains the tank, +top speed, FOV surge, blue exhaust flames); refill by drafting, overtaking, near misses and clean laps.
- **4 racing circuits** — Riviera Coast (palms, sunset), Neon Night GP (cyan towers), Noir Downtown (monochrome street circuit) and Alpine Ridge (pines + peaks), each with distinct layouts, kerbs, scenery, lap counts and coin multipliers.
- **HD 3D presentation** — procedurally sculpted cars (extruded profiles, clearcoat paint, glass canopies, spoked wheels with steering), HDRI-style environment lighting, normal-mapped asphalt, soft contact shadows, spring suspension, neon underglow and speed-scaled motion blur.
- **Garage, paint shop & coins** — win coins in every race (+300 daily reward), buy faster cars (PHANTOM → ULTRAVIOLET), then customize paint, stripes, rear wing, rims and underglow. Stats (SPD/HND/NTR) shown per car. Everything persists on-device.
- **Records & dashboard** — career stats, personal bests per circuit, recent race feed, and (with a free Supabase account) global per-circuit leaderboards.
- **Sound & motion** — procedural engine note tied to speed, countdown beeps, nitro whoosh, crash thuds, overtake blips and finish jingle; animated countdown lights, callouts, mini-map and live standings.
- **Mobile + desktop controls**

| Drive action | Desktop / laptop | Touch / mobile |
| --- | --- | --- |
| Steer | `←` `→` or `A` `D` | Bottom-left pads |
| Accelerate | `W` / `↑` (or auto-throttle) | Auto-throttle, or **GAS** pad |
| Brake | `S` / `↓` | **BRK** button |
| Nitro boost | Hold `Space` or `Shift` | Hold **NITRO** button |
| Pause / resume | `Esc` or `P` | Pause button (top-right) |

---

## Getting Started

### Prerequisites

- **Node.js** `20+` (Node `22` recommended) and `npm`

### Local Development

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (by default `http://localhost:5173/`).

### Production Build & Preview

```bash
npm run build
npm run preview
```

`vite-plugin-singlefile` bundles the production build into a self-contained `dist/index.html`.

---

## Project Structure

```text
├── .github/workflows/deploy.yml   # GitHub Pages deployment workflow
├── netlify.toml                   # Netlify build & SPA redirect config
├── vercel.json                    # Vercel build & SPA rewrite config
├── index.html
└── src/
    ├── App.tsx                    # Menu shell: garage/records entry, race modes, quick-match flow
    ├── index.css                  # Tailwind v4 styles, animations & responsive helpers
    ├── main.tsx                   # React entry + optional ?relay= override
    ├── components/
    │   ├── CarPreview.tsx         # SVG car livery preview
    │   ├── DashboardModal.tsx     # Career stats, PBs, global boards, account
    │   ├── GarageModal.tsx        # 6-car garage + paint shop
    │   └── LoadingScreen.tsx      # Boot splash overlay
    ├── cloud/
    │   ├── supabase.ts            # Dependency-free Supabase Auth + PostgREST client
    │   └── useCloudSession.ts     # Reactive cloud session hook
    ├── drive/
    │   ├── DriveGame.tsx          # 3D race renderer, lobby, HUD, results
    │   ├── sim.ts                 # Arcade driving simulation on sampled circuits
    │   ├── tracks.ts              # Circuit definitions + curve sampling
    │   ├── carFactory.ts          # Procedural detailed GT car builder
    │   ├── cars.ts                # Garage catalog, performance meta, economy constants
    │   ├── net.ts                 # Room multiplayer over MQTT relays (10 Hz state)
    │   ├── matchmaking.ts         # Quick-match queue (grid + duel) over the relays
    │   ├── audio.ts               # Procedural engine + race FX audio
    │   ├── storage.ts             # Prefs, wallet, customization, records, history (localStorage)
    │   ├── types.ts               # Shared racing types (liveries, wallet, records)
    │   └── visualFx.ts            # HDRI environments, normal maps, shadow/glow textures
    └── utils/
        └── cn.ts                  # className helper
```

---

## Accounts, Dashboard & Global Records

- **User dashboard**: profile card, lifetime stats (races, wins, coins), personal
  bests per circuit, and recent race history. Works fully on-device with no setup.
- **Accounts & global leaderboards (optional, Supabase):** sign in with
  email + password to publish your best finish time per circuit to worldwide
  boards. Records are append-only and protected by Postgres Row Level Security,
  so players can only submit their own results.
- Setup is a one-time, free-tier Supabase project: create the project, run
  [`supabase/schema.sql`](supabase/schema.sql), then set the
  `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` build environment variables.
  Full walkthrough: [`docs/supabase-setup.md`](docs/supabase-setup.md).

## Deployment

Preconfigured for static hosting (output directory: `dist`, build command: `npm run build`):

- **Netlify**: Drag and drop `dist` in Netlify Drop, run `npx netlify-cli deploy --prod --dir=dist`, or connect the repo using `netlify.toml`.
- **Vercel**: Run `npx vercel --prod` or import the repository using `vercel.json`.
- **GitHub Pages**: Push to `main` to trigger `.github/workflows/deploy.yml` (enable **Settings → Pages → Source: GitHub Actions**).

## 3D Models — Cars & Circuits

Race cars are real-time 3D models from the
[Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets),
loaded with three.js `GLTFLoader` (`src/drive/carModel.ts`) and re-skinned per
livery (two-tone paint, rims, underglow, wing pack) in `src/drive/carFactory.ts`.
The original procedural car remains as an automatic fallback while models load
or if a model file is unavailable.

- `public/models/car-concept.glb` — **Car Concept** coupe by the Khronos Group,
  [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/).
- `public/models/milk-truck.glb` — **Cesium Milk Truck** by Cesium,
  [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/). Its branded body
  texture is replaced with a plain tint in-game (trademarks excluded upstream).

Circuits are dressed with real 3D scenery from
[mintdotgg/free-low-poly-models](https://github.com/mintdotgg/free-low-poly-models)
(CC0-1.0, `public/models/track/*.glb`, loaded by `src/drive/trackModel.ts`):
modeled palms/pines/oaks, rocks, a snowy mountain ring, skyline buildings,
grandstands, lamps, apex cones, street barriers and billboards — baked into
merged instanced meshes around the spline road, with the original procedural
scenery as automatic fallback. The billboard's brand artwork is dropped at
load, like the milk truck's livery.

Full notices: [`public/models/ATTRIBUTION.md`](public/models/ATTRIBUTION.md).

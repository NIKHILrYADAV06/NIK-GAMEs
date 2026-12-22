# NIK RACE — Grand Prix Typing

A fast-paced, monochrome-styled arcade typing racer built with **React 19**, **TypeScript**, **Tailwind CSS v4**, and an **HTML5 Canvas** racing engine. Type words cleanly to surge down the circuit, draft behind rivals (**NIKHIL**, **MANAV**, and **ANAND**) in their slipstream, fire Nitro Overdrive, and race solo, against your Personal Best ghost, or live with up to 4 human drivers.

---

## Features

- **Two Game Modes**
  - **Grand Prix (`GP`)**: Head-to-head distance sprint (`220m`, `320m`, or `440m`) against 3 rivals with podium bonuses.
  - **Blitz (`60s`)**: 60-second endless score rush where clean **Turbo** words add `+1.5s` to the clock.
- **Three Speed Tiers**
  - **STREET** (`220m`, `~36 WPM`, `1.0× PTS`)
  - **GT PRO** (`320m`, `~55 WPM`, `1.2× PTS`)
  - **APEX F1** (`440m`, `~76 WPM`, `1.45× PTS`)
- **Slipstream & Nitro Mechanics**
  - Typing consecutive characters builds a streak multiplier (`×1` up to `×6`).
  - Staying inside a rival's slipstream window (`4.5m`–`34m` behind) activates **DRAFT** for bonus word surge and score.
  - Filling the Nitro gauge unlocks **OVERDRIVE ×2** (`Shift` / `Enter` on desktop, or the thumb Nitro bar on touch devices).
- **Car Garage (6 Liveries)**
  - Choose between **PHANTOM**, **INFERNO**, **CHROME**, **VENOM**, **SOLARIS**, and **ULTRAVIOLET** with unique stripe and rear-wing aero styles, persisted locally and synced in online rooms.
- **3D Chase Cam & 2D Classic Modes (`Three.js` + Canvas)**
  - Default **3D Chase Cam** renders sculpted 3D GT cars (with rotating wheels, custom stripes, rear wings, exhaust afterburners, and floating driver badges), 3D milestone gantries, roadside lights/trees, 3D slipstream ribbons, 3D particles, and a wireframe `PB GHOST` car over WebGL (with automatic 2D fallback and a **3D / 2D** toggle inside **TUNE**).
- **Track & Word Customization (`TUNE`)**
  - **Camera View**: Switch between **3D CHASE CAM** and **2D CLASSIC**.
  - **Track Themes**: **RIVIERA** (golden-hour coast), **NOIR B&W** (high-contrast monochrome), and **NEON NIGHT** (cyber midnight).
  - **Word Packs**: **STANDARD**, **CODE / DEV**, **HARD VOCAB**, and **CUSTOM** (paste your own practice text).
  - **Personal Best Ghost Car**: Records your best solo run per mode and difficulty and renders a translucent `PB GHOST` car on your lane with live `+m` / `-m` deltas.
- **Post-Race Telemetry & Local Records**
  - Tracks WPM, peak WPM, accuracy, max streak, overtakes, clean words, and **top weak keys** (`KEYS`) on the results card.
  - Saves top runs to `localStorage` with mode and difficulty filters.
- **Online & Same-Device Multiplayer**
  - Host or join 4-driver rooms using a 5-character room code or shareable `?room=CODE` link over public MQTT-over-WebSocket relays (`wss://broker.emqx.io:8084/mqtt`, `wss://broker.hivemq.com:8884/mqtt`, `wss://test.mosquitto.org:8081/mqtt`), or play offline across browser tabs via `BroadcastChannel` (**THIS DEVICE**). Any open grid seats are filled by CPU rivals.
- **Procedural Audio & Home Music**
  - Web Audio engine sounds, keystrokes, nitro boosts, and finish fanfare (`src/game/audio.ts`), plus procedural home-screen music (`src/game/music.ts`) with optional `/audio/on-and-on.mp3` playback if placed in `public/audio/`.
- **Responsive Across Devices**
  - Adapts across desktop, tablet, mobile portrait, and landscape viewports with a built-in low-latency touch QWERTY keyboard and haptic feedback.

---

## Controls

| Action | Desktop Keyboard | Touch / Mobile |
| --- | --- | --- |
| Type active word | `A`–`Z` | On-screen QWERTY pad |
| Activate Nitro Overdrive | `Shift` or `Enter` | Tap **NITRO** bar |
| Start / Restart / Resume | `Enter` | Tap primary button |
| Pause / Close modal | `Esc` | Tap **Pause** / **Close** |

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
    ├── App.tsx                    # App shell, game loop, input & modal state
    ├── index.css                  # Tailwind v4 styles, animations & responsive helpers
    ├── components/
    │   ├── CarPreview.tsx         # SVG car livery preview
    │   ├── CountdownOverlay.tsx   # Start gantry lights & GO! banner
    │   ├── GarageModal.tsx        # 6-car livery picker
    │   ├── HighScoresModal.tsx    # Local records table with mode/class filters
    │   ├── HudBar.tsx             # Live placement/timer, telemetry & progress track
    │   ├── LoadingScreen.tsx      # Boot splash overlay
    │   ├── MultiplayerModal.tsx   # Online relay & same-device room lobby
    │   ├── PauseOverlay.tsx       # Pause menu
    │   ├── ResultsOverlay.tsx     # Photo-finish standings, weak keys & PB delta
    │   ├── StartOverlay.tsx       # Home screen & mode/tier controls
    │   ├── TouchKeyboard.tsx      # Custom touch QWERTY keyboard + Nitro bar
    │   ├── TrackConfigModal.tsx   # Track theme, word pack & PB ghost settings
    │   └── TypingDeck.tsx         # Word conveyor, combo & Nitro bar
    ├── game/
    │   ├── audio.ts               # Procedural Web Audio race SFX & engine synth
    │   ├── constants.ts           # Physics tuning, difficulties, cars & themes
    │   ├── engine.ts              # Core simulation, ghost recording & stats
    │   ├── music.ts               # Home-screen synth loop / optional MP3 player
    │   ├── renderer.ts            # 60fps HTML5 Canvas 2D track & car renderer
    │   ├── renderer3d.ts          # 60fps Three.js WebGL 3D chase-cam renderer
    │   ├── storage.ts             # localStorage prefs, high scores & ghost runs
    │   ├── types.ts               # Shared TypeScript interfaces
    │   └── words.ts               # Standard, coding, hard & custom word decks
    └── net/
        ├── protocol.ts            # Room wire protocol & validation
        ├── session.ts             # Host/guest lobby & state sync
        └── transport.ts           # MQTT WebSocket relay & BroadcastChannel
```

---

## Deployment

Preconfigured for static hosting (output directory: `dist`, build command: `npm run build`):

- **Netlify**: Drag and drop `dist` in Netlify Drop, run `npx netlify-cli deploy --prod --dir=dist`, or connect the repo using `netlify.toml`.
- **Vercel**: Run `npx vercel --prod` or import the repository using `vercel.json`.
- **GitHub Pages**: Push to `main` to trigger `.github/workflows/deploy.yml` (enable **Settings → Pages → Source: GitHub Actions**).

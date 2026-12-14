# NIK RACE — Online Multiplayer Racing Platform
### Improvement plan: product, architecture, responsive design, and delivery roadmap

**Document owner:** Nikhil Yadav · **Version:** 1.0 · **Status:** Proposed
**Current build:** React 19 + Vite 7 + Tailwind 4 (single-file static bundle) · canvas race renderer · typing engine · MQTT-relay online rooms · offline service worker
**Target:** a professional, cross-device online multiplayer racing platform with an Apple-minimal design language

---

## 1. Executive summary

NIK RACE today is a polished single-player typing racer with a working online lobby prototype. It has the three ingredients that usually take months to build: a fun core loop, a real-time canvas presentation layer, and a functioning network path. What it does *not* yet have is the platform layer around that loop — identity, fair ranked play, progression, social features, and the operational discipline (telemetry, CI, device QA) that makes a game feel professional on every screen size.

This plan turns the prototype into a platform in **five delivery phases over roughly 14–16 weeks**, in an order that keeps the game shippable at every step:

1. **Harden what exists** — responsive pass across devices, design tokens, CI, telemetry.
2. **Give players an identity** — accounts, cloud saves, cross-device sync, global leaderboards.
3. **Make online real** — authoritative regional race servers, matchmaking, reconnection, ranked integrity.
4. **Make it sticky** — seasons, ranks, progression, garage economy, cosmetics.
5. **Make it social** — friends, parties, spectating, replays, tournaments.

Two decisions shape everything else:

- **The public relay stays as "casual rooms"; ranked play moves to authoritative servers.** The relay is excellent for zero-cost, zero-backend casual play, but it cannot validate results, so it must never power a ranked ladder.
- **Responsive is not a phase, it is a constraint on every component.** The plan defines a device matrix, a typography/spacing token set, and per-device layout rules so that every new feature ships mobile-first.

---

## 2. Design principles (Apple-minimal)

| Principle | What it means in NIK RACE |
|---|---|
| **One idea per screen** | Start screen = choose car + race. Race screen = type + read the road. Results = how you did. Never two competing calls to action. |
| **Content is the interface** | The race canvas *is* the hero. Chrome stays monochrome, translucent, and out of the way; colour comes from cars and race lights only. |
| **Motion with intent** | 180–320 ms, `cubic-bezier(0.22, 1, 0.36, 1)`. Animate state changes only (countdown, overtake, results), never decoration. Respect `prefers-reduced-motion`. |
| **Materials, not borders** | Blurred black materials (`backdrop-blur` + 70–90% black) with 1px white/12 strokes; no drop-shadow stacks, no gradients as fill. |
| **Typography does the hierarchy** | Display italic for race numbers and titles (Chakra Petch), mono tabular for metrics (JetBrains Mono), Inter for body. Three families, no more. |
| **Touch first, keyboard equal** | Every action reachable with one thumb; hardware keyboard is a first-class accelerator, not a requirement. |
| **Quiet defaults** | Sound on, haptics on for touch, no confetti outside the podium moment, no notifications unless invited. |

**Design tokens to formalise (Phase 0)**

```text
Space:      4 · 8 · 12 · 16 · 24 · 32 · 48 · 64        (8pt grid)
Radius:     8 · 12 · 16 · 24 · 32 (cards) · 999 (pills)
Type:       11 / 13 / 15 / 17 / 22 / 28 / clamp(40,9vw,92) display
Weight:     500 body · 600 labels · 700 display · 800 mono metrics
Color:      #000 base · #0A0A0A surface · white/04–24 strokes
            white/56–72 secondary text · single accent = livery colour
Motion:     fast 140 ms · base 220 ms · slow 320 ms · spring for sheets
Elevation:  material-1 (blur 12, 80% black) · material-2 (blur 24, 92% black)
Haptics:    7 ms key · 14 ms word · 28 ms typo · [22,22,46] nitro
```

---

## 3. Current state audit

| Area | What exists | Gap for a platform |
|---|---|---|
| Core loop | Typing drives speed; GP & Blitz modes; 3 difficulty tiers; nitro, draft, overtakes, combos | No daily/weekly objectives, no tutorial ramps, no practice mode |
| Presentation | 60 fps canvas, procedural road, particles, car liveries, wing/stripe variants | No replay, no photo finish, no spectator camera |
| Garage | 6 selectable cars, persisted locally | Cosmetics are free/flat; no unlocks, rarity, or ownership |
| Online | Host-authoritative rooms over public MQTT relay; same-device BroadcastChannel; lobby with grid + CPU fill; position sync @ ~11 Hz; AI takeover on drop | No accounts, no matchmaking, no ranked integrity, no reconnection, no parties, no server authority |
| Offline | Service-worker shell, offline detection, local scores | No background sync of queued results; no install prompt/manifest |
| Data | `localStorage` prefs + top-40 scores | No profiles, no cross-device sync, no global leaderboard, no analytics |
| Quality | Type-checked, builds clean, manual smoke tests | No CI, no automated browser tests, no device matrix, no error telemetry |

---

## 4. Responsive & multi-device strategy

### 4.1 Device matrix

| Class | Reference viewports | Layout rules | Input |
|---|---|---|---|
| Small phone | 320×568, 375×667 | Condensed start screen (hide tagline + keycap hint), single-column deck, full-width CTA, 44px min targets | Touch keyboard + hardware |
| Modern phone | 390×844, 430×932 | Full start screen, garage strip scrolls horizontally, safe-area padding | Touch keyboard, thumb nitro bar |
| Phone landscape | 844×390, 932×430 | Two-column start screen (hero left, controls right), auto-compact HUD, stage min-height reduced, keyboard collapses to 2 rows + nitro | Touch / hardware |
| Tablet portrait | 768×1024, 834×1194 | Wider deck (`max-w-5xl`), bigger car previews, CTA + garage side by side | Touch + keyboard |
| Tablet landscape | 1024×768, 1194×834 | Persistent garage rail, race canvas at 16:9-ish crop, HUD top bar two zones | Touch + keyboard |
| Laptop | 1280×800, 1440×900 | Centered max-w-6xl stage, side panel for standings | Keyboard + mouse |
| Desktop | 1920×1080, 2560×1440 | Scaled stage with safe max canvas density, standings sidebar, hotkeys legend | Keyboard + mouse |
| TV / console browser | 1920×1080 @3 m | 10-foot mode: +25% type scale, focus ring navigation, no small print | Gamepad / remote |

### 4.2 Layout technique

- **Fluid first:** all type and spacing use `clamp()` and token scales; breakpoints only change *structure*, never merely nudge sizes.
- **Height-aware, not just width-aware:** landscape phones and short windows are handled with `@media (max-height: 520px)` utility classes (`.hide-short`, `.tight-short`), because a 4" height is the real constraint in landscape play.
- **Container-driven components:** garage, standings, and results use container queries so the same card works in a phone sheet and a desktop rail.
- **Dynamic viewport units:** `100dvh` everywhere; `env(safe-area-inset-*)` on all edges (already partially in place).
- **Orientation changes:** the `ResizeObserver` already re-renders the canvas; extend it to recompute layout mode (portrait/landscape) once per change, not per frame.
- **No iOS zoom traps:** every focusable input is ≥16px on coarse pointers (name, room code, search).
- **Touch targets:** minimum 44×44 CSS px on `pointer: coarse`; icon buttons grow to 40–44px, list rows to 56px.

### 4.3 Input parity

| Action | Touch | Keyboard | Gamepad (planned) |
|---|---|---|---|
| Start race | Tap CTA | `Enter` / `Space` | `A` |
| Type | On-screen keyboard | Hardware keys | — (typing-only game) |
| Nitro | Thumb bar | `Shift` / `Enter` | `X` |
| Pause | HUD button | `Esc` | `Menu` |
| Change car | Garage cards | `←/→` + `Enter` | D-pad |

### 4.4 Performance budgets (per device class)

| Budget | Small phone | Phone | Tablet / desktop |
|---|---|---|---|
| First contentful paint (4G) | < 2.0 s | < 1.8 s | < 1.2 s |
| App JS (gzip, initial) | ≤ 150 KB | ≤ 150 KB | ≤ 180 KB |
| Frame time during race | ≤ 16.7 ms (drop render scale to 1.5× DPR if missed) | same | same |
| Input → visual feedback | ≤ 50 ms | ≤ 50 ms | ≤ 35 ms |
| Memory | ≤ 120 MB | ≤ 150 MB | ≤ 250 MB |
| Offline reload | works after one visit | works | works |

> **Immediate note:** the current bundle is ~239 KB gzip, of which ~117 KB is `mqtt`. Phase 0 targets ≤ 150 KB initial by (a) switching the build from the inlined single-file output to hashed multi-asset output so the online transport can live in a lazy chunk, and (b) trimming the MQTT client to its WebSocket-only path. Until then the service worker hides the cost on repeat visits.

---

## 5. Feature roadmap

### Phase 0 — Foundation & responsive hardening (1 week)
**Goal:** every device feels intentional; every release is measurable.

- Device matrix pass (phone, landscape, tablet, laptop, desktop) + `max-height` adaptations.
- Token sheet in Tailwind theme; replace ad-hoc values in the top 10 components.
- 44px touch targets under `pointer: coarse`; 16px inputs to stop iOS zoom.
- CI: typecheck + build + Lighthouse budget + Playwright smoke on 3 viewports.
- Telemetry v1: anonymous session events (race start/end, mode, device class, FPS p50/p05, errors).
- Lazy-load the online transport; trim MQTT to the browser path.

**Exit criteria:** start screen fits without scrolling on 375×667 and 844×390; race is playable on all six reference viewports; CI green; bundle ≤ 180 KB gzip.

### Phase 1 — Identity & persistence (3 weeks)
- **Accounts:** Apple/Google + email magic link. Guest mode stays first-class; "claim your guest progress" flow.
- **Cloud profile:** driver name, garage ownership, prefs, stats, cross-device sync.
- **Global leaderboards:** per mode × tier × season, paginated, with "around me" view and anti-abuse filters.
- **Result submission:** server validates run payload (WPM envelope, keystroke timing, duration vs distance) before writing a score.
- **Offline queue:** results/telemetry buffered locally and synced on reconnect (reuse the service worker + IndexedDB).

**Exit criteria:** race on phone, continue on laptop with the same profile and scores; leaderboard writes rejected when physics/typing invariants fail.

### Phase 2 — Authoritative online racing (5 weeks)
- **Game servers:** Node/Go rooms at 20–30 Hz authoritative ticks, regional (Mumbai, Frankfurt, Virginia, Singapore), WebSocket + WebTransport, automatic region pick with p95 RTT probe.
- **Room lifecycle:** create/join by code (keep existing UX), quick-match queue, 4-seat cap, CPU fill after 12 s, graceful bot takeover on disconnect, 30 s reconnect window.
- **Netcode:** client-side prediction of own car (already local), server reconciliation every tick, interpolation buffer 100–150 ms for peers, input sequence numbers, lag compensation for overtakes.
- **Instanced positions:** server owns `x` and finish times; clients never publish authoritative positions.
- **Fairness:** keystroke rate sanity, minimum interval per character, server-measured race duration; soft flags → shadow queue, not bans.
- **Fallback:** public relay remains as "Casual rooms (beta)" when regions are unavailable.

**Exit criteria:** p95 peer-to-peer visual error < 1.5 car lengths; < 2% of races with a desync/reconnect failure; ranked results verified server-side.

### Phase 3 — Competitive layer (4 weeks)
- **Ranked ladder:** placement races, MMR from placement + WPM/accuracy, seven tiers with intra-tier progress, seasonal soft reset.
- **Seasons:** 6-week arcs, seasonal car livery rewards, rank badges, end-of-season recap.
- **Progression:** driver XP, garage unlocks, rarity tiers (common → legendary), daily objectives ("win 2 GP races", "hit 80 WPM"), streaks.
- **Economy:** earned credits only in v1 (no purchase), cosmetic-only, deterministic drop tables.
- **Career stats:** distance, best WPM, accuracy, placements, favourite car, streaks; shareable card image.

**Exit criteria:** a new player reaches a fair ranked match within 60 s; reward economy reviewed for grind/pay-to-win risk (none by design).

### Phase 4 — Social & spectacle (3 weeks)
- **Friends & parties:** invite links, party of 4, party leader starts, presence.
- **Spectating:** join as spectator, camera follows leader or selected driver, commentator mode with timed splits.
- **Replays:** deterministic input recording per race, shareable links, 30-day retention.
- **Tournaments:** bracket events (16/32), scheduled, auto check-in, prize = cosmetic.
- **Photo finish & podium:** cinematic 3-beat finish overlay, shareable 9:16 clip (canvas capture).

**Exit criteria:** party of 4 completes back-to-back races without leaving the room; replay of any ranked race reproduces the same finish order.

### Phase 5 — Platform polish & scale (3 weeks)
- **PWA install flow** with manifest + icons + offline library of tracks/cars.
- **Accessibility:** full keyboard navigation, focus rings, AA contrast audit, `prefers-reduced-motion`, colour-blind-safe liveries, screen-reader race summary.
- **Localisation:** EN first; strings externalised (Hindi, Marathi, Spanish next).
- **10-foot mode** for TV/console browsers, gamepad menus.
- **Ops:** load test 10k concurrent rooms, cost dashboard, on-call runbook, status page.

---

## 6. Architecture

### 6.1 Current (v1) — static, serverless

```mermaid
flowchart LR
  A[Browser<br/>React + Canvas engine] -->|WSS JSON| R[(Public MQTT relay<br/>EMQX / HiveMQ / Mosquitto)]
  R --> B[Other browsers]
  A --> C[localStorage prefs + scores]
  A --> D[Service worker offline shell]
  A -. same device .-> E[BroadcastChannel]
```

**Strengths:** zero backend, free, instant deploys, works offline.
**Limits:** no identity, no authority, no persistence beyond one device, public room topics, relay reliability is not contractual.

### 6.2 Target (v2) — hybrid platform

```mermaid
flowchart TB
  subgraph Client
    UI[React UI shell<br/>design system]
    ENG[Race engine<br/>prediction + interpolation]
    NET[Net client<br/>WS / WebTransport]
    OFF[Offline queue<br/>IndexedDB + SW]
  end

  subgraph Edge
    CDN[CDN / static hosting<br/>Pages or Vercel]
    API[Edge API<br/>auth, profiles, results]
  end

  subgraph Regions
    GS1[Game server · Mumbai]
    GS2[Game server · Frankfurt]
    GS3[Game server · Virginia]
    GS4[Game server · Singapore]
  end

  subgraph Data
    PG[(Postgres<br/>profiles, seasons, scores)]
    RD[(Redis<br/>queues, presence, rate limits)]
    OBJ[(Object store<br/>replays, share cards)]
  end

  UI --> ENG --> NET
  NET -->|authoritative ticks| GS1
  NET -->|region failover| GS2
  UI --> API --> PG
  API --> RD
  GS1 --> PG
  GS1 --> OBJ
  UI --> OFF --> API
  CDN --> UI
```

**Key decisions**

| Concern | Decision | Rationale |
|---|---|---|
| Realtime transport | WebSocket with WebTransport upgrade path | Ubiquitous, simple ops; WebTransport later for lossy-friendly streams |
| Authority | Server-authoritative positions and finish times | Required for ranked integrity; typing input is cheap to send (keystrokes, not physics) |
| Tick rate | 20 Hz state, 30 Hz movement integration | Typing game: human reaction dominates; bandwidth stays < 4 KB/s/player |
| Matchmaking | Redis queue + MMR buckets, bot fill | Fast matches at low population |
| Data store | Postgres (Neon/Supabase) + Redis | Relational seasons/leaderboards; Redis for presence/queues |
| Deployment | Static CDN + regional containers (Fly.io/Render) | Cheap, low-ops, multi-region |
| Casual play | Keep MQTT relay + BroadcastChannel | Free, offline-friendly, zero maintenance |

### 6.3 Netcode model

```text
Client (60 fps)            Server (20 Hz authoritative)         Peers
────────────────           ─────────────────────────────        ─────────────
local input seq++   ──►    validate tick inputs
predict own car            integrate x += v·dt
                           publish snapshot {tick, racers[]}  ──►  buffer + interpolate
reconcile to snapshot ◄──  (correction only if |Δ| > ε)
```

- **Inputs:** keystroke events (char, timestamp, seq) + nitro, batched every 50 ms.
- **Snapshots:** id, x, vx, finished, finishTime, flags — ~120 bytes for 4 racers.
- **Reconciliation:** snap own car only when error > 0.75 m; smooth with a 120 ms blend.
- **Interpolation:** peers rendered 120 ms in the past; extrapolate ≤ 150 ms on packet loss.
- **Anti-cheat signals:** chars/sec cap, monotonic seq, WPM vs distance cross-check, impossible accuracy at speed, repeated identical timing patterns.
- **Reconnect:** 30 s grace, bot drives meanwhile, state restored from server snapshot.

### 6.4 Data model (v2 sketch)

```text
profiles(id, handle, email_hash, created_at, region, prefs_json)
garage(profile_id, car_id, owned_at, rarity, livery_skin)
races(id, mode, tier, season_id, started_at, duration_ms, track_seed)
race_participants(race_id, profile_id, placement, wpm, accuracy, car_id, verified)
seasons(id, name, starts_at, ends_at, reward_json)
ratings(profile_id, season_id, mmr, tier, placement_races_done)
leaderboards(season_id, mode, tier, profile_id, best_score, verified_at)
objectives(profile_id, key, progress, claimed_at)
replays(id, race_id, payload_uri, expires_at)
```

---

## 7. Implementation roadmap

| Phase | Weeks | Theme | Headline deliverables | Team |
|---|---|---|---|---|
| 0 | 1 | Foundation | Responsive matrix, tokens, CI, telemetry, bundle trim | 1 FE |
| 1 | 2–4 | Identity | Auth, cloud profile, global leaderboards, verified results, offline queue | 1 FE, 1 BE |
| 2 | 5–9 | Real online | Regional authoritative servers, matchmaking, reconnection, anti-cheat v1 | 1 FE, 2 BE |
| 3 | 10–13 | Competitive | Ranked, seasons, progression, garage economy | 1 FE, 1 BE, 1 design |
| 4 | 14–16 | Social | Parties, spectating, replays, tournaments | 1 FE, 2 BE |
| 5 | 17–19 | Polish & scale | PWA, a11y, i18n, 10-foot mode, load test, runbooks | 1 FE, 1 SRE |

**Milestones**
- **M1 (end wk 1):** "Fits every screen" — no scrolling start screen on the six reference viewports.
- **M2 (end wk 4):** "Same driver everywhere" — account + cloud saves + verified leaderboard.
- **M3 (end wk 9):** "Real race" — ranked-ready authoritative online with reconnection.
- **M4 (end wk 13):** "Season One" — ranked ladder, rewards, progression shipped.
- **M5 (end wk 16):** "Play with friends" — parties, spectating, replays.
- **M6 (end wk 19):** "Launch candidate" — a11y, i18n, load-tested, monitored.

**Cadence:** weekly demo on real devices, two-week behind-the-flag feature flags, trunk-based with preview deploys per PR.

---

## 8. QA, telemetry, and metrics

| Layer | Tooling / policy |
|---|---|
| Unit | Engine maths (velocity decay, placement, scoring), protocol parsing, session state machine |
| Integration | Host/guest flows over an in-process broker; engine remote-racer interpolation |
| Browser E2E | Playwright projects: iPhone SE, iPhone 15, Pixel 7, iPad, laptop 1280, desktop 1920; landscape variants |
| Visual | Snapshot screenshots per device class on key screens (start, lobby, race, results) |
| Performance | Lighthouse CI budgets; in-game FPS probe reporting p50/p05 per device class |
| Telemetry | Anonymous events + opt-in crash reporting; no PII in event payloads |
| Accessibility | axe checks in CI; manual VoiceOver/TalkBack pass each phase |

**North-star metrics**
- Race completion rate ≥ 92%
- Online match fill < 60 s at p75 (with bot fill)
- p95 peer visual error < 1.5 car lengths
- Crash-free sessions ≥ 99.5%
- D7 retention ≥ 25% for players with ≥ 3 races
- Median WPM improvement +12% after 10 races (proof the game teaches)

---

## 9. Risks & mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Public relay outage or rate limits | Casual online dies | Multi-relay failover (exists) + "play offline" messaging; ranked never depends on it |
| Cheating on client-authoritative casual rooms | Leaderboard trust | Ranked on authoritative servers only; verified results for global scores |
| Game-server cost creep | Burn | Autoscale to zero between matches; per-region caps; casual traffic stays on relay |
| Mobile keyboard layout bugs across OSes | Playability | Touch-first custom keyboard (exists) + device lab + 44px targets |
| iOS PWA limitations (no push, storage eviction) | Retention | In-app reminders, IndexedDB with navigator.storage.persist(), cloud sync |
| Bundle growth from realtime stack | Slow first load | Lazy chunks per feature, 150 KB initial budget enforced in CI |
| Scope creep across five phases | Delay | Phase exit criteria are contractual; anything else goes to the icebox |

---

## 10. Immediate backlog (next 10 tickets)

1. **Responsive tokens** — extract spacing/type/radius tokens into Tailwind theme; replace magic values.
2. **Short-viewport pass** — `@media (max-height: 520px)` condensation for start screen, HUD, deck, keyboard.
3. **Touch targets ≥ 44px** under `pointer: coarse` (HUD icons, garage cards, modal buttons).
4. **iOS zoom fix** — 16px inputs for name + room code.
5. **Landscape gameplay** — stage min-height drop, 2-row compact keyboard, nitro bar prominence.
6. **Tablet layouts** — `max-w-5xl` deck, side-by-side garage/CTA, larger previews.
7. **Lazy-load online transport** — split `mqtt` into a chunk; show "connecting" skeleton.
8. **CI pipeline** — typecheck, build, Playwright smoke (3 viewports), Lighthouse budget.
9. **Telemetry v1** — device class, FPS percentiles, race outcome, error events.
10. **Device QA checklist** — written pass criteria for the six reference viewports.

---

## 11. What ships first (this branch)

The responsive slice already implemented alongside this plan:

- **Height-aware layout helpers** (`.hide-short`, `.tight-short`, `.stage-short`) for landscape phones and small windows.
- **Touch-target scaling** for utility and HUD buttons on coarse pointers.
- **No-zoom inputs** (16px minimum) on touch devices.
- **Improved touch detection** (coarse pointer *or* touch points on narrow screens).
- **Tighter mobile typography/spacing** on the start screen, garage strip, and results sheet.

Everything else in Phase 0 is queued as tickets 1–10 above.

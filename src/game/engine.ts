import {
  BLITZ_DURATION_SECONDS,
  BLITZ_TURBO_TIME_BONUS,
  COMBO_THRESHOLDS,
  COUNTDOWN_BEAT_SECONDS,
  DEFAULT_CAR_ID,
  DIFFICULTIES,
  DRAFT_BONUS_FACTOR,
  DRAFT_MAX_GAP_M,
  DRAFT_MIN_GAP_M,
  GO_BANNER_SECONDS,
  IDLE_COAST_MPS,
  MAX_CALLOUTS,
  MAX_PARTICLES,
  MAX_SKID_MARKS,
  METERS_PER_CHAR,
  NITRO_CHAR_GAIN,
  NITRO_CRUISE_BOOST_MPS,
  NITRO_DURATION_SECONDS,
  NITRO_TURBO_MULTIPLIER,
  NITRO_WORD_BONUS,
  PERFECT_WORD_METERS_PER_CHAR,
  PLACEMENT_BONUSES,
  PLAYER_LANE,
  RIVAL_ROSTER,
  VELOCITY_DRAG_K,
  WORD_FINISH_METERS_PER_CHAR,
  WORD_QUEUE_LENGTH,
  getCarById,
  wpmToMetersPerSecond,
} from "./constants";
import type {
  CarLivery,
  CompletedWordEcho,
  DifficultyId,
  FloatingCallout,
  GameAudioEvent,
  GameMode,
  GamePhase,
  GhostRun,
  GhostSample,
  HudSnapshot,
  OnlineRacer,
  Particle,
  RacerState,
  SkidMark,
  TrackThemeId,
  WeakKeyStat,
  WordEntry,
  WordPackId,
} from "./types";
import type { RacerNetState } from "../net/protocol";
import { WordDeck } from "./words";

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onAudio: (event: GameAudioEvent) => void;
  onHaptic?: (kind: "key" | "typo" | "word" | "nitro" | "overtake" | "finish") => void;
  onRaceFinish?: (snapshot: HudSnapshot) => void;
}

const CONFETTI_COLORS = ["#FF4D2D", "#FFBE0B", "#FFF7E8", "#2DD4BF", "#60A5FA", "#FB7185"];

// Each CPU rival drives to its own permanent skill rating instead of the raw
// roster WPM, so the field spreads naturally and ANAND stays the benchmark.
const RIVAL_SKILL: Record<number, number> = { 0: 1.012, 1: 0.972, 3: 1.046 };

export class TypingRaceEngine {
  phase: GamePhase = "start";
  mode: GameMode;
  difficulty: DifficultyId;

  racers: RacerState[] = [];
  particles: Particle[] = [];
  skidMarks: SkidMark[] = [];
  callouts: FloatingCallout[] = [];

  cameraX = 0;
  cameraLead = 0;
  cameraZoomPulse = 0;
  shakeIntensity = 0;
  shakeX = 0;
  shakeY = 0;
  shakeAngle = 0;
  nitroVisual = 0; // smooth 0..1 visual blend
  worldTime = 0;
  finishBannerFlash = 0;
  draftTarget: RacerState | null = null;
  draftIntensity = 0; // smooth 0..1
  playerLivery: CarLivery;
  trackTheme: TrackThemeId = "sunset";
  wordPack: WordPackId = "standard";
  customText = "";
  ghostEnabled = true;
  ghostRun: GhostRun | null = null;
  ghostX: number | null = null;
  /** Human peers currently linked into this race (empty for solo play). */
  onlineRacers: OnlineRacer[] = [];
  /** 1v1 challenge: the grid is just the player and the linked challenger. */
  duelMode = false;

  private deck: WordDeck;
  private wordBuffer: WordEntry[] = [];
  private charIndex = 0;
  private currentWordHadMistake = false;
  private lastCompleted: CompletedWordEcho | null = null;
  private mistakeKeys: Record<string, number> = {};
  private ghostSamples: GhostSample[] = [];
  private ghostSampleAccum = 0;

  private countdownTimer = 0;
  private countdownStep = 3;
  private goBannerTimer = 0;

  private score = 0;
  private correctChars = 0;
  private mistakes = 0;
  private streak = 0;
  private maxStreak = 0;
  private multiplier = 1;
  private wordsCompleted = 0;
  private perfectWords = 0;
  private overtakes = 0;
  private peakWpm = 0;
  private smoothedWpm = 0;
  private finishBonus = 0;
  private accuracyBonus = 0;

  private nitro = 0;
  private nitroActive = false;
  private nitroTimeLeft = 0;
  private nitroReadyAnnounced = false;

  private elapsedTime = 0;
  private timeRemaining = BLITZ_DURATION_SECONDS;
  private idleSinceInput = 0;
  private smokeAccum = 0;
  private rivalSmokeAccum = 0;
  private nitroParticleAccum = 0;
  private hudEmitAccum = 0;
  private nextCalloutId = 1;
  private aheadOfIds = new Set<string>();
  private finishConfettiTimer = 0;
  private finishConfettiBursts = 0;

  private typoSeq = 0;
  private wordSeq = 0;
  private comboSeq = 0;
  private nitroSeq = 0;
  private overtakeSeq = 0;

  private callbacks: EngineCallbacks;

  constructor(initialMode: GameMode, initialDifficulty: DifficultyId, callbacks: EngineCallbacks) {
    this.mode = initialMode;
    this.difficulty = initialDifficulty;
    this.playerLivery = getCarById(DEFAULT_CAR_ID).livery;
    this.callbacks = callbacks;
    this.deck = new WordDeck(initialDifficulty);
    this.setupDemoScene();
    this.emitHud();
  }

  setConfig(mode: GameMode, difficulty: DifficultyId): void {
    this.mode = mode;
    this.difficulty = difficulty;
    if (this.phase === "start") {
      this.deck.reset(difficulty, this.wordPack, this.customText);
      this.refillWords();
      this.emitHud();
    }
  }

  setWordPack(pack: WordPackId, customText: string): void {
    this.wordPack = pack;
    this.customText = customText;
    if (this.phase === "start") {
      this.deck.reset(this.difficulty, pack, customText);
      this.refillWords();
      this.emitHud();
    }
  }

  setTrackTheme(theme: TrackThemeId): void {
    this.trackTheme = theme;
  }

  setGhostConfig(enabled: boolean, ghost: GhostRun | null): void {
    this.ghostEnabled = enabled;
    this.ghostRun = ghost;
    if (this.phase !== "racing") {
      this.ghostX = null;
    }
  }

  getRecordedGhost(): GhostRun | null {
    if (this.onlineRacers.length > 0 || this.ghostSamples.length < 2) return null;
    const player = this.getPlayer();
    return {
      mode: this.mode,
      difficulty: this.difficulty,
      wpm: Math.round(this.smoothedWpm),
      score: this.score,
      timeSeconds: Number(this.elapsedTime.toFixed(2)),
      distanceMeters: Math.max(0, Math.round(player.x)),
      samples: this.ghostSamples.slice(),
      createdAt: Date.now(),
    };
  }

  getPlayer(): RacerState {
    return this.racers.find((r) => r.isPlayer) ?? this.racers[0];
  }

  setPlayerCar(carId: string): void {
    this.playerLivery = getCarById(carId).livery;
    const player = this.racers.find((r) => r.isPlayer);
    if (player) player.livery = this.playerLivery;
    this.emitHud();
  }

  /** Apply a paint-shop customized livery (keeps the selected car id). */
  setPlayerLivery(livery: import("./types").CarLivery): void {
    this.playerLivery = livery;
    const player = this.racers.find((r) => r.isPlayer);
    if (player) player.livery = this.playerLivery;
    this.emitHud();
  }

  /**
   * Sync the humans in the room. In the lobby this rebuilds the demo grid so peers
   * show up instantly; mid-race it only reconciles existing remote slots (never
   * teleporting cars), handing a departed peer back to the AI.
   */
  /**
   * Toggle the 1v1 duel grid. In the lobby/demo phase the scene rebuilds so
   * the grid instantly shrinks to player + challenger (or grows back).
   */
  setDuelMode(on: boolean): void {
    if (this.duelMode === on) return;
    this.duelMode = on;
    if (this.phase === "start") {
      this.setupDemoScene();
      this.emitHud();
    }
  }

  setOnlineRoster(racers: OnlineRacer[]): void {
    this.onlineRacers = racers.slice(0, 3);
    if (this.phase === "start") {
      this.setupDemoScene();
      this.emitHud();
      return;
    }

    let changed = false;
    for (const racer of this.racers) {
      if (!racer.remote) continue;
      const peer = this.onlineRacers.find((p) => p.id === racer.id);
      if (!peer) {
        racer.remote = false;
        racer.baseTargetWpm = DIFFICULTIES[this.difficulty].rivalWpms[1];
        racer.surgeTimer = 2 + Math.random() * 3;
        changed = true;
        continue;
      }
      if (racer.name !== peer.name) {
        racer.name = peer.name;
        changed = true;
      }
      const livery = getCarById(peer.carId).livery;
      if (racer.livery !== livery) {
        racer.livery = livery;
        changed = true;
      }
    }
    if (changed) this.emitHud();
  }

  applyRemoteState(id: string, state: RacerNetState): void {
    const racer = this.racers.find((r) => r.remote && r.id === id);
    if (!racer || !state || !Number.isFinite(state.x)) return;
    const cfg = DIFFICULTIES[this.difficulty];
    const maxX = this.mode === "gp" ? cfg.distanceMeters + 80 : 100_000;
    const nextX = Math.max(0, Math.min(maxX, state.x));

    // Progress never runs backwards; ignore stale packets (relay QoS 0 can reorder).
    if (!state.finished && nextX < racer.targetX - 0.5) return;
    // Smooth over huge jumps instead of teleporting a peer across the track.
    const maxAhead = Math.max(racer.x + 150, racer.targetX);
    racer.targetX = Math.max(racer.targetX, Math.min(nextX, maxAhead));

    if (state.finished && !racer.finished) {
      // A GP finish is only believable once the reported position reaches the line.
      if (this.mode === "gp" && racer.targetX < cfg.distanceMeters - 0.5) return;
      racer.finished = true;
      const reported = state.finishTime;
      racer.finishTime =
        reported !== null && Number.isFinite(reported)
          ? Math.max(0, Math.min(reported, this.elapsedTime + 2, 3_600))
          : this.elapsedTime;
      this.spawnFinishConfetti(racer.x + 2);
    }
  }

  private buildRacers(): RacerState[] {
    const cfg = DIFFICULTIES[this.difficulty];
    const rivals: RacerState[] = RIVAL_ROSTER.map((spec, idx) => {
      const peer = this.onlineRacers.find((r) => r.lane === spec.lane);
      return {
        id: peer ? peer.id : spec.id,
        name: peer ? peer.name : spec.name,
        lane: spec.lane,
        isPlayer: false,
        remote: Boolean(peer),
        targetX: 0,
        x: 0,
        vx: 0,
        displayVx: 0,
        baseTargetWpm: cfg.rivalWpms[idx],
        phaseOffset: idx * 2.17 + Math.random() * 1.4,
        surgeTimer: 3.5 + idx * 2.8,
        surgeStrength: 0,
        pitch: 0,
        bobPhase: idx * 1.6,
        exhaustIntensity: 0.2,
        hitFlash: 0,
        boostFlash: 0,
        finished: false,
        finishTime: null,
        livery: peer ? getCarById(peer.carId).livery : spec.livery,
      };
    });

    // 1v1 duel: drop every CPU rival — only the linked challenger lines up.
    const gridRivals = this.duelMode ? rivals.filter((r) => r.remote).slice(0, 1) : rivals;

    const player: RacerState = {
      id: "player",
      name: "YOU",
      lane: PLAYER_LANE,
      isPlayer: true,
      remote: false,
      targetX: 0,
      x: 0,
      vx: 0,
      displayVx: 0,
      baseTargetWpm: 0,
      phaseOffset: 0,
      surgeTimer: 0,
      surgeStrength: 0,
      pitch: 0,
      bobPhase: 0,
      exhaustIntensity: 0.25,
      hitFlash: 0,
      boostFlash: 0,
      finished: false,
      finishTime: null,
      livery: this.playerLivery,
    };

    return [...gridRivals, player].sort((a, b) => a.lane - b.lane);
  }

  private refillWords(): void {
    this.wordBuffer = [];
    for (let i = 0; i < WORD_QUEUE_LENGTH + 1; i++) {
      this.wordBuffer.push(this.deck.next());
    }
    this.charIndex = 0;
    this.currentWordHadMistake = false;
    this.lastCompleted = null;
  }

  setupDemoScene(): void {
    this.phase = "start";
    this.racers = this.buildRacers();
    this.racers.forEach((r, idx) => {
      r.x = 18 + idx * 5.2;
      r.vx = 16.5;
      r.displayVx = 16.5;
      r.exhaustIntensity = 0.55;
    });
    this.particles = [];
    this.skidMarks = [];
    this.callouts = [];
    this.deck.reset(this.difficulty, this.wordPack, this.customText);
    this.refillWords();
    this.ghostX = null;
    this.cameraX = this.getPlayer().x;
    this.cameraLead = 12;
    this.cameraZoomPulse = 0;
    this.shakeIntensity = 0;
    this.nitroVisual = 0;
    this.draftTarget = null;
    this.draftIntensity = 0;
    this.goBannerTimer = 0;
    this.finishBannerFlash = 0;
  }

  returnToMenu(): void {
    this.setupDemoScene();
    this.emitHud();
  }

  startRace(mode?: GameMode, difficulty?: DifficultyId): void {
    if (mode) this.mode = mode;
    if (difficulty) this.difficulty = difficulty;

    this.phase = "countdown";
    this.racers = this.buildRacers();

    // In Blitz mode, scatter initial pace cars slightly ahead so drafting & overtaking ignite immediately
    if (this.mode === "blitz") {
      const leadOffsets = [22, 46, 74];
      let rivalIdx = 0;
      for (const r of this.racers) {
        if (!r.isPlayer) {
          r.x = leadOffsets[rivalIdx % leadOffsets.length];
          rivalIdx += 1;
        }
      }
    }

    this.particles = [];
    this.skidMarks = [];
    this.callouts = [];
    this.aheadOfIds.clear();

    this.deck.reset(this.difficulty, this.wordPack, this.customText);
    this.refillWords();

    this.mistakeKeys = {};
    this.ghostSamples = [{ t: 0, x: 0 }];
    this.ghostSampleAccum = 0;
    this.ghostX = null;

    this.countdownStep = 3;
    this.countdownTimer = COUNTDOWN_BEAT_SECONDS;
    this.goBannerTimer = 0;

    this.score = 0;
    this.correctChars = 0;
    this.mistakes = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.multiplier = 1;
    this.wordsCompleted = 0;
    this.perfectWords = 0;
    this.overtakes = 0;
    this.peakWpm = 0;
    this.smoothedWpm = 0;
    this.finishBonus = 0;
    this.accuracyBonus = 0;

    this.nitro = 0;
    this.nitroActive = false;
    this.nitroTimeLeft = 0;
    this.nitroReadyAnnounced = false;
    this.nitroVisual = 0;

    this.elapsedTime = 0;
    this.timeRemaining = BLITZ_DURATION_SECONDS;
    this.idleSinceInput = 0;
    this.cameraX = 0;
    this.cameraLead = 8;
    this.cameraZoomPulse = 0;
    this.shakeIntensity = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeAngle = 0;
    this.draftTarget = null;
    this.draftIntensity = 0;
    this.finishBannerFlash = 0;
    this.finishConfettiTimer = 0;
    this.finishConfettiBursts = 0;

    this.typoSeq = 0;
    this.wordSeq = 0;
    this.comboSeq = 0;
    this.nitroSeq = 0;
    this.overtakeSeq = 0;

    this.callbacks.onAudio({ type: "countdown", step: 3 });
    this.emitHud();
  }

  pause(): void {
    if (this.phase === "racing" || this.phase === "countdown") {
      this.phase = "paused";
      this.emitHud();
    }
  }

  resume(): void {
    if (this.phase === "paused") {
      this.phase = this.countdownStep > 0 ? "countdown" : "racing";
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  togglePause(): void {
    if (this.phase === "paused") {
      this.resume();
    } else if (this.phase === "racing" || this.phase === "countdown") {
      this.pause();
    }
  }

  typeChar(rawChar: string): boolean {
    const char = rawChar.toLowerCase();

    // Playful idle rev flare when tapping keys during starting gantry lights (never penalizes)
    if (this.phase === "countdown") {
      if (/^[a-z]$/.test(char)) {
        const player = this.getPlayer();
        player.exhaustIntensity = Math.min(1.4, player.exhaustIntensity + 0.65);
        player.pitch = -0.032;
        this.spawnExhaustSparks(player, 4, false, false);
        this.spawnSmoke(player, 2, 0.9);
        this.addShake(0.9);
        this.callbacks.onHaptic?.("key");
      }
      return false;
    }

    if (this.phase !== "racing") return false;

    // Gracefully absorb reflex spacebar pressed between words
    if (char === " " && this.charIndex === 0) {
      return false;
    }

    if (!/^[a-z]$/.test(char)) return false;

    const active = this.wordBuffer[0];
    if (!active) return false;

    const player = this.getPlayer();
    const expected = active.text[this.charIndex];
    const diffCfg = DIFFICULTIES[this.difficulty];

    if (char === expected) {
      this.idleSinceInput = 0;
      this.correctChars += 1;
      this.streak += 1;
      if (this.streak > this.maxStreak) this.maxStreak = this.streak;
      this.charIndex += 1;

      const prevMult = this.multiplier;
      this.multiplier = this.computeMultiplier(this.streak);
      if (this.multiplier > prevMult) {
        this.comboSeq += 1;
        this.addCallout(
          `COMBO ×${this.multiplier}`,
          undefined,
          player.x + 1.5,
          player.lane + 0.08,
          "#FFBE0B",
          "#FF5400",
          1.08
        );
      }

      const nitroScoreMult = this.nitroActive ? 2 : 1;
      this.score += Math.round(10 * this.multiplier * nitroScoreMult * diffCfg.scoreBonusFactor);

      // Forward piston impulse
      const boostFactor = this.nitroActive ? 1.14 : active.isTurbo ? 1.07 : 1.0;
      const impulse = METERS_PER_CHAR * VELOCITY_DRAG_K * boostFactor;
      const wasLowSpeed = player.vx < 8.5;
      player.vx = Math.min(44, player.vx + impulse);
      player.pitch = Math.max(-0.085, player.pitch - 0.032);
      player.exhaustIntensity = Math.min(1.55, Math.max(player.exhaustIntensity, 0.95) + 0.25);

      this.spawnExhaustSparks(
        player,
        this.nitroActive ? 7 : active.isTurbo ? 6 : 4,
        this.nitroActive,
        active.isTurbo
      );
      if (wasLowSpeed || Math.random() < 0.45) {
        this.spawnSmoke(player, 1, wasLowSpeed ? 1.2 : 0.75);
      }
      if (wasLowSpeed) {
        this.addSkidPair(player.x - 2.6, player.x - 1.1, player.lane, 0.34);
      }
      this.addShake(this.nitroActive ? 1.9 : 1.25);

      // Fill nitro bar if not currently discharging
      if (!this.nitroActive) {
        const gain = NITRO_CHAR_GAIN * (active.isTurbo ? NITRO_TURBO_MULTIPLIER : 1);
        this.addNitro(gain);
      }

      if (this.charIndex >= active.text.length) {
        this.completeActiveWord(player, active);
      } else {
        this.callbacks.onAudio({
          type: "key",
          streak: this.streak - 1,
          isTurbo: active.isTurbo,
          nitroActive: this.nitroActive,
        });
        this.callbacks.onHaptic?.("key");
      }

      this.emitHud();
      return true;
    }

    // Typo handling: crisp instant recoil without locking player into Backspace
    this.mistakes += 1;
    if (expected) {
      this.mistakeKeys[expected] = (this.mistakeKeys[expected] ?? 0) + 1;
    }
    this.streak = 0;
    this.multiplier = 1;
    this.currentWordHadMistake = true;
    this.typoSeq += 1;

    player.vx = Math.max(IDLE_COAST_MPS, player.vx * 0.85);
    player.pitch = 0.055;
    player.hitFlash = 0.22;
    this.addShake(2.7);
    this.spawnBrakeSparks(player);
    this.addSkidPair(player.x - 2.4, player.x - 0.7, player.lane, 0.28);

    this.callbacks.onAudio({ type: "typo" });
    this.callbacks.onHaptic?.("typo");
    this.emitHud();
    return false;
  }

  private completeActiveWord(player: RacerState, word: WordEntry): void {
    const diffCfg = DIFFICULTIES[this.difficulty];
    const perfect = !this.currentWordHadMistake;
    const isTurbo = word.isTurbo;
    const isDrafting = this.draftTarget !== null;
    const nitroMult = this.nitroActive ? 2 : 1;

    this.wordsCompleted += 1;
    if (perfect) this.perfectWords += 1;
    this.wordSeq += 1;

    const bonusMetersPerChar = perfect
      ? PERFECT_WORD_METERS_PER_CHAR
      : WORD_FINISH_METERS_PER_CHAR;
    let surgeMeters = word.text.length * bonusMetersPerChar;
    if (isTurbo && perfect) surgeMeters *= 1.38;
    else if (isTurbo) surgeMeters *= 1.16;
    if (isDrafting) surgeMeters *= 1 + DRAFT_BONUS_FACTOR;

    player.vx = Math.min(48, player.vx + surgeMeters * VELOCITY_DRAG_K);
    player.pitch = -0.095;
    player.exhaustIntensity = 1.65;
    player.boostFlash = isTurbo || isDrafting ? 0.42 : 0.26;
    this.cameraZoomPulse = Math.min(0.05, this.cameraZoomPulse + (isTurbo || isDrafting ? 0.022 : 0.011));

    const wordScore = Math.round(
      25 *
        word.text.length *
        this.multiplier *
        (perfect ? 1.5 : 1.0) *
        (isTurbo ? 2.0 : 1.0) *
        (isDrafting ? 1.3 : 1.0) *
        nitroMult *
        diffCfg.scoreBonusFactor
    );
    this.score += wordScore;

    if (!this.nitroActive) {
      const bonusNitro =
        NITRO_WORD_BONUS *
        (perfect ? 1.35 : 0.85) *
        (isTurbo ? NITRO_TURBO_MULTIPLIER : 1) *
        (isDrafting ? 1.25 : 1);
      this.addNitro(bonusNitro);
    }

    let timeBonusSub: string | undefined;
    if (this.mode === "blitz" && isTurbo && perfect) {
      this.timeRemaining = Math.min(99.9, this.timeRemaining + BLITZ_TURBO_TIME_BONUS);
      timeBonusSub = `+${BLITZ_TURBO_TIME_BONUS.toFixed(1)}s`;
    }

    // Visual celebration anchored at player bumper
    const ringColor = this.nitroActive
      ? "#38BDF8"
      : isTurbo
        ? "#FFBE0B"
        : isDrafting
          ? "#2DD4BF"
          : "#FF8A65";
    this.spawnRing(player.x - 2.1, player.lane + 0.5, ringColor, isTurbo || isDrafting ? 1.35 : 0.95);
    this.spawnExhaustSparks(player, isTurbo || isDrafting ? 18 : 11, this.nitroActive, isTurbo || isDrafting);
    this.spawnSmoke(player, 4, 1.2);
    this.addSkidPair(player.x - 3.6, player.x - 0.8, player.lane, 0.36);
    this.addShake(isTurbo || isDrafting ? 5.8 : 3.6);

    const headline = isTurbo
      ? `TURBO +${wordScore}`
      : isDrafting
        ? `DRAFT +${wordScore}`
        : perfect
          ? `CLEAN +${wordScore}`
          : `SHIFT +${wordScore}`;
    const callColor = isTurbo ? "#FFE066" : isDrafting ? "#5EEAD4" : "#FFF7E8";
    const callAccent = isTurbo ? "#F97316" : isDrafting ? "#0D9488" : "#FF4D2D";

    this.addCallout(
      headline,
      timeBonusSub,
      player.x,
      player.lane + 0.12,
      callColor,
      callAccent,
      isTurbo || isDrafting ? 1.18 : 0.98
    );

    this.lastCompleted = {
      id: word.id,
      text: word.text,
      perfect,
      isTurbo,
    };

    this.wordBuffer.shift();
    this.wordBuffer.push(this.deck.next());
    this.charIndex = 0;
    this.currentWordHadMistake = false;

    this.callbacks.onAudio({
      type: "word",
      perfect,
      isTurbo,
      drafting: isDrafting,
      nitroActive: this.nitroActive,
    });
    this.callbacks.onHaptic?.("word");
  }

  private addNitro(amount: number): void {
    const prev = this.nitro;
    this.nitro = Math.min(100, this.nitro + amount);
    if (prev < 100 && this.nitro >= 100 && !this.nitroReadyAnnounced) {
      this.nitroReadyAnnounced = true;
      const player = this.getPlayer();
      this.addCallout(
        "NITRO READY!",
        undefined,
        player.x + 2,
        player.lane - 0.08,
        "#FFE066",
        "#EA580C",
        1.14
      );
      this.callbacks.onAudio({ type: "nitroReady" });
    }
  }

  activateNitro(): boolean {
    if (this.phase !== "racing" || this.nitroActive || this.nitro < 100) {
      return false;
    }
    const player = this.getPlayer();
    this.nitro = 0;
    this.nitroReadyAnnounced = false;
    this.nitroActive = true;
    this.nitroTimeLeft = NITRO_DURATION_SECONDS;
    this.nitroSeq += 1;

    player.vx = Math.min(48, Math.max(player.vx + 9.0, 24));
    player.pitch = -0.115;
    player.exhaustIntensity = 1.9;
    player.boostFlash = 0.65;

    this.cameraZoomPulse = 0.055;
    this.addShake(8.8);
    this.spawnRing(player.x - 2.3, player.lane + 0.5, "#38BDF8", 1.7);
    this.spawnRing(player.x - 1.5, player.lane + 0.5, "#FFBE0B", 1.15);
    this.spawnExhaustSparks(player, 26, true, true);
    this.addSkidPair(player.x - 4.5, player.x - 0.4, player.lane, 0.52);

    this.addCallout(
      "OVERDRIVE ×2",
      "MAX BOOST",
      player.x + 1,
      player.lane + 0.02,
      "#E0F2FE",
      "#0284C7",
      1.3
    );

    this.callbacks.onAudio({ type: "nitroStart" });
    this.callbacks.onHaptic?.("nitro");
    this.emitHud();
    return true;
  }

  private computeMultiplier(streak: number): number {
    let mult = 1;
    for (let i = 1; i < COMBO_THRESHOLDS.length; i++) {
      if (streak >= COMBO_THRESHOLDS[i]) {
        mult = i + 1;
      }
    }
    return mult;
  }

  private computeMultiplierProgress(streak: number, mult: number): number {
    if (mult >= COMBO_THRESHOLDS.length) return 1;
    const floor = COMBO_THRESHOLDS[mult - 1];
    const ceil = COMBO_THRESHOLDS[mult];
    return Math.max(0, Math.min(1, (streak - floor) / (ceil - floor)));
  }

  step(rawDt: number): void {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    if (this.phase === "paused") return;

    this.worldTime += dt;

    if (this.phase === "start") {
      this.stepDemo(dt);
      this.updateParticles(dt);
      this.updateCallouts(dt);
      return;
    }

    if (this.phase === "countdown") {
      this.stepCountdown(dt);
      this.updateShakeAndCamera(dt, false);
      this.updateParticles(dt);
      this.updateCallouts(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.phase === "racing") {
      this.stepRace(dt);
    } else if (this.phase === "finished") {
      this.stepFinished(dt);
    }

    this.updateShakeAndCamera(dt, this.phase === "racing");
    this.updateParticles(dt);
    this.updateCallouts(dt);
  }

  private stepDemo(dt: number): void {
    const baseSpeed = 17.2;
    this.racers.forEach((r, idx) => {
      const wave =
        Math.sin(this.worldTime * (0.9 + idx * 0.23) + r.phaseOffset) * 2.1 +
        Math.cos(this.worldTime * 0.45 + idx * 1.4) * 1.2;
      r.vx = baseSpeed + wave;
      r.displayVx += (r.vx - r.displayVx) * Math.min(1, dt * 6);
      r.x += r.vx * dt;
      r.bobPhase += dt * (11 + r.vx * 0.35);
      r.pitch = -wave * 0.012;
      r.exhaustIntensity = 0.45 + Math.max(0, wave) * 0.2;
    });

    // Keep demo pack gracefully grouped around player car
    const player = this.getPlayer();
    for (const r of this.racers) {
      if (!r.isPlayer) {
        const diff = r.x - player.x;
        if (diff > 24) r.x -= (diff - 24) * dt * 1.4;
        if (diff < -18) r.x += (-18 - diff) * dt * 1.4;
      }
    }

    this.cameraX = player.x;
    this.cameraLead = 12;

    this.smokeAccum += dt;
    if (this.smokeAccum >= 0.09) {
      this.smokeAccum = 0;
      const pick = this.racers[Math.floor(Math.random() * this.racers.length)];
      this.spawnSmoke(pick, 1, 0.7);
      if (Math.random() < 0.45) {
        this.spawnExhaustSparks(pick, 2, false, false);
      }
    }
  }

  private stepCountdown(dt: number): void {
    for (const r of this.racers) {
      r.bobPhase += dt * 15;
      r.pitch *= Math.exp(-9 * dt);
      r.exhaustIntensity += (0.35 - r.exhaustIntensity) * Math.min(1, dt * 6);
    }

    this.countdownTimer -= dt;
    if (this.countdownTimer <= 0) {
      this.countdownStep -= 1;
      if (this.countdownStep > 0) {
        this.countdownTimer += COUNTDOWN_BEAT_SECONDS;
        this.callbacks.onAudio({ type: "countdown", step: this.countdownStep });
        this.emitHud();
      } else {
        this.phase = "racing";
        this.goBannerTimer = GO_BANNER_SECONDS;
        // Crisp green-light clutch kick for rivals and gentle rolling pop for player
        for (const r of this.racers) {
          r.vx = r.isPlayer ? 4.4 : 4.0 + Math.random() * 1.6;
          r.exhaustIntensity = 1.25;
          r.pitch = -0.05;
          this.spawnSmoke(r, 3, 1.0);
        }
        this.addShake(3.2);
        this.callbacks.onAudio({ type: "go" });
        this.emitHud();
      }
    }
  }

  private stepRace(dt: number): void {
    this.elapsedTime += dt;
    this.idleSinceInput += dt;
    if (this.goBannerTimer > 0) {
      this.goBannerTimer = Math.max(0, this.goBannerTimer - dt);
    }

    const player = this.getPlayer();
    const cfg = DIFFICULTIES[this.difficulty];

    // Nitro overdrive duration & continuous rocket floor
    if (this.nitroActive) {
      this.nitroTimeLeft -= dt;
      if (this.nitroTimeLeft <= 0) {
        this.nitroTimeLeft = 0;
        this.nitroActive = false;
      }
    }
    this.nitroVisual += ((this.nitroActive ? 1 : 0) - this.nitroVisual) * Math.min(1, dt * 7);

    // Player velocity integration with exact exponential decay
    const baseline = this.nitroActive
      ? IDLE_COAST_MPS + NITRO_CRUISE_BOOST_MPS
      : IDLE_COAST_MPS;
    const decay = Math.exp(-VELOCITY_DRAG_K * dt);
    player.vx = baseline + (player.vx - baseline) * decay;
    if (this.idleSinceInput > 2.2 && !this.nitroActive) {
      player.vx = Math.max(0.45, player.vx * Math.exp(-1.5 * dt));
    }

    const prevPlayerX = player.x;
    player.x += player.vx * dt;
    player.displayVx += (player.vx - player.displayVx) * Math.min(1, dt * 9);

    // Record solo ghost timeline & update active PB ghost position
    this.ghostSampleAccum += dt;
    if (this.ghostSampleAccum >= 0.25) {
      this.ghostSampleAccum = 0;
      this.ghostSamples.push({
        t: Number(this.elapsedTime.toFixed(2)),
        x: Number(player.x.toFixed(2)),
      });
    }
    if (this.ghostEnabled && this.ghostRun && this.onlineRacers.length === 0) {
      this.ghostX = this.sampleGhostX(this.elapsedTime, this.ghostRun.samples);
    } else {
      this.ghostX = null;
    }
    player.bobPhase += dt * (8 + player.displayVx * 0.55);
    player.pitch *= Math.exp(-8.5 * dt);
    const targetExhaust = this.nitroActive
      ? 1.75
      : Math.min(1.1, Math.max(0.18, player.displayVx / 20));
    player.exhaustIntensity += (targetExhaust - player.exhaustIntensity) * Math.min(1, dt * 7);
    player.hitFlash = Math.max(0, player.hitFlash - dt);
    player.boostFlash = Math.max(0, player.boostFlash - dt);

    // Rival simulation: humans are driven by network snapshots, the rest by AI
    for (const r of this.racers) {
      if (r.isPlayer) continue;
      if (r.remote) {
        const follow = Math.min(1, dt * 11);
        const prevX = r.x;
        r.x += (r.targetX - r.x) * follow;
        const instVx = dt > 0 ? (r.x - prevX) / dt : 0;
        r.vx = instVx;
        r.displayVx += (Math.max(0, instVx) - r.displayVx) * Math.min(1, dt * 8);
        r.bobPhase += dt * (8 + r.displayVx * 0.5);
        r.pitch *= Math.exp(-8 * dt);
        r.exhaustIntensity = Math.min(1.2, 0.22 + r.displayVx / 22);
        // Human peers are never recycled like AI traffic in Blitz — their
        // reported position is the source of truth, however far behind they fall.
        continue;
      }
      if (r.finished && this.mode === "gp") {
        // Ease down after the flag and park up once well past the line.
        const escort = r.x > cfg.distanceMeters + 70 ? 1.2 : 6.5;
        r.vx += (escort - r.vx) * Math.min(1, dt * 2.2);
        r.x += r.vx * dt;
        r.displayVx += (r.vx - r.displayVx) * Math.min(1, dt * 6);
        r.bobPhase += dt * 10;
        continue;
      }

      // Periodic realistic burst surge
      r.surgeTimer -= dt;
      if (r.surgeTimer <= 0) {
        r.surgeTimer = 3.2 + Math.random() * 4.2;
        r.surgeStrength = (Math.random() - 0.35) * 0.14;
      } else {
        r.surgeStrength *= Math.exp(-0.7 * dt);
      }

      const baseMps = wpmToMetersPerSecond(r.baseTargetWpm) * (RIVAL_SKILL[r.lane] ?? 1);
      const rhythm =
        1 +
        Math.sin(this.elapsedTime * 1.35 + r.phaseOffset) * 0.065 +
        Math.cos(this.elapsedTime * 0.62 + r.phaseOffset * 1.7) * 0.04 +
        r.surgeStrength;

      // Very light pack-keeping nudge (±7% max) only in GP so AI stays engaging without cheating
      let tensionMod = 1;
      if (this.mode === "gp") {
        const gap = player.x - r.x; // positive = player ahead
        tensionMod = 1 + Math.max(-0.07, Math.min(0.07, gap * 0.002));
      }

      // Soft launch ramp over opening 1.2s
      const launchRamp = Math.min(1, 0.42 + (this.elapsedTime / 1.2) * 0.58);

      // Final-stretch push: rivals find another gear inside the last fifth of a GP,
      // so the run to the flag stays live instead of stringing out.
      const raceFrac = this.mode === "gp" ? r.x / cfg.distanceMeters : 0;
      const stretchPush = raceFrac > 0.8 ? 1 + (raceFrac - 0.8) * 0.22 : 1;

      const targetVx = baseMps * rhythm * tensionMod * launchRamp * stretchPush;
      r.vx += (targetVx - r.vx) * Math.min(1, dt * 3.2);
      r.x += r.vx * dt;
      r.displayVx += (r.vx - r.displayVx) * Math.min(1, dt * 7);
      r.bobPhase += dt * (8 + r.displayVx * 0.5);
      r.pitch = -(targetVx - r.vx) * 0.009;
      r.exhaustIntensity = Math.min(1.15, 0.25 + r.displayVx / 22 + Math.max(0, r.surgeStrength) * 2);

      if (this.mode === "gp" && r.x >= cfg.distanceMeters && !r.finished) {
        r.finished = true;
        r.finishTime = this.elapsedTime;
      }

      // Recycle trailing traffic cars smoothly ahead in endless Blitz mode
      if (this.mode === "blitz" && player.x - r.x > 30) {
        r.x = player.x + 70 + Math.random() * 34;
        // Re-enter at 70% pace and spin up, so recycling never looks like a teleport.
        r.vx = Math.min(r.vx, baseMps * 0.7);
        r.surgeStrength = 0;
        r.surgeTimer = 2.4 + Math.random() * 2;
        this.aheadOfIds.delete(r.id);
      }
    }

    // Track initial overtake set gently during opening beat
    if (this.elapsedTime < 1.1) {
      for (const r of this.racers) {
        if (!r.isPlayer && player.x > r.x + 1.0) {
          this.aheadOfIds.add(r.id);
        }
      }
    } else {
      for (const r of this.racers) {
        if (r.isPlayer) continue;
        if (player.x > r.x + 1.4 && !this.aheadOfIds.has(r.id)) {
          this.aheadOfIds.add(r.id);
          this.overtakes += 1;
          this.overtakeSeq += 1;
          const overtakeBonus = Math.round(300 * (this.nitroActive ? 2 : 1) * cfg.scoreBonusFactor);
          this.score += overtakeBonus;
          player.vx = Math.min(48, player.vx + 2.4 * VELOCITY_DRAG_K);
          player.boostFlash = 0.35;
          this.spawnRing(player.x, player.lane + 0.5, "#5EEAD4", 1.2);
          this.spawnExhaustSparks(player, 10, this.nitroActive, true);
          this.addShake(3.2);
          this.addCallout(
            `OVERTAKE +${overtakeBonus}`,
            `PASSED ${r.name}`,
            player.x + 2.2,
            player.lane - 0.14,
            "#99F6E4",
            "#0D9488",
            1.16
          );
          this.callbacks.onAudio({ type: "overtake" });
          this.callbacks.onHaptic?.("overtake");
        } else if (player.x < r.x - 2.6 && this.aheadOfIds.has(r.id)) {
          this.aheadOfIds.delete(r.id);
        }
      }
    }

    // Slipstream draft target detection: closest rival ahead inside gap window
    let bestDraft: RacerState | null = null;
    let bestGap = Infinity;
    for (const r of this.racers) {
      if (r.isPlayer) continue;
      const gap = r.x - player.x;
      if (gap >= DRAFT_MIN_GAP_M && gap <= DRAFT_MAX_GAP_M && gap < bestGap) {
        bestGap = gap;
        bestDraft = r;
      }
    }
    this.draftTarget = bestDraft;
    this.draftIntensity += ((bestDraft ? 1 : 0) - this.draftIntensity) * Math.min(1, dt * 8);

    // Continuous atmospheric particles while blasting down the highway
    this.smokeAccum += dt * (player.displayVx / 9);
    if (this.smokeAccum >= 0.14) {
      this.smokeAccum = 0;
      this.spawnSmoke(player, 1, 0.72);
    }

    this.rivalSmokeAccum += dt;
    if (this.rivalSmokeAccum >= 0.11) {
      this.rivalSmokeAccum = 0;
      const rivals = this.racers.filter((r) => !r.isPlayer);
      const pick = rivals[Math.floor(Math.random() * rivals.length)];
      if (pick && pick.displayVx > 5) {
        this.spawnSmoke(pick, 1, 0.55);
      }
    }

    if (this.nitroActive) {
      this.nitroParticleAccum += dt;
      while (this.nitroParticleAccum >= 0.022) {
        this.nitroParticleAccum -= 0.022;
        this.pushParticle({
          kind: "nitro",
          x: player.x - 2.8 + Math.random() * 0.5,
          y: player.lane + 0.5 + (Math.random() - 0.5) * 0.28,
          vx: player.vx * 0.2 - (10 + Math.random() * 14),
          vy: (Math.random() - 0.5) * 0.55,
          size: 4 + Math.random() * 4.5,
          alpha: 0.95,
          life: 0,
          maxLife: 0.19 + Math.random() * 0.14,
          color: Math.random() < 0.62 ? "#38BDF8" : Math.random() < 0.8 ? "#E0F2FE" : "#FFBE0B",
          rotation: 0,
          vRot: 0,
        });
      }
      if (player.x - prevPlayerX > 0.1) {
        this.addSkidPair(prevPlayerX - 2.3, player.x - 2.3, player.lane, 0.2);
      }
    }

    // Update smooth WPM readout cleanly
    if (this.elapsedTime >= 0.65 && this.correctChars > 0) {
      const denomSeconds = Math.max(1.6, this.elapsedTime);
      const rawWpm = (this.correctChars / 5) / (denomSeconds / 60);
      this.smoothedWpm += (rawWpm - this.smoothedWpm) * Math.min(1, dt * 4.8);
      if (this.elapsedTime >= 3.0 && this.smoothedWpm > this.peakWpm) {
        this.peakWpm = this.smoothedWpm;
      }
    }

    // Check finish condition
    if (this.mode === "gp") {
      if (player.x >= cfg.distanceMeters) {
        this.finishRace();
        return;
      }
    } else {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.finishRace();
        return;
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.075) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private finishRace(): void {
    const player = this.getPlayer();
    const cfg = DIFFICULTIES[this.difficulty];
    this.phase = "finished";
    this.nitroActive = false;
    player.finished = true;
    player.finishTime = this.elapsedTime;
    this.ghostSamples.push({
      t: Number(this.elapsedTime.toFixed(2)),
      x: Number(player.x.toFixed(2)),
    });
    this.finishBannerFlash = 1.0;

    if (this.elapsedTime > 0 && this.correctChars > 0) {
      const exactWpm = (this.correctChars / 5) / (Math.max(1, this.elapsedTime) / 60);
      this.smoothedWpm = exactWpm;
      this.peakWpm = Math.max(this.peakWpm, exactWpm);
    }

    const totalTyped = this.correctChars + this.mistakes;
    const accuracy = totalTyped > 0 ? Math.round((this.correctChars / totalTyped) * 100) : 100;
    const placement = this.getCurrentPlacement();

    this.finishBonus =
      this.mode === "gp"
        ? Math.round((PLACEMENT_BONUSES[placement] ?? 150) * cfg.scoreBonusFactor)
        : Math.round(this.wordsCompleted * 20 * cfg.scoreBonusFactor);
    this.accuracyBonus = this.correctChars >= 10 ? accuracy * 10 : 0;
    this.score += this.finishBonus + this.accuracyBonus;

    // Project estimated finish times for trailing AI cars cleanly in GP standings
    if (this.mode === "gp") {
      for (const r of this.racers) {
        if (!r.isPlayer && !r.finished) {
          const remaining = Math.max(0.2, cfg.distanceMeters - r.x);
          const pace = Math.max(4, wpmToMetersPerSecond(r.baseTargetWpm));
          r.finishTime = this.elapsedTime + remaining / pace;
        }
      }
    }

    this.addShake(6.5);
    this.spawnFinishConfetti(player.x + 8);
    this.finishConfettiBursts = 3;
    this.finishConfettiTimer = 0.28;

    this.callbacks.onAudio({ type: "finish", placement, mode: this.mode });
    this.callbacks.onHaptic?.("finish");

    const snap = this.buildSnapshot();
    this.callbacks.onHudUpdate(snap);
    this.callbacks.onRaceFinish?.(snap);
  }

  private stepFinished(dt: number): void {
    this.finishBannerFlash = Math.max(0, this.finishBannerFlash - dt * 1.8);
    this.nitroVisual += (0 - this.nitroVisual) * Math.min(1, dt * 4);
    this.draftIntensity *= Math.exp(-5 * dt);

    for (const r of this.racers) {
      r.vx += (5.8 - r.vx) * Math.min(1, dt * 1.9);
      r.x += r.vx * dt;
      r.displayVx += (r.vx - r.displayVx) * Math.min(1, dt * 6);
      r.bobPhase += dt * 9;
      r.pitch *= Math.exp(-6 * dt);
      r.exhaustIntensity += (0.25 - r.exhaustIntensity) * Math.min(1, dt * 4);
      r.hitFlash = Math.max(0, r.hitFlash - dt);
      r.boostFlash = Math.max(0, r.boostFlash - dt);
    }

    if (this.finishConfettiBursts > 0) {
      this.finishConfettiTimer -= dt;
      if (this.finishConfettiTimer <= 0) {
        this.finishConfettiTimer = 0.34;
        this.finishConfettiBursts -= 1;
        this.spawnFinishConfetti(this.getPlayer().x + 6 + Math.random() * 14);
      }
    }
  }

  private updateShakeAndCamera(dt: number, dynamicLead: boolean): void {
    const player = this.getPlayer();
    const targetLead = dynamicLead
      ? 8.5 + Math.min(11, player.displayVx * 0.32) + (this.nitroActive ? 3.5 : 0)
      : 9.5;
    this.cameraLead += (targetLead - this.cameraLead) * Math.min(1, dt * 4.8);
    this.cameraX = player.x;
    this.cameraZoomPulse *= Math.exp(-5.5 * dt);

    if (this.shakeIntensity > 0.05) {
      this.shakeX = (Math.random() * 2 - 1) * this.shakeIntensity;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeIntensity * 0.72;
      this.shakeAngle = (Math.random() * 2 - 1) * this.shakeIntensity * 0.0012;
      this.shakeIntensity *= Math.exp(-12 * dt);
    } else {
      this.shakeIntensity = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeAngle = 0;
    }
  }

  private addShake(amount: number): void {
    this.shakeIntensity = Math.min(13, Math.max(this.shakeIntensity, amount));
  }

  private pushParticle(p: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  private spawnExhaustSparks(
    car: RacerState,
    count: number,
    isNitro: boolean,
    isGold: boolean
  ): void {
    for (let i = 0; i < count; i++) {
      const color = isNitro
        ? Math.random() < 0.55
          ? "#38BDF8"
          : "#F0F9FF"
        : isGold
          ? Math.random() < 0.65
            ? "#FFBE0B"
            : "#FFF7E8"
          : Math.random() < 0.55
            ? "#FB923C"
            : Math.random() < 0.85
              ? "#FDE047"
              : "#FFFFFF";

      this.pushParticle({
        kind: "spark",
        x: car.x - 2.65,
        y: car.lane + 0.5 + (Math.random() - 0.5) * 0.22,
        vx: car.vx * 0.32 - (8 + Math.random() * 19),
        vy: (Math.random() - 0.5) * 1.9,
        size: 1.8 + Math.random() * 2.4,
        alpha: 1,
        life: 0,
        maxLife: 0.18 + Math.random() * 0.22,
        color,
        rotation: 0,
        vRot: 0,
      });
    }
  }

  private spawnBrakeSparks(car: RacerState): void {
    for (let i = 0; i < 6; i++) {
      this.pushParticle({
        kind: "ember",
        x: car.x - 1.8 + Math.random() * 1.2,
        y: car.lane + 0.5 + (Math.random() < 0.5 ? -0.22 : 0.22),
        vx: car.vx * 0.45 - (3 + Math.random() * 8),
        vy: (Math.random() - 0.5) * 1.5,
        size: 2.2 + Math.random() * 2,
        alpha: 0.95,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.14,
        color: Math.random() < 0.65 ? "#FF4757" : "#FDA4AF",
        rotation: 0,
        vRot: 0,
      });
    }
  }

  private spawnSmoke(car: RacerState, count: number, scale: number): void {
    for (let i = 0; i < count; i++) {
      this.pushParticle({
        kind: "smoke",
        x: car.x - 2.5 - Math.random() * 0.6,
        y: car.lane + 0.5 + (Math.random() - 0.5) * 0.34,
        vx: car.vx * 0.2 - (1.8 + Math.random() * 3.4),
        vy: (Math.random() - 0.5) * 0.42 - 0.1,
        size: (3.8 + Math.random() * 4.2) * scale,
        alpha: 0.28,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.26,
        color: "#F3EDE2",
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 2.5,
      });
    }
  }

  private spawnRing(x: number, y: number, color: string, scale: number): void {
    this.pushParticle({
      kind: "ring",
      x,
      y,
      vx: -3,
      vy: 0,
      size: 10 * scale,
      alpha: 0.85,
      life: 0,
      maxLife: 0.34,
      color,
      rotation: 0,
      vRot: 0,
    });
  }

  private spawnFinishConfetti(originX: number): void {
    for (let i = 0; i < 48; i++) {
      const fromTop = i % 2 === 0;
      this.pushParticle({
        kind: "confetti",
        x: originX + (Math.random() - 0.4) * 16,
        y: fromTop ? -0.1 : 4.1,
        vx: (Math.random() - 0.2) * 14,
        vy: fromTop ? 1.4 + Math.random() * 3.2 : -(1.4 + Math.random() * 3.2),
        size: 4 + Math.random() * 4,
        alpha: 1,
        life: 0,
        maxLife: 1.5 + Math.random() * 0.9,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 12,
      });
    }
  }

  private addSkidPair(x1: number, x2: number, lane: number, alpha: number): void {
    for (const offset of [-0.19, 0.19]) {
      if (this.skidMarks.length >= MAX_SKID_MARKS) {
        this.skidMarks.shift();
      }
      this.skidMarks.push({ x1, x2, lane, offset, alpha });
    }
  }

  private addCallout(
    text: string,
    subtext: string | undefined,
    x: number,
    y: number,
    color: string,
    accent: string,
    scale = 1
  ): void {
    if (this.callouts.length >= MAX_CALLOUTS) {
      this.callouts.shift();
    }
    this.callouts.push({
      id: this.nextCalloutId++,
      text,
      subtext,
      x,
      y,
      vy: -0.92,
      color,
      accent,
      scale,
      life: 0,
      maxLife: 0.92,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      if (p.kind === "smoke") {
        p.size += dt * 16;
        p.vx *= Math.exp(-3.2 * dt);
      } else if (p.kind === "ring") {
        p.size += dt * 135;
      } else if (p.kind === "confetti") {
        p.vx *= Math.exp(-1.1 * dt);
        p.vy *= Math.exp(-0.9 * dt);
        p.vy += Math.sin(this.worldTime * 8 + p.rotation) * 0.45 * dt;
      } else {
        p.vx *= Math.exp(-2.8 * dt);
      }
    }

    const cutoff = this.cameraX - 42;
    while (this.skidMarks.length > 0 && this.skidMarks[0].x2 < cutoff) {
      this.skidMarks.shift();
    }
    for (let i = this.skidMarks.length - 1; i >= 0; i--) {
      this.skidMarks[i].alpha -= dt * 0.055;
      if (this.skidMarks[i].alpha <= 0.01) {
        this.skidMarks.splice(i, 1);
      }
    }
  }

  private updateCallouts(dt: number): void {
    const player = this.getPlayer();
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        this.callouts.splice(i, 1);
        continue;
      }
      // Gently drift along with forward player movement so callouts remain readable at high speeds
      c.x += player.displayVx * dt * 0.72;
      c.y += c.vy * dt;
      c.vy *= Math.exp(-2.4 * dt);
    }
  }

  private getSortedStandings(): RacerState[] {
    return this.racers.slice().sort((a, b) => {
      if (a.finished && b.finished && a.finishTime !== null && b.finishTime !== null) {
        return a.finishTime - b.finishTime;
      }
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.x - a.x;
    });
  }

  private getCurrentPlacement(): number {
    const sorted = this.getSortedStandings();
    const idx = sorted.findIndex((r) => r.isPlayer);
    return idx >= 0 ? idx + 1 : 1;
  }

  private sampleGhostX(t: number, samples: GhostSample[]): number | null {
    if (samples.length === 0) return null;
    if (t <= samples[0].t) return samples[0].x;
    const last = samples[samples.length - 1];
    if (t >= last.t) return last.x;

    let lo = 0;
    let hi = samples.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].t <= t) lo = mid;
      else hi = mid;
    }
    const a = samples[lo];
    const b = samples[hi];
    const span = Math.max(0.001, b.t - a.t);
    const frac = (t - a.t) / span;
    return a.x + (b.x - a.x) * frac;
  }

  private getTopWeakKeys(): WeakKeyStat[] {
    return Object.entries(this.mistakeKeys)
      .map(([key, count]) => ({ key: key.toUpperCase(), count }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
      .slice(0, 4);
  }

  buildSnapshot(): HudSnapshot {
    const player = this.getPlayer();
    const cfg = DIFFICULTIES[this.difficulty];
    const totalTyped = this.correctChars + this.mistakes;
    const accuracy = totalTyped > 0 ? Math.round((this.correctChars / totalTyped) * 100) : 100;
    const sorted = this.getSortedStandings();
    const placement = sorted.findIndex((r) => r.isPlayer) + 1;
    const ghostDeltaMeters =
      this.ghostX !== null && (this.phase === "racing" || this.phase === "finished")
        ? Math.round(player.x - this.ghostX)
        : null;

    return {
      phase: this.phase,
      mode: this.mode,
      difficulty: this.difficulty,
      countdownStep: this.countdownStep,
      countdownProgress:
        this.phase === "countdown"
          ? Math.max(0, Math.min(1, 1 - this.countdownTimer / COUNTDOWN_BEAT_SECONDS))
          : 1,
      goBannerActive: this.phase === "racing" && this.goBannerTimer > 0,
      activeWord: this.wordBuffer[0] ?? { id: 0, text: "dash", isTurbo: false },
      charIndex: this.charIndex,
      queue: this.wordBuffer.slice(1, WORD_QUEUE_LENGTH),
      lastCompleted: this.lastCompleted,
      score: this.score,
      wpm: Math.round(this.smoothedWpm),
      peakWpm: Math.round(this.peakWpm),
      speedKmh: Math.round(Math.max(0, player.displayVx) * 11.4),
      accuracy,
      correctChars: this.correctChars,
      mistakes: this.mistakes,
      streak: this.streak,
      maxStreak: this.maxStreak,
      multiplier: this.multiplier,
      multiplierProgress: this.computeMultiplierProgress(this.streak, this.multiplier),
      wordsCompleted: this.wordsCompleted,
      perfectWords: this.perfectWords,
      overtakes: this.overtakes,
      nitro: this.nitro,
      nitroActive: this.nitroActive,
      nitroTimeLeft: this.nitroTimeLeft,
      nitroDuration: NITRO_DURATION_SECONDS,
      drafting: this.draftTarget !== null && this.phase === "racing",
      draftTargetName: this.draftTarget?.name ?? null,
      placement: placement || 1,
      distanceMeters: Math.max(0, Math.round(player.x)),
      targetDistance: cfg.distanceMeters,
      elapsedTime: this.elapsedTime,
      timeRemaining: this.timeRemaining,
      finishBonus: this.finishBonus,
      accuracyBonus: this.accuracyBonus,
      ghostDeltaMeters,
      ghostWpm:
        this.ghostEnabled && this.ghostRun && this.onlineRacers.length === 0
          ? this.ghostRun.wpm
          : null,
      weakKeys: this.getTopWeakKeys(),
      typoSeq: this.typoSeq,
      wordSeq: this.wordSeq,
      comboSeq: this.comboSeq,
      nitroSeq: this.nitroSeq,
      overtakeSeq: this.overtakeSeq,
      standings: sorted.map((r, idx) => ({
        id: r.id,
        name: r.name,
        isPlayer: r.isPlayer,
        placement: idx + 1,
        distanceMeters: Math.max(0, Math.round(r.x)),
        finishTime: r.finishTime,
        color: r.livery.body,
      })),
    };
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.buildSnapshot());
  }
}

import { PixelAudio } from "./audio";
import { HERO_CLASSES } from "./palette";
import {
  ADVENTURE_STAGES,
  buildBossArenaStage,
  BOSS_RUSH_ORDER,
} from "./stages";
import {
  loadPixelProgress,
  loadPixelSettings,
  recordStageProgress,
  savePixelScore,
  savePixelSettings,
} from "./storage";
import {
  PIXEL_H,
  PIXEL_W,
  TILE,
  type BouncePad,
  type BossState,
  type ChestEntity,
  type CrateEntity,
  type DifficultyLevel,
  type EnemyKind,
  type EnemyState,
  type FloatingText,
  type GameScreen,
  type HazardTile,
  type HeroClassId,
  type MovingPlatform,
  type Particle,
  type PickupEntity,
  type PixelHudSnapshot,
  type PixelSettings,
  type PlayMode,
  type PlayerState,
  type Projectile,
  type ShopUpgrades,
  type StageBanner,
  type StageDef,
} from "./types";

const GRAVITY = 680;
const MAX_FALL = 360;

export interface PixelInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  attack: boolean;
  dash: boolean;
  magic: boolean;
}

interface CrumbleTile {
  tx: number;
  ty: number;
  timer: number; // >0 shaking, <0 broken countdown until respawn
  respawnTime: number;
}

interface DashGhost {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
}

const DEFAULT_UPGRADES: ShopUpgrades = {
  maxHpBonus: 0,
  attackLevel: 0,
  magicLevel: 0,
  bootsLevel: 0,
  hasAegis: false,
  elixirs: 0,
};

export const SHOP_CATALOG: Array<{
  id: keyof ShopUpgrades;
  name: string;
  desc: string;
  maxLevel: number;
  prices: number[];
}> = [
  {
    id: "maxHpBonus",
    name: "VITAL HEART",
    desc: "+1 Max Heart & full heal",
    maxLevel: 4,
    prices: [120, 180, 250, 340],
  },
  {
    id: "attackLevel",
    name: "BLADE / SHOT UP",
    desc: "+25% Weapon Damage",
    maxLevel: 3,
    prices: [140, 220, 320],
  },
  {
    id: "magicLevel",
    name: "ARCANE CORE",
    desc: "+30% Spell Power & Mana Regen",
    maxLevel: 3,
    prices: [130, 200, 290],
  },
  {
    id: "bootsLevel",
    name: "HERMES BOOTS",
    desc: "+12% Speed & Faster Dash",
    maxLevel: 2,
    prices: [150, 240],
  },
  {
    id: "hasAegis",
    name: "AEGIS CHARM",
    desc: "Absorb first hit in each arena",
    maxLevel: 1,
    prices: [190],
  },
  {
    id: "elixirs",
    name: "ELIXIR FLASK",
    desc: "Press E anytime to restore 4 HP",
    maxLevel: 3,
    prices: [85, 95, 110],
  },
];

export class PixelGameEngine {
  audio: PixelAudio;
  settings: PixelSettings;

  screen: GameScreen = "title";
  heroClass: HeroClassId;
  difficulty: DifficultyLevel;
  playMode: PlayMode = "adventure";
  muted: boolean;
  crtEnabled: boolean;
  musicEnabled: boolean;
  touchControls: boolean;

  stageIndex = 0; // 0..3
  bossRushIdx = 0;
  inBossArena = false;
  stageDef: StageDef = ADVENTURE_STAGES[0];
  baseRows: string[] = [];
  rows: string[] = [];

  player: PlayerState;
  enemies: EnemyState[] = [];
  boss: BossState | null = null;
  projectiles: Projectile[] = [];
  pickups: PickupEntity[] = [];
  crates: CrateEntity[] = [];
  chests: ChestEntity[] = [];
  movingPlatforms: MovingPlatform[] = [];
  bouncePads: BouncePad[] = [];
  hazards: HazardTile[] = [];
  signs: Array<{ x: number; y: number; text: string }> = [];
  portalPos: { x: number; y: number } | null = null;
  checkpointPos: { x: number; y: number; active: boolean } | null = null;
  crumbleTiles: CrumbleTile[] = [];

  particles: Particle[] = [];
  floatingTexts: FloatingText[] = [];
  dashGhosts: DashGhost[] = [];

  camX = 0;
  camY = 0;
  shakeTimer = 0;
  shakeMagnitude = 0;
  hitStopTimer = 0;
  redFlashTimer = 0;

  score = 0;
  gold = 0;
  totalGoldEarned = 0;
  combo = 1;
  comboTimer = 0;
  relicsThisStage = 0;
  stageRelicMask = 0; // 3 bits for 3 relics in current stage
  totalRelics = 0;
  enemiesDefeated = 0;
  stageTime = 0;
  totalTime = 0;
  upgrades: ShopUpgrades = { ...DEFAULT_UPGRADES };

  banner: StageBanner | null = null;
  transitionTimer = 0;
  stageClearBonusGold = 0;
  stageClearBonusScore = 0;
  gameOverReason = "DEFEATED IN BATTLE";
  victoryIsNewRecord = false;
  worldClock = 0;
  titleDemoX = 48;

  private nextId = 1;
  private input: PixelInput = {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    attack: false,
    dash: false,
    magic: false,
  };
  private prevDash = false;
  private prevMagic = false;
  private interactHint: string | null = null;
  private driverName = "HERO";
  private onHud: (snapshot: PixelHudSnapshot) => void;
  private hudThrottle = 0;
  private reducedMotion = false;

  constructor(onHud: (snapshot: PixelHudSnapshot) => void, driverName = "HERO") {
    this.onHud = onHud;
    this.driverName = driverName;
    this.settings = loadPixelSettings();
    this.heroClass = this.settings.heroClass;
    this.difficulty = this.settings.difficulty;
    this.muted = this.settings.muted;
    this.crtEnabled = this.settings.crtEnabled;
    this.musicEnabled = this.settings.musicEnabled;
    this.touchControls = this.settings.touchControls;

    this.reducedMotion =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

    this.audio = new PixelAudio(this.muted, this.musicEnabled);
    this.player = this.createInitialPlayer(48, 160);
    this.loadStageGeometry(ADVENTURE_STAGES[0], false);
    this.audio.playMusic("title");
    this.emitHud();
  }

  setDriverName(name: string): void {
    this.driverName = name || "HERO";
  }

  getInput(): PixelInput {
    return this.input;
  }

  setKey(action: keyof PixelInput, pressed: boolean): void {
    this.input[action] = pressed;
  }

  clearInput(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.up = false;
    this.input.down = false;
    this.input.jump = false;
    this.input.attack = false;
    this.input.dash = false;
    this.input.magic = false;
  }

  private persistSettings(): void {
    this.settings = {
      heroClass: this.heroClass,
      difficulty: this.difficulty,
      crtEnabled: this.crtEnabled,
      musicEnabled: this.musicEnabled,
      muted: this.muted,
      touchControls: this.touchControls,
    };
    savePixelSettings(this.settings);
  }

  setHeroClass(hero: HeroClassId): void {
    this.heroClass = hero;
    this.audio.unlock();
    this.audio.play({ type: "ui_move" });
    this.persistSettings();
    if (this.screen === "title") {
      this.player = this.createInitialPlayer(48, 160);
    }
    this.emitHud();
  }

  setDifficulty(diff: DifficultyLevel): void {
    this.difficulty = diff;
    this.audio.unlock();
    this.audio.play({ type: "ui_move" });
    this.persistSettings();
    this.emitHud();
  }

  toggleMute(): void {
    this.audio.unlock();
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.persistSettings();
    this.emitHud();
  }

  toggleMusic(): void {
    this.audio.unlock();
    this.musicEnabled = !this.musicEnabled;
    this.audio.setMusicEnabled(this.musicEnabled);
    this.persistSettings();
    this.emitHud();
  }

  toggleCrt(): void {
    this.crtEnabled = !this.crtEnabled;
    this.audio.unlock();
    this.audio.play({ type: "ui_move" });
    this.persistSettings();
    this.emitHud();
  }

  toggleTouchControls(): void {
    this.touchControls = !this.touchControls;
    this.persistSettings();
    this.emitHud();
  }

  getUnlockedStages(): number {
    return loadPixelProgress().unlockedStages;
  }

  // ============================================================================
  // RUN LIFECYCLE
  // ============================================================================
  startNewGame(mode: PlayMode = "adventure", startStageIdx = 0): void {
    this.audio.unlock();
    this.audio.play({ type: "ui_confirm" });
    this.playMode = mode;
    this.stageIndex = Math.max(0, Math.min(3, startStageIdx));
    this.bossRushIdx = this.stageIndex;
    this.inBossArena = false;

    this.score = 0;
    this.gold = 0;
    this.totalGoldEarned = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.totalRelics = 0;
    this.enemiesDefeated = 0;
    this.stageTime = 0;
    this.totalTime = 0;
    this.upgrades = { ...DEFAULT_UPGRADES };
    this.victoryIsNewRecord = false;
    this.particles = [];
    this.floatingTexts = [];
    this.projectiles = [];
    this.pickups = [];
    this.dashGhosts = [];

    if (mode === "boss_rush") {
      this.enterBossArena(BOSS_RUSH_ORDER[this.bossRushIdx].worldId);
    } else {
      this.loadAdventureStage(this.stageIndex);
    }
    this.emitHud();
  }

  returnToTitle(): void {
    this.clearInput();
    this.screen = "title";
    this.inBossArena = false;
    this.boss = null;
    this.stageIndex = 0;
    this.stageDef = ADVENTURE_STAGES[0];
    this.loadStageGeometry(ADVENTURE_STAGES[0], false);
    this.player = this.createInitialPlayer(48, 176);
    this.audio.playMusic("title");
    this.emitHud();
  }

  togglePause(): void {
    if (this.screen === "playing") {
      this.screen = "paused";
      this.clearInput();
      this.audio.play({ type: "ui_move" });
      this.emitHud();
    } else if (this.screen === "paused") {
      this.screen = "playing";
      this.audio.play({ type: "ui_confirm" });
      this.emitHud();
    }
  }

  useElixir(): void {
    if (this.upgrades.elixirs <= 0) return;
    if (this.screen !== "playing" && this.screen !== "paused") return;
    const spec = HERO_CLASSES[this.heroClass];
    if (this.player.hp >= this.player.maxHp && this.player.mana >= this.player.maxMana) return;
    this.upgrades.elixirs -= 1;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 4);
    this.player.mana = Math.min(this.player.maxMana, this.player.mana + spec.maxMana);
    this.audio.unlock();
    this.audio.play({ type: "heart" });
    this.spawnBurst(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, "#4ADE80", 14, 90);
    this.addFloatingText("+ELIXIR!", this.player.x, this.player.y - 8, "#86EFAC", 1);
    this.emitHud();
  }

  retryFromCheckpoint(): void {
    this.audio.unlock();
    this.audio.play({ type: "ui_confirm" });
    this.projectiles = [];
    this.particles = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.combo = 1;
    this.comboTimer = 0;
    this.screen = "playing";

    if (this.inBossArena) {
      this.enterBossArena(this.stageDef.id, true);
    } else {
      this.player = this.createInitialPlayer(this.player.respawnX, this.player.respawnY);
      this.camX = Math.max(0, Math.min(this.stageDef.widthTiles * TILE - PIXEL_W, this.player.x - PIXEL_W * 0.35));
      this.camY = 0;
      this.shakeTimer = 0;
      this.redFlashTimer = 0;
      this.audio.playMusic("stage", this.stageDef.id);
    }
    this.emitHud();
  }

  // ============================================================================
  // STAGE & BOSS ARENA LOADING
  // ============================================================================
  private computeMaxHp(): number {
    const base = HERO_CLASSES[this.heroClass].maxHp + this.upgrades.maxHpBonus;
    const diffBonus = this.difficulty === "easy" ? 2 : 0;
    return base + diffBonus;
  }

  private createInitialPlayer(x: number, y: number): PlayerState {
    const spec = HERO_CLASSES[this.heroClass];
    const maxHp = this.computeMaxHp();
    const maxMana = spec.maxMana + this.upgrades.magicLevel * 15;
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      w: 13,
      h: 15,
      facing: 1,
      grounded: false,
      onIce: false,
      coyoteTimer: 0,
      jumpBuffer: 0,
      jumpsLeft: spec.extraJumps,
      jumpHeldPrev: false,
      hp: maxHp,
      maxHp,
      mana: maxMana,
      maxMana,
      shield: this.upgrades.hasAegis,
      invulnTimer: 0.6,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: 1,
      attackTimer: 0,
      attackCooldown: 0,
      attackId: 0,
      magicCastTimer: 0,
      anim: "idle",
      animTime: 0,
      coyoteDustTimer: 0,
      respawnX: x,
      respawnY: y,
      checkpointActive: false,
      deadTimer: 0,
    };
  }

  private loadAdventureStage(idx: number): void {
    this.stageIndex = idx;
    this.inBossArena = false;
    this.boss = null;
    this.stageDef = ADVENTURE_STAGES[idx];
    this.relicsThisStage = 0;
    this.stageRelicMask = 0;
    this.stageTime = 0;
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];
    this.dashGhosts = [];
    this.combo = 1;
    this.comboTimer = 0;

    this.loadStageGeometry(this.stageDef, false);

    const prevHpRatio = this.player.maxHp > 0 ? this.player.hp / this.player.maxHp : 1;
    const maxHp = this.computeMaxHp();
    const maxMana = HERO_CLASSES[this.heroClass].maxMana + this.upgrades.magicLevel * 15;
    const spawnX = TILE * 3;
    const spawnY = TILE * 10;
    this.player = this.createInitialPlayer(spawnX, spawnY);
    this.player.maxHp = maxHp;
    this.player.maxMana = maxMana;
    this.player.hp = Math.max(Math.ceil(maxHp * 0.65), Math.min(maxHp, Math.round(prevHpRatio * maxHp + 2)));
    this.player.mana = maxMana;

    this.camX = 0;
    this.camY = 0;
    this.screen = "playing";
    this.banner = {
      title: `STAGE ${idx + 1}`,
      subtitle: `${this.stageDef.name} — ${this.stageDef.subtitle}`,
      timer: 2.1,
      maxTimer: 2.1,
      isBoss: false,
    };
    this.audio.playMusic("stage", this.stageDef.id);
  }

  private enterBossArena(worldId: StageDef["id"], isRetry = false): void {
    const src =
      ADVENTURE_STAGES.find((s) => s.id === worldId) ?? ADVENTURE_STAGES[this.stageIndex];
    this.stageIndex = src.index;
    this.inBossArena = true;
    this.stageTime = isRetry ? this.stageTime : 0;
    this.stageDef = buildBossArenaStage(src);
    this.projectiles = [];
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];
    this.dashGhosts = [];
    this.enemies = [];

    this.loadStageGeometry(this.stageDef, true);

    const maxHp = this.computeMaxHp();
    const maxMana = HERO_CLASSES[this.heroClass].maxMana + this.upgrades.magicLevel * 15;
    const spawnX = TILE * 3.5;
    const floorY = src.bossFloorTileY * TILE;
    this.player = this.createInitialPlayer(spawnX, floorY - 18);
    this.player.maxHp = maxHp;
    this.player.maxMana = maxMana;
    // Entering boss arena restores vitality so fights feel exciting & fair!
    this.player.hp = Math.min(maxHp, Math.max(isRetry ? maxHp : this.player.hp + 2, Math.ceil(maxHp * 0.75)));
    this.player.mana = maxMana;
    this.player.shield = this.upgrades.hasAegis;
    this.player.respawnX = spawnX;
    this.player.respawnY = floorY - 18;
    this.player.checkpointActive = true;

    this.camX = 0;
    this.camY = 0;
    this.boss = this.createBoss(src, floorY);
    this.screen = "playing";
    this.banner = {
      title: "BOSS WARNING!",
      subtitle: `${src.bossName} — ${src.bossTitle}`,
      timer: 2.3,
      maxTimer: 2.3,
      isBoss: true,
    };
    this.audio.playMusic("boss", src.id);
    this.audio.play({ type: "boss_roar" });
  }

  private createBoss(src: StageDef, floorY: number): BossState {
    const diffMult = this.difficulty === "easy" ? 0.78 : this.difficulty === "hard" ? 1.28 : 1.0;
    const maxHp = Math.max(12, Math.round(src.bossHp * diffMult));
    const arenaLeft = TILE * 2;
    const arenaRight = this.stageDef.widthTiles * TILE - TILE * 2;

    let w = 40;
    let h = 42;
    let spawnX = TILE * 18;
    let spawnY = floorY - h;
    let segments: BossState["segments"] = undefined;

    if (src.bossKind === "golem") {
      w = 40;
      h = 42;
      spawnX = TILE * 18;
      spawnY = floorY - h;
    } else if (src.bossKind === "inferno") {
      w = 32;
      h = 38;
      spawnX = TILE * 18;
      spawnY = floorY - h;
    } else if (src.bossKind === "wyrm") {
      w = 22;
      h = 22;
      spawnX = TILE * 17;
      spawnY = TILE * 6;
      segments = Array.from({ length: 7 }, (_, i) => ({
        x: spawnX - i * 15,
        y: spawnY,
      }));
    } else if (src.bossKind === "malakor") {
      w = 34;
      h = 42;
      spawnX = TILE * 17;
      spawnY = floorY - h;
    }

    return {
      kind: src.bossKind,
      name: src.bossName,
      title: src.bossTitle,
      maxHp,
      hp: maxHp,
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      w,
      h,
      facing: -1,
      grounded: src.bossKind !== "wyrm",
      phase: 1,
      state: "idle",
      attackPattern: "",
      stateTimer: 1.1,
      attackCount: 0,
      flashTimer: 0,
      animTime: 0,
      invulnTimer: 0,
      arenaLeft,
      arenaRight,
      floorY,
      segments,
      hazards: [],
      attackId: 100000,
      defeated: false,
      defeatedTimer: 0,
    };
  }

  private loadStageGeometry(def: StageDef, isBossArena: boolean): void {
    this.baseRows = def.rows.map((r) => r);
    this.rows = def.rows.map((r) => r);
    this.crates = [];
    this.chests = [];
    this.bouncePads = [];
    this.hazards = [];
    this.signs = [];
    this.crumbleTiles = [];
    this.enemies = [];
    this.portalPos = null;
    this.checkpointPos = null;

    for (let r = 0; r < this.rows.length; r++) {
      for (let c = 0; c < this.rows[r].length; c++) {
        const ch = this.rows[r][c];
        const wx = c * TILE;
        const wy = r * TILE;
        if (ch === "c") {
          const dropRoll = (c + r * 3) % 7;
          const drop: CrateEntity["drop"] =
            dropRoll === 0 ? "heart" : dropRoll === 1 ? "mana" : dropRoll === 2 ? "gem" : "coin";
          this.crates.push({ x: wx + 1, y: wy + 1, w: 14, h: 14, broken: false, drop });
        } else if (ch === "H") {
          const reward: ChestEntity["reward"] = (c + r) % 3 === 0 ? "gem" : (c + r) % 2 === 0 ? "gold" : "heart";
          this.chests.push({ id: this.nextId++, x: wx + 1, y: wy + 2, w: 14, h: 13, opened: false, reward, bobPhase: c * 0.7 });
        } else if (ch === "M") {
          this.bouncePads.push({ x: wx, y: wy + 6, w: TILE, h: 10, bounceTimer: 0, power: 345 });
        } else if (ch === "^") {
          this.hazards.push({ x: wx + 2, y: wy + 6, w: 12, h: 10, kind: "spikes" });
        } else if (ch === "~") {
          this.hazards.push({ x: wx, y: wy + 2, w: TILE, h: TILE - 2, kind: "lava" });
        } else if (ch === "K") {
          if (!this.checkpointPos) {
            this.checkpointPos = { x: wx, y: wy, active: isBossArena };
          }
        } else if (ch === "P") {
          this.portalPos = { x: wx, y: wy };
        }
      }
    }

    this.movingPlatforms = def.movingPlatforms.map((mp, i) => {
      const sx = mp.tx * TILE;
      const sy = mp.ty * TILE;
      return {
        id: i + 1,
        x: sx,
        y: sy,
        startX: sx,
        startY: sy,
        w: TILE * 2,
        h: 7,
        rangeX: mp.rangeTilesX * TILE,
        rangeY: mp.rangeTilesY * TILE,
        speed: mp.speed,
        phase: i * 1.4,
        dx: 0,
        dy: 0,
      };
    });

    this.signs = def.signs.map((s) => ({ x: s.tx * TILE, y: s.ty * TILE, text: s.text }));

    // Spawn relics (3 per adventure stage)
    if (!isBossArena) {
      this.relicsThisStage = 0;
      this.stageRelicMask = 0;
      def.relicSpawns.forEach((rs, idx) => {
        this.pickups.push({
          id: this.nextId++,
          kind: "relic",
          x: rs.tx * TILE + 3,
          y: rs.ty * TILE + 3,
          vx: 0,
          vy: 0,
          w: 10,
          h: 12,
          value: 1 << idx,
          life: 99999,
          bobPhase: idx * 2.1,
          grounded: false,
        });
      });

      // Spawn enemies
      const hpMult = this.difficulty === "easy" ? 0.8 : this.difficulty === "hard" ? 1.3 : 1.0;
      const dmgMult = this.difficulty === "easy" ? 0.65 : this.difficulty === "hard" ? 1.35 : 1.0;
      for (const sp of def.enemySpawns) {
        this.enemies.push(this.createEnemy(sp.kind, sp.tx * TILE, sp.ty * TILE, (sp.patrolTiles ?? 4) * TILE, hpMult, dmgMult));
      }

      // Sprinkle welcome coins along the trail for rewarding platforming rhythm!
      for (let x = 12; x < Math.min(def.widthTiles - 10, 150); x += 7) {
        for (let y = 4; y < 13; y++) {
          if (this.rows[y][x] === "." && this.rows[y + 1] && (this.rows[y + 1][x] === "#" || this.rows[y + 1][x] === "=" || this.rows[y + 1][x] === "i")) {
            this.pickups.push({
              id: this.nextId++,
              kind: "coin",
              x: x * TILE + 4,
              y: y * TILE + 4,
              vx: 0,
              vy: 0,
              w: 7,
              h: 7,
              value: 10,
              life: 99999,
              bobPhase: x * 0.5,
              grounded: true,
            });
            break;
          }
        }
      }
    }
  }

  private createEnemy(
    kind: EnemyKind,
    wx: number,
    wy: number,
    patrolPx: number,
    hpMult: number,
    dmgMult: number
  ): EnemyState {
    let w = 14;
    let h = 12;
    let hp = 3;
    let dmg = 1;
    let homeY = wy;

    switch (kind) {
      case "slime":
        w = 14; h = 11; hp = 3; dmg = 1; break;
      case "beetle":
        w = 15; h = 12; hp = 4; dmg = 1; break;
      case "wasp":
        w = 14; h = 11; hp = 2.5; dmg = 1; homeY = wy - 14; break;
      case "sentry":
        w = 14; h = 14; hp = 3; dmg = 1; break;
      case "bat":
        w = 15; h = 11; hp = 2.5; dmg = 1; homeY = wy - 6; break;
      case "skull":
        w = 14; h = 13; hp = 3.5; dmg = 1; homeY = wy - 8; break;
      case "roller":
        w = 15; h = 14; hp = 5; dmg = 1.5; break;
      case "imp":
        w = 13; h = 13; hp = 3.5; dmg = 1; break;
      case "frost_slime":
        w = 14; h = 11; hp = 3.5; dmg = 1; break;
      case "wisp":
        w = 14; h = 13; hp = 3; dmg = 1; homeY = wy - 10; break;
      case "lancer":
        w = 15; h = 15; hp = 4.5; dmg = 1.5; break;
      case "owl":
        w = 16; h = 12; hp = 3; dmg = 1; homeY = wy - 10; break;
      case "ninja":
        w = 13; h = 15; hp = 4; dmg = 1.25; break;
      case "hex_mage":
        w = 14; h = 15; hp = 4; dmg = 1.25; homeY = wy - 8; break;
      case "dark_armor":
        w = 16; h = 16; hp = 6; dmg = 1.5; break;
      case "sentinel_eye":
        w = 14; h = 12; hp = 3.5; dmg = 1.25; homeY = wy - 8; break;
    }

    const finalHp = Math.max(1, Math.round(hp * hpMult));
    return {
      id: this.nextId++,
      kind,
      x: wx,
      y: homeY,
      vx: 0,
      vy: 0,
      w,
      h,
      facing: -1,
      grounded: false,
      hp: finalHp,
      maxHp: finalHp,
      damage: Math.max(0.5, dmg * dmgMult),
      patrolMin: Math.max(TILE, wx - patrolPx * 0.5),
      patrolMax: Math.min(this.stageDef.widthTiles * TILE - TILE * 2, wx + patrolPx * 0.5),
      stateTimer: 0.8 + (wx % 10) * 0.15,
      state: 0,
      flashTimer: 0,
      animTime: wx * 0.01,
      alive: true,
      contactHitCooldown: 0,
      homeY,
      attackId: 0,
    };
  }

  // ============================================================================
  // MAIN UPDATE LOOP (60 FPS)
  // ============================================================================
  step(dt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.worldClock += clampedDt;

    // Update ambient title demo diorama when on title screen
    if (this.screen === "title") {
      this.titleDemoX = 52 + Math.sin(this.worldClock * 0.9) * 36;
      this.player.x = this.titleDemoX;
      this.player.y = TILE * 12 - this.player.h;
      this.player.facing = Math.cos(this.worldClock * 0.9) >= 0 ? 1 : -1;
      this.player.anim = "run";
      this.player.animTime += clampedDt;
      return;
    }

    if (this.screen !== "playing") return;

    // Hit-stop freeze frame for juicy impact feel!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - clampedDt);
      return;
    }

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - clampedDt);
    if (this.redFlashTimer > 0) this.redFlashTimer = Math.max(0, this.redFlashTimer - clampedDt);
    if (this.banner && this.banner.timer > 0) {
      this.banner.timer -= clampedDt;
      if (this.banner.timer <= 0) this.banner = null;
    }

    this.stageTime += clampedDt;
    this.totalTime += clampedDt;

    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) this.combo = 1;
    }

    this.updateMovingPlatforms(clampedDt);
    this.updateCrumbleTiles(clampedDt);
    this.updatePlayer(clampedDt);
    this.updateEnemies(clampedDt);
    this.updateBoss(clampedDt);
    this.updateProjectiles(clampedDt);
    this.updatePickups(clampedDt);
    this.updateParticles(clampedDt);
    this.updateFloatingTexts(clampedDt);
    this.updateCamera(clampedDt);

    this.prevDash = this.input.dash;
    this.prevMagic = this.input.magic;

    this.hudThrottle += clampedDt;
    if (this.hudThrottle >= 0.05) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  // ============================================================================
  // PLAYER PHYSICS, COMBAT & INTERACTIONS
  // ============================================================================
  private updatePlayer(dt: number): void {
    const p = this.player;
    const spec = HERO_CLASSES[this.heroClass];
    const bootsSpeedMult = 1 + this.upgrades.bootsLevel * 0.12;

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);
    if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    if (p.magicCastTimer > 0) p.magicCastTimer = Math.max(0, p.magicCastTimer - dt);

    // Passive mana regeneration
    const manaRegen = spec.manaRegen * (1 + this.upgrades.magicLevel * 0.3);
    p.mana = Math.min(p.maxMana, p.mana + manaRegen * dt);

    // Dash ghost trail decay
    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].alpha -= dt * 4.5;
      if (this.dashGhosts[i].alpha <= 0) this.dashGhosts.splice(i, 1);
    }

    // Horizontal movement & ice physics
    const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const maxSpeed = spec.moveSpeed * bootsSpeedMult;

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.vx = p.dashDir * 275;
      p.vy = 0;
      p.anim = "dash";
      if (Math.random() < 0.65) {
        this.dashGhosts.push({ x: p.x, y: p.y, facing: p.facing, alpha: 0.55 });
      }
    } else {
      const accel = p.grounded ? (p.onIce ? 420 : 1350) : 980;
      const friction = p.grounded ? (p.onIce ? 220 : 1450) : 340;

      if (moveDir !== 0) {
        p.facing = moveDir > 0 ? 1 : -1;
        p.vx += moveDir * accel * dt;
        p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));
      } else {
        if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * friction * dt;
      }

      // Dash trigger
      if (this.input.dash && !this.prevDash && p.dashCooldown <= 0) {
        p.dashTimer = 0.16;
        p.dashDir = moveDir !== 0 ? (moveDir > 0 ? 1 : -1) : p.facing;
        p.facing = p.dashDir;
        p.dashCooldown = Math.max(0.28, 0.52 - this.upgrades.bootsLevel * 0.1);
        p.invulnTimer = Math.max(p.invulnTimer, 0.22);
        this.audio.play({ type: "dash" });
        this.spawnBurst(p.x + p.w / 2, p.y + p.h - 2, "#E2E8F0", 8, 70);
      }

      // Jump buffering & coyote time
      if (p.grounded) {
        p.coyoteTimer = 0.11;
        p.jumpsLeft = spec.extraJumps;
      } else {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      if (this.input.jump && !p.jumpHeldPrev) {
        p.jumpBuffer = 0.12;
      } else {
        p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
      }

      if (p.jumpBuffer > 0) {
        if (p.coyoteTimer > 0) {
          p.vy = -spec.jumpSpeed;
          p.grounded = false;
          p.coyoteTimer = 0;
          p.jumpBuffer = 0;
          p.jumpsLeft = spec.extraJumps;
          this.audio.play({ type: "jump", double: false });
          this.spawnDust(p.x + p.w / 2, p.y + p.h, 5);
        } else if (p.jumpsLeft > 0) {
          p.vy = -spec.jumpSpeed * 0.94;
          p.jumpsLeft -= 1;
          p.jumpBuffer = 0;
          this.audio.play({ type: "jump", double: true });
          this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, spec.palette.accent, 10, 85);
          this.spawnBurst(p.x + p.w / 2, p.y + p.h, "#FFFFFF", 6, 55);
        }
      }

      // Variable jump height (release early cuts ascent cleanly)
      if (!this.input.jump && p.jumpHeldPrev && p.vy < -105) {
        p.vy = -105;
      }
      p.jumpHeldPrev = this.input.jump;

      // Gravity
      p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);
    }

    // Attack input (holdable!)
    if (this.input.attack && p.attackCooldown <= 0 && p.dashTimer <= 0) {
      this.performPlayerAttack();
    }

    // Magic Spell input!
    if (this.input.magic && !this.prevMagic && p.dashTimer <= 0) {
      this.performPlayerMagic();
    }

    // Move & collide against tiles + one-way + moving platforms + bounce pads
    const prevX = p.x;
    const prevY = p.y;
    const wasGrounded = p.grounded;

    p.x += p.vx * dt;
    this.resolveHorizontalTiles(p, prevX);

    // Standing on moving platform carries player
    for (const mp of this.movingPlatforms) {
      if (
        p.grounded &&
        prevY + p.h <= mp.y + 4 &&
        prevY + p.h >= mp.y - 4 &&
        p.x + p.w > mp.x &&
        p.x < mp.x + mp.w
      ) {
        p.x += mp.dx;
        p.y += mp.dy;
      }
    }

    p.y += p.vy * dt;
    p.grounded = false;
    p.onIce = false;
    this.resolveVerticalTiles(p, prevY, wasGrounded);

    // One-way & moving platforms landing
    if (p.vy >= 0) {
      for (const mp of this.movingPlatforms) {
        if (
          prevY + p.h <= mp.y + 5 &&
          p.y + p.h >= mp.y &&
          p.x + p.w > mp.x + 1 &&
          p.x < mp.x + mp.w - 1
        ) {
          p.y = mp.y - p.h;
          p.vy = 0;
          p.grounded = true;
        }
      }
      for (const bp of this.bouncePads) {
        if (
          p.vy >= 0 &&
          p.x + p.w > bp.x + 1 &&
          p.x < bp.x + bp.w - 1 &&
          prevY + p.h <= bp.y + 8 &&
          p.y + p.h >= bp.y + 2
        ) {
          p.y = bp.y - p.h + 4;
          p.vy = -bp.power;
          p.grounded = false;
          p.jumpsLeft = spec.extraJumps;
          bp.bounceTimer = 0.16;
          this.audio.play({ type: "bounce" });
          this.spawnBurst(bp.x + bp.w / 2, bp.y, "#FDE047", 10, 100);
        }
      }
    }

    // Fall out of world protection
    if (p.y > this.stageDef.heightTiles * TILE + 28) {
      this.damagePlayer(1, 0, true);
      if (p.hp > 0) {
        p.x = p.respawnX;
        p.y = p.respawnY;
        p.vx = 0;
        p.vy = 0;
        p.invulnTimer = 1.1;
      }
    }

    // Check hazards (spikes & lava)
    if (p.invulnTimer <= 0) {
      for (const hz of this.hazards) {
        if (this.aabb(p.x + 2, p.y + 2, p.w - 4, p.h - 3, hz.x, hz.y, hz.w, hz.h)) {
          if (hz.kind === "lava") {
            this.damagePlayer(1, 0, true);
            p.x = p.respawnX;
            p.y = p.respawnY;
            p.vx = 0;
            p.vy = 0;
            p.invulnTimer = 1.2;
          } else {
            const dir = p.x + p.w / 2 < hz.x + hz.w / 2 ? -1 : 1;
            this.damagePlayer(1, dir, false);
          }
          break;
        }
      }
    }

    // Check Crumble blocks when grounded on them
    if (p.grounded) {
      const footRow = Math.floor((p.y + p.h + 1) / TILE);
      const c1 = Math.floor((p.x + 2) / TILE);
      const c2 = Math.floor((p.x + p.w - 2) / TILE);
      for (let c = c1; c <= c2; c++) {
        if (this.getTile(c, footRow) === "C") {
          const existing = this.crumbleTiles.find((t) => t.tx === c && t.ty === footRow);
          if (!existing) {
            this.crumbleTiles.push({ tx: c, ty: footRow, timer: 0.42, respawnTime: 4.5 });
          }
        }
      }
      if (!wasGrounded) {
        this.spawnDust(p.x + p.w / 2, p.y + p.h, 6);
      }
    }

    // Interact with checkpoint, portal, signs & chests
    this.interactHint = null;
    this.checkWorldInteractions();

    // Determine animation state
    p.animTime += dt;
    if (p.dashTimer > 0) p.anim = "dash";
    else if (p.attackTimer > 0 || p.magicCastTimer > 0) p.anim = "attack";
    else if (!p.grounded) p.anim = p.vy < 0 ? "jump" : "fall";
    else if (Math.abs(p.vx) > 14) p.anim = "run";
    else p.anim = "idle";
  }

  private performPlayerAttack(): void {
    const p = this.player;
    const spec = HERO_CLASSES[this.heroClass];
    const dmg = spec.attackDamage * (1 + this.upgrades.attackLevel * 0.25);

    p.attackTimer = 0.17;
    p.attackCooldown = spec.attackCooldown;
    p.attackId += 1;
    this.audio.play({ type: "attack", hero: this.heroClass });

    const cx = p.x + p.w / 2 + p.facing * 10;
    const cy = p.y + p.h / 2;

    if (spec.isRanged) {
      if (this.heroClass === "ranger") {
        const aimUp = this.input.up;
        this.projectiles.push({
          id: this.nextId++,
          owner: "player",
          kind: "bolt",
          x: p.x + (p.facing === 1 ? p.w : -6),
          y: p.y + 5,
          vx: p.facing * 265,
          vy: aimUp ? -155 : 0,
          w: 9,
          h: 4,
          damage: dmg,
          life: 0.9,
          maxLife: 0.9,
          pierce: 0,
          hitIds: [],
          color: "#4ADE80",
          accent: "#DCFCE7",
        });
      } else {
        // Arcane Mage homing rune orb
        this.projectiles.push({
          id: this.nextId++,
          owner: "player",
          kind: "magic_orb",
          x: p.x + (p.facing === 1 ? p.w : -8),
          y: p.y + 4,
          vx: p.facing * 205,
          vy: this.input.up ? -95 : 0,
          w: 8,
          h: 8,
          damage: dmg,
          life: 1.05,
          maxLife: 1.05,
          pierce: 0,
          hitIds: [],
          color: "#38BDF8",
          accent: "#A855F7",
        });
      }
    } else {
      // Solar Knight wide melee slash!
      const range = spec.attackRange + this.upgrades.attackLevel * 3;
      const hx = p.facing === 1 ? p.x + p.w - 2 : p.x - range + 2;
      const hy = p.y - 4;
      const hw = range;
      const hh = p.h + 8;

      // Slight forward lunge if grounded
      if (p.grounded) p.vx += p.facing * 32;

      this.meleeStrike(hx, hy, hw, hh, dmg, p.attackId);
      this.spawnSlashSparks(cx, cy, p.facing);
    }
  }

  private performPlayerMagic(): void {
    const p = this.player;
    const spec = HERO_CLASSES[this.heroClass];
    if (p.mana < spec.magicCost) return;

    p.mana -= spec.magicCost;
    p.magicCastTimer = 0.26;
    p.attackCooldown = Math.max(p.attackCooldown, 0.22);
    const power = spec.magicDamage * (1 + this.upgrades.magicLevel * 0.3);
    this.audio.play({ type: "magic", hero: this.heroClass });
    this.shake(0.14, 2.5);

    const startX = p.x + p.w / 2 + p.facing * 10;
    const startY = p.y + p.h / 2;

    if (this.heroClass === "knight") {
      // Piercing Solar Flame Wave!
      this.projectiles.push({
        id: this.nextId++,
        owner: "player",
        kind: "solar_wave",
        x: p.x + (p.facing === 1 ? p.w : -16),
        y: startY - 7,
        vx: p.facing * 230,
        vy: 0,
        w: 18,
        h: 14,
        damage: power,
        life: 0.95,
        maxLife: 0.95,
        pierce: 5,
        hitIds: [],
        color: "#F59E0B",
        accent: "#FEF08A",
      });
    } else if (this.heroClass === "ranger") {
      // 5-bolt piercing Arrow Storm!
      const angles = [-0.36, -0.18, 0, 0.18, 0.36];
      for (const a of angles) {
        this.projectiles.push({
          id: this.nextId++,
          owner: "player",
          kind: "arrow_storm",
          x: startX,
          y: startY - 2,
          vx: Math.cos(a) * 255 * p.facing,
          vy: Math.sin(a) * 255,
          w: 8,
          h: 5,
          damage: power,
          life: 0.85,
          maxLife: 0.85,
          pierce: 2,
          hitIds: [],
          color: "#34D399",
          accent: "#FEF08A",
        });
      }
    } else {
      // Explosive Nova Comet!
      this.projectiles.push({
        id: this.nextId++,
        owner: "player",
        kind: "comet",
        x: p.x + (p.facing === 1 ? p.w : -12),
        y: startY - 6,
        vx: p.facing * 195,
        vy: 0,
        w: 14,
        h: 14,
        damage: power,
        life: 1.1,
        maxLife: 1.1,
        pierce: 3,
        hitIds: [],
        color: "#A855F7",
        accent: "#FDE047",
      });
    }
    this.spawnBurst(startX, startY, spec.palette.accent, 14, 110);
  }

  private meleeStrike(hx: number, hy: number, hw: number, hh: number, dmg: number, attackId: number): void {
    // Enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.attackId === attackId) continue;
      if (this.aabb(hx, hy, hw, hh, e.x, e.y, e.w, e.h)) {
        e.attackId = attackId;
        this.hitEnemy(e, dmg, this.player.facing);
      }
    }
    // Boss
    if (this.boss && !this.boss.defeated && this.boss.invulnTimer <= 0) {
      if (this.boss.attackId !== attackId && this.bossOverlaps(hx, hy, hw, hh)) {
        this.boss.attackId = attackId;
        this.hitBoss(dmg, false);
      }
    }
    // Crates
    for (const c of this.crates) {
      if (c.broken) continue;
      if (this.aabb(hx, hy, hw, hh, c.x, c.y, c.w, c.h)) {
        this.breakCrate(c);
      }
    }
    // Chests (allow striking open too!)
    for (const ch of this.chests) {
      if (ch.opened) continue;
      if (this.aabb(hx, hy, hw, hh, ch.x, ch.y, ch.w, ch.h)) {
        this.openChest(ch);
      }
    }
  }

  private checkWorldInteractions(): void {
    const p = this.player;
    // Chests open on touch too!
    for (const ch of this.chests) {
      if (!ch.opened && this.aabb(p.x, p.y, p.w, p.h, ch.x - 2, ch.y - 2, ch.w + 4, ch.h + 4)) {
        this.openChest(ch);
      }
    }

    // Checkpoint Lantern
    if (this.checkpointPos && !this.checkpointPos.active) {
      if (
        this.aabb(
          p.x,
          p.y,
          p.w,
          p.h,
          this.checkpointPos.x - 4,
          this.checkpointPos.y - 4,
          TILE + 8,
          TILE + 8
        )
      ) {
        this.checkpointPos.active = true;
        p.checkpointActive = true;
        p.respawnX = this.checkpointPos.x + 2;
        p.respawnY = this.checkpointPos.y - p.h - 4;
        p.hp = Math.min(p.maxHp, p.hp + 1);
        p.mana = p.maxMana;
        this.audio.play({ type: "checkpoint" });
        this.addFloatingText("CHECKPOINT!", this.checkpointPos.x - 8, this.checkpointPos.y - 12, "#FDE047", 1);
        this.spawnBurst(this.checkpointPos.x + 8, this.checkpointPos.y + 4, "#FDE047", 16, 95);
      }
    }

    // Signs hint
    for (const s of this.signs) {
      if (Math.abs(p.x + p.w / 2 - (s.x + 8)) < 28 && Math.abs(p.y - s.y) < 26) {
        this.interactHint = s.text;
      }
    }

    // Boss Portal entry!
    if (this.portalPos && !this.inBossArena) {
      if (
        this.aabb(
          p.x,
          p.y,
          p.w,
          p.h,
          this.portalPos.x,
          this.portalPos.y - 4,
          TILE,
          TILE + 4
        )
      ) {
        this.audio.play({ type: "portal" });
        this.enterBossArena(this.stageDef.id, false);
        this.emitHud();
      }
    }
  }

  private openChest(ch: ChestEntity): void {
    ch.opened = true;
    this.audio.play({ type: "chest" });
    this.shake(0.1, 2);
    this.spawnBurst(ch.x + ch.w / 2, ch.y, "#FDE047", 14, 100);
    if (ch.reward === "gem") {
      this.spawnPickup("coin", ch.x + 2, ch.y - 6, 50);
      this.awardScoreAndGold(250, 40, ch.x, ch.y - 10, "GEM! +40G");
    } else if (ch.reward === "heart") {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
      this.player.mana = this.player.maxMana;
      this.spawnPickup("coin", ch.x + 2, ch.y - 6, 30);
      this.addFloatingText("HEART +2!", ch.x - 4, ch.y - 10, "#4ADE80", 1);
    } else {
      this.spawnPickup("coin", ch.x + 1, ch.y - 8, 30);
      this.spawnPickup("coin", ch.x + 8, ch.y - 10, 30);
      this.awardScoreAndGold(200, 25, ch.x, ch.y - 12, "+25G");
    }
  }

  private breakCrate(c: CrateEntity): void {
    c.broken = true;
    this.audio.play({ type: "crate" });
    this.spawnBurst(c.x + c.w / 2, c.y + c.h / 2, "#D97706", 10, 95);
    if (c.drop === "heart") this.spawnPickup("heart", c.x + 3, c.y, 1);
    else if (c.drop === "mana") this.spawnPickup("mana", c.x + 3, c.y, 35);
    else if (c.drop === "gem") this.spawnPickup("coin", c.x + 3, c.y, 50);
    else this.spawnPickup("coin", c.x + 3, c.y, 15);
  }

  // ============================================================================
  // ENEMY AI & COMBAT
  // ============================================================================
  private updateEnemies(dt: number): void {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Only simulate enemies reasonably near viewport
      if (Math.abs(e.x - p.x) > PIXEL_W + 96) continue;

      e.animTime += dt;
      if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dt);
      if (e.contactHitCooldown > 0) e.contactHitCooldown = Math.max(0, e.contactHitCooldown - dt);
      e.stateTimer -= dt;

      const dx = p.x + p.w / 2 - (e.x + e.w / 2);
      const dy = p.y + p.h / 2 - (e.y + e.h / 2);
      const dirToPlayer = dx >= 0 ? 1 : -1;

      switch (e.kind) {
        case "slime":
        case "frost_slime": {
          if (e.grounded) {
            e.vx *= 0.85;
            if (e.stateTimer <= 0) {
              e.vy = -175;
              const chase = Math.abs(dx) < 130 ? dirToPlayer : e.facing;
              e.facing = chase;
              e.vx = chase * 66;
              e.stateTimer = 1.15;
            }
          }
          this.stepEnemyGroundPhysics(e, dt);
          break;
        }

        case "beetle": {
          const spd = 36;
          if (e.x <= e.patrolMin) e.facing = 1;
          else if (e.x >= e.patrolMax) e.facing = -1;
          // Turn at ledges
          const aheadCol = Math.floor((e.x + (e.facing === 1 ? e.w + 2 : -2)) / TILE);
          const belowRow = Math.floor((e.y + e.h + 3) / TILE);
          if (e.grounded && !this.isSolidTile(aheadCol, belowRow)) e.facing = e.facing === 1 ? -1 : 1;
          e.vx = e.facing * spd;
          this.stepEnemyGroundPhysics(e, dt);
          break;
        }

        case "roller": {
          const spd = 82;
          if (e.x <= e.patrolMin) e.facing = 1;
          else if (e.x >= e.patrolMax) e.facing = -1;
          const aheadCol = Math.floor((e.x + (e.facing === 1 ? e.w + 2 : -2)) / TILE);
          const belowRow = Math.floor((e.y + e.h + 3) / TILE);
          if (e.grounded && !this.isSolidTile(aheadCol, belowRow)) e.facing = e.facing === 1 ? -1 : 1;
          e.vx = e.facing * spd;
          this.stepEnemyGroundPhysics(e, dt);
          break;
        }

        case "wasp":
        case "owl": {
          if (e.state === 0) {
            e.x += Math.sin(e.animTime * 2.2) * 26 * dt;
            e.y = e.homeY + Math.sin(e.animTime * 4.5) * 10;
            e.facing = dx >= 0 ? 1 : -1;
            if (Math.abs(dx) < 115 && e.stateTimer <= 0) {
              e.state = 1;
              e.stateTimer = 0.72;
            }
          } else {
            // Gentle swoop toward player
            e.x += Math.sign(dx) * 88 * dt;
            e.y += Math.sign(dy) * 75 * dt;
            if (e.stateTimer <= 0) {
              e.state = 0;
              e.stateTimer = 1.6;
            }
          }
          break;
        }

        case "bat": {
          if (e.state === 0) {
            e.y = e.homeY + Math.sin(e.animTime * 3) * 3;
            e.facing = dx >= 0 ? 1 : -1;
            if (Math.abs(dx) < 105 && Math.abs(dy) < 70 && e.stateTimer <= 0) {
              e.state = 1;
              e.stateTimer = 0.85;
            }
          } else {
            e.x += Math.sign(dx) * 105 * dt;
            e.y += Math.sign(dy) * 92 * dt;
            if (e.stateTimer <= 0) {
              e.state = 0;
              e.stateTimer = 1.8;
            }
          }
          break;
        }

        case "skull":
        case "wisp": {
          e.x += Math.cos(e.animTime * 1.4) * 28 * dt;
          e.y = e.homeY + Math.sin(e.animTime * 3.2) * 12;
          e.facing = dx >= 0 ? 1 : -1;
          if (e.stateTimer <= 0 && Math.abs(dx) < 190) {
            const speed = e.kind === "skull" ? 112 : 102;
            const dist = Math.max(1, Math.hypot(dx, dy));
            this.projectiles.push({
              id: this.nextId++,
              owner: "enemy",
              kind: e.kind === "skull" ? "fireball" : "frost",
              x: e.x + e.w / 2,
              y: e.y + e.h / 2,
              vx: (dx / dist) * speed,
              vy: (dy / dist) * speed + (e.kind === "skull" ? -42 : 0),
              w: 6,
              h: 6,
              damage: e.damage,
              life: 2.4,
              maxLife: 2.4,
              pierce: 0,
              hitIds: [],
              color: e.kind === "skull" ? "#FF6B35" : "#38BDF8",
              accent: "#FFFFFF",
              gravity: e.kind === "skull" ? 145 : 0,
            });
            e.stateTimer = 2.1;
          }
          break;
        }

        case "sentry":
        case "sentinel_eye": {
          e.facing = dx >= 0 ? 1 : -1;
          if (e.kind === "sentinel_eye") e.y = e.homeY + Math.sin(e.animTime * 3) * 6;
          if (e.state === 0) {
            if (Math.abs(dx) < 165 && Math.abs(dy) < 50 && e.stateTimer <= 0) {
              e.state = 1;
              e.stateTimer = 0.65;
            }
          } else {
            if (e.stateTimer <= 0) {
              this.projectiles.push({
                id: this.nextId++,
                owner: "enemy",
                kind: e.kind === "sentinel_eye" ? "void_orb" : "arrow",
                x: e.x + (e.facing === 1 ? e.w + 2 : -4),
                y: e.y + e.h / 2,
                vx: e.facing * (e.kind === "sentinel_eye" ? 175 : 150),
                vy: e.kind === "sentinel_eye" ? Math.sign(dy) * 26 : 0,
                w: 8,
                h: 4,
                damage: e.damage,
                life: 1.8,
                maxLife: 1.8,
                pierce: 0,
                hitIds: [],
                color: e.kind === "sentinel_eye" ? "#F43F5E" : "#FDE047",
                accent: "#FFFFFF",
              });
              e.state = 0;
              e.stateTimer = 1.85;
            }
          }
          break;
        }

        case "imp": {
          if (e.grounded) {
            e.vx = 0;
            if (e.stateTimer <= 0 && Math.abs(dx) < 150) {
              e.facing = dirToPlayer;
              e.vy = -155;
              const dist = Math.max(1, Math.hypot(dx, dy));
              this.projectiles.push({
                id: this.nextId++,
                owner: "enemy",
                kind: "fireball",
                x: e.x + e.w / 2,
                y: e.y + 5,
                vx: (dx / dist) * 125,
                vy: (dy / dist) * 125 - 20,
                w: 6,
                h: 6,
                damage: e.damage,
                life: 1.9,
                maxLife: 1.9,
                pierce: 0,
                hitIds: [],
                color: "#FF5722",
                accent: "#FDE047",
              });
              e.stateTimer = 1.65;
            }
          }
          this.stepEnemyGroundPhysics(e, dt);
          break;
        }

        case "lancer":
        case "dark_armor": {
          if (e.state === 0) {
            e.vx = e.facing * (e.kind === "lancer" ? 32 : 24);
            if (e.x <= e.patrolMin) e.facing = 1;
            else if (e.x >= e.patrolMax) e.facing = -1;
            if (Math.abs(dx) < 92 && Math.abs(dy) < 24 && e.stateTimer <= 0) {
              e.facing = dirToPlayer;
              e.state = 1;
              e.stateTimer = 0.48; // Clear wind-up!
            }
          } else if (e.state === 1) {
            e.vx = 0;
            if (e.stateTimer <= 0) {
              e.state = 2;
              e.stateTimer = 0.38;
            }
          } else {
            e.vx = e.facing * (e.kind === "lancer" ? 145 : 115);
            if (e.stateTimer <= 0) {
              e.state = 0;
              e.stateTimer = 1.4;
            }
          }
          this.stepEnemyGroundPhysics(e, dt);
          break;
        }

        case "ninja": {
          if (e.state === 0) {
            e.vx = e.facing * 56;
            if (e.x <= e.patrolMin) e.facing = 1;
            else if (e.x >= e.patrolMax) e.facing = -1;
            if (Math.abs(dx) < 140 && e.stateTimer <= 0) {
              // Throw spinning shuriken!
              e.facing = dirToPlayer;
              this.projectiles.push({
                id: this.nextId++,
                owner: "enemy",
                kind: "shuriken",
                x: e.x + e.w / 2,
                y: e.y + 5,
                vx: dirToPlayer * 155,
                vy: 0,
                w: 7,
                h: 7,
                damage: e.damage,
                life: 1.6,
                maxLife: 1.6,
                pierce: 0,
                hitIds: [],
                color: "#E2E8F0",
                accent: "#F43F5E",
              });
              e.state = 1;
              e.stateTimer = 0.9;
            }
          } else {
            e.vx = 0;
            if (e.stateTimer <= 0) {
              e.state = 0;
              e.stateTimer = 1.2;
            }
          }
          this.stepEnemyGroundPhysics(e, dt);
          break;
        }

        case "hex_mage": {
          e.y = e.homeY + Math.sin(e.animTime * 3) * 10;
          e.facing = dx >= 0 ? 1 : -1;
          if (e.stateTimer <= 0 && Math.abs(dx) < 190) {
            const baseAngle = Math.atan2(dy, dx);
            for (const off of [-0.24, 0, 0.24]) {
              this.projectiles.push({
                id: this.nextId++,
                owner: "enemy",
                kind: "void_orb",
                x: e.x + e.w / 2,
                y: e.y + 6,
                vx: Math.cos(baseAngle + off) * 115,
                vy: Math.sin(baseAngle + off) * 115,
                w: 6,
                h: 6,
                damage: e.damage,
                life: 2.0,
                maxLife: 2.0,
                pierce: 0,
                hitIds: [],
                color: "#C084FC",
                accent: "#F43F5E",
              });
            }
            e.stateTimer = 2.2;
          }
          break;
        }
      }

      // Contact damage with player
      if (e.alive && e.contactHitCooldown <= 0 && p.invulnTimer <= 0) {
        if (this.aabb(p.x + 2, p.y + 2, p.w - 4, p.h - 4, e.x, e.y, e.w, e.h)) {
          this.damagePlayer(e.damage, dx >= 0 ? 1 : -1, false);
          e.contactHitCooldown = 0.7;
        }
      }
    }
  }

  private stepEnemyGroundPhysics(e: EnemyState, dt: number): void {
    const prevX = e.x;
    e.x += e.vx * dt;
    if (this.checkSolidOverlap(e.x, e.y, e.w, e.h)) {
      e.x = prevX;
      e.facing = e.facing === 1 ? -1 : 1;
    }
    const prevY = e.y;
    e.vy = Math.min(MAX_FALL, e.vy + GRAVITY * dt);
    e.y += e.vy * dt;
    e.grounded = false;
    if (e.vy >= 0 && this.checkSolidOverlap(e.x, e.y, e.w, e.h)) {
      e.y = prevY;
      e.vy = 0;
      e.grounded = true;
    } else if (e.vy >= 0) {
      // Check one-way platforms
      const footRow = Math.floor((e.y + e.h) / TILE);
      const c1 = Math.floor(e.x / TILE);
      const c2 = Math.floor((e.x + e.w) / TILE);
      for (let c = c1; c <= c2; c++) {
        if (this.getTile(c, footRow) === "=" && prevY + e.h <= footRow * TILE + 3) {
          e.y = footRow * TILE - e.h;
          e.vy = 0;
          e.grounded = true;
          break;
        }
      }
    }
  }

  private hitEnemy(e: EnemyState, dmg: number, knockDir: 1 | -1): void {
    // Dark Armor blocks frontal light hits when not attacking (encourages dash or air attack!)
    if (e.kind === "dark_armor" && e.state === 0 && knockDir === -e.facing && this.player.dashTimer <= 0) {
      this.audio.play({ type: "hit_enemy" });
      this.spawnBurst(e.x + e.w / 2, e.y + 6, "#94A3B8", 5, 60);
      this.addFloatingText("BLOCK", e.x, e.y - 6, "#CBD5E1", 1);
      return;
    }

    const isCrit = this.player.dashTimer > 0 || this.combo >= 4;
    const finalDmg = isCrit ? dmg * 1.25 : dmg;
    e.hp -= finalDmg;
    e.flashTimer = 0.12;
    e.x += knockDir * 7;
    this.player.dashCooldown = 0; // Landing a hit refreshes dash!

    this.hitStopTimer = isCrit ? 0.045 : 0.028;
    this.shake(0.08, isCrit ? 3.5 : 2);
    this.audio.play({ type: isCrit ? "hit_crit" : "hit_enemy" });

    this.addFloatingText(
      isCrit ? `CRIT ${Math.ceil(finalDmg)}!` : `${Math.ceil(finalDmg)}`,
      e.x,
      e.y - 8,
      isCrit ? "#FDE047" : "#FFFFFF",
      1
    );
    this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, isCrit ? "#FDE047" : "#FFFFFF", 8, 90);

    if (e.hp <= 0) {
      this.defeatEnemy(e);
    }
  }

  private defeatEnemy(e: EnemyState): void {
    e.alive = false;
    this.enemiesDefeated += 1;
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 3.2;

    const pts = 150 * this.combo;
    const goldVal = 8 + this.combo * 2;
    this.score += pts;
    this.audio.play({ type: "enemy_die" });
    this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, "#F59E0B", 14, 115);
    this.addFloatingText(`+${pts}`, e.x, e.y - 12, "#FDE047", 1);

    // Split Frost Slime into two mini frost slimes!
    if (e.kind === "frost_slime" && e.w >= 12) {
      const m1 = this.createEnemy("frost_slime", e.x - 5, e.y, 24, 0.45, 0.65);
      const m2 = this.createEnemy("frost_slime", e.x + 7, e.y, 24, 0.45, 0.65);
      m1.w = 9; m1.h = 8; m1.vx = -55; m1.vy = -110;
      m2.w = 9; m2.h = 8; m2.vx = 55; m2.vy = -110;
      this.enemies.push(m1, m2);
    }

    // Spawn coin + occasional heart/mana orb
    this.spawnPickup("coin", e.x + e.w / 2 - 3, e.y + 2, goldVal);
    const roll = Math.random();
    if (roll < 0.16 || (this.difficulty === "easy" && roll < 0.28)) {
      this.spawnPickup("heart", e.x + 2, e.y - 4, 1);
    } else if (roll < 0.3) {
      this.spawnPickup("mana", e.x + 6, e.y - 4, 24);
    }
  }

  // ============================================================================
  // 4 EPIC BOSS AI STATE MACHINES
  // ============================================================================
  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b) return;
    b.animTime += dt;
    if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - dt);
    if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);

    if (b.defeated) {
      b.defeatedTimer -= dt;
      if (Math.random() < 0.4) {
        const ex = b.x + Math.random() * b.w;
        const ey = b.y + Math.random() * b.h;
        this.spawnBurst(ex, ey, Math.random() > 0.5 ? "#FDE047" : "#F43F5E", 8, 110);
      }
      if (b.defeatedTimer <= 0 && this.screen === "playing") {
        this.handleBossVictory();
      }
      return;
    }

    const p = this.player;
    const pCx = p.x + p.w / 2;
    const bCx = b.x + b.w / 2;
    const dirToPlayer = pCx >= bCx ? 1 : -1;
    const spdMult = b.phase === 2 ? 1.25 : this.difficulty === "hard" ? 1.15 : 1.0;
    const dmgMult = this.difficulty === "easy" ? 0.7 : this.difficulty === "hard" ? 1.3 : 1.0;

    b.stateTimer -= dt;

    // Phase 2 trigger at <= 50% HP!
    if (b.phase === 1 && b.hp <= b.maxHp * 0.5 && b.kind !== "golem") {
      b.phase = 2;
      b.state = "enrage";
      b.stateTimer = 0.9;
      this.audio.play({ type: "boss_roar" });
      this.shake(0.35, 6);
      this.addFloatingText("PHASE 2!", b.x, b.y - 16, "#F43F5E", 2);
      this.spawnBurst(bCx, b.y + b.h / 2, "#E879F9", 24, 150);
      return;
    }

    if (b.state === "enrage") {
      if (b.stateTimer <= 0) {
        b.state = "idle";
        b.stateTimer = 0.45;
      }
      return;
    }

    // Boss floor hazards update (Inferno pillars / Frost icicles / Void runes)
    for (let i = b.hazards.length - 1; i >= 0; i--) {
      const hz = b.hazards[i];
      if (!hz.triggered) {
        hz.timer -= dt;
        if (hz.timer <= 0) {
          hz.triggered = true;
          hz.activeTimer = 0.45;
          this.shake(0.12, 3.5);
          this.spawnBurst(hz.x, hz.y - 12, b.kind === "inferno" ? "#FF6B35" : "#38BDF8", 12, 120);
        }
      } else {
        hz.activeTimer -= dt;
        if (hz.activeTimer > 0 && p.invulnTimer <= 0) {
          if (this.aabb(p.x, p.y, p.w, p.h, hz.x - hz.radius, hz.y - 56, hz.radius * 2, 56)) {
            this.damagePlayer(hz.damage, pCx < hz.x ? -1 : 1, false);
          }
        }
        if (hz.activeTimer <= 0) b.hazards.splice(i, 1);
      }
    }

    // Distinct Boss AI brains
    if (b.kind === "golem") {
      this.updateGolemBoss(b, dt, dirToPlayer, spdMult, dmgMult);
    } else if (b.kind === "inferno") {
      this.updateInfernoBoss(b, dt, dirToPlayer, spdMult, dmgMult);
    } else if (b.kind === "wyrm") {
      this.updateWyrmBoss(b, dt, dirToPlayer, spdMult, dmgMult);
    } else if (b.kind === "malakor") {
      this.updateMalakorBoss(b, dt, dirToPlayer, spdMult, dmgMult);
    }

    // Clamp inside arena walls
    if (b.kind !== "wyrm") {
      b.x = Math.max(b.arenaLeft, Math.min(b.arenaRight - b.w, b.x));
    }

    // Boss contact damage
    if (b.state !== "dying" && p.invulnTimer <= 0 && this.bossOverlaps(p.x + 2, p.y + 2, p.w - 4, p.h - 4)) {
      this.damagePlayer(1.25 * dmgMult, pCx < bCx ? -1 : 1, false);
    }
  }

  private updateGolemBoss(b: BossState, dt: number, dirToPlayer: 1 | -1, spdMult: number, dmgMult: number): void {
    const p = this.player;
    if (b.state === "idle") {
      b.facing = dirToPlayer;
      b.vx = b.facing * 42 * spdMult;
      if (Math.abs(p.x - b.x) < 44) b.vx = 0;
      this.stepBossGround(b, dt);

      if (b.stateTimer <= 0) {
        b.attackCount += 1;
        b.attackPattern = b.attackCount % 2 === 0 ? "leap" : "slam";
        b.state = "telegraph";
        b.stateTimer = 0.58;
        b.vx = 0;
      }
    } else if (b.state === "telegraph") {
      b.facing = dirToPlayer;
      if (b.stateTimer <= 0) {
        b.state = "attack";
        if (b.attackPattern === "leap") {
          const dist = Math.max(-200, Math.min(200, (p.x - b.x) * 2.2));
          b.vx = Math.max(-155, Math.min(155, dist));
          b.vy = -285;
          b.grounded = false;
        } else {
          b.stateTimer = 0.25;
          // Ground slam -> sends twin ground shockwaves!
          this.shake(0.25, 5.5);
          this.audio.play({ type: "boss_hit" });
          this.spawnBurst(b.x + b.w / 2, b.floorY - 4, "#4ADE80", 16, 130);
          for (const dir of [-1, 1]) {
            this.projectiles.push({
              id: this.nextId++,
              owner: "enemy",
              kind: "fireball",
              x: b.x + b.w / 2,
              y: b.floorY - 9,
              vx: dir * 145 * spdMult,
              vy: 0,
              w: 12,
              h: 8,
              damage: 1.2 * dmgMult,
              life: 2.2,
              maxLife: 2.2,
              pierce: 0,
              hitIds: [],
              color: "#4ADE80",
              accent: "#FDE047",
            });
          }
        }
      }
    } else if (b.state === "attack") {
      if (b.attackPattern === "leap") {
        const wasGrounded = b.grounded;
        this.stepBossGround(b, dt);
        if (!wasGrounded && b.grounded) {
          // Slam landing shockwave!
          this.shake(0.28, 6);
          this.audio.play({ type: "boss_hit" });
          this.spawnBurst(b.x + b.w / 2, b.floorY - 4, "#4ADE80", 18, 140);
          for (const dir of [-1, 1]) {
            this.projectiles.push({
              id: this.nextId++,
              owner: "enemy",
              kind: "fireball",
              x: b.x + b.w / 2,
              y: b.floorY - 9,
              vx: dir * 150 * spdMult,
              vy: 0,
              w: 12,
              h: 8,
              damage: 1.25 * dmgMult,
              life: 2.0,
              maxLife: 2.0,
              pierce: 0,
              hitIds: [],
              color: "#22C55E",
              accent: "#FEF08A",
            });
          }
          b.state = "recover";
          b.stateTimer = 0.95;
        }
      } else if (b.stateTimer <= 0) {
        b.state = "recover";
        b.stateTimer = 0.9;
      }
    } else if (b.state === "recover") {
      b.vx = 0;
      this.stepBossGround(b, dt);
      if (b.stateTimer <= 0) {
        b.state = "idle";
        b.stateTimer = 0.9;
      }
    }
  }

  private updateInfernoBoss(b: BossState, dt: number, dirToPlayer: 1 | -1, spdMult: number, dmgMult: number): void {
    const p = this.player;
    if (b.state === "idle") {
      b.facing = dirToPlayer;
      b.vx = b.facing * 58 * spdMult;
      if (Math.abs(p.x - b.x) < 38) b.vx = 0;
      this.stepBossGround(b, dt);

      if (b.stateTimer <= 0) {
        b.attackCount += 1;
        b.attackPattern = b.attackCount % 3 === 0 ? "pillars" : b.attackCount % 3 === 1 ? "flame_waves" : "charge";
        b.state = "telegraph";
        b.stateTimer = 0.52;
        b.vx = 0;
      }
    } else if (b.state === "telegraph") {
      b.facing = dirToPlayer;
      if (b.stateTimer <= 0) {
        b.state = "attack";
        if (b.attackPattern === "flame_waves") {
          b.stateTimer = 0.35;
          // Twin fiery waves sweeping floor!
          for (const vyOff of [0, -32]) {
            this.projectiles.push({
              id: this.nextId++,
              owner: "enemy",
              kind: "fireball",
              x: b.x + (b.facing === 1 ? b.w : -10),
              y: b.floorY - 12 + vyOff,
              vx: b.facing * 168 * spdMult,
              vy: 0,
              w: 12,
              h: 9,
              damage: 1.25 * dmgMult,
              life: 2.1,
              maxLife: 2.1,
              pierce: 0,
              hitIds: [],
              color: "#FF5722",
              accent: "#FDE047",
            });
          }
          this.audio.play({ type: "magic", hero: "knight" });
        } else if (b.attackPattern === "pillars") {
          b.stateTimer = 0.4;
          // Spawn glowing orange rune pillars across arena!
          const cols = b.phase === 2 ? 4 : 3;
          for (let i = 0; i < cols; i++) {
            const hx =
              i === 0
                ? p.x + p.w / 2
                : b.arenaLeft + 38 + ((b.attackCount * 73 + i * 118) % Math.max(40, b.arenaRight - b.arenaLeft - 76));
            b.hazards.push({
              x: hx,
              y: b.floorY,
              radius: 11,
              timer: 0.65 + i * 0.08,
              activeTimer: 0,
              triggered: false,
              damage: 1.4 * dmgMult,
            });
          }
        } else {
          // Molten charge dash!
          b.stateTimer = 0.45;
          b.vx = b.facing * 195 * spdMult;
          this.audio.play({ type: "dash" });
        }
      }
    } else if (b.state === "attack") {
      if (b.attackPattern === "charge") {
        this.stepBossGround(b, dt);
        if (Math.random() < 0.35) {
          this.spawnBurst(b.x + b.w / 2, b.floorY - 4, "#FF6B35", 3, 40);
        }
      }
      if (b.stateTimer <= 0) {
        b.vx = 0;
        b.state = "recover";
        b.stateTimer = b.phase === 2 ? 0.72 : 0.95;
      }
    } else if (b.state === "recover") {
      b.vx = 0;
      this.stepBossGround(b, dt);
      if (b.stateTimer <= 0) {
        b.state = "idle";
        b.stateTimer = 0.75;
      }
    }
  }

  private updateWyrmBoss(b: BossState, dt: number, dirToPlayer: 1 | -1, spdMult: number, dmgMult: number): void {
    const p = this.player;
    if (b.state === "idle") {
      // Swoop in graceful dragon curve!
      const targetX =
        b.attackCount % 2 === 0
          ? b.arenaLeft + 40 + Math.sin(b.animTime * 1.6) * ((b.arenaRight - b.arenaLeft - 80) / 2)
          : p.x;
      const targetY = b.floorY - 55 + Math.sin(b.animTime * 3.1) * 26;
      b.x += Math.sign(targetX - b.x) * Math.min(Math.abs(targetX - b.x), 95 * spdMult * dt);
      b.y += Math.sign(targetY - b.y) * Math.min(Math.abs(targetY - b.y), 85 * spdMult * dt);
      b.facing = p.x >= b.x ? 1 : -1;

      if (b.stateTimer <= 0) {
        b.attackCount += 1;
        b.attackPattern = b.attackCount % 2 === 0 ? "breath" : "icicles";
        b.state = "telegraph";
        b.stateTimer = 0.55;
      }
    } else if (b.state === "telegraph") {
      b.facing = dirToPlayer;
      if (b.stateTimer <= 0) {
        b.state = "attack";
        b.stateTimer = 0.42;
        if (b.attackPattern === "breath") {
          // 3-way frost breath fan!
          const ang = Math.atan2(p.y - b.y, p.x - b.x);
          const count = b.phase === 2 ? 5 : 3;
          for (let i = 0; i < count; i++) {
            const off = (i - (count - 1) / 2) * 0.28;
            this.projectiles.push({
              id: this.nextId++,
              owner: "enemy",
              kind: "frost",
              x: b.x + b.w / 2,
              y: b.y + b.h / 2,
              vx: Math.cos(ang + off) * 138 * spdMult,
              vy: Math.sin(ang + off) * 138 * spdMult,
              w: 7,
              h: 7,
              damage: 1.15 * dmgMult,
              life: 2.0,
              maxLife: 2.0,
              pierce: 0,
              hitIds: [],
              color: "#38BDF8",
              accent: "#FFFFFF",
            });
          }
        } else {
          // Falling Icicle Rain!
          const drops = b.phase === 2 ? 4 : 3;
          for (let i = 0; i < drops; i++) {
            const hx =
              i === 0
                ? p.x + p.w / 2
                : b.arenaLeft + 32 + ((b.attackCount * 83 + i * 112) % Math.max(40, b.arenaRight - b.arenaLeft - 64));
            b.hazards.push({
              x: hx,
              y: b.floorY,
              radius: 10,
              timer: 0.62 + i * 0.1,
              activeTimer: 0,
              triggered: false,
              damage: 1.3 * dmgMult,
            });
          }
        }
      }
    } else if (b.state === "attack" || b.state === "recover") {
      if (b.stateTimer <= 0) {
        b.state = "idle";
        b.stateTimer = b.phase === 2 ? 0.95 : 1.25;
      }
    }

    // Keep inside arena bounds
    b.x = Math.max(b.arenaLeft, Math.min(b.arenaRight - b.w, b.x));
    b.y = Math.max(TILE * 2.5, Math.min(b.floorY - b.h - 10, b.y));

    // Articulated serpent segments follow head smoothly!
    if (b.segments && b.segments.length > 0) {
      b.segments[0].x = b.x + b.w / 2;
      b.segments[0].y = b.y + b.h / 2;
      const followDist = 14;
      for (let i = 1; i < b.segments.length; i++) {
        const prev = b.segments[i - 1];
        const cur = b.segments[i];
        const dx = prev.x - cur.x;
        const dy = prev.y - cur.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist > followDist) {
          cur.x += (dx / dist) * (dist - followDist);
          cur.y += (dy / dist) * (dist - followDist);
        }
      }
    }
  }

  private updateMalakorBoss(b: BossState, dt: number, dirToPlayer: 1 | -1, spdMult: number, dmgMult: number): void {
    const p = this.player;
    if (b.state === "idle") {
      // Floats ominously & glides toward player
      b.facing = dirToPlayer;
      b.y = b.floorY - b.h - 6 + Math.sin(b.animTime * 3.5) * 8;
      const targetVx = Math.abs(p.x - b.x) > 56 ? b.facing * 66 * spdMult : 0;
      b.vx = targetVx;
      b.x += b.vx * dt;

      if (b.stateTimer <= 0) {
        b.attackCount += 1;
        b.attackPattern =
          b.phase === 2 && b.attackCount % 3 === 0
            ? "void_runes"
            : b.attackCount % 2 === 0
              ? "void_orbs"
              : "teleport_slash";
        b.state = "telegraph";
        b.stateTimer = b.phase === 2 ? 0.42 : 0.55;
        b.vx = 0;
      }
    } else if (b.state === "telegraph") {
      b.facing = dirToPlayer;
      if (b.stateTimer <= 0) {
        b.state = "attack";
        b.stateTimer = 0.34;
        if (b.attackPattern === "void_orbs") {
          const baseAng = Math.atan2(p.y - b.y, p.x - b.x);
          const count = b.phase === 2 ? 5 : 3;
          for (let i = 0; i < count; i++) {
            const off = (i - (count - 1) / 2) * 0.26;
            this.projectiles.push({
              id: this.nextId++,
              owner: "enemy",
              kind: "void_orb",
              x: b.x + b.w / 2,
              y: b.y + b.h / 2,
              vx: Math.cos(baseAng + off) * 148 * spdMult,
              vy: Math.sin(baseAng + off) * 148 * spdMult,
              w: 8,
              h: 8,
              damage: 1.25 * dmgMult,
              life: 2.2,
              maxLife: 2.2,
              pierce: 0,
              hitIds: [],
              color: "#D946EF",
              accent: "#F43F5E",
            });
          }
        } else if (b.attackPattern === "teleport_slash") {
          // Teleport right beside player & unleash void slash wave!
          this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, "#C084FC", 14, 110);
          const side = p.x + p.w / 2 < (b.arenaLeft + b.arenaRight) / 2 ? 1 : -1;
          b.x = Math.max(b.arenaLeft, Math.min(b.arenaRight - b.w, p.x + side * 52));
          b.y = b.floorY - b.h;
          b.facing = side === 1 ? -1 : 1;
          this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, "#F43F5E", 16, 120);
          this.projectiles.push({
            id: this.nextId++,
            owner: "enemy",
            kind: "void_orb",
            x: b.x + (b.facing === 1 ? b.w : -10),
            y: b.floorY - 14,
            vx: b.facing * 185 * spdMult,
            vy: 0,
            w: 14,
            h: 10,
            damage: 1.35 * dmgMult,
            life: 1.4,
            maxLife: 1.4,
            pierce: 0,
            hitIds: [],
            color: "#F43F5E",
            accent: "#FFFFFF",
          });
          this.audio.play({ type: "dash" });
        } else {
          // Void Rune Lightning Pillars across arena!
          for (let i = 0; i < 4; i++) {
            const hx =
              i === 0
                ? p.x + p.w / 2
                : b.arenaLeft + 30 + ((b.attackCount * 67 + i * 105) % Math.max(40, b.arenaRight - b.arenaLeft - 60));
            b.hazards.push({
              x: hx,
              y: b.floorY,
              radius: 11,
              timer: 0.6 + i * 0.08,
              activeTimer: 0,
              triggered: false,
              damage: 1.4 * dmgMult,
            });
          }
        }
      }
    } else if (b.state === "attack") {
      if (b.stateTimer <= 0) {
        b.state = "recover";
        b.stateTimer = b.phase === 2 ? 0.68 : 0.95;
      }
    } else if (b.state === "recover") {
      if (b.stateTimer <= 0) {
        b.state = "idle";
        b.stateTimer = b.phase === 2 ? 0.65 : 0.9;
      }
    }
  }

  private stepBossGround(b: BossState, dt: number): void {
    b.vy = Math.min(MAX_FALL, b.vy + GRAVITY * dt);
    b.y += b.vy * dt;
    b.grounded = false;
    if (b.y + b.h >= b.floorY) {
      b.y = b.floorY - b.h;
      b.vy = 0;
      b.grounded = true;
    }
  }

  private bossOverlaps(x: number, y: number, w: number, h: number): boolean {
    const b = this.boss;
    if (!b) return false;
    if (this.aabb(x, y, w, h, b.x, b.y, b.w, b.h)) return true;
    if (b.kind === "wyrm" && b.segments) {
      for (let i = 1; i < b.segments.length; i++) {
        const seg = b.segments[i];
        const sz = Math.max(12, 18 - i);
        if (this.aabb(x, y, w, h, seg.x - sz / 2, seg.y - sz / 2, sz, sz)) return true;
      }
    }
    return false;
  }

  private hitBoss(dmg: number, _isProjectile: boolean): void {
    const b = this.boss;
    if (!b || b.defeated || b.invulnTimer > 0) return;

    // Vulnerable recovery / crit bonus & Wyrm head bonus
    let mult = 1.0;
    if (b.state === "recover") mult = 1.35;
    if (b.kind === "wyrm") {
      const dx = this.player.x + this.player.w / 2 - (b.x + b.w / 2);
      const dy = this.player.y + this.player.h / 2 - (b.y + b.h / 2);
      if (Math.hypot(dx, dy) < 26) mult *= 1.4;
    }

    const finalDmg = dmg * mult;
    b.hp = Math.max(0, b.hp - finalDmg);
    b.flashTimer = 0.14;
    b.invulnTimer = 0.09;
    this.player.dashCooldown = 0;

    this.hitStopTimer = 0.042;
    this.shake(0.12, 3.5);
    this.audio.play({ type: "boss_hit" });
    this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, "#FDE047", 10, 110);
    this.addFloatingText(
      mult >= 1.3 ? `${Math.ceil(finalDmg)}!` : `${Math.ceil(finalDmg)}`,
      b.x + 4,
      b.y - 8,
      mult >= 1.3 ? "#FDE047" : "#FFFFFF",
      1
    );

    if (b.hp <= 0) {
      b.defeated = true;
      b.state = "dying";
      b.defeatedTimer = 1.65;
      b.hazards = [];
      this.projectiles = [];
      this.shake(0.45, 8);
      this.hitStopTimer = 0.12;
      this.audio.play({ type: "boss_die" });
      this.score += 3500 + this.stageIndex * 1500;
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, "#FDE047", 36, 165);
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, "#E879F9", 24, 140);
    }
  }

  private handleBossVictory(): void {
    const clearedCount = this.playMode === "boss_rush" ? this.bossRushIdx + 1 : this.stageIndex + 1;
    const isFinalStage = clearedCount >= 4;
    recordStageProgress(clearedCount, this.score, isFinalStage);

    const relicBonus = this.relicsThisStage === 3 ? 200 : this.relicsThisStage * 50;
    const bonusGold = 95 + this.stageIndex * 35 + relicBonus;
    const bonusScore = 1500 + this.stageIndex * 800 + this.relicsThisStage * 1200;
    this.gold += bonusGold;
    this.totalGoldEarned += bonusGold;
    this.score += bonusScore;
    this.stageClearBonusGold = bonusGold;
    this.stageClearBonusScore = bonusScore;

    this.audio.play({ type: "victory" });

    if (isFinalStage) {
      this.finishFullGameVictory();
    } else {
      this.screen = "shop";
      this.audio.playMusic("shop");
    }
    this.emitHud();
  }

  // ============================================================================
  // SHOP BETWEEN STAGES
  // ============================================================================
  buyUpgrade(id: keyof ShopUpgrades): boolean {
    const item = SHOP_CATALOG.find((i) => i.id === id);
    if (!item) return false;
    if (id === "hasAegis") {
      if (this.upgrades.hasAegis) return false;
      const cost = item.prices[0];
      if (this.gold < cost) {
        this.audio.play({ type: "hurt" });
        return false;
      }
      this.gold -= cost;
      this.upgrades.hasAegis = true;
      this.player.shield = true;
      this.audio.play({ type: "buy" });
      this.emitHud();
      return true;
    }
    const cur = this.upgrades[id];
    if (cur >= item.maxLevel) return false;
    const cost = item.prices[cur];
    if (this.gold < cost) {
      this.audio.play({ type: "hurt" });
      return false;
    }

    this.gold -= cost;
    this.upgrades[id] = cur + 1;
    if (id === "maxHpBonus") {
      this.player.maxHp = this.computeMaxHp();
      this.player.hp = this.player.maxHp;
    } else if (id === "magicLevel") {
      this.player.maxMana = HERO_CLASSES[this.heroClass].maxMana + this.upgrades.magicLevel * 15;
      this.player.mana = this.player.maxMana;
    }
    this.audio.play({ type: "buy" });
    this.emitHud();
    return true;
  }

  healInShop(): void {
    if (this.gold < 35) return;
    if (this.player.hp >= this.player.maxHp && this.player.mana >= this.player.maxMana) return;
    this.gold -= 35;
    this.player.hp = this.player.maxHp;
    this.player.mana = this.player.maxMana;
    this.audio.play({ type: "heart" });
    this.emitHud();
  }

  proceedFromShop(): void {
    this.audio.unlock();
    this.audio.play({ type: "ui_confirm" });
    // Small free recovery on leaving shop so player starts next world feeling heroic!
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
    this.player.mana = this.player.maxMana;

    if (this.playMode === "boss_rush") {
      this.bossRushIdx += 1;
      this.enterBossArena(BOSS_RUSH_ORDER[this.bossRushIdx].worldId);
    } else {
      this.loadAdventureStage(this.stageIndex + 1);
    }
    this.emitHud();
  }

  private finishFullGameVictory(): void {
    const diffScoreMult = this.difficulty === "hard" ? 1.5 : this.difficulty === "easy" ? 0.85 : 1.0;
    const timeBonus = Math.max(0, Math.round((540 - this.totalTime) * 25));
    const relicBonus = this.totalRelics * 1500;
    this.score = Math.round((this.score + timeBonus + relicBonus) * diffScoreMult);

    const saved = savePixelScore(
      {
        score: this.score,
        heroClass: this.heroClass,
        difficulty: this.difficulty,
        stageReached: 5,
        cleared: true,
        relics: this.totalRelics,
        timeSeconds: Math.round(this.totalTime),
      },
      this.driverName
    );

    this.victoryIsNewRecord = saved.isNewBest;
    this.screen = "victory";
    this.audio.playMusic("victory");
    this.audio.play({ type: "victory" });
    this.emitHud();
  }

  triggerGameOver(reason: string): void {
    this.gameOverReason = reason;
    this.screen = "gameover";
    this.clearInput();
    this.audio.stopMusic();
    this.audio.play({ type: "gameover" });
    if (this.score > 0) {
      savePixelScore(
        {
          score: this.score,
          heroClass: this.heroClass,
          difficulty: this.difficulty,
          stageReached: this.stageIndex + 1,
          cleared: false,
          relics: this.totalRelics,
          timeSeconds: Math.round(this.totalTime),
        },
        this.driverName
      );
    }
    this.emitHud();
  }

  // ============================================================================
  // PROJECTILES, PICKUPS, PARTICLES & COLLISION HELPERS
  // ============================================================================
  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        if (pr.kind === "comet") this.explodeComet(pr);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.gravity) pr.vy += (pr.gravity * dt);
      // Mild vertical homing for Arcane Mage rune orbs
      if (pr.owner === "player" && pr.kind === "magic_orb") {
        let targetY: number | null = null;
        let bestDist = 120;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const d = Math.hypot(e.x - pr.x, e.y - pr.y);
          if (d < bestDist) {
            bestDist = d;
            targetY = e.y + e.h / 2;
          }
        }
        if (this.boss && !this.boss.defeated) {
          const d = Math.hypot(this.boss.x - pr.x, this.boss.y - pr.y);
          if (d < bestDist + 40) targetY = this.boss.y + this.boss.h / 2;
        }
        if (targetY !== null) {
          const diff = targetY - (pr.y + pr.h / 2);
          pr.vy += Math.sign(diff) * Math.min(180, Math.abs(diff) * 7) * dt;
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Hit solid wall (except piercing solar wave)
      if (pr.kind !== "solar_wave" && this.checkSolidOverlap(pr.x, pr.y, pr.w, pr.h)) {
        if (pr.bouncy && pr.owner === "player") {
          pr.vy = -Math.abs(pr.vy) * 0.5;
        } else {
          this.spawnBurst(pr.x + pr.w / 2, pr.y + pr.h / 2, pr.color, 6, 70);
          if (pr.kind === "comet") this.explodeComet(pr);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pr.owner === "player") {
        let consumed = false;
        // Hit enemies
        for (const e of this.enemies) {
          if (!e.alive || pr.hitIds.includes(e.id)) continue;
          if (this.aabb(pr.x, pr.y, pr.w, pr.h, e.x, e.y, e.w, e.h)) {
            this.hitEnemy(e, pr.damage, pr.vx >= 0 ? 1 : -1);
            pr.hitIds.push(e.id);
            if (pr.pierce <= 0) {
              if (pr.kind === "comet") this.explodeComet(pr);
              consumed = true;
              break;
            }
            pr.pierce -= 1;
          }
        }
        // Hit boss
        if (!consumed && this.boss && !this.boss.defeated && !pr.hitIds.includes(this.boss.attackId)) {
          if (this.bossOverlaps(pr.x, pr.y, pr.w, pr.h)) {
            this.hitBoss(pr.damage, true);
            pr.hitIds.push(this.boss.attackId);
            if (pr.pierce <= 0) {
              if (pr.kind === "comet") this.explodeComet(pr);
              consumed = true;
            } else {
              pr.pierce -= 1;
            }
          }
        }
        // Break crates
        if (!consumed) {
          for (const c of this.crates) {
            if (c.broken) continue;
            if (this.aabb(pr.x, pr.y, pr.w, pr.h, c.x, c.y, c.w, c.h)) {
              this.breakCrate(c);
              if (pr.pierce <= 0) {
                consumed = true;
                break;
              }
            }
          }
        }
        if (consumed) this.projectiles.splice(i, 1);
      } else {
        // Enemy projectile vs player
        if (p.invulnTimer <= 0 && this.aabb(pr.x, pr.y, pr.w, pr.h, p.x + 1, p.y + 1, p.w - 2, p.h - 2)) {
          this.damagePlayer(pr.damage, pr.vx >= 0 ? 1 : -1, false);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private explodeComet(pr: Projectile): void {
    this.spawnBurst(pr.x + pr.w / 2, pr.y + pr.h / 2, "#A855F7", 16, 120);
    this.spawnBurst(pr.x + pr.w / 2, pr.y + pr.h / 2, "#FDE047", 10, 95);
    this.shake(0.14, 3.5);
    const r = 26 + this.upgrades.magicLevel * 6;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x + e.w / 2 - (pr.x + pr.w / 2), e.y + e.h / 2 - (pr.y + pr.h / 2)) < r) {
        this.hitEnemy(e, pr.damage * 0.75, pr.vx >= 0 ? 1 : -1);
      }
    }
    if (this.boss && !this.boss.defeated) {
      if (Math.hypot(this.boss.x + this.boss.w / 2 - (pr.x + pr.w / 2), this.boss.y + this.boss.h / 2 - (pr.y + pr.h / 2)) < r + 16) {
        this.hitBoss(pr.damage * 0.75, true);
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      if (!pk.grounded) {
        pk.vy = Math.min(260, pk.vy + GRAVITY * 0.72 * dt);
        const prevY = pk.y;
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;
        pk.vx *= 0.98;
        if (pk.vy > 0 && this.checkSolidOverlap(pk.x, pk.y, pk.w, pk.h)) {
          pk.y = prevY;
          pk.vy = 0;
          pk.vx *= 0.7;
          if (Math.abs(pk.vx) < 4) pk.grounded = true;
        }
      } else {
        // Gentle magnet pull toward player when close!
        const dx = p.x + p.w / 2 - (pk.x + pk.w / 2);
        const dy = p.y + p.h / 2 - (pk.y + pk.h / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < 32 && pk.kind !== "relic") {
          pk.x += (dx / Math.max(1, dist)) * 95 * dt;
          pk.y += (dy / Math.max(1, dist)) * 95 * dt;
        }
      }

      if (this.aabb(p.x - 2, p.y - 2, p.w + 4, p.h + 4, pk.x, pk.y, pk.w, pk.h)) {
        this.collectPickup(pk);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(pk: PickupEntity): void {
    const cx = pk.x + pk.w / 2;
    const cy = pk.y + pk.h / 2;
    if (pk.kind === "coin") {
      this.gold += pk.value;
      this.totalGoldEarned += pk.value;
      this.score += pk.value * 12;
      this.comboTimer = Math.max(this.comboTimer, 2.0);
      this.audio.play({ type: "coin", combo: this.combo });
      this.spawnBurst(cx, cy, "#FDE047", 6, 65);
      this.addFloatingText(`+${pk.value}G`, pk.x, pk.y - 6, "#FDE047", 1);
    } else if (pk.kind === "heart") {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + pk.value);
      this.score += 100;
      this.audio.play({ type: "heart" });
      this.spawnBurst(cx, cy, "#4ADE80", 10, 75);
      this.addFloatingText("+1 HP", pk.x, pk.y - 6, "#86EFAC", 1);
    } else if (pk.kind === "mana") {
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + pk.value);
      this.audio.play({ type: "magic", hero: "mage" });
      this.spawnBurst(cx, cy, "#38BDF8", 8, 75);
      this.addFloatingText("+MANA", pk.x, pk.y - 6, "#7DD3FC", 1);
    } else if (pk.kind === "relic") {
      this.relicsThisStage += 1;
      this.stageRelicMask |= pk.value;
      this.totalRelics += 1;
      this.score += 1500;
      this.gold += 100;
      this.totalGoldEarned += 100;
      this.audio.play({ type: "relic" });
      this.shake(0.18, 3);
      this.spawnBurst(cx, cy, "#E879F9", 22, 130);
      this.addFloatingText("RELIC FOUND! +1500", pk.x - 22, pk.y - 12, "#F5D0FE", 1);
    }
  }

  private damagePlayer(dmg: number, knockDir: number, ignoreShield: boolean): void {
    const p = this.player;
    if (p.invulnTimer > 0 && !ignoreShield) return;

    // Aegis Shield absorbs one hit completely!
    if (p.shield && !ignoreShield) {
      p.shield = false;
      p.invulnTimer = 0.9;
      this.audio.play({ type: "hit_crit" });
      this.shake(0.14, 3);
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, "#38BDF8", 16, 110);
      this.addFloatingText("SHIELD BROKE!", p.x - 12, p.y - 10, "#7DD3FC", 1);
      return;
    }

    const actual = Math.max(0.5, Math.round(dmg * 2) / 2);
    p.hp = Math.max(0, p.hp - actual);
    p.invulnTimer = 1.05;
    p.vx = knockDir * 125;
    p.vy = -165;
    p.grounded = false;
    this.combo = 1;
    this.comboTimer = 0;
    this.redFlashTimer = 0.22;
    this.shake(0.22, 4.5);
    this.hitStopTimer = 0.045;
    this.audio.play({ type: "hurt" });
    this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, "#EF4444", 12, 100);
    this.addFloatingText(`-${actual}`, p.x, p.y - 8, "#FCA5A5", 1);

    if (p.hp <= 0) {
      p.hp = 0;
      p.anim = "dead";
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, "#F87171", 22, 130);
      this.triggerGameOver(this.inBossArena ? `FALLEN TO ${this.boss?.name ?? "THE BOSS"}` : "FALLEN ON THE QUEST");
    }
  }

  private updateMovingPlatforms(dt: number): void {
    for (const mp of this.movingPlatforms) {
      const prevX = mp.x;
      const prevY = mp.y;
      mp.phase += dt * mp.speed;
      mp.x = mp.startX + Math.sin(mp.phase) * mp.rangeX;
      mp.y = mp.startY + Math.sin(mp.phase) * mp.rangeY;
      mp.dx = mp.x - prevX;
      mp.dy = mp.y - prevY;
    }
    for (const bp of this.bouncePads) {
      if (bp.bounceTimer > 0) bp.bounceTimer = Math.max(0, bp.bounceTimer - dt);
    }
  }

  private updateCrumbleTiles(dt: number): void {
    let rebuilt = false;
    for (let i = this.crumbleTiles.length - 1; i >= 0; i--) {
      const ct = this.crumbleTiles[i];
      if (ct.timer > 0) {
        ct.timer -= dt;
        if (ct.timer <= 0) {
          // Break tile!
          this.setTile(ct.tx, ct.ty, ".");
          this.spawnBurst(ct.tx * TILE + 8, ct.ty * TILE + 8, "#A8A29E", 10, 90);
          ct.timer = 0;
        }
      } else {
        ct.respawnTime -= dt;
        if (ct.respawnTime <= 0) {
          const orig = this.baseRows[ct.ty]?.[ct.tx];
          if (orig === "C") this.setTile(ct.tx, ct.ty, "C");
          this.crumbleTiles.splice(i, 1);
          rebuilt = true;
        }
      }
    }
    if (rebuilt) {
      // rows already updated directly
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.gravity) pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
    }
  }

  private updateCamera(dt: number): void {
    const worldW = this.stageDef.widthTiles * TILE;
    const worldH = this.stageDef.heightTiles * TILE;
    const targetX = Math.max(0, Math.min(worldW - PIXEL_W, this.player.x + this.player.w / 2 - PIXEL_W * 0.42));
    const targetY = Math.max(0, Math.min(worldH - PIXEL_H, this.player.y + this.player.h / 2 - PIXEL_H * 0.58));
    const lerp = Math.min(1, dt * 8);
    this.camX += (targetX - this.camX) * lerp;
    this.camY += (targetY - this.camY) * lerp;
  }

  // ============================================================================
  // TILE & COLLISION UTILITIES
  // ============================================================================
  getTile(col: number, row: number): string {
    if (col < 0 || col >= this.stageDef.widthTiles) return "#";
    if (row < 0) return ".";
    if (row >= this.rows.length) return ".";
    return this.rows[row][col] ?? ".";
  }

  setTile(col: number, row: number, ch: string): void {
    if (col >= 0 && col < this.stageDef.widthTiles && row >= 0 && row < this.rows.length) {
      const arr = this.rows[row];
      if (!arr) return;
      this.rows[row] = arr.slice(0, col) + ch + arr.slice(col + 1);
    }
  }

  private isSolidTile(col: number, row: number): boolean {
    const ch = this.getTile(col, row);
    return ch === "#" || ch === "i" || ch === "C";
  }

  private checkSolidOverlap(x: number, y: number, w: number, h: number): boolean {
    const c1 = Math.floor(x / TILE);
    const c2 = Math.floor((x + w - 0.01) / TILE);
    const r1 = Math.floor(y / TILE);
    const r2 = Math.floor((y + h - 0.01) / TILE);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (this.isSolidTile(c, r)) return true;
      }
    }
    return false;
  }

  private resolveHorizontalTiles(p: PlayerState, prevX: number): void {
    if (!this.checkSolidOverlap(p.x, p.y, p.w, p.h)) return;
    if (p.vx > 0) {
      const col = Math.floor((p.x + p.w) / TILE);
      p.x = col * TILE - p.w - 0.01;
      p.vx = 0;
    } else if (p.vx < 0) {
      const col = Math.floor(p.x / TILE);
      p.x = (col + 1) * TILE + 0.01;
      p.vx = 0;
    } else {
      p.x = prevX;
    }
  }

  private resolveVerticalTiles(p: PlayerState, prevY: number, _wasGrounded: boolean): void {
    const c1 = Math.floor((p.x + 1) / TILE);
    const c2 = Math.floor((p.x + p.w - 1) / TILE);
    if (p.vy >= 0) {
      const footRow = Math.floor((p.y + p.h) / TILE);
      let landedY: number | null = null;
      let hitIce = false;
      for (let c = c1; c <= c2; c++) {
        const ch = this.getTile(c, footRow);
        if (ch === "#" || ch === "i" || ch === "C") {
          const tileTop = footRow * TILE;
          if (prevY + p.h <= tileTop + 6) {
            landedY = landedY === null ? tileTop : Math.min(landedY, tileTop);
            if (ch === "i") hitIce = true;
          }
        } else if (ch === "=") {
          const platTop = footRow * TILE + 2;
          if (prevY + p.h <= platTop + 5) {
            landedY = landedY === null ? platTop : Math.min(landedY, platTop);
          }
        }
      }
      if (landedY !== null) {
        p.y = landedY - p.h;
        p.vy = 0;
        p.grounded = true;
        p.onIce = hitIce;
      }
    } else {
      const headRow = Math.floor(p.y / TILE);
      let hitHead = false;
      for (let c = c1; c <= c2; c++) {
        if (this.isSolidTile(c, headRow)) hitHead = true;
      }
      if (hitHead) {
        p.y = (headRow + 1) * TILE + 0.01;
        p.vy = 0;
      }
    }
  }

  private aabb(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private shake(duration: number, magnitude: number): void {
    if (this.reducedMotion) magnitude *= 0.3;
    if (magnitude >= this.shakeMagnitude || this.shakeTimer <= 0) {
      this.shakeTimer = Math.max(this.shakeTimer, duration);
      this.shakeMagnitude = magnitude;
    }
  }

  getCameraOffset(): { x: number; y: number } {
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      sx = (Math.random() * 2 - 1) * this.shakeMagnitude;
      sy = (Math.random() * 2 - 1) * this.shakeMagnitude;
    }
    return { x: Math.round(this.camX + sx), y: Math.round(this.camY + sy) };
  }

  private spawnPickup(kind: PickupEntity["kind"], x: number, y: number, value: number): void {
    this.pickups.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx: (Math.random() - 0.5) * 72,
      vy: -110 - Math.random() * 55,
      w: kind === "heart" ? 9 : 8,
      h: kind === "heart" ? 8 : 8,
      value,
      life: 18,
      bobPhase: Math.random() * 6,
      grounded: false,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        kind: "spark",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: Math.random() > 0.45 ? 2 : 3,
        color,
        life: 0.25 + Math.random() * 0.28,
        maxLife: 0.55,
        gravity: 220,
      });
    }
  }

  private spawnDust(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        kind: "dust",
        x: x + (Math.random() - 0.5) * 8,
        y: y - 2,
        vx: (Math.random() - 0.5) * 55,
        vy: -18 - Math.random() * 26,
        size: 2,
        color: "#E2E8F0",
        life: 0.22,
        maxLife: 0.22,
        gravity: 40,
      });
    }
  }

  private spawnSlashSparks(x: number, y: number, facing: 1 | -1): void {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        kind: "slash",
        x: x + facing * (Math.random() * 8),
        y: y + (Math.random() - 0.5) * 12,
        vx: facing * (45 + Math.random() * 65),
        vy: (Math.random() - 0.5) * 55,
        size: 2,
        color: i % 2 === 0 ? "#FFFFFF" : "#FDE047",
        life: 0.16,
        maxLife: 0.16,
      });
    }
  }

  private addFloatingText(text: string, x: number, y: number, color: string, scale = 1): void {
    this.floatingTexts.push({
      text,
      x,
      y,
      vy: -26,
      color,
      scale,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  private awardScoreAndGold(scorePts: number, goldAmt: number, x: number, y: number, label: string): void {
    this.score += scorePts;
    this.gold += goldAmt;
    this.totalGoldEarned += goldAmt;
    this.addFloatingText(label, x, y, "#FDE047", 1);
  }

  // ============================================================================
  // HUD SNAPSHOT
  // ============================================================================
  emitHud(): void {
    const worldW = Math.max(1, this.stageDef.widthTiles * TILE - PIXEL_W);
    const progress = this.inBossArena
      ? this.boss
        ? Math.max(0, 1 - this.boss.hp / this.boss.maxHp)
        : 1
      : Math.max(0, Math.min(1, this.player.x / worldW));

    const prog = loadPixelProgress();
    let rank: "S+" | "S" | "A" | "B" | "C" = "C";
    if (this.score >= 48000 || this.totalRelics >= 11) rank = "S+";
    else if (this.score >= 36000) rank = "S";
    else if (this.score >= 24000) rank = "A";
    else if (this.score >= 14000) rank = "B";

    const nextIdx = this.stageIndex + 1;
    const nextStageName =
      nextIdx < ADVENTURE_STAGES.length ? ADVENTURE_STAGES[nextIdx].name : null;

    this.onHud({
      screen: this.screen,
      heroClass: this.heroClass,
      difficulty: this.difficulty,
      playMode: this.playMode,
      stageIndex: this.stageIndex,
      worldId: this.stageDef.id,
      stageName: this.stageDef.name,
      stageSubtitle: this.stageDef.subtitle,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      mana: this.player.mana,
      maxMana: this.player.maxMana,
      shield: this.player.shield,
      score: this.score,
      gold: this.gold,
      combo: this.combo,
      comboTimer: this.comboTimer,
      relicsThisStage: this.relicsThisStage,
      totalRelics: this.totalRelics,
      stageRelicMask: this.stageRelicMask,
      stageTime: this.stageTime,
      totalTime: this.totalTime,
      enemiesDefeated: this.enemiesDefeated,
      progress,
      boss: this.boss && !this.boss.defeated
        ? {
            active: true,
            name: this.boss.name,
            title: this.boss.title,
            hp: this.boss.hp,
            maxHp: this.boss.maxHp,
            phase: this.boss.phase,
          }
        : null,
      banner: this.banner,
      upgrades: { ...this.upgrades },
      elixirs: this.upgrades.elixirs,
      clearStats:
        this.screen === "shop"
          ? {
              stageName: this.stageDef.name,
              timeSeconds: this.stageTime,
              relicsFound: this.relicsThisStage,
              bonusGold: this.stageClearBonusGold,
              bonusScore: this.stageClearBonusScore,
              bossName: this.stageDef.bossName,
              nextStageName:
                this.playMode === "boss_rush"
                  ? ADVENTURE_STAGES[Math.min(3, this.bossRushIdx + 1)].bossName
                  : nextStageName,
            }
          : null,
      victoryStats:
        this.screen === "victory"
          ? {
              score: this.score,
              goldEarned: this.totalGoldEarned,
              totalTime: this.totalTime,
              enemiesDefeated: this.enemiesDefeated,
              totalRelics: this.totalRelics,
              rank,
              heroClass: this.heroClass,
              difficulty: this.difficulty,
              isNewRecord: this.victoryIsNewRecord,
            }
          : null,
      gameOverReason: this.gameOverReason,
      muted: this.muted,
      crtEnabled: this.crtEnabled,
      musicEnabled: this.musicEnabled,
      touchControls: this.touchControls,
      unlockedStages: prog.unlockedStages,
    });
  }

  getInteractHint(): string | null {
    return this.interactHint;
  }

  getHeroMagicName(): string {
    return HERO_CLASSES[this.heroClass].magicName;
  }
}

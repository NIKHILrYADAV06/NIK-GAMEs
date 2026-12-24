export const PIXEL_W = 384;
export const PIXEL_H = 216;
export const TILE = 16;

export type HeroClassId = "knight" | "ranger" | "mage";
export type DifficultyLevel = "easy" | "normal" | "hard";
export type PlayMode = "adventure" | "boss_rush";
export type WorldId = "meadows" | "ember" | "frost" | "citadel";

export type GameScreen =
  | "title"
  | "stage_intro"
  | "playing"
  | "boss_intro"
  | "shop"
  | "stage_clear"
  | "paused"
  | "gameover"
  | "victory";

export type HeroAnim =
  | "idle"
  | "run"
  | "jump"
  | "fall"
  | "attack"
  | "dash"
  | "hurt"
  | "dead";

export interface HeroClassSpec {
  id: HeroClassId;
  name: string;
  title: string;
  desc: string;
  attackName: string;
  magicName: string;
  maxHp: number;
  maxMana: number;
  moveSpeed: number; // px/s
  jumpSpeed: number; // px/s
  extraJumps: number; // 1 = double jump, 2 = triple jump
  attackDamage: number;
  attackCooldown: number; // seconds
  attackRange: number; // px
  isRanged: boolean;
  magicCost: number;
  magicDamage: number;
  manaRegen: number; // per second
  palette: {
    armor: string;
    armorShade: string;
    armorHi: string;
    cloth: string;
    clothShade: string;
    accent: string;
    skin: string;
    hair: string;
    trim: string;
  };
}

export interface ShopUpgrades {
  maxHpBonus: number; // +1 heart each (max +4)
  attackLevel: number; // 0..3
  magicLevel: number; // 0..3
  bootsLevel: number; // 0..2
  hasAegis: boolean; // starts each stage/arena with 1 shield hit
  elixirs: number; // stored instant heals
}

export interface ShopItem {
  id: keyof ShopUpgrades;
  name: string;
  desc: string;
  maxLevel: number;
  prices: number[]; // gold cost per level/index
}

export type EnemyKind =
  | "slime"
  | "beetle"
  | "wasp"
  | "sentry"
  | "bat"
  | "skull"
  | "roller"
  | "imp"
  | "frost_slime"
  | "wisp"
  | "lancer"
  | "owl"
  | "ninja"
  | "hex_mage"
  | "dark_armor"
  | "sentinel_eye";

export type BossKind = "golem" | "inferno" | "wyrm" | "malakor";

export type PickupKind = "coin" | "gem" | "heart" | "mana" | "relic";

export type ParticleKind =
  | "dust"
  | "spark"
  | "slash"
  | "fire"
  | "snow"
  | "smoke"
  | "debris"
  | "heal"
  | "magic"
  | "ring";

export interface Vec2 {
  x: number;
  y: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  onIce: boolean;
  coyoteTimer: number;
  jumpBuffer: number;
  jumpsLeft: number;
  jumpHeldPrev: boolean;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  shield: boolean;
  invulnTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDir: 1 | -1;
  attackTimer: number;
  attackCooldown: number;
  attackId: number;
  magicCastTimer: number;
  anim: HeroAnim;
  animTime: number;
  coyoteDustTimer: number;
  respawnX: number;
  respawnY: number;
  checkpointActive: boolean;
  deadTimer: number;
}

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  hp: number;
  maxHp: number;
  damage: number;
  patrolMin: number;
  patrolMax: number;
  stateTimer: number;
  state: number; // AI state machine index
  flashTimer: number;
  animTime: number;
  alive: boolean;
  contactHitCooldown: number;
  homeY: number;
  attackId: number;
}

export interface WyrmSegment {
  x: number;
  y: number;
}

export interface BossHazard {
  x: number;
  y: number;
  radius: number;
  timer: number; // countdown before erupting/striking
  activeTimer: number; // active hazard duration
  triggered: boolean;
  damage: number;
}

export interface BossState {
  kind: BossKind;
  name: string;
  title: string;
  maxHp: number;
  hp: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  phase: 1 | 2;
  state: "idle" | "telegraph" | "attack" | "recover" | "enrage" | "dying";
  attackPattern: string;
  stateTimer: number;
  attackCount: number;
  flashTimer: number;
  animTime: number;
  invulnTimer: number;
  arenaLeft: number;
  arenaRight: number;
  floorY: number;
  // Wyrm articulated trail
  segments?: WyrmSegment[];
  // Malakor teleport target / Wyrm target
  targetX?: number;
  targetY?: number;
  hazards: BossHazard[];
  attackId: number;
  defeated: boolean;
  defeatedTimer: number;
}

export interface Projectile {
  id: number;
  owner: "player" | "enemy";
  kind: "bolt" | "magic_orb" | "solar_wave" | "arrow_storm" | "comet" | "arrow" | "fireball" | "frost" | "shuriken" | "void_orb";
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  damage: number;
  life: number;
  maxLife: number;
  pierce: number;
  hitIds: number[];
  color: string;
  accent: string;
  gravity?: number;
  bouncy?: boolean;
}

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  value: number;
  life: number;
  bobPhase: number;
  grounded: boolean;
}

export interface CrateEntity {
  x: number;
  y: number;
  w: number;
  h: number;
  broken: boolean;
  drop: "coin" | "heart" | "mana" | "gem";
}

export interface ChestEntity {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  opened: boolean;
  reward: "gold" | "gem" | "heart";
  bobPhase: number;
}

export interface MovingPlatform {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  w: number;
  h: number;
  rangeX: number;
  rangeY: number;
  speed: number;
  phase: number;
  dx: number;
  dy: number;
}

export interface BouncePad {
  x: number;
  y: number;
  w: number;
  h: number;
  bounceTimer: number;
  power: number;
}

export interface HazardTile {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: "spikes" | "lava";
}

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

export interface FloatingText {
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface StageBanner {
  title: string;
  subtitle: string;
  timer: number;
  maxTimer: number;
  isBoss?: boolean;
}

export interface StageDef {
  index: number;
  id: WorldId;
  name: string;
  subtitle: string;
  widthTiles: number;
  heightTiles: number;
  // Tile codes:
  // '.' air, '#' solid, '=' one-way platform, 'i' ice solid, 'C' crumble block,
  // '^' spikes, '~' lava, 'M' mushroom bounce pad, 'c' crate, 'H' chest,
  // 'K' checkpoint lantern, 'P' portal to boss
  rows: string[];
  enemySpawns: Array<{ kind: EnemyKind; tx: number; ty: number; patrolTiles?: number }>;
  relicSpawns: Array<{ tx: number; ty: number }>;
  movingPlatforms: Array<{ tx: number; ty: number; rangeTilesX: number; rangeTilesY: number; speed: number }>;
  signs: Array<{ tx: number; ty: number; text: string }>;
  bossKind: BossKind;
  bossName: string;
  bossTitle: string;
  bossHp: number;
  bossFloorTileY: number;
}

export interface PixelHudSnapshot {
  screen: GameScreen;
  heroClass: HeroClassId;
  difficulty: DifficultyLevel;
  playMode: PlayMode;
  stageIndex: number; // 0..3
  worldId: WorldId;
  stageName: string;
  stageSubtitle: string;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  shield: boolean;
  score: number;
  gold: number;
  combo: number;
  comboTimer: number;
  relicsThisStage: number;
  totalRelics: number;
  stageRelicMask: number; // 0..3 bits found this stage
  stageTime: number;
  totalTime: number;
  enemiesDefeated: number;
  progress: number; // 0..1 across stage
  boss: {
    active: boolean;
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2;
  } | null;
  banner: StageBanner | null;
  upgrades: ShopUpgrades;
  elixirs: number;
  clearStats: {
    stageName: string;
    timeSeconds: number;
    relicsFound: number;
    bonusGold: number;
    bonusScore: number;
    bossName: string;
    nextStageName: string | null;
  } | null;
  victoryStats: {
    score: number;
    goldEarned: number;
    totalTime: number;
    enemiesDefeated: number;
    totalRelics: number;
    rank: "S+" | "S" | "A" | "B" | "C";
    heroClass: HeroClassId;
    difficulty: DifficultyLevel;
    isNewRecord: boolean;
  } | null;
  gameOverReason: string;
  muted: boolean;
  crtEnabled: boolean;
  musicEnabled: boolean;
  touchControls: boolean;
  unlockedStages: number;
}

export interface PixelHighScore {
  id: string;
  name: string;
  score: number;
  heroClass: HeroClassId;
  difficulty: DifficultyLevel;
  stageReached: number; // 1..4 (or 5 for cleared!)
  cleared: boolean;
  relics: number;
  timeSeconds: number;
  createdAt: number;
}

export interface PixelSettings {
  heroClass: HeroClassId;
  difficulty: DifficultyLevel;
  crtEnabled: boolean;
  musicEnabled: boolean;
  muted: boolean;
  touchControls: boolean;
}

export type PixelAudioEvent =
  | { type: "jump"; double?: boolean }
  | { type: "attack"; hero: HeroClassId }
  | { type: "magic"; hero: HeroClassId }
  | { type: "dash" }
  | { type: "hit_enemy" }
  | { type: "hit_crit" }
  | { type: "enemy_die" }
  | { type: "hurt" }
  | { type: "boss_roar" }
  | { type: "boss_hit" }
  | { type: "boss_die" }
  | { type: "coin"; combo: number }
  | { type: "heart" }
  | { type: "relic" }
  | { type: "checkpoint" }
  | { type: "chest" }
  | { type: "crate" }
  | { type: "bounce" }
  | { type: "portal" }
  | { type: "buy" }
  | { type: "ui_move" }
  | { type: "ui_confirm" }
  | { type: "victory" }
  | { type: "gameover" };

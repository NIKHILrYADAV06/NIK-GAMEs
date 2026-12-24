import type { BossKind, EnemyKind, StageDef, WorldId } from "./types";

export const STAGE_HEIGHT_TILES = 14;

/** Helper to build a clean 14-row tilemap from concise segment commands with guaranteed safe rows. */
class LevelBuilder {
  width: number;
  height: number;
  rows: string[][];
  enemySpawns: StageDef["enemySpawns"] = [];
  relicSpawns: StageDef["relicSpawns"] = [];
  movingPlatforms: StageDef["movingPlatforms"] = [];
  signs: StageDef["signs"] = [];

  constructor(width: number, defaultFloorRow = 12, solidChar = "#") {
    this.width = width;
    this.height = STAGE_HEIGHT_TILES;
    this.rows = Array.from({ length: this.height }, () => Array(width).fill("."));
    // Default solid ground from defaultFloorRow to bottom
    for (let y = defaultFloorRow; y < this.height; y++) {
      for (let x = 0; x < width; x++) {
        this.rows[y][x] = solidChar;
      }
    }
    // Solid left & right border walls on the underground rows
    for (let y = 0; y < this.height; y++) {
      this.rows[y][0] = solidChar;
      this.rows[y][width - 1] = solidChar;
    }
  }

  carveAir(x1: number, x2: number, y1: number, y2: number): this {
    for (let y = Math.max(0, y1); y <= Math.min(this.height - 1, y2); y++) {
      for (let x = Math.max(1, x1); x <= Math.min(this.width - 2, x2); x++) {
        this.rows[y][x] = ".";
      }
    }
    return this;
  }

  pit(x1: number, x2: number, hazardChar: "~" | "." = "~", hazardRow = 13): this {
    for (let y = 10; y < this.height; y++) {
      for (let x = Math.max(1, x1); x <= Math.min(this.width - 2, x2); x++) {
        this.rows[y][x] = ".";
      }
    }
    if (hazardChar !== ".") {
      for (let y = hazardRow; y < this.height; y++) {
        for (let x = Math.max(1, x1); x <= Math.min(this.width - 2, x2); x++) {
          this.rows[y][x] = hazardChar;
        }
      }
    }
    return this;
  }

  fillRect(x1: number, y1: number, w: number, h: number, ch: string): this {
    for (let y = Math.max(0, y1); y < Math.min(this.height, y1 + h); y++) {
      for (let x = Math.max(1, x1); x < Math.min(this.width - 1, x1 + w); x++) {
        this.rows[y][x] = ch;
      }
    }
    return this;
  }

  setTile(x: number, y: number, ch: string): this {
    if (x >= 1 && x < this.width - 1 && y >= 1 && y < this.height - 1) {
      this.rows[y][x] = ch;
    }
    return this;
  }

  platform(x: number, y: number, len: number, ch = "="): this {
    return this.fillRect(x, y, len, 1, ch);
  }

  enemy(kind: EnemyKind, tx: number, ty: number, patrolTiles = 4): this {
    this.enemySpawns.push({ kind, tx, ty, patrolTiles });
    return this;
  }

  relic(tx: number, ty: number): this {
    if (this.relicSpawns.length < 3) {
      this.relicSpawns.push({ tx, ty });
    }
    return this;
  }

  mover(tx: number, ty: number, rangeTilesX: number, rangeTilesY: number, speed = 1.6): this {
    this.movingPlatforms.push({ tx, ty, rangeTilesX, rangeTilesY, speed });
    return this;
  }

  sign(tx: number, ty: number, text: string): this {
    this.signs.push({ tx, ty, text });
    return this;
  }

  build(): {
    rows: string[];
    enemySpawns: StageDef["enemySpawns"];
    relicSpawns: StageDef["relicSpawns"];
    movingPlatforms: StageDef["movingPlatforms"];
    signs: StageDef["signs"];
  } {
    return {
      rows: this.rows.map((r) => r.join("")),
      enemySpawns: this.enemySpawns,
      relicSpawns: this.relicSpawns,
      movingPlatforms: this.movingPlatforms,
      signs: this.signs,
    };
  }
}

// ============================================================================
// STAGE 1: SUNLIT MEADOWS — The Greenwood Trail
// ============================================================================
function buildMeadows(): StageDef {
  const b = new LevelBuilder(172, 12, "#");
  // Opening welcome stretch
  b.sign(4, 11, "A/D MOVE  SPACE JUMP");
  b.setTile(10, 11, "c");
  b.setTile(11, 11, "c");
  b.enemy("slime", 16, 11, 4);
  b.enemy("slime", 22, 11, 3);
  b.platform(14, 9, 4);
  b.setTile(15, 8, "H");
  b.setTile(12, 11, "c");

  // First gentle water gap with stepping island
  b.pit(26, 30, ".", 13);
  b.setTile(27, 13, "~");
  b.setTile(28, 13, "~");
  b.setTile(29, 13, "~");
  b.platform(25, 10, 3);
  b.platform(29, 10, 3);
  b.enemy("wasp", 28, 8, 3);

  // Meadow terrace & first hidden canopy Relic #1
  b.fillRect(32, 11, 8, 1, "#");
  b.enemy("beetle", 36, 10, 3);
  b.setTile(40, 10, "c");
  b.platform(38, 8, 4);
  b.platform(42, 6, 4);
  b.relic(43, 5); // Relic 1 reachable via double jump from y=8 -> y=6!
  b.enemy("wasp", 44, 8, 3);
  b.platform(45, 9, 4);
  b.setTile(47, 8, "H");

  // Mushroom spring hill
  b.setTile(52, 11, "M");
  b.platform(50, 8, 5);
  b.setTile(52, 7, "H");
  b.enemy("slime", 56, 11, 3);
  b.enemy("sentry", 62, 11, 2);
  b.setTile(58, 11, "c");
  b.setTile(59, 11, "c");

  // Wooden bridge over sparkling creek + Checkpoint Lantern
  b.pit(64, 68, ".", 13);
  b.platform(64, 11, 5, "=");
  b.setTile(72, 11, "K"); // Checkpoint Lantern!
  b.sign(74, 11, "CHECKPOINT LIT!");
  b.setTile(77, 11, "c");
  b.enemy("beetle", 79, 11, 4);
  b.enemy("wasp", 81, 8, 4);

  // Mossy ruins — crumbling blocks + Relic #2 tucked in lower grotto!
  b.fillRect(82, 9, 10, 5, "#");
  b.carveAir(84, 87, 10, 11); // Secret cozy alcove inside ruins!
  b.platform(82, 10, 2, "C");
  b.platform(88, 10, 2, "C");
  b.relic(85, 11); // Relic 2 inside the mossy ruin grotto!
  b.setTile(86, 11, "H");
  b.platform(84, 6, 5);
  b.enemy("sentry", 92, 11, 2);
  b.setTile(94, 11, "c");

  // Stepping valley with moving platform & springy mushroom
  b.pit(96, 102, ".", 13);
  b.mover(97, 10, 3, 0, 1.7);
  b.platform(100, 9, 3, "C");
  b.enemy("wasp", 100, 7, 3);
  b.enemy("slime", 106, 11, 4);
  b.setTile(108, 11, "M");
  b.platform(106, 8, 5);
  b.setTile(108, 7, "H");
  b.enemy("beetle", 114, 11, 4);

  // High watchtower + Relic #3
  b.platform(116, 10, 4);
  b.platform(120, 8, 4);
  b.platform(124, 6, 5);
  b.relic(126, 5); // Relic 3 atop the watchtower!
  b.setTile(128, 6, "H");
  b.enemy("wasp", 125, 8, 3);
  b.enemy("sentry", 128, 11, 2);

  // Final gauntlet before Boss Portal
  b.setTile(132, 11, "c");
  b.setTile(133, 11, "c");
  b.enemy("beetle", 136, 11, 3);
  b.enemy("slime", 141, 11, 3);
  b.platform(138, 9, 5);
  b.setTile(140, 8, "H");
  b.pit(145, 148, ".", 13);
  b.platform(145, 10, 4, "=");
  b.enemy("wasp", 146, 8, 2);
  b.setTile(152, 11, "K"); // Pre-boss Checkpoint Lantern!
  b.sign(154, 11, "ENTER BOSS GATE →");
  b.setTile(160, 11, "P"); // Boss Portal!

  const built = b.build();
  return {
    index: 0,
    id: "meadows",
    name: "SUNLIT MEADOWS",
    subtitle: "THE GREENWOOD TRAIL",
    widthTiles: 172,
    heightTiles: STAGE_HEIGHT_TILES,
    ...built,
    bossKind: "golem",
    bossName: "GROVE COLOSSUS",
    bossTitle: "GUARDIAN OF THE EMERALD RELIC",
    bossHp: 24,
    bossFloorTileY: 12,
  };
}

// ============================================================================
// STAGE 2: EMBER DEPTHS — The Molten Forge
// ============================================================================
function buildEmber(): StageDef {
  const b = new LevelBuilder(178, 12, "#");
  b.sign(4, 11, "K DASH  L MAGIC");
  b.setTile(9, 11, "c");
  b.setTile(10, 11, "c");
  b.enemy("bat", 14, 7, 4);
  b.enemy("imp", 17, 11, 3);
  b.platform(12, 9, 4);
  b.setTile(13, 8, "H");

  // First lava canal with safe stepping platforms
  b.pit(22, 27, "~", 13);
  b.platform(22, 11, 2, "#");
  b.platform(25, 10, 2, "#");
  b.enemy("bat", 25, 6, 3);

  // Forge entry & Ember enemies
  b.setTile(30, 11, "c");
  b.setTile(31, 11, "c");
  b.enemy("roller", 35, 11, 4);
  b.enemy("skull", 40, 9, 4);
  b.platform(33, 9, 5, "C");
  b.setTile(35, 8, "H");

  // Rising magma pillars + Relic #1 high above forge chimney
  b.pit(44, 52, "~", 13);
  b.fillRect(46, 10, 2, 3, "#");
  b.fillRect(49, 9, 2, 4, "#");
  b.platform(47, 6, 4);
  b.relic(48, 5); // Relic 1!
  b.enemy("bat", 50, 7, 3);

  // Solid chamber + Checkpoint Lantern
  b.setTile(56, 11, "c");
  b.setTile(58, 11, "K"); // Checkpoint Lantern!
  b.enemy("imp", 62, 11, 3);
  b.enemy("skull", 67, 8, 3);
  b.setTile(64, 11, "M");
  b.platform(62, 8, 5, "#");
  b.setTile(64, 7, "H");

  // Moving obsidian elevator over lava lake + Relic #2
  b.pit(70, 79, "~", 13);
  b.mover(72, 10, 0, 2, 1.6);
  b.mover(76, 9, 2, 0, 1.8);
  b.platform(73, 6, 5, "C");
  b.relic(75, 5); // Relic 2 over lava lake!
  b.enemy("bat", 75, 8, 4);

  // Lower forge vault & crumbling floor challenge
  b.enemy("roller", 84, 11, 4);
  b.enemy("imp", 90, 11, 3);
  b.setTile(86, 11, "c");
  b.setTile(87, 11, "c");
  b.platform(88, 9, 5, "C");
  b.pit(96, 101, "~", 13);
  b.platform(96, 10, 2, "C");
  b.platform(99, 10, 2, "C");
  b.enemy("skull", 99, 8, 3);

  // Deep furnace gauntlet
  b.setTile(104, 11, "K"); // Mid-late Checkpoint Lantern!
  b.enemy("roller", 108, 11, 3);
  b.enemy("bat", 112, 7, 4);
  b.enemy("imp", 115, 11, 3);
  b.setTile(110, 11, "c");
  b.platform(107, 9, 4, "#");
  b.setTile(109, 8, "H");

  // Vertical forge spire + Relic #3
  b.fillRect(118, 11, 6, 1, "#");
  b.setTile(120, 11, "M");
  b.platform(118, 8, 4, "C");
  b.platform(122, 6, 4, "C");
  b.platform(126, 4, 4, "#");
  b.relic(127, 3); // Relic 3 near ceiling spire!
  b.setTile(124, 6, "H");
  b.enemy("skull", 125, 8, 3);

  // Final molten crossing to Boss Gate
  b.pit(132, 139, "~", 13);
  b.fillRect(133, 10, 2, 3, "#");
  b.fillRect(136, 9, 2, 4, "#");
  b.enemy("bat", 136, 6, 3);
  b.setTile(142, 11, "c");
  b.setTile(143, 11, "c");
  b.enemy("imp", 147, 11, 3);
  b.enemy("roller", 151, 11, 3);
  b.platform(145, 9, 5, "#");
  b.setTile(147, 8, "H");
  b.setTile(156, 11, "K"); // Pre-boss Checkpoint Lantern!
  b.sign(158, 11, "INFERNO GATE →");
  b.setTile(166, 11, "P"); // Boss Portal!

  const built = b.build();
  return {
    index: 1,
    id: "ember",
    name: "EMBER DEPTHS",
    subtitle: "THE MOLTEN FORGE",
    widthTiles: 178,
    heightTiles: STAGE_HEIGHT_TILES,
    ...built,
    bossKind: "inferno",
    bossName: "INFERNO TITAN",
    bossTitle: "LORD OF THE MOLTEN FORGE",
    bossHp: 28,
    bossFloorTileY: 12,
  };
}

// ============================================================================
// STAGE 3: FROST SPIRE — The Aurora Peaks
// ============================================================================
function buildFrost(): StageDef {
  const b = new LevelBuilder(182, 12, "i"); // Sparkling snow/ice terrain!
  // Snowy trail start
  b.sign(4, 11, "ICE HAS SLIGHT SLIDE");
  b.setTile(9, 11, "c");
  b.setTile(10, 11, "c");
  b.enemy("frost_slime", 15, 11, 4);
  b.enemy("wisp", 20, 8, 3);
  b.platform(13, 9, 4, "i");
  b.setTile(15, 8, "H");

  // Frozen chasm with moving crystal platform
  b.pit(24, 30, ".", 13);
  b.mover(26, 10, 3, 0, 1.8);
  b.enemy("owl", 28, 7, 3);

  // Pine ridge & first high Relic #1
  b.setTile(34, 11, "c");
  b.setTile(35, 11, "K"); // Checkpoint Lantern!
  b.enemy("lancer", 39, 11, 4);
  b.platform(33, 8, 4, "i");
  b.platform(37, 6, 4, "i");
  b.relic(38, 5); // Relic 1!
  b.setTile(40, 6, "H");

  // Stepped ice cliffs
  b.fillRect(43, 11, 6, 1, "i");
  b.fillRect(49, 10, 6, 1, "i");
  b.fillRect(55, 9, 7, 1, "i");
  b.enemy("frost_slime", 46, 10, 3);
  b.enemy("owl", 52, 7, 3);
  b.enemy("wisp", 58, 6, 3);
  b.setTile(57, 8, "c");

  // Upper aurora bridge + Relic #2 tucked in a high crystal alcove
  b.platform(62, 9, 6, "i");
  b.platform(66, 6, 4, "i");
  b.platform(69, 4, 4, "i");
  b.relic(70, 3); // Relic 2 on the high moonlit spire!
  b.setTile(67, 5, "H");
  b.enemy("lancer", 74, 11, 4);
  b.setTile(76, 11, "c");

  // Bounce pad peak jumping
  b.setTile(78, 11, "M");
  b.platform(76, 8, 5, "i");
  b.platform(81, 6, 5, "i");
  b.setTile(82, 5, "H");
  b.enemy("owl", 81, 7, 4);
  b.enemy("frost_slime", 86, 11, 4);

  // Frozen lake crossing with double moving platforms + Checkpoint
  b.pit(90, 98, ".", 13);
  b.platform(91, 11, 2, "i");
  b.platform(95, 10, 2, "i");
  b.mover(93, 8, 0, 2, 1.5);
  b.enemy("wisp", 95, 7, 3);
  b.setTile(101, 11, "K"); // Checkpoint Lantern!

  // Glacier caverns & crystal ascent + Relic #3
  b.enemy("lancer", 106, 11, 4);
  b.enemy("frost_slime", 112, 11, 3);
  b.setTile(109, 11, "c");
  b.setTile(110, 11, "c");
  b.setTile(115, 11, "M");
  b.platform(113, 8, 4, "i");
  b.platform(117, 6, 4, "i");
  b.platform(121, 4, 4, "i");
  b.relic(122, 3); // Relic 3 atop the crystal spire!
  b.setTile(119, 6, "H");
  b.enemy("owl", 120, 7, 4);

  // High wind ridge
  b.pit(127, 132, ".", 13);
  b.platform(127, 10, 3, "i");
  b.platform(131, 10, 3, "i");
  b.enemy("wisp", 129, 8, 3);
  b.setTile(136, 11, "c");
  b.setTile(137, 11, "c");
  b.enemy("lancer", 141, 11, 3);
  b.enemy("owl", 145, 7, 4);
  b.platform(139, 9, 5, "i");
  b.setTile(141, 8, "H");

  // Pre-boss climb & Boss Gate
  b.pit(149, 153, ".", 13);
  b.mover(150, 10, 2, 0, 1.8);
  b.enemy("frost_slime", 158, 11, 3);
  b.setTile(162, 11, "K"); // Pre-boss Checkpoint Lantern!
  b.sign(164, 11, "WYRM LAIR →");
  b.setTile(172, 11, "P"); // Boss Portal!

  const built = b.build();
  return {
    index: 2,
    id: "frost",
    name: "FROST SPIRE",
    subtitle: "THE AURORA PEAKS",
    widthTiles: 182,
    heightTiles: STAGE_HEIGHT_TILES,
    ...built,
    bossKind: "wyrm",
    bossName: "GLACIER WYRM",
    bossTitle: "SOVEREIGN OF THE FROST PEAKS",
    bossHp: 30,
    bossFloorTileY: 12,
  };
}

// ============================================================================
// STAGE 4: SHADOW CITADEL — The Void Sanctum
// ============================================================================
function buildCitadel(): StageDef {
  const b = new LevelBuilder(190, 12, "#");
  b.sign(4, 11, "FINAL REALM  STEADY BLADE");
  b.setTile(9, 11, "c");
  b.setTile(10, 11, "c");
  b.enemy("ninja", 15, 11, 4);
  b.enemy("sentinel_eye", 21, 8, 3);
  b.platform(13, 9, 4, "#");
  b.setTile(15, 8, "H");

  // Void moat with moving soul bridge
  b.pit(24, 31, "~", 13);
  b.platform(25, 10, 2, "#");
  b.mover(27, 10, 0, 2, 1.8);
  b.platform(30, 10, 2, "#");
  b.enemy("hex_mage", 28, 6, 3);

  // Iron battlements + Checkpoint Lantern + Relic #1
  b.setTile(35, 11, "K"); // Checkpoint Lantern!
  b.enemy("dark_armor", 40, 11, 3);
  b.setTile(37, 11, "c");
  b.platform(34, 8, 4, "=");
  b.platform(39, 6, 4, "=");
  b.relic(40, 5); // Relic 1!
  b.setTile(42, 6, "H");

  // Spike corridor with upper & lower tactics
  b.setTile(46, 11, "^");
  b.setTile(47, 11, "^");
  b.setTile(51, 11, "^");
  b.setTile(52, 11, "^");
  b.platform(45, 9, 8, "C");
  b.enemy("ninja", 50, 8, 3);
  b.enemy("hex_mage", 56, 8, 3);
  b.setTile(58, 11, "c");

  // Vaulted sanctuary + Relic #2 hidden high in rafters
  b.fillRect(60, 12, 8, 2, "#");
  b.carveAir(61, 65, 11, 11);
  b.platform(60, 10, 8, "#");
  b.setTile(62, 11, "H");
  b.platform(61, 7, 3, "=");
  b.platform(65, 5, 4, "=");
  b.relic(66, 4); // Relic 2!
  b.enemy("sentinel_eye", 65, 7, 3);
  b.enemy("dark_armor", 72, 11, 3);

  // Soul shaft & Checkpoint
  b.pit(76, 82, "~", 13);
  b.platform(77, 11, 2, "C");
  b.platform(80, 11, 2, "C");
  b.mover(78, 8, 2, 1, 1.8);
  b.enemy("ninja", 79, 6, 3);
  b.setTile(86, 11, "K"); // Checkpoint Lantern!
  b.setTile(89, 11, "c");
  b.setTile(90, 11, "c");

  // Inner keep challenge + Relic #3
  b.enemy("ninja", 94, 11, 4);
  b.enemy("hex_mage", 99, 8, 4);
  b.setTile(95, 11, "M");
  b.platform(93, 8, 4, "C");
  b.platform(97, 6, 4, "#");
  b.platform(101, 4, 4, "=");
  b.relic(102, 3); // Relic 3!
  b.setTile(99, 6, "H");
  b.enemy("sentinel_eye", 103, 8, 3);

  // Crumbling bridge over void
  b.pit(108, 115, "~", 13);
  b.platform(108, 10, 2, "C");
  b.platform(111, 9, 2, "C");
  b.platform(114, 10, 2, "#");
  b.enemy("hex_mage", 112, 6, 3);
  b.setTile(119, 11, "K"); // Late Checkpoint Lantern!

  // Royal guard hall before the Void Throne
  b.enemy("dark_armor", 124, 11, 3);
  b.enemy("ninja", 130, 11, 3);
  b.enemy("sentinel_eye", 135, 8, 3);
  b.setTile(127, 11, "c");
  b.setTile(128, 11, "c");
  b.platform(125, 9, 6, "#");
  b.setTile(127, 8, "H");
  b.pit(139, 144, "~", 13);
  b.platform(140, 10, 2, "C");
  b.platform(143, 10, 2, "#");
  b.enemy("hex_mage", 142, 7, 3);
  b.setTile(148, 11, "c");
  b.setTile(149, 11, "c");
  b.enemy("dark_armor", 153, 11, 3);
  b.setTile(158, 11, "K"); // Pre-boss Checkpoint Lantern!
  b.sign(160, 11, "VOID THRONE →");
  b.setTile(170, 11, "P"); // Final Boss Portal!

  const built = b.build();
  return {
    index: 3,
    id: "citadel",
    name: "SHADOW CITADEL",
    subtitle: "THE VOID SANCTUM",
    widthTiles: 190,
    heightTiles: STAGE_HEIGHT_TILES,
    ...built,
    bossKind: "malakor",
    bossName: "MALAKOR",
    bossTitle: "THE VOID EMPEROR",
    bossHp: 38,
    bossFloorTileY: 12,
  };
}

export const ADVENTURE_STAGES: StageDef[] = [
  buildMeadows(),
  buildEmber(),
  buildFrost(),
  buildCitadel(),
];

export const BOSS_RUSH_ORDER: Array<{ worldId: WorldId; bossKind: BossKind }> = [
  { worldId: "meadows", bossKind: "golem" },
  { worldId: "ember", bossKind: "inferno" },
  { worldId: "frost", bossKind: "wyrm" },
  { worldId: "citadel", bossKind: "malakor" },
];

/** Dedicated, dramatic 26x14 Boss Arena map for any of the 4 bosses. */
export function buildBossArenaStage(sourceStage: StageDef): StageDef {
  const width = 26;
  const b = new LevelBuilder(width, sourceStage.bossFloorTileY, "#");

  // Give each boss arena subtle tactical platforms (fair for melee AND ranged!)
  if (sourceStage.bossKind === "golem") {
    // Two low stone plinths on sides so player can jump over ground slams
    b.platform(4, 9, 3, "#");
    b.platform(19, 9, 3, "#");
    b.setTile(12, 11, "K"); // Checkpoint lantern inside arena entry
  } else if (sourceStage.bossKind === "inferno") {
    // Forge pillars on left & right + center bridge
    b.platform(3, 9, 4, "#");
    b.platform(19, 9, 4, "#");
    b.platform(11, 8, 4, "=");
  } else if (sourceStage.bossKind === "wyrm") {
    // Multi-tier frost ledges to jump and intercept the flying Wyrm!
    b.platform(3, 9, 4, "i");
    b.platform(19, 9, 4, "i");
    b.platform(10, 8, 6, "i");
  } else {
    // Shadow Citadel throne arena — gothic twin balconies
    b.platform(3, 9, 4, "#");
    b.platform(19, 9, 4, "#");
    b.platform(11, 8, 4, "=");
  }

  const built = b.build();
  return {
    index: sourceStage.index,
    id: sourceStage.id,
    name: sourceStage.name,
    subtitle: sourceStage.bossName,
    widthTiles: width,
    heightTiles: STAGE_HEIGHT_TILES,
    ...built,
    bossKind: sourceStage.bossKind,
    bossName: sourceStage.bossName,
    bossTitle: sourceStage.bossTitle,
    bossHp: sourceStage.bossHp,
    bossFloorTileY: sourceStage.bossFloorTileY,
  };
}

import type { HeroClassId, HeroClassSpec, WorldId } from "./types";

export interface WorldPalette {
  id: WorldId;
  name: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  skyDither: string;
  celestial: string;
  celestialGlow: string;
  mountainFar: string;
  mountainFarHi: string;
  mountainMid: string;
  mountainMidHi: string;
  foliageDark: string;
  foliageMid: string;
  foliageHi: string;
  tileTop: string;
  tileTopHi: string;
  tileBody: string;
  tileBodyDark: string;
  tileBodyDetail: string;
  platformWood: string;
  platformWoodDark: string;
  platformTrim: string;
  liquidTop: string;
  liquidMid: string;
  liquidDeep: string;
  accent: string;
  accentGlow: string;
  ambientParticle: string;
  torchFlame: string;
  bossFloor: string;
  bossWall: string;
  bossWallDark: string;
}

export const WORLD_PALETTES: Record<WorldId, WorldPalette> = {
  meadows: {
    id: "meadows",
    name: "SUNLIT MEADOWS",
    skyTop: "#3B82C4",
    skyMid: "#7DBCE8",
    skyHorizon: "#F7D59C",
    skyDither: "#5DA0D4",
    celestial: "#FFF4C2",
    celestialGlow: "rgba(255, 224, 130, 0.28)",
    mountainFar: "#6C9BB8",
    mountainFarHi: "#98BFD4",
    mountainMid: "#3D7A6A",
    mountainMidHi: "#59A082",
    foliageDark: "#1F4F38",
    foliageMid: "#35824E",
    foliageHi: "#6AC46C",
    tileTop: "#54B858",
    tileTopHi: "#8CE67E",
    tileBody: "#8A5A3B",
    tileBodyDark: "#5E3924",
    tileBodyDetail: "#A9744F",
    platformWood: "#A0683E",
    platformWoodDark: "#6A4124",
    platformTrim: "#D49A66",
    liquidTop: "#7EE0F5",
    liquidMid: "#3BAED6",
    liquidDeep: "#226E99",
    accent: "#F59E0B",
    accentGlow: "#FDE68A",
    ambientParticle: "rgba(255, 248, 200, 0.55)",
    torchFlame: "#FBBF24",
    bossFloor: "#6E4B32",
    bossWall: "#2A4D3E",
    bossWallDark: "#183027",
  },
  ember: {
    id: "ember",
    name: "EMBER DEPTHS",
    skyTop: "#160B1D",
    skyMid: "#3B1224",
    skyHorizon: "#7A241E",
    skyDither: "#26122B",
    celestial: "#FF6B35",
    celestialGlow: "rgba(255, 90, 30, 0.25)",
    mountainFar: "#2F162E",
    mountainFarHi: "#4A223F",
    mountainMid: "#241328",
    mountainMidHi: "#3E1D33",
    foliageDark: "#1A0E20",
    foliageMid: "#4B1F38",
    foliageHi: "#D9532F",
    tileTop: "#7A4A48",
    tileTopHi: "#B8766E",
    tileBody: "#462B38",
    tileBodyDark: "#291724",
    tileBodyDetail: "#693F4E",
    platformWood: "#693938",
    platformWoodDark: "#3F2022",
    platformTrim: "#E86A33",
    liquidTop: "#FFF078",
    liquidMid: "#FF5D22",
    liquidDeep: "#9E1F14",
    accent: "#FF6B35",
    accentGlow: "#FDBA74",
    ambientParticle: "#FF8C42",
    torchFlame: "#FF5722",
    bossFloor: "#3F242C",
    bossWall: "#33131F",
    bossWallDark: "#1D0911",
  },
  frost: {
    id: "frost",
    name: "FROST SPIRE",
    skyTop: "#121E3B",
    skyMid: "#234A6B",
    skyHorizon: "#5FA8B5",
    skyDither: "#1A3354",
    celestial: "#E6F7FF",
    celestialGlow: "rgba(130, 220, 255, 0.25)",
    mountainFar: "#2D4F73",
    mountainFarHi: "#A8D4E6",
    mountainMid: "#1D3854",
    mountainMidHi: "#5382A1",
    foliageDark: "#132840",
    foliageMid: "#254A68",
    foliageHi: "#DDF5FF",
    tileTop: "#E8F8FF",
    tileTopHi: "#FFFFFF",
    tileBody: "#3F6A8A",
    tileBodyDark: "#25425C",
    tileBodyDetail: "#6D9CB8",
    platformWood: "#4D7796",
    platformWoodDark: "#2C4B63",
    platformTrim: "#A5E4FF",
    liquidTop: "#C4F1FF",
    liquidMid: "#5FB8DB",
    liquidDeep: "#2B6D91",
    accent: "#38BDF8",
    accentGlow: "#BAE6FD",
    ambientParticle: "rgba(235, 250, 255, 0.85)",
    torchFlame: "#7DD3FC",
    bossFloor: "#2A4861",
    bossWall: "#162A42",
    bossWallDark: "#0C182B",
  },
  citadel: {
    id: "citadel",
    name: "SHADOW CITADEL",
    skyTop: "#0A0714",
    skyMid: "#1E1033",
    skyHorizon: "#481A5C",
    skyDither: "#130B22",
    celestial: "#C084FC",
    celestialGlow: "rgba(168, 85, 247, 0.28)",
    mountainFar: "#1A102B",
    mountainFarHi: "#361F52",
    mountainMid: "#130B24",
    mountainMidHi: "#3B1B59",
    foliageDark: "#0D0817",
    foliageMid: "#26143D",
    foliageHi: "#9333EA",
    tileTop: "#543375",
    tileTopHi: "#9F67CC",
    tileBody: "#291A3D",
    tileBodyDark: "#160D24",
    tileBodyDetail: "#422663",
    platformWood: "#43295E",
    platformWoodDark: "#261538",
    platformTrim: "#C084FC",
    liquidTop: "#E879F9",
    liquidMid: "#A21CAF",
    liquidDeep: "#4A044E",
    accent: "#D946EF",
    accentGlow: "#F5D0FE",
    ambientParticle: "#C084FC",
    torchFlame: "#D946EF",
    bossFloor: "#2C1B45",
    bossWall: "#1D1030",
    bossWallDark: "#0F081C",
  },
};

export const HERO_CLASSES: Record<HeroClassId, HeroClassSpec> = {
  knight: {
    id: "knight",
    name: "SOLAR KNIGHT",
    title: "Balanced Blade & Flame",
    desc: "Wide sword cleave, highest vitality, and piercing Solar Wave.",
    attackName: "SOLAR SLASH",
    magicName: "SOLAR WAVE",
    maxHp: 6,
    maxMana: 100,
    moveSpeed: 112,
    jumpSpeed: 268,
    extraJumps: 1,
    attackDamage: 2,
    attackCooldown: 0.28,
    attackRange: 28,
    isRanged: false,
    magicCost: 34,
    magicDamage: 4,
    manaRegen: 7.5,
    palette: {
      armor: "#CBD5E1",
      armorShade: "#64748B",
      armorHi: "#F8FAFC",
      cloth: "#DC2626",
      clothShade: "#991B1B",
      accent: "#FBBF24",
      skin: "#F6C99B",
      hair: "#FDE68A",
      trim: "#1E293B",
    },
  },
  ranger: {
    id: "ranger",
    name: "SHADOW RANGER",
    title: "Swift Bolts & Triple Jump",
    desc: "Rapid long-range crossbow bolts, blazing speed, and Arrow Storm.",
    attackName: "RAPID BOLT",
    magicName: "ARROW STORM",
    maxHp: 5,
    maxMana: 100,
    moveSpeed: 132,
    jumpSpeed: 274,
    extraJumps: 2,
    attackDamage: 1.5,
    attackCooldown: 0.23,
    attackRange: 180,
    isRanged: true,
    magicCost: 32,
    magicDamage: 2.5,
    manaRegen: 8.5,
    palette: {
      armor: "#15803D",
      armorShade: "#14532D",
      armorHi: "#4ADE80",
      cloth: "#065F46",
      clothShade: "#064E3B",
      accent: "#34D399",
      skin: "#F2BE93",
      hair: "#92400E",
      trim: "#FEF08A",
    },
  },
  mage: {
    id: "mage",
    name: "ARCANE MAGE",
    title: "Rune Orbs & Nova Burst",
    desc: "Homing arcane bolts, swift mana recovery, and explosive Nova Comet.",
    attackName: "RUNE ORB",
    magicName: "NOVA COMET",
    maxHp: 5,
    maxMana: 120,
    moveSpeed: 118,
    jumpSpeed: 266,
    extraJumps: 1,
    attackDamage: 2,
    attackCooldown: 0.32,
    attackRange: 165,
    isRanged: true,
    magicCost: 36,
    magicDamage: 5,
    manaRegen: 12,
    palette: {
      armor: "#6D28D9",
      armorShade: "#4C1D95",
      armorHi: "#A78BFA",
      cloth: "#312E81",
      clothShade: "#1E1B4B",
      accent: "#38BDF8",
      skin: "#F6D2B0",
      hair: "#E2E8F0",
      trim: "#FDE047",
    },
  },
};

export const HERO_ORDER: HeroClassId[] = ["knight", "ranger", "mage"];

// Every tuning number, recipe and colour for Emberwild in one place. The view is a fixed
// 1280x720 logical window onto a larger world; the renderer scales it to the screen, so no
// rule below depends on the display size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1920 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 212,
  sprintSpeed: 302,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  attackRange: 56,
  attackCooldown: 0.34,
  bareDamage: 1,
  spearDamage: 3,
  invulnerable: 0.55,
  lightRadius: 190,
  torchLightRadius: 310,
};

/** How fast the three needs drain, and what refills them. */
export const NEEDS = {
  hungerPerSecond: 0.42,
  sprintHungerScale: 1.9,
  starveDamagePerSecond: 2.0,
  nightWarmthPerSecond: 1.15,
  rainWarmthScale: 1.9,
  torchWarmthScale: 0.45,
  fireWarmthPerSecond: 9,
  fireWarmRadius: 150,
  freezeDamagePerSecond: 1.5,
  healthRegenPerSecond: 0.7,
  regenMinHunger: 55,
  regenMinWarmth: 35,
};

/** Food values: [hunger restored, health change]. Raw meat is a gamble; cooked is the prize. */
export const FOOD = {
  berry: { hunger: 18, health: 0 },
  rawMeat: { hunger: 26, health: -6 },
  cookedMeat: { hunger: 48, health: 9 },
};

/** One full day-night cycle, in seconds. Phase boundaries are fractions of the cycle. */
export const DAY = {
  length: 150,
  dawnEnd: 0.07,
  dayEnd: 0.45,
  duskEnd: 0.52,
  startAt: 0.09,
  rainChance: 0.35,
};

/** Gatherable nodes: hits to harvest, yield, and seconds until the node grows back. */
export const NODES = {
  tree: { hits: 3, yieldItem: 'wood', yieldMin: 2, yieldMax: 3, regrow: 90, radius: 20, solid: true },
  rock: { hits: 3, yieldItem: 'stone', yieldMin: 2, yieldMax: 2, regrow: 90, radius: 18, solid: true },
  bush: { hits: 1, yieldItem: 'berry', yieldMin: 2, yieldMax: 3, regrow: 45, radius: 16, solid: false },
  fiber: { hits: 1, yieldItem: 'fiber', yieldMin: 2, yieldMax: 2, regrow: 30, radius: 13, solid: false },
};

export const COUNTS = { trees: 46, rocks: 26, bushes: 20, fibers: 22, rabbits: 7 };

export const RABBIT = { radius: 11, health: 2, wanderSpeed: 55, fleeSpeed: 175, fleeRadius: 130 };

export const WOLF = {
  radius: 17,
  health: 6,
  speed: 152,
  biteDamage: 8,
  biteCooldown: 0.85,
  wallBiteDamage: 2,
  spawnRing: 720,
  maxAtOnce: 6,
  fireFearRadius: 150,
};

export const CAMPFIRE = { burnSeconds: 150, feedSeconds: 45, lightRadius: 265, cookSeconds: 4, radius: 20 };
export const WALL = { health: 24, width: 54, height: 16, placeDistance: 52 };
export const TORCH = { seconds: 75 };
export const BANDAGE = { heal: 30 };

/** Crafting recipes, in hotbar order (keys 1-5). Costs are inventory item counts. */
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', key: '1', cost: { wood: 3, stone: 2 }, hint: 'Warmth, light, cooking' },
  { id: 'wall', name: 'Barricade', key: '2', cost: { wood: 4 }, hint: 'Blocks wolves' },
  { id: 'spear', name: 'Spear', key: '3', cost: { wood: 2, stone: 1 }, hint: 'Damage 1 to 3' },
  { id: 'torch', name: 'Torch', key: '4', cost: { wood: 1, fiber: 1 }, hint: 'Light + warmth' },
  { id: 'bandage', name: 'Bandage', key: '5', cost: { fiber: 2 }, hint: 'Heal 30 now' },
];

export const SCORE = { gather: 2, build: 10, kill: 15, day: 100 };

export const PALETTE = {
  backdrop: '#0c1410',
  grass: '#3d6b35',
  grassDark: '#335c2d',
  grassLight: '#4a7a3e',
  dirt: '#6b5136',
  pond: '#2e6f8e',
  pondEdge: '#7fb6c9',
  trunk: '#5d4226',
  leaves: '#2e7d32',
  leavesLight: '#43a047',
  rock: '#8d9299',
  rockDark: '#6b7076',
  bush: '#2f6b2f',
  berry: '#e0483e',
  fiber: '#c9b458',
  playerCloak: '#e07b2a',
  playerHood: '#b85c14',
  skin: '#f2c9a0',
  wolf: '#3a3f4a',
  wolfDark: '#262a33',
  wolfEye: '#ff5252',
  rabbit: '#d8cfc0',
  rabbitEar: '#e8b4c8',
  fire: '#ff9a3c',
  fireCore: '#ffd54f',
  wall: '#8a6a42',
  wallDark: '#6e5433',
  panel: 'rgba(12, 22, 16, 0.88)',
  panelEdge: '#7fb069',
  text: '#f2f5e9',
  muted: '#b7c4a8',
  accent: '#ffd54f',
  health: '#e0483e',
  hunger: '#f2a03c',
  warmth: '#4fc3f7',
  barBack: 'rgba(10, 16, 10, 0.72)',
  night: '6, 10, 34',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberwild.best';

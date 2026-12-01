// Emberwild's rules and state, with no drawing and no browser in it: the survivor, the island's
// gatherable nodes, campfires and barricades, rabbits to hunt and wolves that hunt you, the
// day-night clock, weather, hunger and warmth. step() advances one fixed step from an input
// record and returns what happened as bit flags, so the caller can play sounds and announce
// changes without the world knowing about screens.
import {
  BANDAGE, CAMPFIRE, COUNTS, DAY, FOOD, NEEDS, NODES, PLAYER, RABBIT, RECIPES, SCORE, TORCH, WALL, WOLF, WORLD,
} from './config.js';

export const EVENT_GATHER = 1;
export const EVENT_CRAFT = 2;
export const EVENT_HURT = 4;
export const EVENT_KILL = 8;
export const EVENT_EAT = 16;
export const EVENT_COOK = 32;
export const EVENT_DAY = 64;
export const EVENT_NIGHT = 128;
export const EVENT_OVER = 256;
export const EVENT_SWING = 512;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function angleDelta(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** The phase name for a point in the day cycle (0 = midnight start of the cycle). */
export function phaseAt(t) {
  if (t < DAY.dawnEnd) return 'dawn';
  if (t < DAY.dayEnd) return 'day';
  if (t < DAY.duskEnd) return 'dusk';
  return 'night';
}

/** How dark the world is at a point in the cycle: 0 in full day, 0.84 in deep night. */
export function darknessAt(t) {
  if (t < DAY.dawnEnd) return 0.84 * (1 - t / DAY.dawnEnd);
  if (t < DAY.dayEnd) return 0;
  if (t < DAY.duskEnd) return 0.84 * ((t - DAY.dayEnd) / (DAY.duskEnd - DAY.dayEnd));
  return 0.84;
}

export function createWorld(random) {
  const player = {
    x: WORLD.width / 2, y: WORLD.height / 2, facing: -Math.PI / 2,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, warmth: PLAYER.maxWarmth,
    attackCooldown: 0, invulnerable: 0, torchTime: 0, hasSpear: false, moving: false, sprinting: false,
    swingTime: 0, hurtTime: 0,
  };
  const inventory = { wood: 0, stone: 0, berry: 0, fiber: 0, rawMeat: 0, cookedMeat: 0 };
  const nodes = [];
  const campfires = [];
  const walls = [];
  const wolves = [];
  const rabbits = [];
  const floaters = [];
  const particles = [];
  const decor = { patches: [], pond: { x: 0, y: 0, rx: 190, ry: 120 } };
  const state = {
    player, inventory, nodes, campfires, walls, wolves, rabbits, floaters, particles, decor,
    time: { t: DAY.startAt, day: 1, phase: 'day', darkness: 0 },
    weather: { rain: false },
    stats: { gathered: 0, built: 0, kills: 0, hunts: 0, eaten: 0 },
    score: 0, elapsed: 0, dead: false, cause: '', cookProgress: 0, banner: { text: '', time: 0 },
    wolfTimer: 0, rabbitTimer: 0, lastDamage: '',
  };

  function scatterPoint(minFromSpawn) {
    for (let tries = 0; tries < 40; tries += 1) {
      const x = 70 + random() * (WORLD.width - 140);
      const y = 70 + random() * (WORLD.height - 140);
      if (dist2(x, y, WORLD.width / 2, WORLD.height / 2) < minFromSpawn * minFromSpawn) continue;
      if (dist2(x, y, decor.pond.x, decor.pond.y) < 230 * 230) continue;
      return { x, y };
    }
    return { x: 120 + random() * 200, y: 120 + random() * 200 };
  }

  function buildIsland() {
    nodes.length = 0;
    decor.pond.x = WORLD.width * (0.22 + random() * 0.2);
    decor.pond.y = WORLD.height * (0.68 + random() * 0.18);
    decor.patches.length = 0;
    for (let i = 0; i < 150; i += 1) {
      decor.patches.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 40 + random() * 110, shade: random() });
    }
    const kinds = [['tree', COUNTS.trees], ['rock', COUNTS.rocks], ['bush', COUNTS.bushes], ['fiber', COUNTS.fibers]];
    for (const [kind, count] of kinds) {
      for (let i = 0; i < count; i += 1) {
        const p = scatterPoint(110);
        nodes.push({ kind, x: p.x, y: p.y, hitsLeft: NODES[kind].hits, active: true, regrowTime: 0, shake: 0, seed: random() });
      }
    }
    rabbits.length = 0;
    for (let i = 0; i < COUNTS.rabbits; i += 1) {
      const p = scatterPoint(160);
      rabbits.push({ x: p.x, y: p.y, health: RABBIT.health, dir: random() * TAU, timer: random() * 2, hop: random() * TAU, dead: false });
    }
  }

  function reset() {
    player.x = WORLD.width / 2;
    player.y = WORLD.height / 2;
    player.facing = -Math.PI / 2;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.warmth = PLAYER.maxWarmth;
    player.attackCooldown = 0;
    player.invulnerable = 0;
    player.torchTime = 0;
    player.hasSpear = false;
    player.swingTime = 0;
    player.hurtTime = 0;
    for (const key of Object.keys(inventory)) inventory[key] = 0;
    campfires.length = 0;
    walls.length = 0;
    wolves.length = 0;
    floaters.length = 0;
    particles.length = 0;
    state.time.t = DAY.startAt;
    state.time.day = 1;
    state.time.phase = phaseAt(state.time.t);
    state.time.darkness = darknessAt(state.time.t);
    state.weather.rain = false;
    state.stats.gathered = 0;
    state.stats.built = 0;
    state.stats.kills = 0;
    state.stats.hunts = 0;
    state.stats.eaten = 0;
    state.score = 0;
    state.elapsed = 0;
    state.dead = false;
    state.cause = '';
    state.cookProgress = 0;
    state.banner.text = 'Day 1 — gather before dark';
    state.banner.time = 4;
    state.wolfTimer = 0;
    state.rabbitTimer = 0;
    state.lastDamage = '';
    buildIsland();
  }

  function addFloater(x, y, text, color) {
    if (floaters.length > 24) floaters.shift();
    floaters.push({ x, y, text, color, time: 0 });
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count && particles.length < 220; i += 1) {
      const a = random() * TAU;
      const s = 30 + random() * 90;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, time: 0, life: 0.4 + random() * 0.4, color });
    }
  }

  function canAfford(recipe) {
    for (const [item, cost] of Object.entries(recipe.cost)) if (inventory[item] < cost) return false;
    return true;
  }

  function payCost(recipe) {
    for (const [item, cost] of Object.entries(recipe.cost)) inventory[item] -= cost;
  }

  function damagePlayer(amount, source) {
    if (state.dead || player.invulnerable > 0) return 0;
    player.health -= amount;
    player.invulnerable = PLAYER.invulnerable;
    player.hurtTime = 0.35;
    state.lastDamage = source;
    burst(player.x, player.y, '#e0483e', 8);
    if (player.health <= 0) {
      player.health = 0;
      state.dead = true;
      state.cause = source;
    }
    return EVENT_HURT;
  }

  function harvestNode(node) {
    const spec = NODES[node.kind];
    const amount = spec.yieldMin + Math.floor(random() * (spec.yieldMax - spec.yieldMin + 1));
    inventory[spec.yieldItem] += amount;
    state.stats.gathered += amount;
    node.active = false;
    node.regrowTime = spec.regrow;
    const label = { wood: 'Wood', stone: 'Stone', berry: 'Berries', fiber: 'Fiber' }[spec.yieldItem];
    addFloater(node.x, node.y - 26, `+${amount} ${label}`, '#ffd54f');
    burst(node.x, node.y, node.kind === 'tree' ? '#43a047' : node.kind === 'rock' ? '#b0b6bd' : '#e8d44d', 10);
    return EVENT_GATHER;
  }

  function swingAt() {
    // One swing: creatures in the facing arc first, then a node, then feeding a fire.
    player.attackCooldown = PLAYER.attackCooldown;
    player.swingTime = 0.22;
    const damage = player.hasSpear ? PLAYER.spearDamage : PLAYER.bareDamage;
    const reach = PLAYER.attackRange;
    let best = null;
    let bestD = Infinity;
    const consider = (target, kind) => {
      const d = dist2(player.x, player.y, target.x, target.y);
      if (d > (reach + 22) * (reach + 22)) return;
      const ang = Math.atan2(target.y - player.y, target.x - player.x);
      if (Math.abs(angleDelta(ang, player.facing)) > 1.15) return;
      if (d < bestD) { bestD = d; best = { target, kind }; }
    };
    for (const wolf of wolves) consider(wolf, 'wolf');
    for (const rabbit of rabbits) if (!rabbit.dead) consider(rabbit, 'rabbit');
    if (best !== null) {
      const t = best.target;
      t.health -= damage;
      burst(t.x, t.y, '#e0483e', 7);
      if (t.health <= 0) {
        if (best.kind === 'wolf') {
          wolves.splice(wolves.indexOf(t), 1);
          state.stats.kills += 1;
          inventory.rawMeat += 1;
          addFloater(t.x, t.y - 24, 'Wolf slain +1 Meat', '#ffd54f');
          return EVENT_KILL | EVENT_SWING;
        }
        t.dead = true;
        state.stats.hunts += 1;
        inventory.rawMeat += 1;
        state.stats.gathered += 1;
        addFloater(t.x, t.y - 20, '+1 Raw meat', '#ffd54f');
        return EVENT_KILL | EVENT_SWING;
      }
      return EVENT_SWING;
    }
    for (const node of nodes) if (node.active) consider(node, 'node');
    if (best !== null) {
      const node = best.target;
      node.hitsLeft -= 1;
      node.shake = 0.25;
      burst(node.x, node.y, '#c9b458', 5);
      if (node.hitsLeft <= 0) return harvestNode(node) | EVENT_SWING;
      return EVENT_SWING;
    }
    for (const fire of campfires) {
      if (dist2(player.x, player.y, fire.x, fire.y) < 70 * 70 && inventory.wood > 0 && fire.fuel < CAMPFIRE.burnSeconds) {
        inventory.wood -= 1;
        fire.fuel = Math.min(CAMPFIRE.burnSeconds, fire.fuel + CAMPFIRE.feedSeconds);
        addFloater(fire.x, fire.y - 30, 'Fire fed', '#ff9a3c');
        return EVENT_CRAFT | EVENT_SWING;
      }
    }
    return EVENT_SWING;
  }

  function craftRecipe(index) {
    const recipe = RECIPES[index];
    if (recipe === undefined || !canAfford(recipe)) return 0;
    if (recipe.id === 'spear' && player.hasSpear) return 0;
    payCost(recipe);
    if (recipe.id === 'campfire') {
      campfires.push({ x: player.x + Math.cos(player.facing) * 44, y: player.y + Math.sin(player.facing) * 44, fuel: CAMPFIRE.burnSeconds });
      state.stats.built += 1;
      addFloater(player.x, player.y - 34, 'Campfire built', '#ff9a3c');
    } else if (recipe.id === 'wall') {
      walls.push({
        x: player.x + Math.cos(player.facing) * WALL.placeDistance,
        y: player.y + Math.sin(player.facing) * WALL.placeDistance,
        angle: player.facing + Math.PI / 2, health: WALL.health,
      });
      state.stats.built += 1;
      addFloater(player.x, player.y - 34, 'Barricade built', '#ffd54f');
    } else if (recipe.id === 'spear') {
      player.hasSpear = true;
      state.stats.built += 1;
      addFloater(player.x, player.y - 34, 'Spear crafted', '#ffd54f');
    } else if (recipe.id === 'torch') {
      player.torchTime = TORCH.seconds;
      addFloater(player.x, player.y - 34, 'Torch lit', '#ff9a3c');
    } else if (recipe.id === 'bandage') {
      player.health = Math.min(PLAYER.maxHealth, player.health + BANDAGE.heal);
      addFloater(player.x, player.y - 34, `+${BANDAGE.heal} Health`, '#7fb069');
    }
    return EVENT_CRAFT;
  }

  function eatBestFood() {
    const order = ['cookedMeat', 'berry', 'rawMeat'];
    for (const item of order) {
      if (inventory[item] <= 0) continue;
      inventory[item] -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD[item].hunger);
      player.health = Math.max(0, Math.min(PLAYER.maxHealth, player.health + FOOD[item].health));
      state.stats.eaten += 1;
      const label = { cookedMeat: 'Cooked meat', berry: 'Berries', rawMeat: 'Raw meat' }[item];
      addFloater(player.x, player.y - 34, `Ate ${label}`, '#f2a03c');
      if (player.health <= 0) { state.dead = true; state.cause = 'sickness'; }
      return EVENT_EAT;
    }
    return 0;
  }

  function nearestLitFire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const fire of campfires) {
      if (fire.fuel <= 0) continue;
      const d = dist2(x, y, fire.x, fire.y);
      if (d < bestD) { bestD = d; best = fire; }
    }
    return best === null ? null : { fire: best, distance: Math.sqrt(bestD) };
  }

  function pushOutOfSolids(body, radius) {
    for (const node of nodes) {
      if (!node.active || !NODES[node.kind].solid) continue;
      const min = radius + NODES[node.kind].radius;
      const d2 = dist2(body.x, body.y, node.x, node.y);
      if (d2 < min * min && d2 > 0.01) {
        const d = Math.sqrt(d2);
        body.x = node.x + ((body.x - node.x) / d) * min;
        body.y = node.y + ((body.y - node.y) / d) * min;
      }
    }
    for (const wall of walls) {
      const min = radius + 22;
      const d2 = dist2(body.x, body.y, wall.x, wall.y);
      if (d2 < min * min && d2 > 0.01) {
        const d = Math.sqrt(d2);
        body.x = wall.x + ((body.x - wall.x) / d) * min;
        body.y = wall.y + ((body.y - wall.y) / d) * min;
        body.blockedBy = wall;
      }
    }
    body.x = Math.min(WORLD.width - radius, Math.max(radius, body.x));
    body.y = Math.min(WORLD.height - radius, Math.max(radius, body.y));
  }

  function spawnWolf() {
    const angle = random() * TAU;
    const x = Math.min(WORLD.width - 40, Math.max(40, player.x + Math.cos(angle) * WOLF.spawnRing));
    const y = Math.min(WORLD.height - 40, Math.max(40, player.y + Math.sin(angle) * WOLF.spawnRing));
    wolves.push({ x, y, health: WOLF.health, biteCooldown: 0, dir: angle + Math.PI, runPhase: random() * TAU, blockedBy: null });
  }

  function updateWolves(dt) {
    let events = 0;
    const nearFire = nearestLitFire(player.x, player.y);
    const playerSafe = nearFire !== null && nearFire.distance < WOLF.fireFearRadius;
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      wolf.biteCooldown = Math.max(0, wolf.biteCooldown - dt);
      wolf.runPhase += dt * 9;
      wolf.blockedBy = null;
      const dx = player.x - wolf.x;
      const dy = player.y - wolf.y;
      const distance = Math.hypot(dx, dy) || 1;
      const fireNear = nearestLitFire(wolf.x, wolf.y);
      const wolfAtFireEdge = fireNear !== null && fireNear.distance < WOLF.fireFearRadius + 26;
      let moveX = dx / distance;
      let moveY = dy / distance;
      let speed = WOLF.speed;
      if (playerSafe && wolfAtFireEdge) {
        // Prowl the light's edge instead of charging in: circle slowly, waiting.
        moveX = -(dy / distance) * 0.8;
        moveY = (dx / distance) * 0.8;
        speed = WOLF.speed * 0.45;
      }
      wolf.x += moveX * speed * dt;
      wolf.y += moveY * speed * dt;
      wolf.dir = Math.atan2(moveY, moveX);
      pushOutOfSolids(wolf, WOLF.radius);
      if (wolf.blockedBy !== null && wolf.biteCooldown <= 0 && distance > 60) {
        wolf.blockedBy.health -= WOLF.wallBiteDamage;
        wolf.biteCooldown = WOLF.biteCooldown;
        burst(wolf.blockedBy.x, wolf.blockedBy.y, '#8a6a42', 4);
        if (wolf.blockedBy.health <= 0) {
          walls.splice(walls.indexOf(wolf.blockedBy), 1);
          addFloater(wolf.x, wolf.y - 26, 'Barricade smashed', '#e0483e');
        }
      } else if (distance < WOLF.radius + PLAYER.radius + 6 && wolf.biteCooldown <= 0) {
        wolf.biteCooldown = WOLF.biteCooldown;
        events |= damagePlayer(WOLF.biteDamage, 'wolves');
      }
    }
    return events;
  }

  function updateRabbits(dt) {
    for (const rabbit of rabbits) {
      if (rabbit.dead) continue;
      rabbit.hop += dt * 7;
      rabbit.timer -= dt;
      const dx = rabbit.x - player.x;
      const dy = rabbit.y - player.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < RABBIT.fleeRadius) {
        rabbit.dir = Math.atan2(dy, dx);
        rabbit.x += Math.cos(rabbit.dir) * RABBIT.fleeSpeed * dt;
        rabbit.y += Math.sin(rabbit.dir) * RABBIT.fleeSpeed * dt;
      } else {
        if (rabbit.timer <= 0) { rabbit.dir = random() * TAU; rabbit.timer = 1 + random() * 2.5; }
        rabbit.x += Math.cos(rabbit.dir) * RABBIT.wanderSpeed * dt;
        rabbit.y += Math.sin(rabbit.dir) * RABBIT.wanderSpeed * dt;
      }
      rabbit.x = Math.min(WORLD.width - 20, Math.max(20, rabbit.x));
      rabbit.y = Math.min(WORLD.height - 20, Math.max(20, rabbit.y));
    }
    state.rabbitTimer -= dt;
    if (state.rabbitTimer <= 0) {
      state.rabbitTimer = 6;
      const alive = rabbits.filter((r) => !r.dead).length;
      if (alive < COUNTS.rabbits) {
        const dead = rabbits.find((r) => r.dead);
        if (dead) {
          const p = scatterPoint(300);
          dead.x = p.x; dead.y = p.y; dead.health = RABBIT.health; dead.dead = false;
        }
      }
    }
  }

  function updateNeeds(dt) {
    let events = 0;
    const phase = state.time.phase;
    const nearFire = nearestLitFire(player.x, player.y);
    const atFire = nearFire !== null && nearFire.distance < NEEDS.fireWarmRadius;
    player.hunger -= NEEDS.hungerPerSecond * (player.sprinting ? NEEDS.sprintHungerScale : 1) * dt;
    if (phase === 'night' || phase === 'dusk') {
      let drain = NEEDS.nightWarmthPerSecond * (state.weather.rain ? NEEDS.rainWarmthScale : 1);
      if (player.torchTime > 0) drain *= NEEDS.torchWarmthScale;
      player.warmth -= drain * dt;
    } else {
      player.warmth += 2.2 * dt;
    }
    if (atFire) player.warmth += NEEDS.fireWarmthPerSecond * dt;
    player.hunger = Math.min(PLAYER.maxHunger, Math.max(0, player.hunger));
    player.warmth = Math.min(PLAYER.maxWarmth, Math.max(0, player.warmth));
    if (player.hunger <= 0) {
      player.health -= NEEDS.starveDamagePerSecond * dt;
      state.lastDamage = 'starved';
      if (player.health <= 0) { player.health = 0; state.dead = true; state.cause = 'starved'; }
    }
    if (player.warmth <= 0) {
      player.health -= NEEDS.freezeDamagePerSecond * dt;
      state.lastDamage = 'froze';
      if (player.health <= 0) { player.health = 0; state.dead = true; state.cause = 'froze'; }
    }
    if (player.hunger > NEEDS.regenMinHunger && player.warmth > NEEDS.regenMinWarmth && !state.dead) {
      player.health = Math.min(PLAYER.maxHealth, player.health + NEEDS.healthRegenPerSecond * dt);
    }
    // Cooking: raw meat held near a lit fire becomes cooked meat over a few seconds.
    if (atFire && inventory.rawMeat > 0) {
      state.cookProgress += dt;
      if (state.cookProgress >= CAMPFIRE.cookSeconds) {
        state.cookProgress = 0;
        inventory.rawMeat -= 1;
        inventory.cookedMeat += 1;
        addFloater(player.x, player.y - 34, 'Meat cooked', '#ff9a3c');
        events |= EVENT_COOK;
      }
    } else {
      state.cookProgress = Math.max(0, state.cookProgress - dt * 2);
    }
    return events;
  }

  function updateTime(dt) {
    let events = 0;
    const before = state.time.phase;
    state.time.t += dt / DAY.length;
    if (state.time.t >= 1) {
      state.time.t -= 1;
      state.time.day += 1;
      state.weather.rain = random() < DAY.rainChance;
      state.banner.text = state.weather.rain ? `Day ${state.time.day} — rain coming` : `Day ${state.time.day} — you survived`;
      state.banner.time = 4;
      wolves.length = 0;
      events |= EVENT_DAY;
    }
    state.time.phase = phaseAt(state.time.t);
    state.time.darkness = darknessAt(state.time.t);
    if (before !== 'night' && state.time.phase === 'night') {
      state.banner.text = `Night ${state.time.day} — wolves hunt`;
      state.banner.time = 4;
      events |= EVENT_NIGHT;
    }
    if (state.time.phase === 'night') {
      state.wolfTimer -= dt;
      const wanted = Math.min(WOLF.maxAtOnce, 1 + state.time.day);
      if (state.wolfTimer <= 0 && wolves.length < wanted) {
        spawnWolf();
        state.wolfTimer = 5;
      }
    }
    return events;
  }

  /**
   * One fixed step. `input` is { dx, dy, sprint, act, aim, eat, craft }: a move direction,
   * held flags, an aim angle in radians (or null), and one-shot eat/craft presses. With
   * `harmless` set (the title backdrop) rabbits wander and time drifts, but nothing can hurt.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.banner.time > 0) state.banner.time = Math.max(0, state.banner.time - dt);
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      floaters[i].time += dt;
      floaters[i].y -= 26 * dt;
      if (floaters[i].time > 1.4) floaters.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.time += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      if (p.time > p.life) particles.splice(i, 1);
    }
    for (const node of nodes) {
      if (node.shake > 0) node.shake = Math.max(0, node.shake - dt);
      if (!node.active) {
        node.regrowTime -= dt;
        if (node.regrowTime <= 0) { node.active = true; node.hitsLeft = NODES[node.kind].hits; }
      }
    }
    for (let i = campfires.length - 1; i >= 0; i -= 1) {
      campfires[i].fuel -= dt;
      if (campfires[i].fuel <= 0) campfires.splice(i, 1);
    }
    if (harmless) {
      state.time.t += dt / (DAY.length * 3);
      if (state.time.t >= 1) state.time.t -= 1;
      state.time.phase = phaseAt(state.time.t);
      state.time.darkness = darknessAt(state.time.t);
      updateRabbits(dt);
      return events;
    }
    if (state.dead) return EVENT_OVER;
    state.elapsed += dt;
    player.attackCooldown = Math.max(0, player.attackCooldown - dt);
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.swingTime = Math.max(0, player.swingTime - dt);
    player.hurtTime = Math.max(0, player.hurtTime - dt);
    player.torchTime = Math.max(0, player.torchTime - dt);
    const len = Math.hypot(input.dx, input.dy);
    player.moving = len > 0.01;
    player.sprinting = player.moving && input.sprint;
    if (player.moving) {
      const speed = player.sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
      player.x += (input.dx / len) * speed * dt;
      player.y += (input.dy / len) * speed * dt;
      if (input.aim === null || input.aim === undefined) player.facing = Math.atan2(input.dy, input.dx);
    }
    if (input.aim !== null && input.aim !== undefined) player.facing = input.aim;
    pushOutOfSolids(player, PLAYER.radius);
    if (input.craft !== undefined && input.craft >= 0) events |= craftRecipe(input.craft);
    if (input.eat) events |= eatBestFood();
    if (input.act && player.attackCooldown <= 0) events |= swingAt();
    events |= updateNeeds(dt);
    events |= updateTime(dt);
    events |= updateWolves(dt);
    updateRabbits(dt);
    state.score = state.stats.gathered * SCORE.gather + state.stats.built * SCORE.build
      + state.stats.kills * SCORE.kill + (state.time.day - 1) * SCORE.day + Math.floor(state.elapsed);
    if (state.dead) events |= EVENT_OVER;
    return events;
  }

  reset();
  return { state, reset, step, canAfford };
}

// The screenshot scenes behind ?shot=title|start|play|end. Each one plays the real rules
// forward from a fresh world with a simple autopilot (walk to the nearest node, swing when in
// range, craft when the recipe is affordable, fight wolves that come close, retreat to the fire
// when hurt), so every frame is what a short game really looks like and the same seed always
// gives the same frame. The end scene's pilot walks away from the fire at night and stands
// still, as a careless player does.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const IDLE = { dx: 0, dy: 0, sprint: false, act: false, aim: null, eat: false, craft: -1 };

function idle() {
  return { ...IDLE };
}

function distance(state, x, y) {
  return Math.hypot(state.player.x - x, state.player.y - y);
}

function moveToward(state, x, y, sprint) {
  const dx = x - state.player.x;
  const dy = y - state.player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { dx: dx / len, dy: dy / len, sprint: !!sprint, act: false, aim: Math.atan2(dy, dx), eat: false, craft: -1 };
}

function nearestNode(state, kinds) {
  let best = null;
  let bestD = Infinity;
  for (const node of state.nodes) {
    if (!node.active || !kinds.includes(node.kind)) continue;
    const d = distance(state, node.x, node.y);
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

function nearestOf(state, list) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    const d = distance(state, item.x, item.y);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

function maybeEat(state, input) {
  if (state.player.hunger < 32 && (state.inventory.berry > 0 || state.inventory.cookedMeat > 0)) input.eat = true;
  return input;
}

/** Gather nodes of `kinds` until `done(state)` holds or the step cap runs out. */
function gatherUntil(world, kinds, done, maxSteps) {
  const state = world.state;
  for (let i = 0; i < maxSteps && !done(state) && !state.dead; i += 1) {
    const node = nearestNode(state, kinds);
    if (node === null) break;
    const d = distance(state, node.x, node.y);
    let input;
    if (d < 58) {
      input = idle();
      input.aim = Math.atan2(node.y - state.player.y, node.x - state.player.x);
      input.act = true;
    } else {
      input = moveToward(state, node.x, node.y, d > 320);
    }
    world.step(STEP, maybeEat(state, input), false);
  }
}

function craftOnce(world, index, aim) {
  const input = idle();
  input.aim = aim;
  input.craft = index;
  world.step(STEP, input, false);
}

function walkTo(world, x, y, maxSteps) {
  const state = world.state;
  for (let i = 0; i < maxSteps && distance(state, x, y) > 24 && !state.dead; i += 1) {
    world.step(STEP, maybeEat(state, moveToward(state, x, y, true)), false);
  }
}

/** Morning: chop and mine until a campfire is affordable, build it, pick berries. */
function stageMorning(world) {
  const state = world.state;
  gatherUntil(world, ['tree', 'rock'], (s) => s.inventory.wood >= 3 && s.inventory.stone >= 2, 3600);
  craftOnce(world, 0, -Math.PI / 2);
  gatherUntil(world, ['bush', 'fiber'], (s) => s.inventory.berry >= 2 && s.inventory.fiber >= 2, 1800);
  const fire = state.campfires[0];
  if (fire) walkTo(world, fire.x + 46, fire.y + 30, 600);
}

/** Afternoon: more wood and stone, a spear, two barricades by the fire, a rabbit hunt. */
function stageCamp(world) {
  const state = world.state;
  gatherUntil(world, ['tree', 'rock'], (s) => s.inventory.wood >= 10 && s.inventory.stone >= 1, 5400);
  craftOnce(world, 2, -Math.PI / 2);
  const fire = state.campfires[0];
  if (fire) {
    walkTo(world, fire.x - 60, fire.y - 40, 900);
    craftOnce(world, 1, -Math.PI / 2);
    walkTo(world, fire.x + 60, fire.y - 40, 900);
    craftOnce(world, 1, -Math.PI / 2);
    walkTo(world, fire.x, fire.y + 52, 900);
  }
  for (let i = 0; i < 1200 && !state.dead; i += 1) {
    const rabbit = nearestOf(state, state.rabbits.filter((r) => !r.dead));
    if (rabbit === null || distance(state, rabbit.x, rabbit.y) > 520) break;
    const d = distance(state, rabbit.x, rabbit.y);
    let input;
    if (d < 58) {
      input = idle();
      input.aim = Math.atan2(rabbit.y - state.player.y, rabbit.x - state.player.x);
      input.act = true;
    } else {
      input = moveToward(state, rabbit.x, rabbit.y, true);
    }
    const before = state.stats.hunts;
    world.step(STEP, maybeEat(state, input), false);
    if (state.stats.hunts > before) break;
  }
  if (fire) walkTo(world, fire.x + 30, fire.y + 44, 900);
}

/** Night defence: fight wolves that close in, retreat to the fire when hurt. */
function defendNight(world, seconds) {
  const state = world.state;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps && !state.dead; i += 1) {
    const fire = state.campfires[0];
    const wolf = nearestOf(state, state.wolves);
    let input = idle();
    if (wolf !== null && state.player.health > 42) {
      const d = distance(state, wolf.x, wolf.y);
      if (d < 62) {
        input.aim = Math.atan2(wolf.y - state.player.y, wolf.x - state.player.x);
        input.act = true;
      } else {
        input = moveToward(state, wolf.x, wolf.y, true);
      }
    } else if (fire) {
      if (distance(state, fire.x, fire.y) > 44) input = moveToward(state, fire.x, fire.y + 40, true);
      else if (wolf !== null) input.aim = Math.atan2(wolf.y - state.player.y, wolf.x - state.player.x);
    }
    world.step(STEP, maybeEat(state, input), false);
  }
}

function waitForNight(world, maxSteps) {
  const state = world.state;
  for (let i = 0; i < maxSteps && state.time.phase !== 'night' && !state.dead; i += 1) {
    const fire = state.campfires[0];
    let input = idle();
    if (fire && distance(state, fire.x, fire.y) > 50) input = moveToward(state, fire.x, fire.y + 40, false);
    world.step(STEP, maybeEat(state, input), false);
  }
}

/**
 * Set `world` to the named scene (title, start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'title') {
    for (let i = 0; i < 240; i += 1) world.step(STEP, idle(), true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play' || name === 'end') {
    stageMorning(world);
    stageCamp(world);
    waitForNight(world, 14000);
    if (name === 'play') {
      defendNight(world, 26);
      // Pose by the fire facing the nearest wolf, so the frame holds the threat in view.
      for (let i = 0; i < 900 && !state.dead; i += 1) {
        const fire = state.campfires[0];
        const wolf = nearestOf(state, state.wolves);
        let input = idle();
        if (fire && distance(state, fire.x, fire.y) > 52) {
          input = moveToward(state, fire.x, fire.y + 40, true);
        } else if (wolf !== null) {
          input.aim = Math.atan2(wolf.y - state.player.y, wolf.x - state.player.x);
        }
        world.step(STEP, maybeEat(state, input), false);
        if (wolf !== null && distance(state, wolf.x, wolf.y) < 520
          && fire && distance(state, fire.x, fire.y) <= 60) break;
      }
      return { screen: state.dead ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
    }
    const fire = state.campfires[0];
    if (fire) walkTo(world, fire.x + 430, fire.y + 300, 1200);
    for (let i = 0; i < 24000 && !state.dead; i += 1) {
      if (world.step(STEP, idle(), false) & EVENT_OVER) break;
    }
    return { screen: state.dead ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  stageMorning(world);
  return { screen: SCREEN_PLAY, best: state.score };
}

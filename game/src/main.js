// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the island, weather and wolves. ?shot=title|start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_COOK, EVENT_CRAFT, EVENT_DAY, EVENT_EAT, EVENT_GATHER, EVENT_HURT,
  EVENT_KILL, EVENT_NIGHT, EVENT_OVER, EVENT_SWING,
} from './world.js';
import { ACTION_CONFIRM, ACTION_EAT, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and key events.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Day 1. Gather wood, stone, berries and fiber. Craft a campfire before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.play('over');
    announce(`Game over. Survived to day ${world.state.time.day}. Score ${world.state.score}. Best ${best}.`);
  }

  function playEvents(events) {
    if (events & EVENT_OVER) { endGame(); return; }
    if (events & EVENT_HURT) { audio.play('hurt'); announce(`Hurt. Health ${Math.ceil(world.state.player.health)}.`); }
    else if (events & EVENT_KILL) audio.play('kill');
    else if (events & EVENT_GATHER) audio.play('gather');
    else if (events & EVENT_CRAFT) audio.play('craft');
    else if (events & EVENT_EAT) audio.play('eat');
    else if (events & EVENT_COOK) { audio.play('cook'); announce('Meat cooked.'); }
    else if (events & EVENT_SWING) audio.play('swing');
    if (events & EVENT_NIGHT) { audio.play('night'); announce(`Night ${world.state.time.day}. Wolves hunt. Stay near fire.`); }
    if (events & EVENT_DAY) { audio.play('day'); announce(`Day ${world.state.time.day}. You survived the night.`); }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE) {
      const idle = { dx: 0, dy: 0, sprint: false, act: false, aim: null, eat: false, craft: -1 };
      while (accumulator >= STEP) {
        world.step(STEP, idle, true);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      const base = input.frame();
      if (input.mouse.seen) {
        const target = renderer.worldFromScreen(input.mouse.x, input.mouse.y);
        base.aim = Math.atan2(target.y - world.state.player.y, target.x - world.state.player.x);
      }
      base.eat = (actions & ACTION_EAT) !== 0;
      base.craft = input.takeCraft();
      let first = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const stepInput = first ? base : { ...base, eat: false, craft: -1 };
        first = false;
        playEvents(world.step(STEP, stepInput, false));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the night fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Space or click to survive.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

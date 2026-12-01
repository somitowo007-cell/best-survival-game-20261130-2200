// Keyboard and mouse input for Emberwild. Held keys give a move direction; one-shot presses
// (confirm, pause, eat, craft 1-5, mute) are queued as flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. The mouse aims the survivor
// and its button swings, exactly like holding E.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_MUTE = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const ACT = new Set(['KeyE', 'Space']);
const EAT = new Set(['KeyQ']);
const CRAFT_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];

export function createInput(target) {
  const held = { up: false, down: false, left: false, right: false, sprint: false, act: false };
  const mouse = { x: 0, y: 0, down: false, seen: false };
  let actions = 0;
  let craftPress = -1;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.sprint = true;
    else if (ACT.has(event.code)) held.act = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (EAT.has(event.code)) { if (!event.repeat) actions |= ACTION_EAT; }
    else if (event.code === 'KeyM') { if (!event.repeat) actions |= ACTION_MUTE; }
    else if (CRAFT_KEYS.includes(event.code)) { if (!event.repeat) craftPress = CRAFT_KEYS.indexOf(event.code); }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.sprint = false;
    else if (ACT.has(event.code)) held.act = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = held.sprint = held.act = false;
    mouse.down = false;
  });
  target.addEventListener('pointermove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.seen = true;
  });
  target.addEventListener('pointerdown', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.seen = true;
    mouse.down = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    /** The world-step input record for this frame; `aim` is filled in by the caller. */
    frame() {
      return {
        dx: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        dy: (held.down ? 1 : 0) - (held.up ? 1 : 0),
        sprint: held.sprint,
        act: held.act || mouse.down,
        aim: null,
        eat: false,
        craft: -1,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The craft hotkey (0-4) pressed since the last call, or -1. */
    takeCraft() {
      const taken = craftPress;
      craftPress = -1;
      return taken;
    },
    mouse,
  };
}

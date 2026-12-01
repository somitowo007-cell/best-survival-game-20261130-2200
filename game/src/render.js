// Drawing only: the world's state and the current screen in, pixels out. A camera follows the
// survivor across the island; the 1280x720 view is scaled to fit the window and centred.
// Everything is drawn in code — grass, pond, trees, rocks, berry bushes, campfires, barricades,
// rabbits, wolves and the survivor — with a night overlay that light punches holes in, rain
// streaks in wet weather, and a HUD in the same wood-and-leaf art as the world.
import { CAMPFIRE, DAY, FONT, NODES, PALETTE, PLAYER, RECIPES, VIEW, WALL, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 680, line: 32 };
const BAR = { x: 22, y: 18, width: 270, height: 22, gap: 8 };
const INV = { x: 22, y: VIEW.height - 84, slot: 62, gap: 8 };
const CRAFT = { width: 118, height: 76, gap: 8, y: VIEW.height - 92 };

const ITEM_LABELS = [
  ['wood', 'Wood'], ['stone', 'Stone'], ['berry', 'Berry'], ['fiber', 'Fiber'],
  ['rawMeat', 'Raw'], ['cookedMeat', 'Cooked'],
];

const CAUSE_TEXT = {
  wolves: 'The wolves got you.',
  starved: 'You starved in the wilds.',
  froze: 'The cold took you.',
  sickness: 'Raw meat was a mistake.',
};

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const darknessCanvas = document.createElement('canvas');
  darknessCanvas.width = VIEW.width;
  darknessCanvas.height = VIEW.height;
  const darkness = darknessCanvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const dayLabel = cachedLabel('Day ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function updateCamera(state) {
    camera.x = Math.min(WORLD.width - VIEW.width, Math.max(0, state.player.x - VIEW.width / 2));
    camera.y = Math.min(WORLD.height - VIEW.height, Math.max(0, state.player.y - VIEW.height / 2));
  }

  function onScreen(x, y, margin) {
    return x > camera.x - margin && x < camera.x + VIEW.width + margin
      && y > camera.y - margin && y < camera.y + VIEW.height + margin;
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.grass;
    context.fillRect(camera.x, camera.y, VIEW.width, VIEW.height);
    for (const patch of state.decor.patches) {
      if (!onScreen(patch.x, patch.y, patch.r + 40)) continue;
      context.fillStyle = patch.shade > 0.5 ? PALETTE.grassLight : PALETTE.grassDark;
      context.beginPath();
      context.arc(patch.x, patch.y, patch.r, 0, Math.PI * 2);
      context.fill();
    }
    const pond = state.decor.pond;
    if (onScreen(pond.x, pond.y, pond.rx + 40)) {
      context.fillStyle = PALETTE.pondEdge;
      context.beginPath();
      context.ellipse(pond.x, pond.y, pond.rx + 10, pond.ry + 10, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.pond;
      context.beginPath();
      context.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(pond.x - 40, pond.y - 20, pond.rx * 0.45, pond.ry * 0.3, 0, Math.PI * 1.1, Math.PI * 1.6);
      context.stroke();
    }
    context.strokeStyle = PALETTE.dirt;
    context.lineWidth = 10;
    context.strokeRect(5, 5, WORLD.width - 10, WORLD.height - 10);
  }

  function drawNode(node) {
    if (!onScreen(node.x, node.y, 90)) return;
    const shakeX = node.shake > 0 ? Math.sin(node.shake * 40) * 3 * node.shake : 0;
    const x = node.x + shakeX;
    const y = node.y;
    if (!node.active) {
      if (node.kind === 'tree') {
        context.fillStyle = PALETTE.trunk;
        context.fillRect(x - 9, y - 6, 18, 12);
        context.fillStyle = '#a07a4a';
        context.beginPath();
        context.ellipse(x, y - 6, 9, 4, 0, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    if (node.kind === 'tree') {
      context.fillStyle = 'rgba(0,0,0,0.18)';
      context.beginPath();
      context.ellipse(x + 6, y + 14, 26, 9, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.trunk;
      context.fillRect(x - 5, y - 2, 10, 20);
      context.fillStyle = PALETTE.leaves;
      context.beginPath();
      context.arc(x, y - 22, 26, 0, Math.PI * 2);
      context.arc(x - 18, y - 8, 18, 0, Math.PI * 2);
      context.arc(x + 18, y - 8, 18, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.leavesLight;
      context.beginPath();
      context.arc(x - 7, y - 30, 13, 0, Math.PI * 2);
      context.fill();
    } else if (node.kind === 'rock') {
      context.fillStyle = 'rgba(0,0,0,0.18)';
      context.beginPath();
      context.ellipse(x + 5, y + 12, 24, 8, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(x - 20, y + 12);
      context.lineTo(x - 14, y - 12);
      context.lineTo(x + 2, y - 20);
      context.lineTo(x + 18, y - 6);
      context.lineTo(x + 20, y + 12);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.moveTo(x + 2, y - 20);
      context.lineTo(x + 18, y - 6);
      context.lineTo(x + 20, y + 12);
      context.lineTo(x + 4, y + 12);
      context.closePath();
      context.fill();
    } else if (node.kind === 'bush') {
      context.fillStyle = PALETTE.bush;
      context.beginPath();
      context.arc(x, y - 4, 18, 0, Math.PI * 2);
      context.arc(x - 13, y + 3, 12, 0, Math.PI * 2);
      context.arc(x + 13, y + 3, 12, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.berry;
      const spots = [[-9, -10], [6, -14], [12, -2], [-3, 2], [-14, 2]];
      for (const [dx, dy] of spots) {
        context.beginPath();
        context.arc(x + dx, y + dy, 4, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      context.strokeStyle = PALETTE.fiber;
      context.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.moveTo(x + i * 5, y + 10);
        context.quadraticCurveTo(x + i * 7, y - 6, x + i * 9, y - 16);
        context.stroke();
      }
    }
  }

  function drawCampfire(fire, elapsed) {
    if (!onScreen(fire.x, fire.y, 120)) return;
    const x = fire.x;
    const y = fire.y;
    context.fillStyle = PALETTE.dirt;
    context.beginPath();
    context.ellipse(x, y + 6, 26, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      context.beginPath();
      context.arc(x + Math.cos(a) * 22, y + 4 + Math.sin(a) * 9, 6, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = PALETTE.trunk;
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(x - 13, y + 8);
    context.lineTo(x + 13, y - 2);
    context.moveTo(x - 13, y - 2);
    context.lineTo(x + 13, y + 8);
    context.stroke();
    const flicker = 1 + Math.sin(elapsed * 11 + x) * 0.14 + Math.sin(elapsed * 23 + y) * 0.08;
    context.fillStyle = PALETTE.fire;
    context.beginPath();
    context.moveTo(x, y - 30 * flicker);
    context.quadraticCurveTo(x + 13, y - 8, x + 9, y + 4);
    context.quadraticCurveTo(x, y + 10, x - 9, y + 4);
    context.quadraticCurveTo(x - 13, y - 8, x, y - 30 * flicker);
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.moveTo(x, y - 17 * flicker);
    context.quadraticCurveTo(x + 7, y - 4, x + 5, y + 4);
    context.quadraticCurveTo(x, y + 8, x - 5, y + 4);
    context.quadraticCurveTo(x - 7, y - 4, x, y - 17 * flicker);
    context.fill();
    const fuelFrac = Math.max(0, fire.fuel / CAMPFIRE.burnSeconds);
    context.fillStyle = PALETTE.barBack;
    context.fillRect(x - 22, y + 16, 44, 6);
    context.fillStyle = PALETTE.fire;
    context.fillRect(x - 22, y + 16, 44 * fuelFrac, 6);
  }

  function drawWall(wall) {
    if (!onScreen(wall.x, wall.y, 90)) return;
    context.save();
    context.translate(wall.x, wall.y);
    context.rotate(wall.angle);
    context.fillStyle = PALETTE.wallDark;
    context.fillRect(-WALL.width / 2, -WALL.height / 2, WALL.width, WALL.height);
    context.fillStyle = PALETTE.wall;
    for (let i = 0; i < 4; i += 1) {
      context.fillRect(-WALL.width / 2 + 3 + i * 13, -WALL.height / 2 + 2, 10, WALL.height - 4);
    }
    context.restore();
    const frac = Math.max(0, wall.health / WALL.health);
    if (frac < 1) {
      context.fillStyle = PALETTE.barBack;
      context.fillRect(wall.x - 22, wall.y - 26, 44, 5);
      context.fillStyle = PALETTE.accent;
      context.fillRect(wall.x - 22, wall.y - 26, 44 * frac, 5);
    }
  }

  function drawRabbit(rabbit) {
    if (rabbit.dead || !onScreen(rabbit.x, rabbit.y, 60)) return;
    const hopY = Math.abs(Math.sin(rabbit.hop)) * -5;
    const x = rabbit.x;
    const y = rabbit.y + hopY;
    context.fillStyle = 'rgba(0,0,0,0.15)';
    context.beginPath();
    context.ellipse(x, rabbit.y + 8, 13, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.rabbit;
    context.beginPath();
    context.ellipse(x, y, 13, 9, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(x + 11, y - 4, 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.rabbitEar;
    context.beginPath();
    context.ellipse(x + 10, y - 13, 3, 8, -0.3, 0, Math.PI * 2);
    context.ellipse(x + 15, y - 12, 3, 8, 0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#22252b';
    context.beginPath();
    context.arc(x + 13, y - 5, 1.8, 0, Math.PI * 2);
    context.fill();
  }

  function drawWolf(wolf) {
    if (!onScreen(wolf.x, wolf.y, 80)) return;
    const bob = Math.sin(wolf.runPhase) * 2;
    context.save();
    context.translate(wolf.x, wolf.y + bob * 0.4);
    context.rotate(wolf.dir);
    context.fillStyle = 'rgba(0,0,0,0.2)';
    context.beginPath();
    context.ellipse(2, 10 - bob * 0.4, 24, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(-20, 0);
    context.quadraticCurveTo(-32, -6 + bob, -34, 2 + bob);
    context.quadraticCurveTo(-26, 4, -20, 3);
    context.fill();
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.ellipse(0, 0, 23, 11, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(16, -7);
    context.lineTo(30, -2);
    context.lineTo(30, 3);
    context.lineTo(16, 7);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(17, -8);
    context.lineTo(21, -16);
    context.lineTo(25, -8);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wolfEye;
    context.beginPath();
    context.arc(23, -3, 2.4, 0, Math.PI * 2);
    context.arc(23, 3, 2.4, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.wolfDark;
    context.lineWidth = 4;
    for (const lx of [-13, 12]) {
      const swing = Math.sin(wolf.runPhase + (lx > 0 ? Math.PI : 0)) * 5;
      context.beginPath();
      context.moveTo(lx, 7);
      context.lineTo(lx + swing, 15);
      context.stroke();
    }
    context.restore();
    const frac = Math.max(0, wolf.health / 6);
    if (frac < 1) {
      context.fillStyle = PALETTE.barBack;
      context.fillRect(wolf.x - 20, wolf.y - 26, 40, 5);
      context.fillStyle = PALETTE.health;
      context.fillRect(wolf.x - 20, wolf.y - 26, 40 * frac, 5);
    }
  }

  function drawPlayer(state) {
    const player = state.player;
    const x = player.x;
    const y = player.y;
    context.fillStyle = 'rgba(0,0,0,0.2)';
    context.beginPath();
    context.ellipse(x, y + 15, 16, 5, 0, 0, Math.PI * 2);
    context.fill();
    if (player.swingTime > 0) {
      context.strokeStyle = 'rgba(255,255,255,0.55)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(x, y, PLAYER.attackRange - 6, player.facing - 0.9, player.facing + 0.9);
      context.stroke();
    }
    const hurt = player.hurtTime > 0;
    context.fillStyle = hurt ? '#ff8a7a' : PALETTE.playerCloak;
    context.beginPath();
    context.moveTo(x, y - 16);
    context.quadraticCurveTo(x + 15, y - 2, x + 12, y + 15);
    context.lineTo(x - 12, y + 15);
    context.quadraticCurveTo(x - 15, y - 2, x, y - 16);
    context.fill();
    context.fillStyle = PALETTE.skin;
    context.beginPath();
    context.arc(x, y - 10, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerHood;
    context.beginPath();
    context.arc(x, y - 12, 10, Math.PI * 0.95, Math.PI * 2.05);
    context.quadraticCurveTo(x, y - 20, x - 10, y - 12);
    context.fill();
    const fx = Math.cos(player.facing);
    const fy = Math.sin(player.facing);
    context.fillStyle = '#22252b';
    context.beginPath();
    context.arc(x + fx * 4 - 3, y - 9 + fy * 2, 1.6, 0, Math.PI * 2);
    context.arc(x + fx * 4 + 3, y - 9 + fy * 2, 1.6, 0, Math.PI * 2);
    context.fill();
    if (player.hasSpear) {
      context.strokeStyle = PALETTE.trunk;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + fx * 8, y + fy * 8);
      context.lineTo(x + fx * 34, y + fy * 34);
      context.stroke();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(x + fx * 34 - fy * 5, y + fy * 34 + fx * 5);
      context.lineTo(x + fx * 46, y + fy * 46);
      context.lineTo(x + fx * 34 + fy * 5, y + fy * 34 - fx * 5);
      context.closePath();
      context.fill();
    }
    if (player.torchTime > 0) {
      const tx = x - fx * 10 - fy * 10;
      const ty = y - fy * 10 + fx * 10;
      context.strokeStyle = PALETTE.trunk;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(tx, ty + 10);
      context.lineTo(tx, ty - 6);
      context.stroke();
      const flicker = 1 + Math.sin(state.elapsed * 13) * 0.15;
      context.fillStyle = PALETTE.fire;
      context.beginPath();
      context.moveTo(tx, ty - 20 * flicker);
      context.quadraticCurveTo(tx + 7, ty - 8, tx, ty - 4);
      context.quadraticCurveTo(tx - 7, ty - 8, tx, ty - 20 * flicker);
      context.fill();
      context.fillStyle = PALETTE.fireCore;
      context.beginPath();
      context.arc(tx, ty - 9, 4, 0, Math.PI * 2);
      context.fill();
    }
    if (state.cookProgress > 0) {
      const frac = state.cookProgress / CAMPFIRE.cookSeconds;
      context.fillStyle = PALETTE.barBack;
      context.fillRect(x - 24, y - 34, 48, 7);
      context.fillStyle = PALETTE.fire;
      context.fillRect(x - 24, y - 34, 48 * frac, 7);
      text('cooking', x, y - 38, 12, PALETTE.accent, 'center');
    }
  }

  function drawDarkness(state) {
    const alpha = state.time.darkness;
    if (alpha <= 0.01) return;
    darkness.setTransform(1, 0, 0, 1, 0, 0);
    darkness.clearRect(0, 0, VIEW.width, VIEW.height);
    darkness.fillStyle = `rgba(${PALETTE.night}, ${alpha})`;
    darkness.fillRect(0, 0, VIEW.width, VIEW.height);
    darkness.globalCompositeOperation = 'destination-out';
    const punch = (wx, wy, radius, strength) => {
      const sx = wx - camera.x;
      const sy = wy - camera.y;
      if (sx < -radius || sx > VIEW.width + radius || sy < -radius || sy > VIEW.height + radius) return;
      const grad = darkness.createRadialGradient(sx, sy, radius * 0.25, sx, sy, radius);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      darkness.fillStyle = grad;
      darkness.beginPath();
      darkness.arc(sx, sy, radius, 0, Math.PI * 2);
      darkness.fill();
    };
    const player = state.player;
    punch(player.x, player.y, player.torchTime > 0 ? PLAYER.torchLightRadius : PLAYER.lightRadius, 0.92);
    for (const fire of state.campfires) punch(fire.x, fire.y, CAMPFIRE.lightRadius, 0.95);
    darkness.globalCompositeOperation = 'source-over';
    context.drawImage(darknessCanvas, camera.x, camera.y);
  }

  function drawRain(state) {
    if (!state.weather.rain) return;
    context.strokeStyle = 'rgba(180, 210, 235, 0.45)';
    context.lineWidth = 2;
    const t = state.elapsed * 620;
    context.beginPath();
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 173 + t * 0.35) % (VIEW.width + 40)) - 20;
      const y = ((i * 291 + t) % (VIEW.height + 30)) - 15;
      context.moveTo(camera.x + x, camera.y + y);
      context.lineTo(camera.x + x - 4, camera.y + y + 14);
    }
    context.stroke();
  }

  function drawBar(label, value, max, color, row) {
    const y = BAR.y + row * (BAR.height + BAR.gap);
    context.fillStyle = PALETTE.barBack;
    roundRect(BAR.x, y, BAR.width, BAR.height, 6);
    context.fill();
    const frac = Math.max(0, Math.min(1, value / max));
    context.fillStyle = color;
    if (frac > 0) {
      roundRect(BAR.x + 3, y + 3, (BAR.width - 6) * frac, BAR.height - 6, 4);
      context.fill();
    }
    context.textBaseline = 'middle';
    text(`${label} ${Math.ceil(value)}`, BAR.x + 10, y + BAR.height / 2 + 1, 14, PALETTE.text, 'left');
    context.textBaseline = 'alphabetic';
  }

  function drawItemIcon(item, cx, cy) {
    if (item === 'wood') {
      context.fillStyle = PALETTE.trunk;
      context.fillRect(cx - 12, cy - 4, 24, 8);
      context.fillStyle = '#a07a4a';
      context.beginPath();
      context.arc(cx + 12, cy, 4, 0, Math.PI * 2);
      context.fill();
    } else if (item === 'stone') {
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(cx - 11, cy + 7);
      context.lineTo(cx - 6, cy - 7);
      context.lineTo(cx + 5, cy - 9);
      context.lineTo(cx + 11, cy + 7);
      context.closePath();
      context.fill();
    } else if (item === 'berry') {
      context.fillStyle = PALETTE.berry;
      for (const [dx, dy] of [[-6, 2], [5, -3], [0, 7]]) {
        context.beginPath();
        context.arc(cx + dx, cy + dy, 5, 0, Math.PI * 2);
        context.fill();
      }
    } else if (item === 'fiber') {
      context.strokeStyle = PALETTE.fiber;
      context.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(cx + i * 6, cy + 9);
        context.quadraticCurveTo(cx + i * 8, cy, cx + i * 10, cy - 10);
        context.stroke();
      }
    } else if (item === 'rawMeat') {
      context.fillStyle = '#d96a5a';
      context.beginPath();
      context.ellipse(cx - 3, cy, 11, 7, -0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#f2e3c9';
      context.fillRect(cx + 6, cy - 2, 8, 4);
    } else {
      context.fillStyle = '#a8542a';
      context.beginPath();
      context.ellipse(cx - 3, cy, 11, 7, -0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#f2e3c9';
      context.fillRect(cx + 6, cy - 2, 8, 4);
    }
  }

  function drawMinimap(state) {
    const w = 168;
    const h = 126;
    const x = VIEW.width - w - 22;
    const y = 64;
    context.fillStyle = 'rgba(10, 20, 12, 0.78)';
    roundRect(x, y, w, h, 8);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 8);
    context.stroke();
    const sx = w / WORLD.width;
    const sy = h / WORLD.height;
    context.fillStyle = PALETTE.pond;
    context.beginPath();
    context.ellipse(x + state.decor.pond.x * sx, y + state.decor.pond.y * sy, state.decor.pond.rx * sx, state.decor.pond.ry * sy, 0, 0, Math.PI * 2);
    context.fill();
    for (const fire of state.campfires) {
      context.fillStyle = PALETTE.fire;
      context.beginPath();
      context.arc(x + fire.x * sx, y + fire.y * sy, 4, 0, Math.PI * 2);
      context.fill();
    }
    for (const wolf of state.wolves) {
      context.fillStyle = PALETTE.wolfEye;
      context.beginPath();
      context.arc(x + wolf.x * sx, y + wolf.y * sy, 3.5, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(x + state.player.x * sx, y + state.player.y * sy, 4, 0, Math.PI * 2);
    context.fill();
    text('MAP', x + 8, y + 16, 11, PALETTE.muted, 'left');
  }

  function drawHud(state, best) {
    const player = state.player;
    drawBar('HEALTH', player.health, PLAYER.maxHealth, PALETTE.health, 0);
    drawBar('HUNGER', player.hunger, PLAYER.maxHunger, PALETTE.hunger, 1);
    drawBar('WARMTH', player.warmth, PLAYER.maxWarmth, PALETTE.warmth, 2);
    // Day clock: sun/moon disc on a track, plus the phase word.
    const cx = VIEW.width / 2;
    context.fillStyle = PALETTE.barBack;
    roundRect(cx - 150, 14, 300, 52, 10);
    context.fill();
    text(dayLabel(state.time.day), cx, 40, 24, PALETTE.text, 'center');
    const phase = state.time.phase;
    const phaseText = phase === 'night' ? 'NIGHT — wolves hunt' : phase === 'dusk' ? 'DUSK — get to fire' : phase === 'dawn' ? 'DAWN — safe again' : 'DAY — gather & build';
    text(phaseText, cx, 60, 13, phase === 'night' ? '#ff9a8a' : PALETTE.muted, 'center');
    const trackX = cx - 120;
    const trackW = 240;
    context.fillStyle = 'rgba(255,255,255,0.14)';
    context.fillRect(trackX, 70, trackW, 5);
    context.fillStyle = PALETTE.accent;
    context.fillRect(trackX, 70, trackW * state.time.t, 5);
    const discX = trackX + trackW * state.time.t;
    if (phase === 'night' || phase === 'dusk') {
      context.fillStyle = '#e8ecf5';
      context.beginPath();
      context.arc(discX, 40, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.barBack;
      context.beginPath();
      context.arc(discX + 4, 37, 7, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = PALETTE.accent;
      context.beginPath();
      context.arc(discX, 40, 8, 0, Math.PI * 2);
      context.fill();
    }
    if (state.weather.rain) text('RAIN', cx + 128, 40, 13, '#9fd0e8', 'left');
    text(scoreLabel(state.score), VIEW.width - 22, 34, 22, PALETTE.text, 'right');
    text(bestLabel(best), VIEW.width - 22, 56, 15, PALETTE.muted, 'right');
    drawMinimap(state);
    // Inventory slots, bottom-left.
    ITEM_LABELS.forEach(([item, label], i) => {
      const x = INV.x + i * (INV.slot + INV.gap);
      const y = INV.y;
      context.fillStyle = PALETTE.barBack;
      roundRect(x, y, INV.slot, INV.slot, 8);
      context.fill();
      context.strokeStyle = 'rgba(127,176,105,0.6)';
      context.lineWidth = 1.5;
      roundRect(x, y, INV.slot, INV.slot, 8);
      context.stroke();
      drawItemIcon(item, x + INV.slot / 2, y + 24);
      text(`${label} ${state.inventory[item]}`, x + INV.slot / 2, y + 54, 12, PALETTE.text, 'center');
    });
    // Craft bar, bottom-right: key, name, cost; dimmed when unaffordable.
    RECIPES.forEach((recipe, i) => {
      const x = VIEW.width - 22 - (RECIPES.length - i) * (CRAFT.width + CRAFT.gap) + CRAFT.gap;
      const y = CRAFT.y;
      let afford = true;
      for (const [item, cost] of Object.entries(recipe.cost)) if (state.inventory[item] < cost) afford = false;
      const owned = recipe.id === 'spear' && player.hasSpear;
      context.fillStyle = afford && !owned ? 'rgba(38, 62, 34, 0.92)' : 'rgba(14, 22, 14, 0.78)';
      roundRect(x, y, CRAFT.width, CRAFT.height, 8);
      context.fill();
      context.strokeStyle = afford && !owned ? PALETTE.accent : 'rgba(127,176,105,0.45)';
      context.lineWidth = 1.5;
      roundRect(x, y, CRAFT.width, CRAFT.height, 8);
      context.stroke();
      text(`[${recipe.key}] ${recipe.name}`, x + CRAFT.width / 2, y + 22, 15, owned ? PALETTE.muted : PALETTE.text, 'center');
      const costText = Object.entries(recipe.cost).map(([item, cost]) => `${cost} ${item}`).join(' + ');
      text(owned ? 'crafted' : costText, x + CRAFT.width / 2, y + 42, 12, afford ? PALETTE.accent : '#8a9683', 'center');
      text(recipe.hint, x + CRAFT.width / 2, y + 60, 11, PALETTE.muted, 'center');
      if (recipe.id === 'torch' && player.torchTime > 0) {
        text(`${Math.ceil(player.torchTime)}s`, x + CRAFT.width - 8, y + 16, 12, PALETTE.fire, 'right');
      }
    });
    text('WASD move · E/click gather & fight · Q eat · 1-5 craft · Shift sprint · P pause', VIEW.width / 2, VIEW.height - 10, 13, 'rgba(242,245,233,0.75)', 'center');
    if (state.banner.time > 0) {
      const alpha = Math.min(1, state.banner.time);
      context.globalAlpha = alpha;
      text(state.banner.text, VIEW.width / 2, 118, 30, PALETTE.accent, 'center');
      context.globalAlpha = 1;
    }
    if (player.hurtTime > 0 && !state.dead) {
      context.fillStyle = `rgba(200, 40, 30, ${0.22 * (player.hurtTime / 0.35)})`;
      context.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = 120 + lines.length * PANEL.line + 64;
    const x = (VIEW.width - PANEL.width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    text(title, VIEW.width / 2, y + 72, 52, PALETTE.text, 'center');
    lines.forEach((line, i) => {
      text(line, VIEW.width / 2, y + 120 + i * PANEL.line, 20, PALETTE.muted, 'center');
    });
    text(prompt, VIEW.width / 2, y + height - 30, 22, PALETTE.accent, 'center');
  }

  const TITLE_LINES = [
    'Gather wood, stone, berries and fiber by day.',
    'Craft a campfire, barricades and a spear before dark.',
    'Eat, stay warm — and survive the wolves at night.',
    '',
  ];

  /** Paint one frame: the island, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    updateCamera(state);
    context.save();
    context.translate(-camera.x, -camera.y);
    drawGround(state);
    for (const node of state.nodes) drawNode(node);
    for (const fire of state.campfires) drawCampfire(fire, state.elapsed);
    for (const wall of state.walls) drawWall(wall);
    for (const rabbit of state.rabbits) drawRabbit(rabbit);
    for (const wolf of state.wolves) drawWolf(wolf);
    drawPlayer(state);
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, 1 - p.time / p.life);
      context.fillStyle = p.color;
      context.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    context.globalAlpha = 1;
    drawDarkness(state);
    if (state.time.darkness > 0.3) {
      // Wolf eyes catch what little light there is: the threat reads before the body does.
      context.fillStyle = PALETTE.wolfEye;
      for (const wolf of state.wolves) {
        const hx = wolf.x + Math.cos(wolf.dir) * 23;
        const hy = wolf.y + Math.sin(wolf.dir) * 23;
        const px = -Math.sin(wolf.dir) * 3;
        const py = Math.cos(wolf.dir) * 3;
        context.beginPath();
        context.arc(hx + px, hy + py, 2.6, 0, Math.PI * 2);
        context.arc(hx - px, hy - py, 2.6, 0, Math.PI * 2);
        context.fill();
      }
    }
    drawRain(state);
    for (const f of state.floaters) {
      context.globalAlpha = Math.max(0, 1 - f.time / 1.4);
      text(f.text, f.x, f.y, 17, f.color, 'center');
    }
    context.globalAlpha = 1;
    context.restore();
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('EMBERWILD', TITLE_LINES, 'Press Space or click to survive');
      text('Survive the Long Night', VIEW.width / 2, (VIEW.height - (120 + 4 * PANEL.line + 64)) / 2 + 96, 20, PALETTE.accent, 'center');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The wilds wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        CAUSE_TEXT[state.cause] ?? 'The wilds claim you.',
        `Survived to Day ${state.time.day} · Gathered ${state.stats.gathered} · Built ${state.stats.built}`,
        `Wolves slain ${state.stats.kills} · Rabbits hunted ${state.stats.hunts} · Meals eaten ${state.stats.eaten}`,
        `${scoreLabel(state.score)} · ${bestLabel(best)}`,
      ];
      drawPanel('Game Over', lines, 'Press Space or click to try again');
    }
  }

  /** Convert a mouse client position to world coordinates (for aiming). */
  function worldFromScreen(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    const px = clientX * ratio;
    const py = clientY * ratio;
    return {
      x: camera.x + (px - view.x) / view.scale,
      y: camera.y + (py - view.y) / view.scale,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, worldFromScreen };
}

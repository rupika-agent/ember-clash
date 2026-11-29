// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Everything on
// screen — dusk sky, mountains, paper lanterns, torches, the fox and the heron,
// sparks and damage numbers — is drawn with canvas shapes; there are no image
// or audio files.
import { FIELD, FONT, FONT_DISPLAY, MAX_HEALTH, MAX_METER, PALETTE, SPECIAL_COST } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function mulberry(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dispHp = [MAX_HEALTH, MAX_HEALTH];
  const fonts = new Map();

  // Fixed decoration, laid out once from a seeded random so it never moves.
  const deco = (() => {
    const rand = mulberry(20261129);
    const stars = [];
    for (let i = 0; i < 46; i += 1) {
      stars.push({ x: rand() * FIELD.width, y: rand() * 190, r: 0.6 + rand() * 1.4, tw: rand() * Math.PI * 2 });
    }
    const far = [];
    let x = -40;
    while (x < FIELD.width + 80) {
      const w = 160 + rand() * 220;
      far.push({ x, w, h: 150 + rand() * 130 });
      x += w * 0.75;
    }
    const near = [];
    x = -60;
    while (x < FIELD.width + 80) {
      const w = 200 + rand() * 260;
      near.push({ x, w, h: 80 + rand() * 90 });
      x += w * 0.7;
    }
    const lanterns = [];
    for (let i = 0; i < 9; i += 1) {
      lanterns.push({ x: 90 + i * 140 + rand() * 30, drop: 46 + rand() * 66, red: rand() < 0.6, phase: rand() * Math.PI * 2 });
    }
    return { stars, far, near, lanterns };
  })();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, bold) {
    const key = `${bold ? 'b' : ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'left', bold = false) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function bigText(value, x, y, size, color, outline = '#1a0f1e') {
    context.font = `bold ${size}px ${FONT_DISPLAY}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = Math.max(3, size / 12);
    context.strokeStyle = outline;
    context.strokeText(value, x, y);
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  function limb(x1, y1, x2, y2, w, color) {
    context.strokeStyle = color;
    context.lineWidth = w;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  // ---- scenery ----

  function drawSky(t) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);
    // Stars fading in at the top.
    for (const s of deco.stars) {
      context.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.4 + s.tw);
      context.fillStyle = '#fff3d0';
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // Low sun with a halo.
    const sunX = 640;
    const sunY = 470;
    const halo = context.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
    halo.addColorStop(0, 'rgba(255, 201, 90, 0.55)');
    halo.addColorStop(1, 'rgba(255, 201, 90, 0)');
    context.fillStyle = halo;
    context.fillRect(sunX - 200, sunY - 200, 400, 400);
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(sunX, sunY, 46, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(sunX, sunY, 58, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(sunX, sunY, 46, 0, Math.PI * 2);
    context.fill();
  }

  function ridge(points, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(-10, FIELD.groundY);
    for (const p of points) {
      context.lineTo(p.x, FIELD.groundY - p.h);
      context.lineTo(p.x + p.w / 2, FIELD.groundY - p.h - 26);
      context.lineTo(p.x + p.w, FIELD.groundY - p.h * 0.4);
    }
    context.lineTo(FIELD.width + 10, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  function drawLanterns(t) {
    // Two sagging strings across the arena.
    for (const [y0, sag] of [[66, 44], [118, 58]]) {
      context.strokeStyle = '#241420';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, y0);
      context.quadraticCurveTo(FIELD.width / 2, y0 + sag, FIELD.width, y0);
      context.stroke();
    }
    for (const l of deco.lanterns) {
      const sway = Math.sin(t * 0.9 + l.phase) * 3;
      const flick = 0.85 + 0.15 * Math.sin(t * 5 + l.phase * 3);
      const y = 66 + 44 * (1 - Math.pow((l.x - 640) / 640, 2)) + l.drop * 0.4 + 26;
      const glow = context.createRadialGradient(l.x + sway, y, 4, l.x + sway, y, 52);
      glow.addColorStop(0, `rgba(255, 207, 110, ${0.5 * flick})`);
      glow.addColorStop(1, 'rgba(255, 207, 110, 0)');
      context.fillStyle = glow;
      context.fillRect(l.x + sway - 56, y - 56, 112, 112);
      context.strokeStyle = '#241420';
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(l.x, 66 + 44 * (1 - Math.pow((l.x - 640) / 640, 2)));
      context.lineTo(l.x + sway, y - 16);
      context.stroke();
      context.fillStyle = l.red ? PALETTE.lanternRed : PALETTE.lanternGold;
      context.beginPath();
      context.ellipse(l.x + sway, y, 15, 19, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255, 240, 200, 0.85)';
      context.beginPath();
      context.ellipse(l.x + sway - 4, y - 3, 5, 8, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#7a1d12';
      context.fillRect(l.x + sway - 6, y - 23, 12, 5);
      context.fillRect(l.x + sway - 6, y + 18, 12, 5);
    }
  }

  function drawTorch(x, t) {
    context.fillStyle = '#4a2c17';
    context.fillRect(x - 5, FIELD.groundY - 150, 10, 150);
    context.fillStyle = '#6b4630';
    context.fillRect(x - 12, FIELD.groundY - 158, 24, 12);
    const fl = 1 + 0.18 * Math.sin(t * 9 + x) + 0.1 * Math.sin(t * 23 + x * 2);
    context.fillStyle = PALETTE.torchFlame;
    context.beginPath();
    context.moveTo(x, FIELD.groundY - 158 - 42 * fl);
    context.quadraticCurveTo(x + 15, FIELD.groundY - 178, x, FIELD.groundY - 158);
    context.quadraticCurveTo(x - 15, FIELD.groundY - 178, x, FIELD.groundY - 158 - 42 * fl);
    context.fill();
    context.fillStyle = PALETTE.torchFlameCore;
    context.beginPath();
    context.moveTo(x, FIELD.groundY - 158 - 24 * fl);
    context.quadraticCurveTo(x + 8, FIELD.groundY - 170, x, FIELD.groundY - 158);
    context.quadraticCurveTo(x - 8, FIELD.groundY - 170, x, FIELD.groundY - 158 - 24 * fl);
    context.fill();
    const glow = context.createRadialGradient(x, FIELD.groundY - 180, 4, x, FIELD.groundY - 180, 90);
    glow.addColorStop(0, 'rgba(255, 154, 42, 0.35)');
    glow.addColorStop(1, 'rgba(255, 154, 42, 0)');
    context.fillStyle = glow;
    context.fillRect(x - 95, FIELD.groundY - 275, 190, 190);
  }

  function drawFloor() {
    context.fillStyle = PALETTE.floorTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 14);
    context.fillStyle = PALETTE.floor;
    context.fillRect(0, FIELD.groundY + 14, FIELD.width, FIELD.height - FIELD.groundY - 14);
    context.strokeStyle = PALETTE.floorLine;
    context.lineWidth = 2;
    for (let x = 40; x < FIELD.width; x += 110) {
      context.beginPath();
      context.moveTo(x, FIELD.groundY + 14);
      context.lineTo(x - 24, FIELD.height);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(0, FIELD.groundY + 52);
    context.lineTo(FIELD.width, FIELD.groundY + 52);
    context.stroke();
  }

  // ---- fighters ----

  function poseOf(f, t) {
    // Returns {crouch, lean, armExt, legExt, guard, air, bob} in fighter-local space.
    const p = { crouch: 0, lean: 0, armExt: 0, legExt: 0, guard: false, air: f.y > 0, bob: 0 };
    const s = f.state;
    if (s === 'idle' || s === 'intro') p.bob = Math.sin(t * 2.2 + f.id * 2) * 2;
    else if (s === 'walk') { p.bob = Math.abs(Math.sin(f.walkPhase)) * 3; p.lean = 0.1; }
    else if (s === 'jump') { p.lean = 0.14; }
    else if (s === 'dash') { p.lean = 0.32; p.crouch = 0.12; }
    else if (s === 'block') { p.crouch = 0.3; p.guard = true; p.lean = -0.06; }
    else if (s === 'jab' || s === 'kick' || s === 'special') {
      const m = f.move;
      const u = m ? Math.min(1, Math.max(0, (f.stateT - m.startup) / Math.max(0.01, m.active))) : 0;
      const windup = m ? Math.min(1, f.stateT / Math.max(0.01, m.startup)) : 0;
      if (s === 'jab') { p.armExt = u > 0 ? 1 : windup * 0.4; p.lean = 0.22; }
      else if (s === 'kick') { p.legExt = u > 0 ? 1 : windup * 0.3; p.lean = -0.14; }
      else { p.armExt = 0.85; p.lean = 0.18; }
    } else if (s === 'hit') { p.lean = -0.32; p.crouch = 0.1; }
    else if (s === 'blockstun') { p.lean = -0.16; p.guard = true; }
    else if (s === 'win') { p.bob = Math.abs(Math.sin(t * 5)) * 6; p.armExt = 1; }
    return p;
  }

  function drawShadow(f) {
    const feetY = FIELD.groundY - f.y;
    const squash = f.state === 'ko' ? 1.9 : 1;
    const spread = 1 - Math.min(0.5, f.y / 300);
    context.fillStyle = 'rgba(10, 4, 8, 0.4)';
    context.beginPath();
    context.ellipse(f.x, FIELD.groundY + 8, 58 * squash * spread, 9 * spread, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawFox(f, p, t) {
    const c = f.color;
    const dark = f.dark;
    const light = f.light;
    const crouch = p.crouch * 16;
    const hipY = -64 + crouch;
    const shoulderY = -106 + crouch;
    const headY = -138 + crouch + p.bob * 0.4;
    const lean = p.lean * 26;
    // Tail: big and bushy, behind, flame-tipped.
    const wag = Math.sin(t * 3 + f.id) * 4;
    context.fillStyle = c;
    context.beginPath();
    context.moveTo(-12, hipY - 6);
    context.quadraticCurveTo(-52, hipY - 34 + wag, -58, hipY - 66 + wag);
    context.quadraticCurveTo(-40, hipY - 74 + wag, -30, hipY - 40);
    context.closePath();
    context.fill();
    context.fillStyle = light;
    context.beginPath();
    context.ellipse(-48, hipY - 58 + wag, 9, 12, -0.5, 0, Math.PI * 2);
    context.fill();
    const flame = 0.7 + 0.3 * Math.sin(t * 7 + f.id * 3);
    context.fillStyle = `rgba(255, 207, 61, ${0.55 + 0.35 * flame})`;
    context.beginPath();
    context.ellipse(-54, hipY - 68 + wag, 6, 8 * flame, -0.5, 0, Math.PI * 2);
    context.fill();
    // Legs.
    const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
    if (p.legExt > 0) {
      limb(-4, hipY, -4 + p.legExt * 96, -34, 11, dark); // extended kick leg
      limb(-4, hipY, -4, 0, 11, dark);
    } else if (p.air) {
      limb(-6, hipY, -16, -22, 11, dark);
      limb(6, hipY, 16, -30, 11, dark);
    } else {
      limb(-8, hipY, -12 + legSwing, 0, 11, dark);
      limb(8, hipY, 12 - legSwing, 0, 11, dark);
    }
    // Body.
    context.fillStyle = c;
    context.beginPath();
    context.ellipse(lean * 0.5, shoulderY + 22, 27, 34, lean * 0.06, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = light;
    context.beginPath();
    context.ellipse(lean * 0.5 + 8, shoulderY + 30, 15, 22, 0.2, 0, Math.PI * 2);
    context.fill();
    // Head.
    const hx = 12 + lean;
    context.fillStyle = c;
    context.beginPath();
    context.ellipse(hx, headY, 21, 18, 0, 0, Math.PI * 2);
    context.fill();
    // Ears.
    context.fillStyle = c;
    context.beginPath();
    context.moveTo(hx - 12, headY - 12);
    context.lineTo(hx - 16, headY - 34);
    context.lineTo(hx - 2, headY - 18);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(hx + 8, headY - 14);
    context.lineTo(hx + 12, headY - 36);
    context.lineTo(hx + 18, headY - 14);
    context.closePath();
    context.fill();
    context.fillStyle = light;
    context.beginPath();
    context.moveTo(hx - 12, headY - 14);
    context.lineTo(hx - 14, headY - 28);
    context.lineTo(hx - 5, headY - 17);
    context.closePath();
    context.fill();
    // Snout, nose, eye.
    context.fillStyle = light;
    context.beginPath();
    context.moveTo(hx + 12, headY - 4);
    context.lineTo(hx + 34, headY + 2);
    context.lineTo(hx + 12, headY + 8);
    context.closePath();
    context.fill();
    context.fillStyle = '#241420';
    context.beginPath();
    context.arc(hx + 32, headY + 1, 3.4, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(hx + 8, headY - 6, 3, 0, Math.PI * 2);
    context.fill();
    // Arms.
    const sx = 6 + lean;
    const sy = shoulderY + 4;
    if (p.guard) {
      limb(sx, sy, sx + 16, sy - 26, 9, c);
      limb(sx - 4, sy + 6, sx + 12, sy - 14, 9, dark);
    } else if (p.armExt > 0) {
      const reach = p.armExt * 74;
      limb(sx, sy, sx + reach, sy - 2 + p.bob * 0.3, 10, c); // jabbing arm
      context.fillStyle = light;
      context.beginPath();
      context.arc(sx + reach + 4, sy - 2, 8, 0, Math.PI * 2);
      context.fill();
      limb(sx - 6, sy + 8, sx - 14, sy + 26, 9, dark);
    } else if (f.state === 'win') {
      limb(sx, sy, sx + 18, sy - 46, 10, c); // raised arm
      limb(sx - 4, sy + 6, sx - 12, sy + 24, 9, dark);
    } else {
      limb(sx, sy, sx + 10, sy + 24, 9, c);
      limb(sx - 6, sy + 6, sx - 12, sy + 26, 9, dark);
    }
  }

  function drawHeron(f, p, t) {
    const c = f.color;
    const dark = f.dark;
    const light = f.light;
    const crouch = p.crouch * 14;
    const hipY = -72 + crouch;
    const shoulderY = -104 + crouch;
    const lean = p.lean * 26;
    // Long thin legs.
    const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 12 : 0;
    if (p.legExt > 0) {
      limb(-2, hipY, -2 + p.legExt * 100, -26, 7, dark); // extended kick leg
      limb(4, hipY, 8, 0, 7, dark);
    } else if (p.air) {
      limb(-4, hipY, -14, -26, 7, dark);
      limb(6, hipY, 14, -34, 7, dark);
    } else {
      limb(-6, hipY, -10 + legSwing, 0, 7, dark);
      limb(6, hipY, 10 - legSwing, 0, 7, dark);
    }
    // Body.
    context.fillStyle = c;
    context.beginPath();
    context.ellipse(lean * 0.5, shoulderY + 16, 30, 26, lean * 0.05, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = light;
    context.beginPath();
    context.ellipse(lean * 0.5 + 6, shoulderY + 24, 18, 14, 0.2, 0, Math.PI * 2);
    context.fill();
    // Wing on the body side.
    context.fillStyle = dark;
    context.beginPath();
    context.ellipse(lean * 0.5 - 8, shoulderY + 14, 18, 15, -0.4, 0, Math.PI * 2);
    context.fill();
    // Long neck: an S-curve up to the head.
    const neckTopX = 22 + lean;
    const neckTopY = -152 + crouch + p.bob * 0.4;
    context.strokeStyle = c;
    context.lineWidth = 13;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(10 + lean, shoulderY - 6);
    context.quadraticCurveTo(30 + lean, -128 + crouch, neckTopX, neckTopY);
    context.stroke();
    // Head, crest, beak.
    context.fillStyle = c;
    context.beginPath();
    context.arc(neckTopX, neckTopY, 12, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = dark;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(neckTopX - 8, neckTopY - 6);
    context.lineTo(neckTopX - 26, neckTopY - 18);
    context.moveTo(neckTopX - 6, neckTopY - 9);
    context.lineTo(neckTopX - 22, neckTopY - 26);
    context.stroke();
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.moveTo(neckTopX + 8, neckTopY - 3);
    context.lineTo(neckTopX + 40, neckTopY + 1);
    context.lineTo(neckTopX + 8, neckTopY + 5);
    context.closePath();
    context.fill();
    context.fillStyle = '#241420';
    context.beginPath();
    context.arc(neckTopX + 4, neckTopY - 4, 2.8, 0, Math.PI * 2);
    context.fill();
    // Wing-arm.
    const sx = 8 + lean;
    const sy = shoulderY + 2;
    if (p.guard) {
      limb(sx, sy, sx + 14, sy - 24, 8, c);
      limb(sx - 4, sy + 6, sx + 10, sy - 12, 8, dark);
    } else if (p.armExt > 0) {
      const reach = p.armExt * 70;
      context.fillStyle = c;
      context.beginPath();
      context.moveTo(sx, sy - 8);
      context.quadraticCurveTo(sx + reach * 0.7, sy - 22, sx + reach, sy - 6);
      context.quadraticCurveTo(sx + reach * 0.6, sy + 8, sx, sy + 8);
      context.closePath();
      context.fill();
      limb(sx - 6, sy + 8, sx - 14, sy + 24, 8, dark);
    } else if (f.state === 'win') {
      context.fillStyle = c;
      context.beginPath();
      context.moveTo(sx, sy - 6);
      context.quadraticCurveTo(sx + 26, sy - 34, sx + 30, sy - 52);
      context.quadraticCurveTo(sx + 12, sy - 40, sx, sy + 6);
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = c;
      context.beginPath();
      context.moveTo(sx, sy - 8);
      context.quadraticCurveTo(sx + 22, sy + 2, sx + 12, sy + 22);
      context.quadraticCurveTo(sx, sy + 10, sx, sy - 8);
      context.closePath();
      context.fill();
    }
  }

  function drawFighter(f, t) {
    const p = poseOf(f, t);
    drawShadow(f);
    context.save();
    const feetY = FIELD.groundY - f.y;
    context.translate(f.x, feetY);
    if (f.state === 'ko') {
      // Lying on the ground: rotate the whole body flat.
      context.rotate(-Math.PI / 2 * 0.92 * f.facing);
      context.translate(0, -6);
    } else {
      context.scale(f.facing, 1);
      context.translate(0, -p.bob);
    }
    if (f.kind === 'fox') drawFox(f, p, t);
    else drawHeron(f, p, t);
    context.restore();
    // Special-ready glow around a fighter who can throw a projectile.
    if (f.meter >= SPECIAL_COST && f.state !== 'ko' && f.state !== 'win') {
      const glow = context.createRadialGradient(f.x, feetY - 90, 10, f.x, feetY - 90, 95);
      glow.addColorStop(0, f.kind === 'fox' ? 'rgba(255, 122, 42, 0.22)' : 'rgba(46, 196, 182, 0.22)');
      glow.addColorStop(1, 'rgba(255, 122, 42, 0)');
      context.fillStyle = glow;
      context.fillRect(f.x - 100, feetY - 190, 200, 200);
    }
  }

  function drawProjectiles(state, t) {
    for (const proj of state.projectiles) {
      const owner = state.fighters[proj.owner];
      const isFox = owner.kind === 'fox';
      const core = isFox ? PALETTE.pyraFlame : PALETTE.marinaWave;
      const edge = isFox ? PALETTE.pyra : PALETTE.marina;
      // Trail.
      for (let i = 1; i <= 4; i += 1) {
        context.globalAlpha = 0.3 - i * 0.06;
        context.fillStyle = edge;
        context.beginPath();
        context.arc(proj.x - proj.dir * i * 16, proj.y + Math.sin(t * 20 + i) * 2, 14 - i * 2.4, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      const glow = context.createRadialGradient(proj.x, proj.y, 4, proj.x, proj.y, 44);
      glow.addColorStop(0, isFox ? 'rgba(255, 207, 61, 0.7)' : 'rgba(127, 216, 255, 0.7)');
      glow.addColorStop(1, 'rgba(255, 122, 42, 0)');
      context.fillStyle = glow;
      context.fillRect(proj.x - 48, proj.y - 48, 96, 96);
      context.fillStyle = edge;
      context.beginPath();
      context.ellipse(proj.x, proj.y, 27, 17, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = core;
      context.beginPath();
      context.ellipse(proj.x + proj.dir * 4, proj.y, 16, 10, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(proj.x + proj.dir * 8, proj.y - 3, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const e of state.embers) {
      context.globalAlpha = Math.min(0.9, e.life / 2);
      context.fillStyle = e.hue < 0.5 ? '#ffb347' : '#ff7a2a';
      context.beginPath();
      context.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawFloaters(state) {
    for (const f of state.floaters) {
      const u = f.t / f.life;
      const y = f.y - u * 46;
      context.globalAlpha = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
      bigText(f.text, f.x, y, 30 + (1 - u) * 6, f.color);
    }
    context.globalAlpha = 1;
  }

  // ---- HUD ----

  function bar(x, y, w, h, frac, color, flip) {
    context.fillStyle = PALETTE.healthBack;
    context.fillRect(x, y, w, h);
    const fw = Math.max(0, w * frac);
    const grad = context.createLinearGradient(x, y, x + w, y);
    if (flip) {
      grad.addColorStop(0, color);
      grad.addColorStop(1, '#ffe27a');
    } else {
      grad.addColorStop(0, '#ffe27a');
      grad.addColorStop(1, color);
    }
    context.fillStyle = grad;
    if (flip) context.fillRect(x + w - fw, y, fw, h);
    else context.fillRect(x, y, fw, h);
    context.strokeStyle = 'rgba(255, 243, 224, 0.55)';
    context.lineWidth = 2;
    context.strokeRect(x, y, w, h);
  }

  function drawHud(state, screen) {
    const f1 = state.fighters[0];
    const f2 = state.fighters[1];
    // Ghost bars chase the real health down, so a hit reads as a white drain.
    for (let i = 0; i < 2; i += 1) {
      const hp = state.fighters[i].hp;
      if (dispHp[i] > hp) dispHp[i] = Math.max(hp, dispHp[i] - 0.55);
      else dispHp[i] = hp;
    }
    // Health bars.
    bar(40, 26, 500, 26, dispHp[0] / MAX_HEALTH, '#ffffff', false);
    bar(40, 26, 500, 26, f1.hp / MAX_HEALTH, f1.hp < 30 ? PALETTE.healthLow : PALETTE.healthFull, false);
    bar(740, 26, 500, 26, dispHp[1] / MAX_HEALTH, '#ffffff', true);
    bar(740, 26, 500, 26, f2.hp / MAX_HEALTH, f2.hp < 30 ? PALETTE.healthLow : PALETTE.healthFull, true);
    text('PYRA', 40, 20, 20, PALETTE.pyraLight, 'left', true);
    text('MARINA', 1240, 20, 20, PALETTE.marinaLight, 'right', true);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < f1.roundsWon ? '#ffcf3d' : 'rgba(255, 243, 224, 0.25)';
      context.beginPath();
      context.arc(56 + i * 26, 66, 8, 0, Math.PI * 2);
      context.fill();
    }
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < f2.roundsWon ? '#ffcf3d' : 'rgba(255, 243, 224, 0.25)';
      context.beginPath();
      context.arc(1224 - i * 26, 66, 8, 0, Math.PI * 2);
      context.fill();
    }
    // Meter bars.
    bar(40, 60, 300, 10, f1.meter / MAX_METER, PALETTE.meterFlame, false);
    bar(940, 60, 300, 10, f2.meter / MAX_METER, PALETTE.meterWave, true);
    if (f1.meter >= SPECIAL_COST) text('SPECIAL READY — H', 40, 88, 15, PALETTE.pyraFlame, 'left', true);
    if (f2.meter >= SPECIAL_COST) text('SPECIAL READY — /', 1240, 88, 15, PALETTE.marinaWave, 'right', true);
    // Timer.
    context.fillStyle = '#1a0f1e';
    context.beginPath();
    context.arc(640, 42, 32, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(640, 42, 32, 0, Math.PI * 2);
    context.stroke();
    const seconds = Math.max(0, Math.ceil(state.timer));
    text(String(seconds), 640, 55, 34, seconds <= 10 ? '#ff6a4d' : PALETTE.text, 'center', true);
    if (screen === SCREEN_PLAY) {
      text('P pause · M mute · R rematch', 640, 706, 14, 'rgba(255, 243, 224, 0.55)', 'center');
    }
  }

  function drawBanner(state) {
    const phase = state.phase;
    if (phase !== PHASE_INTRO && phase !== PHASE_FIGHT && phase !== PHASE_ROUND_END && phase !== PHASE_MATCH_END) return;
    let label = '';
    let color = PALETTE.text;
    let size = 84;
    if (phase === PHASE_INTRO) {
      if (state.phaseT > 1.35) return;
      label = state.banner;
      color = PALETTE.text;
    } else if (phase === PHASE_FIGHT) {
      if (state.phaseT > 0.7) return;
      label = 'FIGHT!';
      color = PALETTE.sun;
      size = 110;
    } else if (phase === PHASE_ROUND_END) {
      if (state.phaseT > 2.0) return;
      label = state.banner;
      color = state.roundEndReason === 'ko' ? '#ff5a2e' : PALETTE.text;
      size = 110;
    } else if (phase === PHASE_MATCH_END) {
      label = state.banner;
      color = state.matchWinner === 0 ? PALETTE.pyra : PALETTE.marina;
      size = 96;
    }
    const pop = phase === PHASE_FIGHT || phase === PHASE_ROUND_END
      ? Math.min(1, state.phaseT / 0.12)
      : 1;
    const y = phase === PHASE_MATCH_END ? 300 : 290;
    context.save();
    context.translate(640, y);
    context.scale(0.7 + 0.3 * pop, 0.7 + 0.3 * pop);
    bigText(label, 0, 0, size, color);
    context.restore();
    if (state.bannerSub && (phase === PHASE_ROUND_END || phase === PHASE_MATCH_END)) {
      text(state.bannerSub, 640, y + 74, 24, PALETTE.muted, 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, accent, width = 640) {
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent ?? PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    bigText(title, FIELD.width / 2, y + 62, 52, PALETTE.text);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * 32, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 26, 22, PALETTE.lanternGlow, 'center', true);
  }

  function drawTitle(state, t) {
    drawPanel('EMBER CLASH', [
      'Pyra the flame fox  vs  Marina the tide heron',
      'Best of 3 rounds · 60 seconds · first to 2 rounds wins',
      '',
      'P1 — A/D move · W jump · S block · F jab · G kick · H special · Shift dash',
      'P2 — ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special · Shift dash',
      'Block to take chip damage only · jump over projectiles · build meter to throw fire',
    ], 'PRESS ENTER OR CLICK TO START', undefined, 880);
  }

  function drawPaused() {
    context.fillStyle = 'rgba(10, 4, 8, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel('PAUSED', ['The lanterns wait for you.'], 'PRESS P TO RESUME');
  }

  function drawOver(state) {
    context.fillStyle = 'rgba(10, 4, 8, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const winner = state.matchWinner >= 0 ? state.fighters[state.matchWinner] : null;
    drawPanel(
      winner ? `${winner.name} WINS!` : 'DRAW',
      ['Best of 3 · first to 2 rounds', ''],
      'PRESS R FOR A REMATCH · ENTER FOR TITLE',
      winner ? winner.color : undefined,
    );
  }

  /** Paint one frame: scenery, fighters, effects, HUD, then the screen's panel. */
  function draw(state, screen, t) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screenshake: a small random offset that decays with the world's shake.
    const shake = state.shake ?? 0;
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.7 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    drawSky(t);
    ridge(deco.far, PALETTE.mountainFar);
    ridge(deco.near, PALETTE.mountainNear);
    drawLanterns(t);
    drawFloor();
    drawTorch(96, t);
    drawTorch(FIELD.width - 96, t);
    for (const f of state.fighters) drawFighter(f, t);
    drawProjectiles(state, t);
    drawParticles(state);
    drawFloaters(state);
    if (screen !== SCREEN_TITLE) drawHud(state, screen);
    if (screen !== SCREEN_TITLE) drawBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, t);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

// The match: two fighters, projectiles, particles, damage numbers, the timer
// and the best-of-3 round flow. No drawing and no browser in here; step()
// advances one fixed step and returns the sound events the caller should play.
// Phases: intro (round banner) -> fight -> roundEnd -> intro ... -> matchEnd.
import {
  FIELD, MAX_HEALTH, MAX_METER, MOVES, PROJECTILE, ROUND_TIME, ROUNDS_TO_WIN, STEP,
} from './config.js';
import { createFighter, STATE_BLOCK, STATE_HIT, STATE_KO, STATE_WIN } from './fighter.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const SPAWN_LEFT = 380;
const SPAWN_RIGHT = FIELD.width - 380;
const WALL_LEFT = 70;
const WALL_RIGHT = FIELD.width - 70;
const BODY_HALF = 31;

function bodyBox(f) {
  const feetY = FIELD.groundY - f.y;
  return { x: f.x - BODY_HALF, y: feetY - 168, w: BODY_HALF * 2, h: 168 };
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createWorld(random) {
  const p1 = createFighter({
    id: 0, name: 'PYRA', kind: 'fox', facing: 1,
    color: '#ff7a2a', dark: '#c33d12', light: '#ffd9a0', accent: '#ffcf3d',
  });
  const p2 = createFighter({
    id: 1, name: 'MARINA', kind: 'heron', facing: -1,
    color: '#2ec4b6', dark: '#0f6f6a', light: '#b8f2e6', accent: '#7fd8ff',
  });
  const fighters = [p1.fighter, p2.fighter];
  const controllers = [p1, p2];

  const state = {
    fighters,
    projectiles: [],
    particles: [],
    floaters: [],
    embers: [],
    timer: ROUND_TIME,
    round: 1,
    phase: PHASE_INTRO,
    phaseT: 0,
    banner: 'ROUND 1',
    bannerSub: '',
    roundWinner: -1,
    roundEndReason: '',
    matchWinner: -1,
    hitstop: 0,
    shake: 0,
    time: 0,
    events: [],
  };

  function spawnEmber() {
    state.embers.push({
      x: random() * FIELD.width,
      y: FIELD.groundY + random() * 40,
      vy: -(18 + random() * 42),
      vx: (random() - 0.5) * 22,
      size: 1.5 + random() * 2.5,
      life: 4 + random() * 4,
      hue: random(),
    });
  }

  function burst(x, y, color, count, speed, life = 0.45) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.35 + random() * 0.65);
      state.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
        life: life * (0.6 + random() * 0.7), maxLife: life,
        size: 2 + random() * 3.5, color, kind: 'spark',
      });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, t: 0, life: 0.75 });
  }

  function resetPositions() {
    p1.reset(SPAWN_LEFT, 1);
    p2.reset(SPAWN_RIGHT, -1);
    state.projectiles.length = 0;
    state.particles.length = 0;
    state.floaters.length = 0;
    state.timer = ROUND_TIME;
    state.hitstop = 0;
    state.shake = 0;
  }

  function startRound() {
    resetPositions();
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.banner = `ROUND ${state.round}`;
    state.bannerSub = '';
    state.roundWinner = -1;
    state.roundEndReason = '';
    state.events.push('bell');
  }

  function reset() {
    state.round = 1;
    state.matchWinner = -1;
    fighters[0].roundsWon = 0;
    fighters[1].roundsWon = 0;
    startRound();
  }

  function endRound(reason, winner) {
    state.phase = PHASE_ROUND_END;
    state.phaseT = 0;
    state.roundWinner = winner;
    state.roundEndReason = reason;
    if (reason === 'ko') {
      state.banner = 'K.O.!';
      state.bannerSub = winner >= 0 ? `${fighters[winner].name} TAKES THE ROUND` : '';
      state.events.push('ko');
      state.shake = Math.max(state.shake, 16);
      const loser = fighters[1 - winner];
      burst(loser.x, FIELD.groundY - 90, '#ffe27a', 26, 340, 0.7);
    } else if (reason === 'time') {
      state.banner = 'TIME UP';
      state.bannerSub = winner >= 0 ? `${fighters[winner].name} TAKES THE ROUND` : 'DRAW — FIGHT AGAIN';
      state.events.push('bell');
    }
    if (winner >= 0) {
      fighters[winner].roundsWon += 1;
      fighters[winner].state = STATE_WIN;
      fighters[winner].stateT = 0;
    }
  }

  function finishRound() {
    if (state.roundWinner >= 0 && fighters[state.roundWinner].roundsWon >= ROUNDS_TO_WIN) {
      state.phase = PHASE_MATCH_END;
      state.phaseT = 0;
      state.matchWinner = state.roundWinner;
      state.banner = `${fighters[state.matchWinner].name} WINS!`;
      state.bannerSub = 'PRESS R FOR A REMATCH';
      state.events.push('win');
      return;
    }
    if (state.roundWinner >= 0) state.round += 1;
    startRound();
  }

  function spawnProjectile(owner) {
    const f = fighters[owner];
    const dir = f.facing;
    state.projectiles.push({
      owner, dir,
      x: f.x + dir * 60,
      y: FIELD.groundY - PROJECTILE.heightAboveGround,
      vx: dir * PROJECTILE.speed,
      w: PROJECTILE.width, h: PROJECTILE.height,
      life: 2.2, dead: false,
    });
  }

  function applyHit(attacker, defender, move, projectile) {
    const dir = attacker.facing;
    const blocked = defender.state === STATE_BLOCK && defender.onGround
      && Math.sign(defender.facing) === -dir;
    const ctrl = controllers[defender.id];
    if (blocked) {
      ctrl.takeHit(move.damage, move.chip, move.hitstun, move.blockstun, move.knockback, dir, true);
      burst(defender.x + dir * 30, FIELD.groundY - defender.y - 110, '#9fd8ff', 8, 200, 0.3);
      floater(defender.x, FIELD.groundY - defender.y - 190, `${move.chip}`, '#9fd8ff');
      state.hitstop = Math.max(state.hitstop, 0.02);
      state.events.push('block');
      attacker.meter = Math.min(MAX_METER, attacker.meter + 2);
      if (defender.hp === 0) {
        endRound('ko', attacker.id);
        return;
      }
    } else {
      ctrl.takeHit(move.damage, move.chip, move.hitstun, move.blockstun, move.knockback, dir, false);
      const heavy = move.damage >= 10;
      burst(
        defender.x + dir * 34, FIELD.groundY - defender.y - 110,
        heavy ? '#ff8a3d' : '#ffe27a', heavy ? 18 : 11, heavy ? 320 : 240, heavy ? 0.55 : 0.4,
      );
      floater(defender.x, FIELD.groundY - defender.y - 190, `${move.damage}`, '#ffffff');
      state.hitstop = Math.max(state.hitstop, move.hitstop);
      state.shake = Math.max(state.shake, heavy ? 9 : 4);
      state.events.push(heavy ? 'kick' : 'hit');
      controllers[attacker.id].gainMeter(move.meter);
      if (defender.hp === 0) {
        endRound('ko', attacker.id);
        return;
      }
    }
    if (projectile) projectile.dead = true;
  }

  function resolveAttacks() {
    for (let a = 0; a < 2; a += 1) {
      const attacker = fighters[a];
      const defender = fighters[1 - a];
      if (!attacker.move || attacker.hasHit) continue;
      const move = attacker.move;
      if (attacker.stateT < move.startup || attacker.stateT > move.startup + move.active) continue;
      if (attacker.state === 'special') continue; // the projectile does the hitting
      const feetY = FIELD.groundY - attacker.y;
      const front = attacker.x + attacker.facing * BODY_HALF;
      const hitBox = {
        x: attacker.facing > 0 ? front : front - move.range,
        y: feetY - 132, w: move.range, h: 124,
      };
      if (overlaps(hitBox, bodyBox(defender))) {
        attacker.hasHit = true;
        applyHit(attacker, defender, move, null);
        if (state.phase !== PHASE_FIGHT) return;
      }
    }
  }

  function updateProjectiles(dt) {
    for (const proj of state.projectiles) {
      if (proj.dead) continue;
      proj.x += proj.vx * dt;
      proj.life -= dt;
      // A jumping fighter's body is above the projectile: it sails underneath.
      const target = fighters[1 - proj.owner];
      if (target.state !== STATE_KO && overlaps(
        { x: proj.x - proj.w / 2, y: proj.y - proj.h / 2, w: proj.w, h: proj.h },
        bodyBox(target),
      )) {
        applyHit(fighters[proj.owner], target, MOVES.special, proj);
        if (state.phase !== PHASE_FIGHT) return;
        continue;
      }
      if (proj.x < -80 || proj.x > FIELD.width + 80 || proj.life <= 0) proj.dead = true;
    }
    // Opposing projectiles cancel each other in a burst.
    for (let i = 0; i < state.projectiles.length; i += 1) {
      for (let j = i + 1; j < state.projectiles.length; j += 1) {
        const a = state.projectiles[i];
        const b = state.projectiles[j];
        if (a.dead || b.dead || a.owner === b.owner) continue;
        if (Math.abs(a.x - b.x) < 50 && Math.abs(a.y - b.y) < 40) {
          a.dead = true;
          b.dead = true;
          burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ffe27a', 16, 260, 0.5);
          state.events.push('block');
        }
      }
    }
    state.projectiles = state.projectiles.filter((p) => !p.dead);
  }

  function updateParticles(dt) {
    for (const p of state.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const f of state.floaters) f.t += dt;
    state.floaters = state.floaters.filter((f) => f.t < f.life);
    for (const e of state.embers) {
      e.life -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    }
    state.embers = state.embers.filter((e) => e.life > 0 && e.y > -20);
    while (state.embers.length < 26) spawnEmber();
  }

  function clampArena() {
    for (const f of fighters) {
      f.x = Math.min(WALL_RIGHT, Math.max(WALL_LEFT, f.x));
    }
    // Fighters cannot pass through each other on the ground.
    const a = fighters[0];
    const b = fighters[1];
    if (a.y < 40 && b.y < 40) {
      const overlap = BODY_HALF * 2 - Math.abs(a.x - b.x);
      if (overlap > 0) {
        const push = overlap / 2;
        if (a.x < b.x) { a.x -= push; b.x += push; } else { a.x += push; b.x -= push; }
        a.x = Math.min(WALL_RIGHT, Math.max(WALL_LEFT, a.x));
        b.x = Math.min(WALL_RIGHT, Math.max(WALL_LEFT, b.x));
      }
    }
  }

  function step(dt, pad1, pad2) {
    state.time += dt;
    const events = state.events;
    state.events = [];

    if (state.hitstop > 0) {
      state.hitstop -= dt;
      state.shake = Math.max(0, state.shake - dt * 30);
      updateParticles(dt);
      return events;
    }
    state.shake = Math.max(0, state.shake - dt * 26);

    if (state.phase === PHASE_INTRO) {
      state.phaseT += dt;
      updateParticles(dt);
      if (state.phaseT >= 1.5) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
        state.banner = 'FIGHT!';
        state.bannerSub = '';
        events.push('bell');
      }
      return events;
    }

    if (state.phase === PHASE_ROUND_END) {
      state.phaseT += dt;
      updateParticles(dt);
      if (state.phaseT >= 2.4) finishRound();
      return events;
    }

    if (state.phase === PHASE_MATCH_END) {
      state.phaseT += dt;
      updateParticles(dt);
      return events;
    }

    // PHASE_FIGHT
    state.timer -= dt;
    if (state.timer <= 0) {
      state.timer = 0;
      const a = fighters[0];
      const b = fighters[1];
      if (a.hp === b.hp) endRound('time', -1);
      else endRound('time', a.hp > b.hp ? 0 : 1);
      updateParticles(dt);
      return events;
    }

    const sound1 = controllers[0].update(dt, pad1, fighters[1]);
    const sound2 = controllers[1].update(dt, pad2, fighters[0]);
    if (sound1) events.push(sound1);
    if (sound2) events.push(sound2);
    // A jump or dash is silent in the fighter; listen for the state edge instead.
    for (const f of fighters) {
      if (f.state === 'special' && !f.projectileSpawned && f.stateT >= f.move.startup) {
        f.projectileSpawned = true;
        spawnProjectile(f.id);
      }
    }

    clampArena();
    resolveAttacks();
    if (state.phase !== PHASE_FIGHT) {
      updateParticles(dt);
      return events;
    }
    updateProjectiles(dt);
    updateParticles(dt);
    return events;
  }

  /** Advance only the clock and the ambient particles: the title screen's backdrop. */
  function tickAmbient(dt) {
    state.time += dt;
    updateParticles(dt);
  }

  reset();
  return { state, reset, startRound, step, finishRound, tickAmbient };
}

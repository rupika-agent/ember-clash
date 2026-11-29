// One fighter: position, physics and the state machine. It knows nothing about
// the other fighter's health or the match; the world resolves hits and rounds.
// States: idle, walk, jump, dash, block, jab, kick, special, hit, blockstun,
// ko, win. `stateT` is seconds spent in the current state.
import { FIGHTER, MAX_HEALTH, MAX_METER, MOVES, SPECIAL_COST } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_DASH = 'dash';
export const STATE_BLOCK = 'block';
export const STATE_JAB = 'jab';
export const STATE_KICK = 'kick';
export const STATE_SPECIAL = 'special';
export const STATE_HIT = 'hit';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

const ATTACK_STATE = { jab: STATE_JAB, kick: STATE_KICK, special: STATE_SPECIAL };

export function createFighter(def) {
  const fighter = {
    id: def.id,
    name: def.name,
    kind: def.kind, // 'fox' | 'heron'
    color: def.color,
    dark: def.dark,
    light: def.light,
    accent: def.accent,
    x: 0,
    y: 0, // height above the ground; 0 = standing on it
    vy: 0,
    vx: 0, // knockback velocity, decays fast
    facing: def.facing,
    onGround: true,
    state: STATE_IDLE,
    stateT: 0,
    move: null, // the MOVES entry of the attack in progress, if any
    stunT: 0, // how long the current hit/block stun lasts
    hasHit: false,
    projectileSpawned: false,
    dashT: 0,
    dashCd: 0,
    walkPhase: 0,
    hp: MAX_HEALTH,
    meter: 0,
    roundsWon: 0,
  };

  function reset(x, facing) {
    fighter.x = x;
    fighter.y = 0;
    fighter.vy = 0;
    fighter.vx = 0;
    fighter.facing = facing;
    fighter.onGround = true;
    fighter.state = STATE_IDLE;
    fighter.stateT = 0;
    fighter.move = null;
    fighter.hasHit = false;
    fighter.projectileSpawned = false;
    fighter.dashT = 0;
    fighter.dashCd = 0;
    fighter.hp = MAX_HEALTH;
    fighter.meter = 0;
  }

  function canAct() {
    return fighter.state === STATE_IDLE || fighter.state === STATE_WALK || fighter.state === STATE_BLOCK;
  }

  function startAttack(name) {
    const move = MOVES[name];
    if (!move) return false;
    if (!canAct() || !fighter.onGround) return false;
    if (name === 'special' && fighter.meter < SPECIAL_COST) return false;
    if (name === 'special') fighter.meter -= SPECIAL_COST;
    fighter.state = ATTACK_STATE[name];
    fighter.stateT = 0;
    fighter.move = move;
    fighter.hasHit = false;
    fighter.projectileSpawned = false;
    return true;
  }

  function takeHit(damage, chip, hitstun, blockstun, knockback, dir, blocked) {
    if (fighter.state === STATE_KO) return;
    if (blocked) {
      fighter.hp = Math.max(0, fighter.hp - chip);
      fighter.state = STATE_BLOCKSTUN;
      fighter.stateT = 0;
      fighter.stunT = blockstun;
      fighter.move = null;
      fighter.vx = dir * knockback * 0.35;
      fighter.meter = Math.min(MAX_METER, fighter.meter + 4);
    } else {
      fighter.hp = Math.max(0, fighter.hp - damage);
      fighter.state = STATE_HIT;
      fighter.stateT = 0;
      fighter.stunT = hitstun;
      fighter.move = null;
      fighter.vx = dir * knockback;
      fighter.meter = Math.min(MAX_METER, fighter.meter + damage * 0.3);
    }
    if (fighter.hp === 0) {
      fighter.state = STATE_KO;
      fighter.stateT = 0;
      fighter.vx = dir * 60;
    }
  }

  function gainMeter(amount) {
    fighter.meter = Math.min(MAX_METER, fighter.meter + amount);
  }

  /** Seconds until this attack's active window ends (for the shot staging). */
  function attackDuration() {
    if (!fighter.move) return 0;
    return fighter.move.startup + fighter.move.active + fighter.move.recovery;
  }

  function update(dt, pad, opponent) {
    fighter.stateT += dt;
    if (fighter.dashCd > 0) fighter.dashCd -= dt;

    // Face the opponent whenever free to turn.
    if (canAct() || fighter.state === STATE_JUMP) {
      fighter.facing = opponent.x >= fighter.x ? 1 : -1;
    }

    const stunned = fighter.state === STATE_HIT || fighter.state === STATE_BLOCKSTUN;
    if (fighter.state === STATE_KO || fighter.state === STATE_WIN) {
      // No control; knockback still slides the body a little.
    } else if (stunned) {
      if (fighter.stateT >= fighter.stunT) {
        fighter.state = STATE_IDLE;
        fighter.stateT = 0;
        fighter.move = null;
      }
    } else if (fighter.state === STATE_JAB || fighter.state === STATE_KICK || fighter.state === STATE_SPECIAL) {
      // An attack runs its course; the world watches the active window.
      if (fighter.stateT >= attackDuration()) {
        fighter.state = STATE_IDLE;
        fighter.stateT = 0;
        fighter.move = null;
      }
    } else {
      // Free: walk, jump, dash, block, or start an attack.
      let moveDir = 0;
      if (pad.left && !pad.right) moveDir = -1;
      else if (pad.right && !pad.left) moveDir = 1;

      if (fighter.state === STATE_DASH) {
        // Dash moves in the held direction, or forward when nothing is held.
        const dashDir = moveDir !== 0 ? moveDir : fighter.facing;
        fighter.x += dashDir * FIGHTER.dashSpeed * dt;
        fighter.dashT -= dt;
        if (fighter.dashT <= 0) {
          fighter.state = STATE_IDLE;
          fighter.stateT = 0;
        }
      } else if (pad.dash && fighter.onGround && fighter.dashCd <= 0) {
        fighter.state = STATE_DASH;
        fighter.stateT = 0;
        fighter.dashT = FIGHTER.dashTime;
        fighter.dashCd = FIGHTER.dashCooldown;
      } else if (pad.jump && fighter.onGround) {
        fighter.vy = FIGHTER.jumpVel;
        fighter.onGround = false;
        fighter.state = STATE_JUMP;
        fighter.stateT = 0;
      } else if (pad.special) {
        if (startAttack('special')) return 'special';
      } else if (pad.kick) {
        if (startAttack('kick')) return 'kick';
      } else if (pad.jab) {
        if (startAttack('jab')) return 'jab';
      } else if (pad.block && fighter.onGround) {
        fighter.state = STATE_BLOCK;
        fighter.stateT = 0;
      } else if (moveDir !== 0 && fighter.onGround) {
        fighter.state = STATE_WALK;
        fighter.walkPhase += dt * 11;
        fighter.x += moveDir * FIGHTER.walkSpeed * dt;
      } else if (fighter.onGround) {
        fighter.state = STATE_IDLE;
      }
    }

    // Gravity and landing.
    if (!fighter.onGround) {
      fighter.vy -= FIGHTER.gravity * dt;
      fighter.y += fighter.vy * dt;
      if (fighter.y <= 0) {
        fighter.y = 0;
        fighter.vy = 0;
        fighter.onGround = true;
        if (fighter.state === STATE_JUMP) {
          fighter.state = STATE_IDLE;
          fighter.stateT = 0;
        }
      }
    }

    // Knockback slides and decays.
    if (fighter.vx !== 0) {
      fighter.x += fighter.vx * dt;
      fighter.vx *= Math.pow(0.0001, dt); // fast exponential decay
      if (Math.abs(fighter.vx) < 5) fighter.vx = 0;
    }
    return null;
  }

  return { fighter, reset, update, startAttack, takeHit, gainMeter, canAct, attackDuration };
}

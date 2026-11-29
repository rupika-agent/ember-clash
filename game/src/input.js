// Keyboard input for two players on one keyboard, plus the one-shot actions
// (start, rematch, pause, mute). Held keys give movement; presses of attack,
// jump and dash are queued as edges and taken once by the loop, so a press
// between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;

const P1 = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', special: 'KeyH', dash: 'ShiftLeft',
};
const P2 = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Comma', kick: 'Period', special: 'Slash', dash: 'ShiftRight',
};
const CONFIRM = new Set(['Enter', 'Space']);
const RESTART = new Set(['KeyR']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

function emptyPad() {
  return { left: false, right: false, jump: false, block: false, dash: false };
}

export function createInput(target) {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;

  function keyDown(event) {
    const code = event.code;
    if (CONFIRM.has(code)) { if (!event.repeat) actions |= ACTION_CONFIRM; event.preventDefault(); return; }
    if (RESTART.has(code)) { if (!event.repeat) actions |= ACTION_RESTART; event.preventDefault(); return; }
    if (PAUSE.has(code)) { if (!event.repeat) actions |= ACTION_PAUSE; event.preventDefault(); return; }
    if (MUTE.has(code)) { if (!event.repeat) actions |= ACTION_MUTE; event.preventDefault(); return; }
    if (Object.values(P1).includes(code) || Object.values(P2).includes(code)) {
      if (!event.repeat) pressed.add(code);
      held.add(code);
      event.preventDefault();
    }
  }

  function keyUp(event) {
    held.delete(event.code);
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => { held.clear(); pressed.clear(); });
  target.addEventListener('pointerdown', () => { actions |= ACTION_CONFIRM; });

  function pad(map) {
    return {
      left: held.has(map.left),
      right: held.has(map.right),
      jump: pressed.has(map.jump),
      block: held.has(map.block),
      jab: pressed.has(map.jab),
      kick: pressed.has(map.kick),
      special: pressed.has(map.special),
      dash: pressed.has(map.dash),
    };
  }

  return {
    /** Both players' pads for this frame; edge presses are consumed by the call. */
    takePads() {
      const pads = { p1: pad(P1), p2: pad(P2) };
      pressed.clear();
      return pads;
    },
    /** One-shot actions since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True while the named code is held (used by the shot autopilot's caller). */
    isHeld(code) { return held.has(code); },
  };
}

export { emptyPad };

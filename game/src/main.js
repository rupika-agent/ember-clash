// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and match over.
//
// ?seed=N fixes the ambient pattern. ?shot=start|punch|special|ko (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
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

// A handle for automated play-testing (and the shot staging): the live world,
// the current screen and the controls, read-only from outside the page.
window.__ember = {
  world,
  get screen() { return currentScreen; },
  get muted() { return audio.isMuted(); },
  version: 'ember-clash-1',
};

let currentScreen = SCREEN_TITLE;

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  currentScreen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, currentScreen, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function playEvents(events) {
    for (const name of events) audio.play(name);
  }

  function startMatch() {
    audio.unlock();
    world.reset();
    currentScreen = SCREEN_PLAY;
    announce('Ember Clash. Pyra versus Marina. Round 1. Fight!');
  }

  function backToTitle() {
    world.reset();
    currentScreen = SCREEN_TITLE;
    announce('Ember Clash. Press Enter or click to start.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART) {
      if (currentScreen === SCREEN_PLAY || currentScreen === SCREEN_PAUSED || currentScreen === SCREEN_OVER) {
        startMatch();
        return;
      }
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (currentScreen === SCREEN_TITLE) startMatch();
      else if (currentScreen === SCREEN_OVER) backToTitle();
      else if (currentScreen === SCREEN_PAUSED) {
        currentScreen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (currentScreen === SCREEN_PLAY) {
        currentScreen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (currentScreen === SCREEN_PAUSED) {
        currentScreen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (currentScreen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        world.tickAmbient(STEP);
        accumulator -= STEP;
      }
    } else if (currentScreen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const pads = input.takePads();
        const events = world.step(STEP, pads.p1, pads.p2);
        playEvents(events);
        if (world.state.phase === PHASE_MATCH_END) {
          currentScreen = SCREEN_OVER;
          const winner = world.state.fighters[world.state.matchWinner];
          announce(`${winner.name} wins the match. Press R for a rematch.`);
        } else if (world.state.phase === PHASE_ROUND_END && world.state.roundWinner >= 0) {
          // Announce once per round end, the first frame it appears.
          if (world.state.phaseT < STEP * 1.5) {
            const winner = world.state.fighters[world.state.roundWinner];
            announce(`${world.state.roundEndReason === 'ko' ? 'K.O.! ' : 'Time up. '}${winner.name} takes round ${world.state.round}.`);
          }
        }
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, currentScreen, world.state.time);
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && currentScreen === SCREEN_PLAY) {
      currentScreen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and expedition over.
//
// ?seed=N fixes the sky and the asteroids. ?shot=cover|flight|scan|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_BUMP, EVENT_DISCOVERY, EVENT_LOW_FUEL, EVENT_MINE, EVENT_OVER, EVENT_SOLD } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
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
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => {
    // A click on a world sets it as the nav target; anywhere else starts.
    const scale = Math.min(canvas.width / 1280, canvas.height / 800);
    const ox = (canvas.width - 1280 * scale) / 2;
    const oy = (canvas.height - 800 * scale) / 2;
    const wx = (x - ox) / scale;
    const wy = (y - oy) / scale;
    for (const w of world.state.worlds) {
      if (!w.revealed) continue;
      if (Math.hypot(wx - w.x, wy - w.y) <= w.radius + 14) {
        world.state.targetId = w.id;
        return true;
      }
    }
    return false;
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.state.attract = false;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Expedition launched. Scan worlds, mine ore, sell at Haven.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = world.state.credits + world.state.discoveries * 50;
    if (world.state.credits > best) {
      best = world.state.credits;
      saveBest(best);
    }
    announce(`Expedition over. ${world.state.credits} credits, score ${score}. Best ${best}.`);
  }

  function handleActions(actions) {
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Expedition resumed.');
    }
  }

  function step(scanPressed) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, 0, false);
      return;
    }
    const thrust = input.thrust();
    const events = world.step(STEP, thrust, 0, scanPressed);
    audio.thrust(thrust.x !== 0 || thrust.y !== 0);
    if (events & EVENT_DISCOVERY) audio.discovery();
    if (events & EVENT_MINE) audio.mine();
    if (events & EVENT_SOLD) audio.sell();
    if (events & EVENT_BUMP) audio.bump();
    if (events & EVENT_LOW_FUEL) audio.lowFuel();
    if (events & EVENT_OVER) {
      audio.thrust(false);
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(Boolean(actions & ACTION_SCAN));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  // Leaving the tab pauses a running game rather than burning the clock unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.thrust(false);
      announce('Paused.');
    }
  });

  announce('Starlight Salvage. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

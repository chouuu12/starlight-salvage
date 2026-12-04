// The screenshot scenes behind ?shot=cover|flight|scan|end. Each one plays
// the real rules forward from a fresh world for a fixed time, steered by a
// simple autopilot (thrust toward the next unscanned world, scan in range,
// mine a while, then move on), so every frame is what a real game looks
// like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER, surfaceDistance } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 4;
const FLIGHT_SECONDS = 55;
const SCAN_LIMIT_SECONDS = 240;
const END_LIMIT_SECONDS = 600;

/** Thrust toward `target`, braking as the ship closes in, coasting when it is already fast and on course (saves fuel). */
function steerTo(state, target) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.hypot(ship.vx, ship.vy);
  const closing = (ship.vx * dx + ship.vy * dy) / dist;
  // Brake once close and still closing fast; otherwise push toward it.
  if (dist < 120 && closing > 60) return brake(ship);
  if (dist < 60 && speed > 40) return brake(ship);
  // Coast: fast and flying at the target — no burn while the drift carries it.
  if (speed > 200 && closing > speed * 0.85) return { x: 0, y: 0 };
  return { x: dx / dist, y: dy / dist };
}

/** A unit vector against the ship's velocity: a braking burn. */
function brake(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 1) return { x: 0, y: 0 };
  return { x: -ship.vx / speed, y: -ship.vy / speed };
}

/** Hold position: a gentle counter-burn, capped at a unit vector. */
function hold(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 1) return { x: 0, y: 0 };
  const mag = Math.min(1, speed / 200);
  return { x: (-ship.vx / speed) * mag, y: (-ship.vy / speed) * mag };
}

/** The world the autopilot is working on: Haven when the hold is full, a
 * scanned world with ore nearby (finish mining it before chasing the next
 * scan), otherwise the nearest unscanned world — or the nearest ore left
 * once everything is scanned. */
function goalWorld(state) {
  if (state.returning) return state.worlds[0];
  let best = null;
  let bestDist = Infinity;
  for (const w of state.worlds) {
    if (!w.mineable || !w.scanned || w.oreLeft <= 0) continue;
    const d = surfaceDistance(state, w);
    if (d < 200 && d < bestDist) {
      bestDist = d;
      best = w;
    }
  }
  if (best) return best;
  const next = nextTarget(state);
  if (next.kind !== 'station') return next;
  for (const w of state.worlds) {
    if (!w.mineable || !w.scanned || w.oreLeft <= 0) continue;
    const d = Math.hypot(w.x - state.ship.x, w.y - state.ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = w;
    }
  }
  return best || state.worlds[0];
}

/** The next unscanned revealed world, else Haven. */
function nextTarget(state) {
  let best = null;
  let bestDist = Infinity;
  for (const world of state.worlds) {
    if (world.kind === 'station' || world.scanned || !world.revealed) continue;
    const dist = Math.hypot(world.x - state.ship.x, world.y - state.ship.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = world;
    }
  }
  return best || state.worlds[0];
}

/**
 * Fly one fixed step toward the expedition's next goal. Returns the thrust
 * vector and whether to press scan this step.
 */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  // A full hold means a trip home: sell, refuel, then go back out.
  if (ship.cargo >= ship.cargoMax * 0.85) state.returning = true;
  if (ship.cargo <= 1) state.returning = false;
  // Parked on a scanned world with ore left: finish mining it before
  // flying on — a half-mined world is credits left on the table.
  if (!state.returning) {
    const parked = world.minable();
    if (parked) {
      state.targetId = parked.id;
      return { thrust: hold(ship), scanPressed: false };
    }
  }
  const target = goalWorld(state);
  state.targetId = target.id;
  const dist = surfaceDistance(state, target);
  let scanPressed = false;
  if (target.kind !== 'station' && !target.scanned && dist <= ship.scanRange) {
    scanPressed = true;
    // Hold position while the scan runs.
    if (state.scan) return { thrust: hold(ship), scanPressed };
    return { thrust: steerTo(state, target), scanPressed };
  }
  if (target.kind === 'station') {
    // Docking: close the last gap — hold only once actually docked.
    if (dist <= 30) return { thrust: hold(ship), scanPressed: false };
    return { thrust: steerTo(state, target), scanPressed: false };
  }
  return { thrust: steerTo(state, target), scanPressed };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any other name stages the cover.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  state.attract = false;
  if (name !== 'flight' && name !== 'scan' && name !== 'end') {
    state.attract = true;
    for (let i = 0; i < COVER_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, 0, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'flight') {
    for (let i = 0; i < FLIGHT_SECONDS / STEP; i += 1) {
      const move = autopilot(world);
      if (world.step(STEP, move.thrust, 0, move.scanPressed) & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'scan') {
    for (let i = 0; i < SCAN_LIMIT_SECONDS / STEP; i += 1) {
      const move = autopilot(world);
      const events = world.step(STEP, move.thrust, 0, move.scanPressed);
      if (events & EVENT_OVER) break;
      if (state.banner) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: fly the whole expedition until the clock runs out.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const move = autopilot(world);
    if (world.step(STEP, move.thrust, 0, move.scanPressed) & EVENT_OVER) break;
  }
  const score = state.credits + state.discoveries * 50;
  return { screen: SCREEN_OVER, best: state.credits };
}

// The simulation: one ship, a chart of worlds, and an expedition clock.
// Thrust burns fuel and the ship drifts; scanning reveals a world's ore and
// its discovery; mining fills the hold; docking at Haven sells ore and
// refuels. Discoveries change the next move: a salvaged tank, a longer
// scanner, a faster drill, a bigger hold, a charted wreck. The clock makes
// every route a decision — the rich worlds are the far ones.

import { ASTEROID, EXPEDITION_SECONDS, FIELD, SCAN, SHIP, WORLDS } from './config.js';
import { range } from './random.js';

export const EVENT_DISCOVERY = 1;
export const EVENT_SOLD = 2;
export const EVENT_BUMP = 4;
export const EVENT_OVER = 8;
export const EVENT_MINE = 16;
export const EVENT_SCAN_DONE = 32;
export const EVENT_LOW_FUEL = 64;

/** Distance from the ship's centre to a world's surface. */
export function surfaceDistance(state, world) {
  return Math.hypot(state.ship.x - world.x, state.ship.y - world.y) - world.radius;
}

export function createWorld(random) {
  const stars = [];
  for (let i = 0; i < 220; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      size: 0.6 + random() * 1.8,
      twinkle: random() * Math.PI * 2,
      warm: random() < 0.25,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      radius: 130 + random() * 220,
      hue: random() < 0.5 ? '27,35,80' : '61,30,77',
      alpha: 0.10 + random() * 0.08,
    });
  }

  const state = {
    stars,
    nebulae,
    asteroids: [],
    worlds: [],
    ship: null,
    timeLeft: EXPEDITION_SECONDS,
    credits: 0,
    discoveries: 0,
    log: [],
    banner: null,
    scan: null,
    targetId: null,
    over: false,
    rating: '',
    bumpCooldown: 0,
    mineTick: 0,
    soldTick: 0,
    lowFuelWarned: false,
    attract: true,
  };

  function freshWorlds() {
    return WORLDS.map((w) => ({
      ...w,
      scanned: w.id === 'haven',
      oreLeft: w.ore,
      revealed: !w.hidden,
    }));
  }

  function freshAsteroids() {
    const list = [];
    for (let i = 0; i < ASTEROID.count; i += 1) {
      list.push({
        x: range(random, 200, FIELD.width - 100),
        y: range(random, 80, FIELD.height - 80),
        vx: range(random, -ASTEROID.maxSpeed, ASTEROID.maxSpeed),
        vy: range(random, -ASTEROID.maxSpeed, ASTEROID.maxSpeed),
        radius: range(random, ASTEROID.minRadius, ASTEROID.maxRadius),
        spin: range(random, -0.6, 0.6),
        angle: random() * Math.PI * 2,
      });
    }
    return list;
  }

  function log(text, tone) {
    state.log.unshift({ text, tone: tone || 'info' });
    if (state.log.length > 6) state.log.length = 6;
  }

  function rateExpedition() {
    const credits = state.credits;
    if (credits >= 800) return 'LEGEND OF THE DRIFT';
    if (credits >= 400) return 'STAR CHART MASTER';
    if (credits >= 150) return 'SEASONED PROSPECTOR';
    return 'ROOKIE SALVAGER';
  }

  function applyUnlock(world) {
    const ship = state.ship;
    if (world.unlock === 'fuel') {
      ship.fuelMax += 25;
      ship.fuel = Math.min(ship.fuelMax, ship.fuel + 25);
    } else if (world.unlock === 'scanner') {
      ship.scanRange += 45;
    } else if (world.unlock === 'survey') {
      const ember = state.worlds.find((w) => w.id === 'ember');
      if (ember) ember.oreKnown = true;
    } else if (world.unlock === 'drill') {
      ship.mineRate *= 2;
    } else if (world.unlock === 'cargo') {
      ship.cargoMax += 60;
      const wreck = state.worlds.find((w) => w.id === 'aurelia');
      if (wreck) wreck.revealed = true;
    } else if (world.unlock === 'log') {
      state.credits += 150;
    }
  }

  function finishScan(world) {
    world.scanned = true;
    world.oreKnown = true;
    state.scan = null;
    let events = EVENT_SCAN_DONE;
    if (world.discovery) {
      state.discoveries += 1;
      applyUnlock(world);
      state.banner = { title: `DISCOVERY — ${world.discovery}`, text: world.unlockText, timer: 4 };
      log(`Discovery: ${world.discovery} on ${world.name}.`, 'discovery');
      log(world.unlockText, 'good');
      events |= EVENT_DISCOVERY;
    } else {
      log(`${world.name} scanned: ${world.oreLeft} ore charted.`, 'good');
    }
    return events;
  }

  function reset() {
    state.worlds = freshWorlds();
    state.asteroids = freshAsteroids();
    state.ship = {
      x: 190, y: 400, vx: 0, vy: 0, angle: 0,
      fuel: SHIP.fuelMax, fuelMax: SHIP.fuelMax,
      cargo: 0, cargoMax: SHIP.cargoMax,
      hull: SHIP.hull, scanRange: SCAN.range,
      mineRate: SHIP.mineRate, thrusting: false,
    };
    state.timeLeft = EXPEDITION_SECONDS;
    state.credits = 0;
    state.discoveries = 0;
    state.log = [];
    state.banner = null;
    state.scan = null;
    state.targetId = null;
    state.returning = false;
    state.over = false;
    state.rating = '';
    state.bumpCooldown = 0;
    state.mineTick = 0;
    state.soldTick = 0;
    state.lowFuelWarned = false;
    state.attract = true;
    log('Expedition launched from Haven Station.', 'info');
    log('Scan worlds, mine ore, sell at Haven.', 'info');
    log('Clock: 6:00 — the far worlds pay best.', 'info');
  }

  reset();

  return {
    state,
    reset,
    log,

    /** The nearest revealed, unscanned world within scan range of the ship. */
    scannable() {
      for (const world of state.worlds) {
        if (world.kind === 'station' || world.scanned || !world.revealed) continue;
        if (surfaceDistance(state, world) <= state.ship.scanRange) return world;
      }
      return null;
    },

    /** The mineable world the ship is parked on, if any. */
    minable() {
      for (const world of state.worlds) {
        if (!world.mineable || !world.scanned || world.oreLeft <= 0) continue;
        if (surfaceDistance(state, world) <= SCAN.mineDistance) return world;
      }
      return null;
    },

    dockedAtStation() {
      const haven = state.worlds[0];
      return surfaceDistance(state, haven) <= 34;
    },

    /** Advance the world one fixed step. `thrust` is a normalised vector. */
    step(dt, thrust, actions, scanPressed) {
      const ship = state.ship;
      let events = 0;
      if (state.banner) {
        state.banner.timer -= dt;
        if (state.banner.timer <= 0) state.banner = null;
      }
      if (state.bumpCooldown > 0) state.bumpCooldown -= dt;

      // Drift the asteroids and the title-screen backdrop either way.
      for (const rock of state.asteroids) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.angle += rock.spin * dt;
        if (rock.x < -30) rock.x = FIELD.width + 30;
        if (rock.x > FIELD.width + 30) rock.x = -30;
        if (rock.y < -30) rock.y = FIELD.height + 30;
        if (rock.y > FIELD.height + 30) rock.y = -30;
      }
      if (state.attract || state.over) {
        // Title screen: the ship holds station and the sky turns.
        ship.vx *= 0.98;
        ship.vy *= 0.98;
        ship.x += ship.vx * dt;
        ship.y += ship.vy * dt;
        return events;
      }

      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.over = true;
        state.rating = rateExpedition();
        log(`Expedition over — ${state.credits} credits banked.`, 'info');
        return events | EVENT_OVER;
      }

      // Thrust: burn fuel in proportion to the burn, push the ship, point it where it flies.
      const thrustMag = Math.min(1, Math.hypot(thrust.x, thrust.y));
      const thrusting = thrustMag > 0.05 && ship.fuel > 0;
      ship.thrusting = thrusting;
      if (thrusting) {
        ship.vx += thrust.x * SHIP.thrust * dt;
        ship.vy += thrust.y * SHIP.thrust * dt;
        ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * thrustMag * dt);
        ship.angle = Math.atan2(thrust.y, thrust.x);
      }
      // Solar scoop: fuel trickles back, so a stranded pilot is never stuck.
      ship.fuel = Math.min(ship.fuelMax, ship.fuel + SHIP.solarTrickle * dt);
      if (ship.fuel < 20 && !state.lowFuelWarned) {
        state.lowFuelWarned = true;
        log('Fuel low — head for Haven or drift on solar.', 'warn');
        events |= EVENT_LOW_FUEL;
      } else if (ship.fuel > 40) {
        state.lowFuelWarned = false;
      }
      const drag = Math.exp(-SHIP.drag * dt);
      ship.vx *= drag;
      ship.vy *= drag;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed) {
        ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
        ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
      }
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      ship.x = Math.max(16, Math.min(FIELD.width - 16, ship.x));
      // The HUD bar covers the top 64 pixels: never fly up under it.
      ship.y = Math.max(84, Math.min(FIELD.height - 16, ship.y));

      // Asteroids: a bump costs hull and knocks the ship off course.
      if (state.bumpCooldown <= 0) {
        for (const rock of state.asteroids) {
          const dx = ship.x - rock.x;
          const dy = ship.y - rock.y;
          const dist = Math.hypot(dx, dy);
          if (dist < rock.radius + SHIP.radius) {
            const push = 190 / Math.max(dist, 1);
            ship.vx += dx * push;
            ship.vy += dy * push;
            ship.hull = Math.max(0, ship.hull - 5);
            state.bumpCooldown = 1;
            log('Asteroid strike — hull down to ' + ship.hull + '%.', 'warn');
            events |= EVENT_BUMP;
            if (ship.hull <= 0) {
              state.over = true;
              state.rating = rateExpedition();
              log('Hull breached — towed home. Expedition over.', 'warn');
              return events | EVENT_OVER;
            }
            break;
          }
        }
      }

      // Scanning: hold still-ish in range for the scan to complete.
      if (scanPressed && !state.scan) {
        const target = this.scannable();
        if (target) {
          state.scan = { world: target, progress: 0 };
          log(`Scanning ${target.name}…`, 'info');
        }
      }
      if (state.scan) {
        const world = state.scan.world;
        if (surfaceDistance(state, world) > state.ship.scanRange + 30) {
          state.scan = null;
          log('Scan lost — moved out of range.', 'warn');
        } else {
          state.scan.progress += dt / SCAN.seconds;
          if (state.scan.progress >= 1) events |= finishScan(world);
        }
      }

      // Mining: parked on a scanned world, ore trickles into the hold.
      const mine = this.minable();
      if (mine && ship.cargo < ship.cargoMax) {
        const take = Math.min(ship.mineRate * dt, mine.oreLeft, ship.cargoMax - ship.cargo);
        mine.oreLeft -= take;
        ship.cargo += take;
        state.mineTick += dt;
        if (state.mineTick > 0.6) {
          state.mineTick = 0;
          events |= EVENT_MINE;
        }
        if (mine.oreLeft <= 0) log(`${mine.name} mined out.`, 'info');
      }

      // Docking: Haven buys ore at 3 credits a unit and refuels the ship.
      if (this.dockedAtStation()) {
        ship.fuel = Math.min(ship.fuelMax, ship.fuel + 45 * dt);
        if (ship.cargo > 0) {
          const sold = Math.min(24 * dt, ship.cargo);
          ship.cargo -= sold;
          state.credits += Math.round(sold * 3);
          state.soldTick += dt;
          if (state.soldTick > 0.7) {
            state.soldTick = 0;
            events |= EVENT_SOLD;
          }
        }
      }
      return events;
    },
  };
}

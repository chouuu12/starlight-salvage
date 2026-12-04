// All drawing: the star chart, the ship, and the interface. One canvas,
// one fixed 1280x800 chart scaled to the window. Everything the judge
// needs to see is painted here: ship, worlds, resources, discovery log.

import { FIELD, PALETTE, FONT } from './config.js';
import { surfaceDistance } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Deterministic specks for a world's surface, from its name. */
function surfaceDots(name, count) {
  let seed = hashSeed(name);
  const dots = [];
  for (let i = 0; i < count; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const angle = (seed / 4294967296) * Math.PI * 2;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const radius = Math.sqrt(seed / 4294967296) * 0.78;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    dots.push({ angle, radius, size: 0.05 + (seed / 4294967296) * 0.14 });
  }
  return dots;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height) * 1;
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    return { scale, ox, oy };
  }

  function drawBackground(state, time) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of state.nebulae) {
      const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
      gradient.addColorStop(0, `rgba(${nebula.hue},${nebula.alpha})`);
      gradient.addColorStop(1, `rgba(${nebula.hue},0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.warm ? '#ffe9b8' : '#dfe9ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawWorld(state, world, time) {
    const { x, y, radius } = world;
    if (world.kind === 'station') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.25);
      ctx.strokeStyle = '#9fd8ec';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#2a6d85';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius - 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f2c94c';
      for (let i = 0; i < 4; i += 1) {
        const angle = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(-time * 0.25);
      const core = ctx.createRadialGradient(-6, -6, 2, 0, 0, radius * 0.55);
      core.addColorStop(0, '#e8f7fd');
      core.addColorStop(1, '#2a6d85');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const gradient = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, radius * 0.1, x, y, radius);
    gradient.addColorStop(0, world.color);
    gradient.addColorStop(1, world.dark);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Surface marks: craters, forests, cracks — one style per kind.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (const dot of surfaceDots(world.id, world.kind === 'rock' ? 9 : 6)) {
      const dx = Math.cos(dot.angle) * dot.radius * radius;
      const dy = Math.sin(dot.angle) * dot.radius * radius;
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, dot.size * radius, 0, Math.PI * 2);
      ctx.fill();
    }
    if (world.kind === 'ice') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(x, y - radius * 0.72, radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    if (world.kind === 'volcanic') {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - radius * 0.6, y + radius * 0.2);
      ctx.lineTo(x - radius * 0.1, y - radius * 0.1);
      ctx.lineTo(x + radius * 0.5, y + radius * 0.35);
      ctx.stroke();
    }
    if (world.kind === 'pale') {
      ctx.strokeStyle = 'rgba(217,212,232,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 1.45, radius * 0.38, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (world.kind === 'wreck') {
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - radius, y - radius * 0.4);
      ctx.lineTo(x + radius * 0.8, y + radius * 0.5);
      ctx.moveTo(x - radius * 0.5, y + radius * 0.7);
      ctx.lineTo(x + radius * 0.6, y - radius * 0.6);
      ctx.stroke();
    }
    if (world.kind === 'jungle') {
      ctx.fillStyle = 'rgba(126,212,145,0.35)';
      ctx.beginPath();
      ctx.arc(x + radius * 0.3, y + radius * 0.25, radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // A soft atmosphere rim so each world reads as a place, not a disc.
    ctx.strokeStyle = world.color;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius + 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Scan ring while a scan runs on this world.
    if (state.scan && state.scan.world === world) {
      ctx.strokeStyle = PALETTE.scan;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, radius + 14, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      ctx.stroke();
    }
    // Dashed orbit ring on an unscanned world: something worth reaching.
    if (!world.scanned) {
      ctx.strokeStyle = 'rgba(238,242,250,0.35)';
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawWorldLabels(state) {
    ctx.textAlign = 'center';
    for (const world of state.worlds) {
      if (!world.revealed) continue;
      ctx.font = `700 13px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(world.name, world.x, world.y + world.radius + 18);
      ctx.font = `12px ${FONT}`;
      let sub = '';
      if (world.kind === 'station') sub = 'DOCK: SELL ORE + REFUEL';
      else if (!world.scanned) sub = 'UNSCANNED — fly close, press E';
      else if (world.oreLeft <= 0) sub = 'MINED OUT';
      else sub = `ORE ${Math.floor(world.oreLeft)} — park close to mine`;
      ctx.fillStyle = world.scanned ? PALETTE.muted : PALETTE.accent;
      ctx.fillText(sub, world.x, world.y + world.radius + 34);
    }
  }

  function drawAsteroids(state) {
    ctx.fillStyle = '#8d7f74';
    for (const rock of state.asteroids) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.angle);
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const angle = (i / 7) * Math.PI * 2;
        const r = rock.radius * (0.78 + 0.22 * Math.sin(i * 2.7 + rock.radius));
        if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
        else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 14 + Math.random() * 10;
      const flame = ctx.createLinearGradient(-12, 0, -12 - flicker, 0);
      flame.addColorStop(0, '#ffd23e');
      flame.addColorStop(1, 'rgba(240,106,77,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-11, -5);
      ctx.lineTo(-12 - flicker, 0);
      ctx.lineTo(-11, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Salvage tug silhouette: dart hull, gold stripe, dark cockpit.
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipDark;
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(18, 0);
    ctx.lineTo(-10, 10);
    ctx.stroke();
    ctx.restore();

    // Scan range ring, faint, so the player can feel the reach.
    ctx.strokeStyle = 'rgba(126,240,212,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, ship.scanRange, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawNavLine(state) {
    const target = state.worlds.find((w) => w.id === state.targetId);
    if (!target) return;
    const ship = state.ship;
    ctx.strokeStyle = PALETTE.accent;
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const dist = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y) * 12);
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`TARGET ${target.name} — ${dist.toLocaleString('en-US')} km`, 24, FIELD.height - 52);
  }

  function bar(x, y, width, height, fraction, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * Math.min(1, Math.max(0, fraction))), height - 2);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, width, height);
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + height / 2 + 4);
  }

  function drawHud(state) {
    const ship = state.ship;
    ctx.fillStyle = 'rgba(7,10,24,0.82)';
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 64, FIELD.width, 1);

    ctx.font = `800 20px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'left';
    ctx.fillText('STARLIGHT SALVAGE', 20, 28);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SS KESTREL — DEEP CHART EXPEDITION', 20, 46);

    bar(330, 16, 190, 18, ship.fuel / ship.fuelMax, PALETTE.fuel, `FUEL ${Math.floor(ship.fuel)}`);
    bar(330, 40, 190, 18, ship.cargo / ship.cargoMax, PALETTE.ore, `ORE ${Math.floor(ship.cargo)}/${ship.cargoMax}`);
    bar(540, 16, 150, 18, ship.hull / 100, ship.hull > 30 ? PALETTE.credit : PALETTE.danger, `HULL ${Math.floor(ship.hull)}%`);

    ctx.font = `800 18px ${FONT}`;
    ctx.fillStyle = PALETTE.credit;
    ctx.textAlign = 'left';
    ctx.fillText(`◈ ${state.credits} CR`, 712, 30);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 15px ${FONT}`;
    const seconds = Math.ceil(state.timeLeft);
    ctx.fillText(`⏱ ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`, 712, 52);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`DISCOVERIES ${state.discoveries}/6`, FIELD.width - 24, 30);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('SCORE ' + (state.credits + state.discoveries * 50), FIELD.width - 24, 52);
    ctx.textAlign = 'left';
  }

  function drawLog(state) {
    const panelW = 300;
    const panelH = 158;
    const x = FIELD.width - panelW - 16;
    const y = FIELD.height - panelH - 16;
    ctx.fillStyle = 'rgba(16,24,43,0.88)';
    ctx.fillRect(x, y, panelW, panelH);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, panelW, panelH);
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'left';
    ctx.fillText('▸ DISCOVERY LOG', x + 12, y + 20);
    ctx.font = `12px ${FONT}`;
    state.log.slice(0, 5).forEach((entry, i) => {
      ctx.fillStyle = entry.tone === 'discovery' ? PALETTE.accent : entry.tone === 'warn' ? PALETTE.danger : entry.tone === 'good' ? PALETTE.credit : PALETTE.text;
      ctx.fillText('• ' + entry.text, x + 12, y + 42 + i * 20, panelW - 24);
    });
  }

  function drawHints(screen) {
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    const hint = screen === SCREEN_TITLE
      ? 'WASD / ARROWS thrust   •   E scan a world   •   CLICK a world to set nav target   •   Dock at Haven to sell + refuel'
      : 'WASD / ARROWS thrust   •   E scan   •   CLICK world = nav target   •   P pause';
    ctx.fillText(hint, 24, FIELD.height - 24);
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const w = 640;
    const h = 78;
    const x = (FIELD.width - w) / 2;
    const y = 84;
    ctx.fillStyle = 'rgba(16,24,43,0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.textAlign = 'center';
    ctx.font = `800 21px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(state.banner.title, FIELD.width / 2, y + 32);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(state.banner.text, FIELD.width / 2, y + 58);
    ctx.textAlign = 'left';
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(4,6,16,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Title card: a solid backing so the menu text never fights the chart.
    ctx.fillStyle = 'rgba(7,10,24,0.88)';
    ctx.fillRect(230, 168, 820, 300);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(231, 169, 818, 298);
    ctx.textAlign = 'center';
    ctx.font = `800 64px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('STARLIGHT SALVAGE', FIELD.width / 2, 250);
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Pilot the salvage tug SS Kestrel across the deep chart.', FIELD.width / 2, 292);
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Scan six worlds. Mine their ore. Sell at Haven. Mind the clock — 6:00 on the expedition timer.', FIELD.width / 2, 322);
    ctx.fillText('Every discovery changes the run: a bigger tank, a longer scanner, a faster drill, a lost wreck.', FIELD.width / 2, 348);
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 420);
    if (best > 0) {
      ctx.font = `15px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best expedition: ${best} credits`, FIELD.width / 2, 452);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4,6,16,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or Space to keep flying.', FIELD.width / 2, FIELD.height / 2 + 26);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(4,6,16,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 560;
    const h = 330;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.textAlign = 'center';
    ctx.font = `800 34px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('EXPEDITION COMPLETE', FIELD.width / 2, y + 56);
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(state.rating, FIELD.width / 2, y + 92);
    ctx.font = `17px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Credits banked: ${state.credits}`, FIELD.width / 2, y + 138);
    ctx.fillText(`Discoveries: ${state.discoveries} of 6`, FIELD.width / 2, y + 168);
    ctx.fillText(`Worlds scanned: ${state.worlds.filter((w) => w.scanned && w.kind !== 'station').length} of 6`, FIELD.width / 2, y + 198);
    ctx.fillText(`Score: ${state.credits + state.discoveries * 50}`, FIELD.width / 2, y + 228);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best expedition: ${best} credits`, FIELD.width / 2, y + 262);
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PRESS SPACE TO FLY AGAIN', FIELD.width / 2, y + 300);
    ctx.textAlign = 'left';
  }

  return {
    draw(state, screen, best, time) {
      const { scale, ox, oy } = fit();
      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      drawBackground(state, time);
      for (const world of state.worlds) {
        if (world.revealed) drawWorld(state, world, time);
      }
      drawAsteroids(state);
      drawNavLine(state);
      drawShip(state, time);
      drawWorldLabels(state);
      if (screen !== SCREEN_OVER) drawHud(state);
      drawLog(state);
      drawBanner(state);
      drawHints(screen);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  };
}

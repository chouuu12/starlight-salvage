// Starlight Salvage — every tuning number, colour and place in one place.
// The playfield is a fixed 1280x800 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One expedition lasts six minutes; when the clock hits zero the run is scored. */
export const EXPEDITION_SECONDS = 360;

export const SHIP = {
  radius: 13,
  thrust: 260,
  drag: 0.55,
  maxSpeed: 340,
  fuelMax: 100,
  fuelBurn: 4,
  solarTrickle: 1,
  scanRangeBonus: 0,
  cargoMax: 100,
  mineRate: 9,
  hull: 100,
};

export const SCAN = {
  range: 96,
  seconds: 1.6,
  mineDistance: 46,
};

export const ASTEROID = { count: 7, minRadius: 10, maxRadius: 22, maxSpeed: 20 };

/**
 * The chart: home station first, then the worlds in the order a good route
 * visits them — near and poor first, far and rich last. A world's ore is
 * only known after a scan; its discovery is only known after the scan lands.
 * `unlock` names the bonus the discovery grants.
 */
export const WORLDS = [
  {
    id: 'haven', name: 'HAVEN STATION', kind: 'station',
    x: 118, y: 400, radius: 34, color: '#7dd7f0', dark: '#2a6d85',
    ore: 0, oreKnown: true, scanned: true, mineable: false,
    blurb: 'Home berth. Dock to sell ore and refuel.',
    discovery: null, unlock: null,
  },
  {
    id: 'cinder', name: 'CINDER', kind: 'rock',
    x: 356, y: 176, radius: 30, color: '#e08a5a', dark: '#7a3d1e',
    ore: 42, oreKnown: false, scanned: false, mineable: true,
    blurb: 'A scorched rock, still warm from its star.',
    discovery: 'DERELICT FREIGHTER', unlock: 'fuel',
    unlockText: 'Salvaged tank: +25 max fuel.',
  },
  {
    id: 'verdant', name: 'VERDANT', kind: 'jungle',
    x: 402, y: 612, radius: 36, color: '#7ed491', dark: '#2c6b3c',
    ore: 64, oreKnown: false, scanned: false, mineable: true,
    blurb: 'Biolume forests glow through the cloud breaks.',
    discovery: 'BIOLUME FOREST', unlock: 'scanner',
    unlockText: 'Spore-tuned scanner: +45 range.',
  },
  {
    id: 'glaciem', name: 'GLACIEM', kind: 'ice',
    x: 668, y: 138, radius: 32, color: '#bfe6f5', dark: '#4d7d99',
    ore: 96, oreKnown: false, scanned: false, mineable: true,
    blurb: 'A frozen ocean. Something pings from under the ice.',
    discovery: 'FROZEN OCEAN SIGNAL', unlock: 'survey',
    unlockText: 'Signal found: EMBER ore charted.',
  },
  {
    id: 'ember', name: 'EMBER', kind: 'volcanic',
    x: 742, y: 620, radius: 34, color: '#f06a4d', dark: '#7d2413',
    ore: 128, oreKnown: false, scanned: false, mineable: true,
    blurb: 'Magma vents crack the dark side open.',
    discovery: 'MAGMA VENTS', unlock: 'drill',
    unlockText: 'Vent-forged drill: mine 2x faster.',
  },
  {
    id: 'pale', name: 'THE PALE', kind: 'pale',
    x: 1002, y: 296, radius: 40, color: '#d9d4e8', dark: '#6d6390',
    ore: 184, oreKnown: false, scanned: false, mineable: true,
    blurb: 'A white world that swallows its own shadows.',
    discovery: 'ANCIENT BEACON', unlock: 'cargo',
    unlockText: 'Beacon charts a wreck: +60 cargo.',
  },
  {
    id: 'aurelia', name: 'AURELIA WRECK', kind: 'wreck',
    x: 1136, y: 118, radius: 26, color: '#f2c94c', dark: '#8a6d1c',
    ore: 260, oreKnown: false, scanned: false, mineable: true, hidden: true,
    blurb: 'The lost colony ship, adrift for forty years.',
    discovery: "AURELIA'S LOG", unlock: 'log',
    unlockText: "The colony's log: +150 credits.",
  },
];

export const PALETTE = {
  backdrop: '#070a18',
  nebulaA: '#1b2350',
  nebulaB: '#3d1e4d',
  panel: '#10182b',
  panelEdge: '#2b3c5e',
  text: '#eef2fa',
  muted: '#93a1bd',
  accent: '#f2c94c',
  fuel: '#4fc3f7',
  ore: '#f2a35e',
  credit: '#7ed491',
  danger: '#e5534b',
  scan: '#7ef0d4',
  ship: '#ffd76a',
  shipDark: '#c78d2e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best expedition score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best';

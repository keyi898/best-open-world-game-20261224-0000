// terrain.js — procedural height, biome and water for the Vale, the painted
// ground canvas, the road stamps, and the scattered props (trees, rocks,
// houses, fences) that make regions read differently at a glance.
import { WORLD } from './config.js';
import { LANDMARKS, ROADS } from './world-data.js';

// Small deterministic PRNG so every visitor walks the same Vale.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Value noise with smooth interpolation, two octaves.
const GRID = 64;
const noiseGrid = (() => {
  const rng = makeRng(WORLD.seed);
  const g = new Float32Array((GRID + 1) * (GRID + 1));
  for (let i = 0; i < g.length; i++) g[i] = rng();
  return g;
})();

function noiseAt(x, y, scale) {
  const gx = (x / WORLD.width) * scale, gy = (y / WORLD.height) * scale;
  const ix = Math.floor(gx), iy = Math.floor(gy);
  const fx = gx - ix, fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const at = (a, b) => noiseGrid[((b % GRID) * (GRID + 1)) + (a % GRID)];
  const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx;
  const bot = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx;
  return top + (bot - top) * sy;
}

export function heightAt(x, y) {
  let h = noiseAt(x, y, 6) * 0.55 + noiseAt(x + 900, y + 400, 14) * 0.3 + noiseAt(x, y, 34) * 0.15;
  // Frostwatch Heights rise in the north-east; the dunes roll in the south-east.
  const ne = Math.max(0, 1 - Math.hypot(x - 3000, y - 350) / 1250);
  h += ne * ne * 0.85;
  const se = Math.max(0, 1 - Math.hypot(x - 3000, y - 3100) / 1300);
  h += se * 0.18 + Math.sin(x * 0.006 + y * 0.002) * se * 0.05;
  // Mirrorlake basin sinks in the middle-east.
  const lake = Math.max(0, 1 - Math.hypot((x - 2280) / 1.25, y - 1720) / 560);
  h -= lake * lake * 0.75;
  // The southern shore falls away to the sea.
  h -= Math.max(0, (y - 3380) / 220) * 0.8;
  return h;
}

// Mirrorlake plus the river that feeds it from the Pinewood.
const RIVER = [[950, 620], [1150, 1050], [1450, 1400], [1800, 1600], [2050, 1700]];
export function isWater(x, y) {
  const lakeD = Math.hypot((x - 2280) / 1.3, y - 1720);
  if (lakeD < 425 + noiseAt(x, y, 20) * 70) return true;
  if (y > 3420 + noiseAt(x, y, 16) * 60) return true; // southern sea
  return distToPolyline(x, y, RIVER) < 42;
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function distToPolyline(x, y, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    best = Math.min(best, distToSegment(x, y, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  }
  return best;
}

export function roadDistance(x, y) {
  let best = Infinity;
  for (const road of ROADS) best = Math.min(best, distToPolyline(x, y, road));
  return best;
}

export function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  const h = heightAt(x, y);
  if (h > 1.18) return 'snow';
  if (h > 0.98) return 'rock';
  const wobble = (noiseAt(x + 300, y + 700, 9) - 0.5) * 340;
  const dune = Math.hypot(x - 3000, y - 3050);
  if (dune < 980 + wobble && h < 0.95) return 'sand';
  const pine = Math.hypot(x - 760, y - 800);
  if (pine < 900 + wobble) return 'pinewood';
  const shore = Math.hypot((x - 2280) / 1.3, y - 1720);
  if (shore < 540) return 'shore';
  return 'meadow';
}

const BIOME_FILL = {
  water: '#2f6f96', snow: '#e9eff4', rock: '#8d8578', sand: '#e0bc72',
  pinewood: '#4a7a45', shore: '#cbb98a', meadow: '#79a84f',
};

// Paint the whole ground once at half scale; the renderer crops it per frame.
export function paintGround() {
  const scale = 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width * scale;
  canvas.height = WORLD.height * scale;
  const ctx = canvas.getContext('2d');
  const cell = WORLD.tile;
  const rng = makeRng(WORLD.seed + 7);
  for (let y = 0; y < WORLD.height; y += cell) {
    for (let x = 0; x < WORLD.width; x += cell) {
      const cx = x + cell / 2, cy = y + cell / 2;
      const biome = biomeAt(cx, cy);
      ctx.fillStyle = shade(BIOME_FILL[biome], (rng() - 0.5) * 0.035 + (heightAt(cx, cy) - 0.55) * 0.08);
      ctx.fillRect(x * scale - 1, y * scale - 1, cell * scale + 2, cell * scale + 2);
    }
  }
  // Speckle: grass tufts, pebbles, dune ripples — cheap texture at distance.
  for (let i = 0; i < 9000; i++) {
    const x = rng() * WORLD.width, y = rng() * WORLD.height;
    const biome = biomeAt(x, y);
    if (biome === 'water') continue;
    ctx.fillStyle = biome === 'sand' ? 'rgba(160,120,60,0.35)' : 'rgba(30,60,30,0.28)';
    ctx.fillRect(x * scale, y * scale, 3, 2);
  }
  // Roads: a pale packed-earth ribbon with a darker wheel-worn centre.
  for (const road of ROADS) {
    strokeRoad(ctx, road, scale, 38, '#c9b183');
    strokeRoad(ctx, road, scale, 25, '#b89a68');
    strokeRoad(ctx, road, scale, 4, 'rgba(90,70,45,0.5)');
  }
  // Bridges where the east-shore road crosses the river mouth.
  ctx.fillStyle = '#8a6844';
  ctx.fillRect(1760 * scale, 1600 * scale, 150 * scale, 44 * scale);
  return canvas;
}

function strokeRoad(ctx, road, scale, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width * scale;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  road.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x * scale, y * scale) : ctx.lineTo(x * scale, y * scale)));
  ctx.stroke();
}

export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + amount))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

// Scattered props. Each has a collision radius (0 = walk-through decoration).
export function scatterProps() {
  const rng = makeRng(WORLD.seed + 99);
  const props = [];
  const clearOfLandmarks = (x, y, r) => LANDMARKS.every((l) => Math.hypot(l.x - x, l.y - y) > r);
  for (let i = 0; i < 1700; i++) {
    const x = 60 + rng() * (WORLD.width - 120);
    const y = 60 + rng() * (WORLD.height - 120);
    const biome = biomeAt(x, y);
    if (biome === 'water' || roadDistance(x, y) < 66 || !clearOfLandmarks(x, y, 215)) continue;
    const roll = rng();
    if (biome === 'pinewood' && roll < 0.62) props.push({ kind: 'pine', x, y, r: 13, s: 0.65 + rng() * 0.55, seed: rng() });
    else if (biome === 'meadow' && roll < 0.17) props.push({ kind: 'oak', x, y, r: 15, s: 0.62 + rng() * 0.5, seed: rng() });
    else if (biome === 'meadow' && roll < 0.34) props.push({ kind: 'flowers', x, y, r: 0, s: 1, seed: rng() });
    else if (biome === 'sand' && roll < 0.11) props.push({ kind: 'palm', x, y, r: 11, s: 0.65 + rng() * 0.45, seed: rng() });
    else if (biome === 'sand' && roll < 0.24) props.push({ kind: 'cactus', x, y, r: 10, s: 0.6 + rng() * 0.5, seed: rng() });
    else if ((biome === 'rock' || biome === 'snow') && roll < 0.34) props.push({ kind: 'boulder', x, y, r: 20, s: 0.6 + rng() * 0.9, seed: rng() });
    else if (biome === 'snow' && roll < 0.58) props.push({ kind: 'pine', x, y, r: 13, s: 0.6 + rng() * 0.45, seed: rng(), snowy: true });
    else if (biome === 'shore' && roll < 0.3) props.push({ kind: 'reed', x, y, r: 0, s: 1, seed: rng() });
  }
  // Village houses around Bramblewick and Port Saffron, plus lodge outbuildings.
  const houseSpots = [
    [700, 2330], [900, 2300], [660, 2500], [980, 2440], [760, 2620], [1020, 2620],
    [2760, 2880], [3000, 2860], [2720, 3060], [3030, 3070], [640, 820], [780, 980],
  ];
  for (const [x, y] of houseSpots) {
    props.push({ kind: 'house', x, y, r: 52, s: 0.9 + rng() * 0.35, seed: rng(), hue: rng() });
  }
  // Standing stones ring.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    props.push({ kind: 'standing-stone', x: 1180 + Math.cos(a) * 95, y: 1400 + Math.sin(a) * 80, r: 16, s: 1, seed: rng() });
  }
  props.sort((a, b) => a.y - b.y);
  return props;
}

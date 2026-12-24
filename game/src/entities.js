// entities.js — the living Vale: villagers with errands and gossip, deer and
// birds, and the thorn-sprites that nest off the roads after dark.
import { makeRng, biomeAt } from './terrain.js';

const VILLAGER_LINES = [
  'Roads are faster than fields, and kinder to your boots.',
  'I saw a sky shard glittering past the standing stones.',
  'Mirrorlake is shallow at the chapel steps. Mostly.',
  'The cart sail loves a tailwind. Mind the drifts in the dunes.',
  'Thorn-sprites hate lantern light. And swords. Mostly swords.',
  'Frostwatch soup could wake the dead. Ask Pinegate.',
  'Port Saffron pays double for shards. Or so my cousin swears.',
  'When the beacons burn, the whole Vale feels smaller — in a good way.',
];

export function makeVillagers() {
  const defs = [
    { name: 'Wren', role: 'Lantern-keeper', x: 850, y: 2385, home: [820, 2420], color: '#b8452e', fixed: true },
    { name: 'Tomas', role: 'Miller', x: 760, y: 2470, home: [820, 2420], color: '#4a6b8a' },
    { name: 'Pella', role: 'Herbalist', x: 930, y: 2360, home: [820, 2420], color: '#5d7a3a' },
    { name: 'Old Bram', role: 'Ferryman', x: 1960, y: 2300, home: [1980, 2380], color: '#6b5a8a' },
    { name: 'Sef', role: 'Spice trader', x: 2860, y: 2940, home: [2880, 2980], color: '#c98a2e' },
    { name: 'Astrid', role: 'Astronomer', x: 1870, y: 700, home: [1900, 640], color: '#3a5a7a' },
    { name: 'Halla', role: 'Watch-captain', x: 2890, y: 480, home: [2920, 430], color: '#7a3a3a' },
    { name: 'Fen', role: 'Woodcutter', x: 730, y: 950, home: [700, 900], color: '#4a5d3a' },
  ];
  return defs.map((d, i) => ({
    ...d, vx: 0, vy: 0, angle: i, wanderT: i * 1.7, line: VILLAGER_LINES[i % VILLAGER_LINES.length],
    kind: 'villager',
  }));
}

export function makeWildlife() {
  const rng = makeRng(4242);
  const animals = [];
  for (let i = 0; i < 26; i++) {
    const x = 300 + rng() * 3000, y = 300 + rng() * 3000;
    if (biomeAt(x, y) === 'water') continue;
    animals.push({
      kind: i % 3 === 0 ? 'hare' : 'deer', x, y, vx: 0, vy: 0,
      angle: rng() * Math.PI * 2, wanderT: rng() * 4, graze: rng() * 3,
    });
  }
  const birds = [];
  for (let i = 0; i < 22; i++) {
    birds.push({
      kind: 'bird', x: rng() * 3600, y: rng() * 3600,
      angle: rng() * Math.PI * 2, speed: 90 + rng() * 70, flap: rng() * 9,
    });
  }
  return { animals, birds };
}

// Thorn-sprites: bramble spirits that drift toward travellers off-road.
export function makeSprites() {
  const rng = makeRng(777);
  const spots = [
    [1180, 1250], [1500, 1150], [2400, 1400], [900, 1750], [2600, 2300],
    [1700, 2900], [3050, 1100], [500, 1100], [2100, 900], [1300, 3000],
  ];
  return spots.map(([x, y], i) => ({
    kind: 'sprite', id: 'sprite-' + i, x: x + rng() * 80, y: y + rng() * 80,
    homeX: x, homeY: y, vx: 0, vy: 0, hp: 3, angle: rng() * 6.28,
    hitFlash: 0, respawnT: 0, bob: rng() * 9,
  }));
}

export function updateVillager(v, dt, player, rng) {
  if (v.fixed) { v.angle = Math.atan2(player.y - v.y, player.x - v.x); return; }
  v.wanderT -= dt;
  const distHome = Math.hypot(v.x - v.home[0], v.y - v.home[1]);
  if (v.wanderT <= 0) {
    v.wanderT = 2.5 + rng() * 4;
    v.angle = distHome > 260
      ? Math.atan2(v.home[1] - v.y, v.home[0] - v.x)
      : rng() * Math.PI * 2;
    v.moving = rng() < 0.75;
  }
  const speed = v.moving ? 55 : 0;
  v.vx = Math.cos(v.angle) * speed;
  v.vy = Math.sin(v.angle) * speed;
  v.x += v.vx * dt; v.y += v.vy * dt;
}

export function updateAnimal(a, dt, player, rng) {
  const dx = a.x - player.x, dy = a.y - player.y;
  const dist = Math.hypot(dx, dy);
  const fleeRange = a.kind === 'hare' ? 190 : 260;
  if (dist < fleeRange) {
    const flee = Math.atan2(dy, dx);
    const speed = a.kind === 'hare' ? 330 : 300;
    a.vx += (Math.cos(flee) * speed - a.vx) * Math.min(1, dt * 3);
    a.vy += (Math.sin(flee) * speed - a.vy) * Math.min(1, dt * 3);
    a.angle = flee;
  } else {
    a.wanderT -= dt;
    if (a.wanderT <= 0) {
      a.wanderT = 3 + rng() * 5;
      a.angle = rng() * Math.PI * 2;
      a.graze = rng() < 0.55 ? 2 + rng() * 3 : 0;
    }
    const speed = a.graze > 0 ? 0 : 42;
    a.graze = Math.max(0, a.graze - dt);
    a.vx += (Math.cos(a.angle) * speed - a.vx) * Math.min(1, dt * 2);
    a.vy += (Math.sin(a.angle) * speed - a.vy) * Math.min(1, dt * 2);
  }
  a.x = Math.max(40, Math.min(3560, a.x + a.vx * dt));
  a.y = Math.max(40, Math.min(3560, a.y + a.vy * dt));
  if (biomeAt(a.x, a.y) === 'water') { a.x -= a.vx * dt * 2; a.y -= a.vy * dt * 2; a.angle += 2.4; }
}

export function updateBird(b, dt, t) {
  b.angle += Math.sin(t * 0.23 + b.flap) * dt * 0.35;
  b.x += Math.cos(b.angle) * b.speed * dt;
  b.y += Math.sin(b.angle) * b.speed * dt;
  if (b.x < -80) b.x = 3680; if (b.x > 3680) b.x = -80;
  if (b.y < -80) b.y = 3680; if (b.y > 3680) b.y = -80;
}

// Returns true when the sprite lands a hit on the player this frame.
export function updateSprite(s, dt, player, isNight) {
  if (s.hp <= 0) {
    s.respawnT -= dt;
    if (s.respawnT <= 0) { s.hp = 3; s.x = s.homeX; s.y = s.homeY; }
    return false;
  }
  s.hitFlash = Math.max(0, s.hitFlash - dt * 5);
  const dx = player.x - s.x, dy = player.y - s.y;
  const dist = Math.hypot(dx, dy);
  const aggro = isNight ? 460 : 320;
  let tx = 0, ty = 0;
  if (dist < aggro && !player.driving) {
    const speed = isNight ? 150 : 118;
    tx = (dx / (dist || 1)) * speed;
    ty = (dy / (dist || 1)) * speed;
    s.angle = Math.atan2(dy, dx);
  } else {
    const hx = s.homeX - s.x, hy = s.homeY - s.y;
    if (Math.hypot(hx, hy) > 60) { tx = hx * 0.4; ty = hy * 0.4; }
  }
  // Knockback decays into the chase velocity.
  s.vx += (tx - s.vx) * Math.min(1, dt * 2.2);
  s.vy += (ty - s.vy) * Math.min(1, dt * 2.2);
  s.x += s.vx * dt; s.y += s.vy * dt;
  return dist < 42 && !player.driving;
}

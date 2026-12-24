// main.js — Emberfall Vale game loop and state: wires input, world, quests,
// entities, rendering, HUD, audio, saving and the screenshot staging hooks.
import { CAMERA, DAY, SAVE_KEY } from './config.js';
import { LANDMARKS, SHARDS, BEACONS, START, CART_START, nearestRegion, landmarkById } from './world-data.js';
import { paintGround, scatterProps, makeRng, biomeAt } from './terrain.js';
import { Input } from './input.js';
import { ValeAudio } from './audio.js';
import { Player } from './player.js';
import { WindCart } from './vehicle.js';
import { QuestLog } from './quests.js';
import { makeVillagers, makeWildlife, makeSprites, updateVillager, updateAnimal, updateBird, updateSprite } from './entities.js';
import {
  drawGround, drawRoute, drawProp, drawLandmark, drawBeacons, drawShard,
  drawPerson, drawCart, drawAnimal, drawBird, drawSprite, drawParticles, drawAtmosphere,
} from './render.js';
import { makeMapCanvas, drawMinimap, drawFullMap } from './map.js';
import {
  drawQuestCard, drawCompass, drawVitals, drawClockAndRegion, drawControlsHint,
  drawPrompt, drawToasts, drawDialogue, drawTitle, drawHelp, drawPause, drawVictory,
} from './hud.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const view = { w: 1280, h: 720 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const input = new Input(canvas);
const audio = new ValeAudio();
const rng = makeRng(987654);
const groundCanvas = paintGround();
const props = scatterProps();
const { animals, birds } = makeWildlife();

const state = {
  mode: 'title', // title | play | map | help | pause | victory
  player: new Player(START.x, START.y),
  cart: new WindCart(CART_START.x, CART_START.y, CART_START.angle),
  quests: new QuestLog(),
  villagers: makeVillagers(),
  sprites: makeSprites(),
  shards: SHARDS,
  particles: [],
  toasts: [],
  dialogue: null,
  objective: null,
  hour: DAY.startHour,
  weather: 'clear',
  weatherT: 150,
  region: nearestRegion(START.x, START.y),
  cam: { x: START.x, y: START.y - 120, zoom: CAMERA.zoomOnFoot },
  mapCanvas: makeMapCanvas(groundCanvas),
  mouse: input.mouse,
  hasSave: false,
  playButton: null,
  saveT: 0,
  time: 0,
};
state.player.discovered.add('bramblewick');

function toast(text, big = false, seconds = 4.2) {
  state.toasts.push({ text, big, life: seconds, maxLife: seconds });
  if (state.toasts.length > 3) state.toasts.shift();
}

function refreshObjective() {
  // Skip beacon stages whose beacon was lit out of order.
  let q = state.quests.current();
  while (q && q.beacon && state.quests.litBeacons.has(q.beacon)) {
    state.quests.stage += 1;
    if (state.quests.stage >= 8) state.quests.finished = true;
    q = state.quests.current();
  }
  state.objective = state.quests.objective();
}

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      player: {
        x: state.player.x, y: state.player.y, coins: state.player.coins,
        shards: [...state.player.shards], discovered: [...state.player.discovered],
        health: state.player.health,
      },
      cart: { x: state.cart.x, y: state.cart.y, angle: state.cart.angle },
      quests: state.quests.serialize(),
      hour: state.hour,
    }));
    state.hasSave = true;
  } catch { /* private mode: play on without saving */ }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    Object.assign(state.player, {
      x: data.player.x, y: data.player.y, coins: data.player.coins || 0,
      health: data.player.health || 100,
    });
    state.player.shards = new Set(data.player.shards || []);
    state.player.discovered = new Set(data.player.discovered || ['bramblewick']);
    Object.assign(state.cart, data.cart || {});
    state.quests.restore(data.quests);
    state.hour = data.hour ?? DAY.startHour;
    state.hasSave = true;
    return true;
  } catch { return false; }
}

function completeStage(kind, payload) {
  const done = state.quests.tryAdvance(kind, payload);
  if (!done) return null;
  if (done.reward) {
    state.player.coins += done.reward;
    toast(`Quest complete: ${done.title}  ·  +${done.reward} coins`, true);
    audio.coin();
  } else {
    toast(`Quest complete: ${done.title}`, true);
  }
  audio.questDone();
  refreshObjective();
  const next = state.quests.current();
  if (next) setTimeout(() => toast('New quest: ' + next.title), 900);
  if (state.quests.finished) {
    state.mode = 'victory';
    audio.beaconLit();
  }
  saveGame();
  return done;
}

function nearestInteractable() {
  const p = state.player;
  if (p.driving) return { kind: 'exit-cart', label: 'E — climb down from the wind-cart' };
  const cartDist = Math.hypot(state.cart.x - p.x, state.cart.y - p.y);
  if (cartDist < 95) return { kind: 'enter-cart', label: 'E — board the wind-cart (sail the roads!)' };
  for (const b of BEACONS) {
    if (!state.quests.litBeacons.has(b.id) && Math.hypot(b.x - p.x, b.y - p.y) < 105) {
      const lm = landmarkById(b.landmark);
      return { kind: 'beacon', beacon: b, label: `E — light the ${lm.name} beacon 🔥` };
    }
  }
  for (const v of state.villagers) {
    if (Math.hypot(v.x - p.x, v.y - p.y) < 92) {
      return { kind: 'talk', villager: v, label: `E — talk to ${v.name} (${v.role})` };
    }
  }
  return null;
}

function interact() {
  if (state.dialogue) { state.dialogue = null; return; }
  const target = nearestInteractable();
  if (!target) return;
  const p = state.player;
  if (target.kind === 'enter-cart') {
    p.driving = true;
    state.cart.occupied = true;
    p.x = state.cart.x; p.y = state.cart.y;
    toast('Wind-cart: W/S drive · A/D steer · Space handbrake');
    completeStage('enter-cart');
  } else if (target.kind === 'exit-cart') {
    p.driving = false;
    state.cart.occupied = false;
    p.x = state.cart.x + Math.cos(state.cart.angle + Math.PI / 2) * 62;
    p.y = state.cart.y + Math.sin(state.cart.angle + Math.PI / 2) * 62;
    p.vx = 0; p.vy = 0;
  } else if (target.kind === 'beacon') {
    state.quests.litBeacons.add(target.beacon.id);
    audio.beaconLit();
    burst(target.beacon.x, target.beacon.y - 60, '255,190,90', 42);
    const lm = landmarkById(target.beacon.landmark);
    toast(`🔥 Beacon lit — ${lm.name} (${state.quests.litBeacons.size}/5)`, true, 5);
    if (!completeStage('light-beacon', target.beacon.id)) refreshObjective();
    saveGame();
  } else if (target.kind === 'talk') {
    const v = target.villager;
    audio.talk();
    const q = state.quests.current();
    let text = v.line;
    if (v.name === 'Wren' && q && (q.id === 'wren' || q.id === 'home')) text = q.detail;
    else if (v.name === 'Wren' && q) text = q.detail + ' Follow the golden route, and mind the sprites off-road.';
    state.dialogue = { name: v.name, role: v.role, text };
    if (v.name === 'Wren') completeStage('talk-wren');
  }
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, sp = 40 + rng() * 190;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 60,
      life: 0.8 + rng() * 0.9, maxLife: 1.6, size: 5 + rng() * 7, color,
      height: 40 + rng() * 50,
    });
  }
}

function swingSword() {
  if (!state.player.trySwing()) return;
  audio.swing();
  const p = state.player;
  for (const s of state.sprites) {
    if (s.hp <= 0) continue;
    const dist = Math.hypot(s.x - p.x, s.y - p.y);
    if (dist > 105) continue;
    const toSprite = Math.atan2(s.y - p.y, s.x - p.x);
    let diff = toSprite - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.25 && dist > 46) continue;
    s.hp -= 1;
    s.hitFlash = 1;
    s.vx += Math.cos(toSprite) * 340;
    s.vy += Math.sin(toSprite) * 340;
    audio.hit();
    burst(s.x, s.y - 30, '150,120,200', 12);
    if (s.hp <= 0) {
      s.respawnT = 75;
      const loot = 12 + Math.floor(rng() * 14);
      p.coins += loot;
      toast(`Thorn-sprite unravelled · +${loot} coins`);
      audio.coin();
      burst(s.x, s.y - 30, '255,200,100', 26);
    }
  }
}

function update(dt) {
  state.time += dt;
  const t = state.time;
  const p = state.player;

  // Clock and weather.
  state.hour = (state.hour + (dt / DAY.lengthSeconds) * 24) % 24;
  state.weatherT -= dt;
  if (state.weatherT <= 0) {
    state.weatherT = 130 + rng() * 160;
    state.weather = state.weather === 'rain' ? 'clear' : (rng() < 0.4 ? 'rain' : 'clear');
    if (state.weather === 'rain') toast('Rain rolls over the Vale…');
  }
  audio.update(t, state.hour, state.weather);

  if (state.mode === 'play' && !state.staged) {
    if (p.driving) {
      state.cart.update(dt, input, props, audio, state.particles);
      p.x = state.cart.x; p.y = state.cart.y;
      p.angle = state.cart.angle;
      // Running over a sprite scatters it.
      for (const s of state.sprites) {
        if (s.hp > 0 && Math.hypot(s.x - p.x, s.y - p.y) < 58 && state.cart.speed > 240) {
          s.hp = 0; s.respawnT = 75;
          toast('The wind-cart scatters a thorn-sprite!');
          burst(s.x, s.y - 30, '150,120,200', 22);
        }
      }
    } else {
      p.update(dt, input, props, audio);
      state.cart.update(dt, input, props, null, null);
    }

    if (input.tapped('e')) interact();
    if (input.tapped('f') || (input.mouse.clicked && !state.dialogue)) swingSword();
    if (input.mouse.clicked && state.dialogue) state.dialogue = null;

    // Shard pickups.
    for (const shard of state.shards) {
      if (p.shards.has(shard.id)) continue;
      if (Math.hypot(shard.x - p.x, shard.y - p.y) < 62) {
        p.shards.add(shard.id);
        p.coins += 15;
        audio.pickup();
        toast(`◆ Sky shard found (${p.shards.size}/${state.shards.length}) · +15 coins`);
        burst(shard.x, shard.y - 30, '150,225,255', 20);
        saveGame();
      }
    }
    // Landmark discovery.
    for (const lm of LANDMARKS) {
      if (!p.discovered.has(lm.id) && Math.hypot(lm.x - p.x, lm.y - p.y) < 340) {
        p.discovered.add(lm.id);
        audio.discover();
        toast(`✦ Discovered: ${lm.name}`, true, 4.6);
        setTimeout(() => toast(lm.blurb), 1000);
        saveGame();
      }
    }
    // Region changes.
    const region = nearestRegion(p.x, p.y);
    if (region.id !== state.region.id) {
      state.region = region;
      toast(region.name, true, 3.4);
    }
  }

  // Living world keeps moving behind title / map / pause-lite overlays.
  const isNight = state.hour >= 19.5 || state.hour < 5.5;
  if (!state.staged) {
    for (const v of state.villagers) updateVillager(v, dt, p, rng);
    for (const a of animals) updateAnimal(a, dt, p, rng);
  }
  for (const b of birds) updateBird(b, dt, t);
  if (state.mode === 'play' && !state.staged) {
    for (const s of state.sprites) {
      if (updateSprite(s, dt, p, isNight) && p.takeHit(isNight ? 11 : 8)) {
        audio.hurt();
        toast('A thorn-sprite stings you! Swing with click / F.');
      }
    }
  }

  // Particles.
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= Math.exp(-2.2 * dt); pt.vy *= Math.exp(-2.2 * dt);
    if (pt.height) pt.height = Math.max(0, pt.height - dt * 46);
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const toastItem of state.toasts) toastItem.life -= dt;
  state.toasts = state.toasts.filter((x) => x.life > 0);

  // Camera: follow with look-ahead, ease zoom between foot and cart.
  const focus = p.driving ? state.cart : p;
  const targetZoom = state.mode === 'title' ? 0.55 : (p.driving ? CAMERA.zoomDriving : CAMERA.zoomOnFoot);
  const lookX = (focus.vx || 0) * 0.32, lookY = (focus.vy || 0) * 0.32;
  const k = 1 - Math.exp(-CAMERA.smoothing * dt);
  state.cam.x += (focus.x + lookX - state.cam.x) * k;
  state.cam.y += (focus.y + lookY - 30 - state.cam.y) * k;
  state.cam.zoom += (targetZoom - state.cam.zoom) * (1 - Math.exp(-2.4 * dt));
  const halfW = view.w / 2 / state.cam.zoom, halfH = view.h / 2 / state.cam.zoom / CAMERA.squash;
  state.cam.x = Math.max(halfW * 0.95, Math.min(3600 - halfW * 0.95, state.cam.x));
  state.cam.y = Math.max(halfH * 0.95, Math.min(3600 - halfH * 0.95, state.cam.y));

  state.saveT -= dt;
  if (state.mode === 'play' && state.saveT <= 0) { state.saveT = 6; saveGame(); }
}

function render() {
  const t = state.time;
  const cam = state.cam;
  drawGround(ctx, cam, view, groundCanvas, t);
  for (const shard of state.shards) {
    if (!state.player.shards.has(shard.id)) drawShard(ctx, cam, view, shard, t);
  }

  // Depth-sorted drawables: props, landmarks, people, animals, cart, player.
  const drawables = [];
  const viewR = Math.max(view.w, view.h) / cam.zoom;
  for (const prop of props) {
    if (Math.abs(prop.x - cam.x) < viewR && Math.abs(prop.y - cam.y) < viewR) {
      drawables.push({ y: prop.y, draw: () => drawProp(ctx, cam, view, prop, t) });
    }
  }
  for (const lm of LANDMARKS) {
    drawables.push({
      y: lm.y + 6,
      draw: () => drawLandmark(ctx, cam, view, lm, t, state.player.discovered.has(lm.id)),
    });
  }
  for (const v of state.villagers) {
    drawables.push({
      y: v.y,
      draw: () => drawPerson(ctx, cam, view, v, {
        color: v.color, name: Math.hypot(v.x - state.player.x, v.y - state.player.y) < 330 ? v.name : null,
      }, t),
    });
  }
  for (const a of animals) drawables.push({ y: a.y, draw: () => drawAnimal(ctx, cam, view, a, t) });
  for (const s of state.sprites) drawables.push({ y: s.y, draw: () => drawSprite(ctx, cam, view, s, t) });
  drawables.push({
    y: state.cart.y + 4,
    draw: () => drawCart(ctx, cam, view, state.cart, t, state.player.driving),
  });
  if (!state.player.driving) {
    drawables.push({
      y: state.player.y + 2,
      draw: () => drawPerson(ctx, cam, view, state.player, {
        color: '#2e6b6e', hood: '#24555a', lantern: true,
        swingT: state.player.swingT, hurtT: state.player.hurtT,
        swimming: state.player.swimming,
      }, t),
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  if (state.mode !== 'title') drawRoute(ctx, cam, view, state.player, state.objective, t);

  const currentQuest = state.quests.current();
  drawBeacons(ctx, cam, view, state.quests.litBeacons, t, currentQuest ? currentQuest.beacon : null);
  for (const b of birds) drawBird(ctx, cam, view, b, t);
  drawParticles(ctx, cam, view, state.particles);
  drawAtmosphere(ctx, view, state.hour, state.weather, t);

  if (state.mode === 'title') {
    state.playButton = drawTitle(ctx, view, state, t);
    return;
  }
  if (state.mode !== 'map') {
    drawQuestCard(ctx, view, state);
    drawCompass(ctx, view, state);
    drawMinimap(ctx, view, state, t);
    drawVitals(ctx, view, state);
    drawClockAndRegion(ctx, view, state);
    drawControlsHint(ctx, view, state);
  }
  if (state.mode === 'play' && !state.dialogue) {
    const target = nearestInteractable();
    drawPrompt(ctx, view, target ? target.label : null);
  }
  drawDialogue(ctx, view, state.dialogue);
  drawToasts(ctx, view, state.toasts);
  if (state.mode === 'map') drawFullMap(ctx, view, state, t);
  if (state.mode === 'help') drawHelp(ctx, view);
  if (state.mode === 'pause') drawPause(ctx, view);
  if (state.mode === 'victory') drawVictory(ctx, view, state);
}

function handleModeKeys() {
  if (input.anyKey || input.mouse.clicked) audio.unlock();
  if (input.tapped('n')) toast(audio.toggleMute() ? 'Sound off' : 'Sound on');
  if (state.mode === 'title') {
    const b = state.playButton;
    const clickedPlay = input.mouse.clicked && b &&
      input.mouse.x >= b.x && input.mouse.x <= b.x + b.w &&
      input.mouse.y >= b.y && input.mouse.y <= b.y + b.h;
    if (input.tapped('r')) {
      try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
      window.location.reload();
    }
    if (clickedPlay || input.tapped('enter', ' ')) {
      state.mode = 'play';
      toast('Follow the golden route — Wren waits by the well.', false, 5);
    }
    return;
  }
  if (state.mode === 'victory') {
    if (input.mouse.clicked || input.tapped('enter', 'e')) state.mode = 'play';
    return;
  }
  if (input.tapped('m')) state.mode = state.mode === 'map' ? 'play' : 'map';
  else if (input.tapped('h')) state.mode = state.mode === 'help' ? 'play' : 'help';
  else if (input.tapped('p')) state.mode = state.mode === 'pause' ? 'play' : 'pause';
  else if (input.tapped('escape')) state.mode = state.mode === 'play' ? 'pause' : 'play';
}

// Screenshot staging: ?shot=cover|map|cart|beacon poses a real game state
// (same code paths, no compositing) so captures show the game at its best.
function stageShot(name) {
  const p = state.player;
  state.staged = true; // pose holds still; ambient life and light still animate
  state.mode = 'play';
  state.weather = 'clear';
  state.weatherT = 9999;
  if (name === 'cover') {
    p.x = 1175; p.y = 2190; p.angle = -0.62; p.coins = 85;
    p.discovered = new Set(['bramblewick', 'spire']);
    p.shards = new Set(['shard-10', 'shard-18']);
    state.cart.x = 1075; state.cart.y = 2295; state.cart.angle = -0.55;
    state.quests.stage = 2;
    state.hour = 10.2;
    toast('✦ Discovered: The Lantern Spire', true, 99);
  } else if (name === 'map') {
    p.x = 1700; p.y = 1500; p.coins = 240;
    p.discovered = new Set(['bramblewick', 'spire', 'chapel', 'standing', 'pinegate']);
    p.shards = new Set(['shard-0', 'shard-5', 'shard-7', 'shard-10', 'shard-14', 'shard-18']);
    state.quests.stage = 4;
    state.quests.litBeacons = new Set(['beacon-spire', 'beacon-chapel']);
    state.hour = 11;
    state.mode = 'map';
  } else if (name === 'cart') {
    p.driving = true;
    state.cart.occupied = true;
    state.cart.x = 2385; state.cart.y = 2665; state.cart.angle = 0.5;
    state.cart.vx = 440; state.cart.vy = 240;
    p.x = state.cart.x; p.y = state.cart.y; p.coins = 390;
    p.discovered = new Set(['bramblewick', 'spire', 'chapel', 'observatory', 'frostwatch', 'port']);
    p.shards = new Set(['shard-0', 'shard-2', 'shard-10', 'shard-12']);
    state.quests.stage = 6;
    state.quests.litBeacons = new Set(['beacon-spire', 'beacon-chapel', 'beacon-observatory', 'beacon-frostwatch']);
    state.hour = 15.6;
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        x: state.cart.x - i * 17 + (rng() - 0.5) * 40,
        y: state.cart.y - i * 8 + (rng() - 0.5) * 34,
        vx: 0, vy: 0, life: 0.9, maxLife: 0.9, size: 8 + rng() * 10, color: '205,180,135',
      });
    }
    toast('Saffron Dunes', true, 99);
  } else if (name === 'beacon') {
    p.x = 1755; p.y = 795; p.angle = -0.55; p.coins = 310;
    p.discovered = new Set(['bramblewick', 'spire', 'chapel', 'observatory']);
    p.shards = new Set(['shard-5', 'shard-13', 'shard-17']);
    state.cart.x = 1660; state.cart.y = 855; state.cart.angle = -0.9;
    state.quests.stage = 5;
    state.quests.litBeacons = new Set(['beacon-spire', 'beacon-chapel', 'beacon-observatory']);
    state.hour = 18.05;
    burst(1965, 520, '255,190,90', 30);
    toast('🔥 Beacon lit — Ember Observatory (3/5)', true, 99);
  } else {
    state.mode = 'title';
  }
  state.region = nearestRegion(p.x, p.y);
  state.cam.x = p.x; state.cam.y = p.y - 30;
  state.cam.zoom = p.driving ? CAMERA.zoomDriving : CAMERA.zoomOnFoot;
  refreshObjective();
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  stageShot(shot);
} else {
  loadGame();
  refreshObjective();
  state.cam.x = state.player.x;
  state.cam.y = state.player.y - 120;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleModeKeys();
  if (state.mode !== 'pause') update(dt);
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local verification (headless checks read this; not gameplay).
window.__emberfall = { state, biomeAt };

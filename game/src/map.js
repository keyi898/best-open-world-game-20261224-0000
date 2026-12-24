// map.js — the circular minimap with its golden route, and the full
// parchment map (M) that matches the world: biomes, roads, landmarks,
// beacons, shards and the quest objective.
import { WORLD, COLORS } from './config.js';
import { LANDMARKS, ROADS, BEACONS, REGIONS } from './world-data.js';
import { roundRect } from './render.js';

// A tiny painted copy of the world for maps, built from the ground canvas.
export function makeMapCanvas(groundCanvas) {
  const c = document.createElement('canvas');
  c.width = 720; c.height = 720;
  const ctx = c.getContext('2d');
  ctx.drawImage(groundCanvas, 0, 0, 720, 720);
  return c;
}

const toMap = (x, y, rect) => ({
  x: rect.x + (x / WORLD.width) * rect.w,
  y: rect.y + (y / WORLD.height) * rect.h,
});

function drawRoads(ctx, rect, width, style) {
  ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([x, y], i) => {
      const p = toMap(x, y, rect);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
}

function marker(ctx, x, y, r, fill, ring = '#1c2430') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = ring; ctx.lineWidth = 1.6; ctx.stroke();
}

function objectiveDiamond(ctx, x, y, r, t) {
  const bob = Math.sin(t * 3.4) * 3;
  ctx.save(); ctx.translate(x, y + bob); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffd76b';
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.strokeStyle = '#7a5410'; ctx.lineWidth = 2; ctx.strokeRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,215,107,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r * 2.1 + Math.sin(t * 3.4) * 2.5, 0, Math.PI * 2); ctx.stroke();
}

export function drawMinimap(ctx, view, state, t) {
  const R = 92;
  const cx = view.w - R - 22, cy = R + 22;
  const range = 1150; // world units across the minimap diameter
  const scale = (R * 2) / range;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#79a84f'; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  const sx = (state.player.x - range / 2) / WORLD.width * 720;
  const sy = (state.player.y - range / 2) / WORLD.height * 720;
  ctx.drawImage(state.mapCanvas, sx, sy, range / WORLD.width * 720, range / WORLD.height * 720,
    cx - R, cy - R, R * 2, R * 2);
  const rect = { x: cx - state.player.x * scale, y: cy - state.player.y * scale, w: WORLD.width * scale, h: WORLD.height * scale };
  drawRoads(ctx, rect, 3.4, 'rgba(240,222,180,0.9)');
  // Golden route to the objective.
  const obj = state.objective;
  if (obj) {
    const p = toMap(obj.x, obj.y, rect);
    ctx.strokeStyle = 'rgba(255,196,64,0.95)'; ctx.lineWidth = 3.4;
    ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t * 26;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.setLineDash([]);
    const clamped = clampToCircle(p, cx, cy, R - 14);
    objectiveDiamond(ctx, clamped.x, clamped.y, 6.5, t);
  }
  for (const lm of LANDMARKS) {
    if (!state.player.discovered.has(lm.id)) continue;
    const p = toMap(lm.x, lm.y, rect);
    if (Math.hypot(p.x - cx, p.y - cy) < R - 6) marker(ctx, p.x, p.y, 4, '#f3e5c3');
  }
  for (const b of BEACONS) {
    const p = toMap(b.x, b.y, rect);
    if (Math.hypot(p.x - cx, p.y - cy) < R - 6) {
      marker(ctx, p.x, p.y, 4.6, state.quests.litBeacons.has(b.id) ? '#ff9a3d' : '#5d5648');
    }
  }
  // Cart marker when on foot.
  if (!state.player.driving) {
    const p = toMap(state.cart.x, state.cart.y, rect);
    if (Math.hypot(p.x - cx, p.y - cy) < R - 8) marker(ctx, p.x, p.y, 5, '#7ec8e3');
  }
  // Player arrow.
  ctx.save(); ctx.translate(cx, cy);
  ctx.rotate(state.player.driving ? state.cart.angle : state.player.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -6.5); ctx.lineTo(-3.5, 0); ctx.lineTo(-7, 6.5);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#1c2430'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
  ctx.restore();
  // Rim, compass rose N, region label.
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(18,24,34,0.85)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, R + 4, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, cx - 15, cy - R - 17, 30, 24, 7); ctx.fill();
  ctx.fillStyle = '#ffd76b'; ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - R - 4);
}

function clampToCircle(p, cx, cy, r) {
  const dx = p.x - cx, dy = p.y - cy;
  const d = Math.hypot(dx, dy);
  if (d <= r) return p;
  return { x: cx + (dx / d) * r, y: cy + (dy / d) * r };
}

export function drawFullMap(ctx, view, state, t) {
  ctx.fillStyle = 'rgba(10,14,20,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  const size = Math.min(view.h - 150, view.w - 430);
  const rect = { x: (view.w - size) / 2 - 110, y: (view.h - size) / 2 + 34, w: size, h: size };
  // Parchment frame.
  ctx.fillStyle = '#e8d5a8';
  roundRect(ctx, rect.x - 26, rect.y - 26, size + 52, size + 52, 14); ctx.fill();
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save();
  roundRect(ctx, rect.x, rect.y, size, size, 8); ctx.clip();
  ctx.drawImage(state.mapCanvas, rect.x, rect.y, size, size);
  drawRoads(ctx, rect, Math.max(2.4, size / 210), 'rgba(243,229,195,0.95)');
  // Route from player to objective.
  const obj = state.objective;
  const pp = toMap(state.player.x, state.player.y, rect);
  if (obj) {
    const op = toMap(obj.x, obj.y, rect);
    ctx.strokeStyle = 'rgba(255,170,40,0.95)'; ctx.lineWidth = 3.6;
    ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.moveTo(pp.x, pp.y);
    ctx.quadraticCurveTo((pp.x + op.x) / 2, Math.min(pp.y, op.y) - 26, op.x, op.y);
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
  // Region names in faded ink.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const r of REGIONS) {
    const p = toMap(r.x, r.y, rect);
    ctx.font = 'italic 600 15px Georgia, serif';
    ctx.fillStyle = 'rgba(60,45,25,0.62)';
    ctx.fillText(r.name.toUpperCase(), p.x, p.y - 26);
  }
  // Landmarks: discovered get names, the rest are rumours ("?").
  for (const lm of LANDMARKS) {
    const p = toMap(lm.x, lm.y, rect);
    const known = state.player.discovered.has(lm.id);
    marker(ctx, p.x, p.y, known ? 6 : 5, known ? '#f3e5c3' : 'rgba(90,80,60,0.75)');
    ctx.font = '600 14.5px Georgia, serif';
    ctx.fillStyle = known ? '#2a2118' : 'rgba(60,50,35,0.8)';
    ctx.fillText(known ? lm.name : '?', p.x, p.y + 17);
  }
  for (const b of BEACONS) {
    const p = toMap(b.x, b.y, rect);
    const lit = state.quests.litBeacons.has(b.id);
    if (lit) {
      const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
      grad.addColorStop(0, 'rgba(255,170,70,0.8)'); grad.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.fill();
    }
    marker(ctx, p.x, p.y - 12, 5, lit ? '#ff9a3d' : '#5d5648');
  }
  // Remaining shards as faint glints.
  for (const s of state.shards) {
    if (state.player.shards.has(s.id)) continue;
    const p = toMap(s.x, s.y, rect);
    marker(ctx, p.x, p.y, 2.6, 'rgba(140,220,255,0.9)', 'rgba(30,60,80,0.6)');
  }
  if (obj) {
    const op = toMap(obj.x, obj.y, rect);
    objectiveDiamond(ctx, op.x, op.y, 8, t);
  }
  // Player.
  ctx.save(); ctx.translate(pp.x, pp.y);
  ctx.rotate(state.player.driving ? state.cart.angle : state.player.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#1c2430'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  // Title + legend panel.
  ctx.fillStyle = '#ffd76b';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 8;
  ctx.fillText('✦ Emberfall Vale ✦', rect.x + size / 2, rect.y - 48);
  ctx.shadowBlur = 0;
  const lx = rect.x + size + 52, ly = rect.y + 6;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, lx, ly, 252, 396, 12); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76b'; ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('The Lantern Road', lx + 20, ly + 34);
  ctx.font = '15.5px Georgia, serif'; ctx.fillStyle = '#f3e5c3';
  const lines = [
    `Beacons lit:  ${state.quests.litBeacons.size} / 5`,
    `Sky shards:  ${state.player.shards.size} / ${state.shards.length}`,
    `Places found:  ${state.player.discovered.size} / ${LANDMARKS.length}`,
    `Coins:  ${state.player.coins}`,
    '',
    '◆  quest objective',
    '●  beacon (orange = lit)',
    '●  landmark',
    '·  sky shard glint',
    '',
    'Roads are faster than',
    'fields — for boots and',
    'wheels alike.',
    '',
    'M / Esc — close map',
  ];
  lines.forEach((line, i) => ctx.fillText(line, lx + 20, ly + 68 + i * 22));
}

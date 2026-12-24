// hud.js — quest card, compass ribbon, vitals, prompts, toasts, title and
// help overlays. Drawn on canvas so screenshots carry the whole game state.
import { COLORS } from './config.js';
import { LANDMARKS } from './world-data.js';
import { roundRect } from './render.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 1.6; ctx.stroke();
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 3) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      lines++; line = word;
      if (lines >= maxLines) return lines;
    } else line = test;
  }
  if (line && lines < maxLines) { ctx.fillText(line, x, y + lines * lineH); lines++; }
  return lines;
}

export function drawQuestCard(ctx, view, state) {
  const q = state.quests.current();
  const x = 20, y = 20, w = 372;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  if (!q) {
    panel(ctx, x, y, w, 86);
    ctx.fillStyle = '#ffd76b'; ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('✦ The Lantern Road is lit', x + 18, y + 36);
    ctx.fillStyle = '#f3e5c3'; ctx.font = '15.5px Georgia, serif';
    ctx.fillText('Free-roam the Vale: shards, sprites and sunsets await.', x + 18, y + 62);
    return;
  }
  const obj = state.objective;
  const dist = Math.round(Math.hypot(obj.x - state.player.x, obj.y - state.player.y) / 10);
  panel(ctx, x, y, w, 134);
  ctx.fillStyle = '#ffd76b'; ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('◆  QUEST — ' + q.giver.toUpperCase(), x + 18, y + 27);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText(q.title, x + 18, y + 54);
  ctx.fillStyle = '#e8dcc0'; ctx.font = '15.5px Georgia, serif';
  wrapText(ctx, q.text, x + 18, y + 78, w - 36, 20, 2);
  ctx.fillStyle = '#ffcf7a'; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`➤ ${obj.label} · ${dist} m`, x + 18, y + 122);
}

export function drawCompass(ctx, view, state) {
  const w = 460, x = view.w / 2 - w / 2, y = 18;
  panel(ctx, x, y, w, 40);
  const heading = state.player.driving ? state.cart.angle : state.player.angle;
  // Bearing: 0 = north. Screen offset per radian.
  const pxPerRad = w / 2.4;
  ctx.save();
  roundRect(ctx, x + 4, y + 4, w - 8, 32, 9); ctx.clip();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const dirs = [[0, 'N'], [Math.PI / 4, 'NE'], [Math.PI / 2, 'E'], [3 * Math.PI / 4, 'SE'],
    [Math.PI, 'S'], [-3 * Math.PI / 4, 'SW'], [-Math.PI / 2, 'W'], [-Math.PI / 4, 'NW']];
  for (const [bearing, label] of dirs) {
    let rel = bearing - (heading + Math.PI / 2);
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const px = view.w / 2 + rel * pxPerRad;
    if (px < x + 14 || px > x + w - 14) continue;
    ctx.fillStyle = label === 'N' ? '#ffd76b' : '#d9cdb2';
    ctx.font = label.length === 1 ? 'bold 17px Georgia, serif' : '13px Georgia, serif';
    ctx.fillText(label, px, y + 21);
  }
  // Landmark + objective ticks pull the eye along the ribbon.
  const tick = (wx, wy, color, glyph) => {
    const bearing = Math.atan2(wx - state.player.x, -(wy - state.player.y));
    let rel = bearing - (heading + Math.PI / 2);
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const px = view.w / 2 + rel * pxPerRad;
    if (px < x + 12 || px > x + w - 12) return;
    ctx.fillStyle = color; ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(glyph, px, y + 20);
  };
  for (const lm of LANDMARKS) {
    if (state.player.discovered.has(lm.id)) tick(lm.x, lm.y, 'rgba(243,229,195,0.8)', '▲');
  }
  if (state.objective) tick(state.objective.x, state.objective.y, '#ffd76b', '◆');
  ctx.restore();
  ctx.fillStyle = '#ffd76b';
  ctx.beginPath();
  ctx.moveTo(view.w / 2, y + 42); ctx.lineTo(view.w / 2 - 7, y + 54); ctx.lineTo(view.w / 2 + 7, y + 54);
  ctx.closePath(); ctx.fill();
}

export function drawVitals(ctx, view, state) {
  const x = 20, y = view.h - 96;
  panel(ctx, x, y, 300, 76);
  const bar = (by, frac, color, label) => {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, x + 52, by, 196, 13, 6); ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0.01) { roundRect(ctx, x + 52, by, 196 * Math.min(1, frac), 13, 6); ctx.fill(); }
    ctx.fillStyle = '#f3e5c3'; ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(label, x + 16, by + 11);
  };
  bar(y + 14, state.player.health / 100, '#e86a5a', '♥');
  bar(y + 36, state.player.stamina / 100, '#7ec86a', '⚡');
  ctx.font = 'bold 16px Georgia, serif'; ctx.fillStyle = '#ffd76b';
  ctx.fillText(`◉ ${state.player.coins}`, x + 16, y + 68);
  ctx.fillStyle = '#aee6ff';
  ctx.fillText(`◆ ${state.player.shards.size}/${state.shards.length} shards`, x + 96, y + 68);
  ctx.fillStyle = '#ffcf7a';
  ctx.fillText(`🔥 ${state.quests.litBeacons.size}/5`, x + 238, y + 68);
}

export function drawClockAndRegion(ctx, view, state) {
  const hour = state.hour;
  const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
  const label = `${state.region.name}  ·  ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` +
    (state.weather === 'rain' ? '  ·  rain' : '');
  ctx.font = '600 16px Georgia, serif';
  const w = ctx.measureText(label).width + 36;
  const x = view.w / 2 - w / 2, y = view.h - 52;
  panel(ctx, x, y, w, 36);
  ctx.fillStyle = '#f3e5c3'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText((hour > 6 && hour < 19 ? '☀ ' : '☾ ') + label, view.w / 2, y + 19);
}

export function drawControlsHint(ctx, view, state) {
  const lines = state.player.driving
    ? ['W/S drive · A/D steer · Space brake', 'E climb down · M map · H help']
    : ['WASD move · Shift sprint · Click/F sword', 'E interact · M map · H help · P pause'];
  const w = 330, x = view.w - w - 20, y = view.h - 92;
  panel(ctx, x, y, w, 72);
  ctx.fillStyle = '#e8dcc0'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, x + w / 2, y + 28 + i * 24));
  if (state.player.driving) {
    const kmh = Math.round(Math.abs(state.cart.forwardSpeed) * 0.14);
    ctx.fillStyle = '#ffd76b'; ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(kmh + ' km/h', x + w / 2, y - 14);
  }
}

export function drawPrompt(ctx, view, text) {
  if (!text) return;
  ctx.font = 'bold 18px Georgia, serif';
  const w = ctx.measureText(text).width + 44;
  const x = view.w / 2 - w / 2, y = view.h - 150;
  panel(ctx, x, y, w, 42);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, view.w / 2, y + 22);
}

export function drawToasts(ctx, view, toasts) {
  ctx.textAlign = 'center';
  toasts.forEach((toast, i) => {
    const alpha = Math.min(1, toast.life / 0.6, (toast.maxLife - toast.life) / 0.35 + 0.2);
    const y = 128 + i * 46;
    ctx.font = toast.big ? 'bold 27px Georgia, serif' : '600 18px Georgia, serif';
    const w = ctx.measureText(toast.text).width + 48;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    panel(ctx, view.w / 2 - w / 2, y - 24, w, toast.big ? 50 : 40);
    ctx.fillStyle = toast.big ? '#ffd76b' : '#f3e5c3';
    ctx.textBaseline = 'middle';
    ctx.fillText(toast.text, view.w / 2, y + (toast.big ? 2 : -3));
    ctx.globalAlpha = 1;
  });
}

export function drawDialogue(ctx, view, dialogue) {
  if (!dialogue) return;
  const w = Math.min(680, view.w - 80), x = view.w / 2 - w / 2, y = view.h - 238;
  panel(ctx, x, y, w, 108);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76b'; ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(dialogue.name + (dialogue.role ? '  ·  ' + dialogue.role : ''), x + 24, y + 34);
  ctx.fillStyle = '#ffffff'; ctx.font = '17.5px Georgia, serif';
  wrapText(ctx, dialogue.text, x + 24, y + 64, w - 48, 23, 2);
  ctx.fillStyle = '#cbb98a'; ctx.font = '13.5px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('E / click — continue', x + w - 20, y + 94);
}

export function drawTitle(ctx, view, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, 'rgba(12,18,30,0.55)');
  grad.addColorStop(0.55, 'rgba(12,18,30,0.18)');
  grad.addColorStop(1, 'rgba(12,18,30,0.72)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76b'; ctx.font = '600 19px Georgia, serif';
  ctx.fillText('✦  AN OPEN-WORLD LANTERN-KEEPER’S TALE  ✦', view.w / 2, view.h * 0.2);
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERFALL VALE', view.w / 2, view.h * 0.2 + 88);
  ctx.font = 'italic 600 34px Georgia, serif'; ctx.fillStyle = '#ffcf7a';
  ctx.fillText('— The Lantern Road —', view.w / 2, view.h * 0.2 + 140);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#f3e5c3'; ctx.font = '19px Georgia, serif';
  ctx.fillText('Five beacons went dark in the ember rain. You carry the last living flame.', view.w / 2, view.h * 0.2 + 188);
  ctx.fillText('Walk the meadows, sail the wind-cart over the dunes, and light every road home.', view.w / 2, view.h * 0.2 + 216);
  // Play button (mouse target computed in main.js with the same geometry).
  const bw = 300, bh = 62, bx = view.w / 2 - bw / 2, by = view.h * 0.68;
  const hover = state.mouse.x >= bx && state.mouse.x <= bx + bw && state.mouse.y >= by && state.mouse.y <= by + bh;
  ctx.fillStyle = hover ? '#e8a83d' : '#c98a2e';
  roundRect(ctx, bx, by, bw, bh, 16); ctx.fill();
  ctx.strokeStyle = '#ffd76b'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#241a08'; ctx.font = 'bold 25px Georgia, serif'; ctx.textBaseline = 'middle';
  ctx.fillText(state.hasSave ? '▶  Continue the Road' : '▶  Begin the Road', view.w / 2, by + bh / 2 + 1);
  ctx.fillStyle = 'rgba(243,229,195,0.92)'; ctx.font = '16.5px Georgia, serif';
  ctx.fillText('WASD move · Shift sprint · E interact · Click sword · M map · H help', view.w / 2, by + bh + 38);
  ctx.fillText('A whole valley to cross — village, pinewood, lake, dunes and the white heights.', view.w / 2, by + bh + 64);
  return { x: bx, y: by, w: bw, h: bh };
}

export function drawHelp(ctx, view) {
  ctx.fillStyle = 'rgba(10,14,20,0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 640, h = 560, x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76b'; ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('How to walk the Lantern Road', x + 40, y + 56);
  const rows = [
    ['W A S D / arrows', 'Move (steer the wind-cart)'],
    ['Shift', 'Sprint — watch your stamina'],
    ['E', 'Talk, light beacons, board / leave the cart'],
    ['Mouse click / F', 'Swing your sword at thorn-sprites'],
    ['Space', 'Cart handbrake (drift!)'],
    ['M', 'Full parchment map with your route'],
    ['H', 'This help'],
    ['P / Esc', 'Pause'],
    ['N', 'Mute / unmute sound'],
    ['', ''],
    ['The road', 'Follow the golden dots and the ◆ marker.'],
    ['Routes matter', 'Roads are faster; snow and sand drag;'],
    ['', 'the lake is swimmable but slow.'],
    ['Discover', '24 sky shards and 8 named places hide'],
    ['', 'off the beaten road. Sprites guard some.'],
    ['Progress', 'Saved automatically in your browser.'],
  ];
  ctx.font = '17px Georgia, serif';
  rows.forEach(([key, desc], i) => {
    ctx.fillStyle = '#ffcf7a'; ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(key, x + 40, y + 104 + i * 28);
    ctx.fillStyle = '#f3e5c3'; ctx.font = '17px Georgia, serif';
    ctx.fillText(desc, x + 252, y + 104 + i * 28);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#cbb98a'; ctx.font = '15px Georgia, serif';
  ctx.fillText('H / Esc — back to the Vale', view.w / 2, y + h - 26);
}

export function drawPause(ctx, view) {
  ctx.fillStyle = 'rgba(10,14,20,0.62)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76b'; ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('Paused', view.w / 2, view.h / 2 - 16);
  ctx.fillStyle = '#f3e5c3'; ctx.font = '18px Georgia, serif';
  ctx.fillText('The lantern waits. P / Esc to continue · H for help', view.w / 2, view.h / 2 + 28);
}

export function drawVictory(ctx, view, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.h);
  grad.addColorStop(0, 'rgba(20,16,40,0.45)');
  grad.addColorStop(1, 'rgba(20,16,40,0.8)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76b'; ctx.font = '600 20px Georgia, serif';
  ctx.fillText('✦  EVERY ROAD HOME IS LIT  ✦', view.w / 2, view.h * 0.3);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('The Vale Shines Again', view.w / 2, view.h * 0.3 + 72);
  ctx.fillStyle = '#f3e5c3'; ctx.font = '20px Georgia, serif';
  ctx.fillText(`Beacons 5/5 · Sky shards ${state.player.shards.size}/${state.shards.length} · ` +
    `Places ${state.player.discovered.size}/8 · Coins ${state.player.coins}`, view.w / 2, view.h * 0.3 + 124);
  ctx.fillText('Keep roaming for the remaining shards — or press R on the title screen to begin anew.', view.w / 2, view.h * 0.3 + 158);
  ctx.fillStyle = '#ffcf7a'; ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Click / Enter — keep exploring', view.w / 2, view.h * 0.3 + 212);
}

// render.js — draws the Vale: oblique-projected ground, sorted props and
// landmarks with real height, characters, the wind-cart, beacons, weather
// and the day-night light. Everything is vector shapes; no image assets.
import { CAMERA, WORLD } from './config.js';
import { LANDMARKS, BEACONS } from './world-data.js';
import { shade } from './terrain.js';

export function project(cam, view, x, y, height = 0) {
  return {
    x: (x - cam.x) * cam.zoom + view.w / 2,
    y: (y - cam.y) * cam.zoom * CAMERA.squash + view.h / 2 - height * cam.zoom,
  };
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

function shadow(ctx, p, rx, zoom) {
  ellipse(ctx, p.x + 6 * zoom, p.y + 3 * zoom, rx * zoom, rx * 0.34 * zoom, 'rgba(20,30,20,0.28)');
}

export function drawGround(ctx, cam, view, groundCanvas, t) {
  ctx.fillStyle = '#2f6f96';
  ctx.fillRect(0, 0, view.w, view.h);
  const halfW = view.w / 2 / cam.zoom, halfH = view.h / 2 / cam.zoom / CAMERA.squash;
  const sx = Math.max(0, cam.x - halfW), sy = Math.max(0, cam.y - halfH);
  const ex = Math.min(WORLD.width, cam.x + halfW), ey = Math.min(WORLD.height, cam.y + halfH);
  const a = project(cam, view, sx, sy), b = project(cam, view, ex, ey);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(groundCanvas, sx * 0.5, sy * 0.5, (ex - sx) * 0.5, (ey - sy) * 0.5,
    a.x, a.y, b.x - a.x, b.y - a.y);
  // Animated sparkle on water inside the view (cheap deterministic glints).
  ctx.fillStyle = 'rgba(220,242,255,0.5)';
  for (let i = 0; i < 46; i++) {
    const wx = sx + ((i * 733 + Math.floor(t * 2) * 131) % Math.max(1, ex - sx));
    const wy = sy + ((i * 389) % Math.max(1, ey - sy));
    const p = project(cam, view, wx, wy);
    if ((i + Math.floor(t * 3)) % 3 === 0) ctx.fillRect(p.x, p.y, 7 * cam.zoom, 2);
  }
}

// Dotted golden route from the player toward the objective, hugging the
// ground — the "route" the eye follows across the world.
export function drawRoute(ctx, cam, view, from, to, t) {
  if (!to) return;
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.min(60, Math.floor(dist / 70));
  for (let i = 1; i <= steps; i++) {
    const f = i / (steps + 1);
    const x = from.x + (to.x - from.x) * f;
    const y = from.y + (to.y - from.y) * f + Math.sin(f * Math.PI) * -30;
    const p = project(cam, view, x, y, 6 + Math.sin(t * 3 + i) * 3);
    const r = (8.5 - f * 2.5) * cam.zoom * (1 + 0.25 * Math.sin(t * 4 - i * 0.7));
    ellipse(ctx, p.x, p.y, r, r * 0.8, 'rgba(255,196,64,0.9)');
    ellipse(ctx, p.x, p.y, r * 0.45, r * 0.36, '#fff3c4');
  }
}

export function drawProp(ctx, cam, view, prop, t) {
  const p = project(cam, view, prop.x, prop.y);
  const z = cam.zoom, s = prop.s;
  if (p.x < -160 || p.y < -260 || p.x > view.w + 160 || p.y > view.h + 120) return;
  const sway = Math.sin(t * 1.3 + prop.seed * 20) * 2.2 * z;
  switch (prop.kind) {
    case 'pine': {
      shadow(ctx, p, 30 * s, z);
      ctx.fillStyle = '#5a4230';
      ctx.fillRect(p.x - 4 * s * z, p.y - 26 * s * z, 8 * s * z, 26 * s * z);
      const greens = prop.snowy ? ['#3d6b52', '#4d7f62', '#e8eff4'] : ['#2c5a38', '#37704a', '#44875a'];
      for (let i = 0; i < 3; i++) {
        const w = (44 - i * 11) * s * z, baseY = p.y - (18 + i * 30) * s * z;
        ctx.fillStyle = greens[i];
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2 + sway * i * 0.4, baseY);
        ctx.lineTo(p.x + w / 2 + sway * i * 0.4, baseY);
        ctx.lineTo(p.x + sway * (i + 1) * 0.5, baseY - 52 * s * z);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'oak': {
      shadow(ctx, p, 38 * s, z);
      ctx.strokeStyle = '#5f4630'; ctx.lineWidth = 9 * s * z; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + sway, p.y - 44 * s * z); ctx.stroke();
      const blobs = [[0, -78, 40], [-30, -58, 30], [30, -60, 32], [0, -52, 34]];
      blobs.forEach(([dx, dy, r], i) => {
        ellipse(ctx, p.x + dx * s * z + sway, p.y + dy * s * z, r * s * z, r * 0.82 * s * z,
          ['#4d7f35', '#5c9440', '#6aa64b', '#578c3c'][i]);
      });
      break;
    }
    case 'palm': {
      shadow(ctx, p, 26 * s, z);
      ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 7 * s * z; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + 12 * s * z, p.y - 52 * s * z, p.x + 26 * s * z + sway, p.y - 88 * s * z);
      ctx.stroke();
      ctx.strokeStyle = '#4d8f4a'; ctx.lineWidth = 5 * s * z;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + prop.seed;
        const tx = p.x + 26 * s * z + sway, ty = p.y - 88 * s * z;
        ctx.beginPath(); ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + Math.cos(a) * 34 * s * z, ty + Math.sin(a) * 14 * s * z - 12 * s * z,
          tx + Math.cos(a) * 52 * s * z, ty + Math.sin(a) * 26 * s * z + 8 * s * z);
        ctx.stroke();
      }
      break;
    }
    case 'cactus': {
      shadow(ctx, p, 16 * s, z);
      ctx.fillStyle = '#4a7a52';
      roundRect(ctx, p.x - 8 * s * z, p.y - 58 * s * z, 16 * s * z, 58 * s * z, 8 * s * z); ctx.fill();
      roundRect(ctx, p.x - 24 * s * z, p.y - 42 * s * z, 10 * s * z, 26 * s * z, 5 * s * z); ctx.fill();
      roundRect(ctx, p.x + 14 * s * z, p.y - 48 * s * z, 10 * s * z, 30 * s * z, 5 * s * z); ctx.fill();
      ellipse(ctx, p.x, p.y - 60 * s * z, 6 * s * z, 5 * s * z, '#e87a9a');
      break;
    }
    case 'boulder': {
      shadow(ctx, p, 30 * s, z);
      ctx.fillStyle = '#8d8578';
      ctx.beginPath();
      ctx.moveTo(p.x - 30 * s * z, p.y);
      ctx.lineTo(p.x - 18 * s * z, p.y - 34 * s * z);
      ctx.lineTo(p.x + 8 * s * z, p.y - 46 * s * z);
      ctx.lineTo(p.x + 30 * s * z, p.y - 18 * s * z);
      ctx.lineTo(p.x + 26 * s * z, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(p.x - 18 * s * z, p.y - 34 * s * z);
      ctx.lineTo(p.x + 8 * s * z, p.y - 46 * s * z);
      ctx.lineTo(p.x + 4 * s * z, p.y - 12 * s * z);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'house': drawHouse(ctx, p, z, s, prop.hue, t); break;
    case 'standing-stone': {
      shadow(ctx, p, 18, z);
      ctx.fillStyle = '#7d7a72';
      ctx.beginPath();
      ctx.moveTo(p.x - 13 * z, p.y); ctx.lineTo(p.x - 10 * z, p.y - 74 * z);
      ctx.lineTo(p.x + 6 * z, p.y - 84 * z); ctx.lineTo(p.x + 14 * z, p.y - 30 * z);
      ctx.lineTo(p.x + 12 * z, p.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,150,0.75)';
      ctx.fillRect(p.x - 2 * z, p.y - 58 * z, 4 * z, 20 * z); // carved rune light
      break;
    }
    case 'flowers': {
      const cols = ['#e87a9a', '#f2d06b', '#ffffff', '#b48ae0'];
      for (let i = 0; i < 7; i++) {
        const dx = Math.sin(prop.seed * 40 + i * 2.4) * 26 * z;
        const dy = Math.cos(prop.seed * 31 + i * 1.9) * 12 * z;
        ellipse(ctx, p.x + dx, p.y + dy, 4.5 * z, 3.6 * z, cols[i % 4]);
      }
      break;
    }
    case 'reed': {
      ctx.strokeStyle = '#5d8a4a'; ctx.lineWidth = 3 * z; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(p.x + i * 7 * z, p.y);
        ctx.quadraticCurveTo(p.x + i * 9 * z + sway, p.y - 22 * z, p.x + i * 11 * z + sway * 1.6, p.y - 40 * z);
        ctx.stroke();
      }
      break;
    }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHouse(ctx, p, z, s, hue, t) {
  const w = 104 * s * z, wallH = 56 * s * z, roofH = 44 * s * z;
  shadow(ctx, p, 58 * s, z);
  const wall = ['#e8dcc0', '#dfd0b4', '#e2d4c2', '#d8c8a8'][Math.floor(hue * 4) % 4];
  const roof = ['#a34a38', '#8a5a3a', '#5d7a8a', '#7a4a5d'][Math.floor(hue * 7) % 4];
  ctx.fillStyle = shade(wall, -0.12);
  ctx.fillRect(p.x + w / 2 - 14 * s * z, p.y - wallH, 14 * s * z, wallH); // side wall
  ctx.fillStyle = wall;
  ctx.fillRect(p.x - w / 2, p.y - wallH, w, wallH);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2 - 10 * s * z, p.y - wallH);
  ctx.lineTo(p.x + w / 2 + 12 * s * z, p.y - wallH);
  ctx.lineTo(p.x + 8 * s * z, p.y - wallH - roofH);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(roof, -0.18);
  ctx.beginPath();
  ctx.moveTo(p.x + 8 * s * z, p.y - wallH - roofH);
  ctx.lineTo(p.x + w / 2 + 12 * s * z, p.y - wallH);
  ctx.lineTo(p.x + w / 2 - 6 * s * z, p.y - wallH);
  ctx.closePath(); ctx.fill();
  // Door, warm windows, chimney smoke.
  ctx.fillStyle = '#6b4a30';
  ctx.fillRect(p.x - 11 * s * z, p.y - 38 * s * z, 22 * s * z, 38 * s * z);
  const glow = 0.75 + Math.sin(t * 7 + hue * 30) * 0.12;
  ctx.fillStyle = `rgba(255,196,90,${glow})`;
  ctx.fillRect(p.x - w / 2 + 14 * s * z, p.y - 40 * s * z, 16 * s * z, 16 * s * z);
  ctx.fillRect(p.x + w / 2 - 32 * s * z, p.y - 40 * s * z, 16 * s * z, 16 * s * z);
  ctx.fillStyle = '#8a7a68';
  ctx.fillRect(p.x + w / 4, p.y - wallH - roofH + 8 * s * z, 13 * s * z, 26 * s * z);
  for (let i = 0; i < 3; i++) {
    const f = ((t * 0.24 + hue + i / 3) % 1);
    ellipse(ctx, p.x + w / 4 + 7 * s * z + f * 16 * z, p.y - wallH - roofH + 2 * s * z - f * 44 * z,
      (5 + f * 10) * z, (4 + f * 8) * z, `rgba(240,240,245,${0.4 * (1 - f)})`);
  }
}

// Landmarks are the horizon anchors: tall, distinct silhouettes.
export function drawLandmark(ctx, cam, view, lm, t, discovered) {
  const p = project(cam, view, lm.x, lm.y);
  const z = cam.zoom * 1.28; // landmarks tower over trees: horizon anchors
  if (p.x < -340 || p.y < -460 || p.x > view.w + 340 || p.y > view.h + 160) return;
  shadow(ctx, p, 80, z);
  if (lm.kind === 'spire') {
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(p.x - 34 * z, p.y); ctx.lineTo(p.x - 13 * z, p.y - 300 * z);
    ctx.lineTo(p.x + 13 * z, p.y - 300 * z); ctx.lineTo(p.x + 34 * z, p.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#aeb9c4';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 300 * z); ctx.lineTo(p.x + 13 * z, p.y - 300 * z);
    ctx.lineTo(p.x + 34 * z, p.y); ctx.lineTo(p.x + 8 * z, p.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a6b8a';
    ctx.beginPath();
    ctx.moveTo(p.x - 24 * z, p.y - 296 * z); ctx.lineTo(p.x + 24 * z, p.y - 296 * z);
    ctx.lineTo(p.x, p.y - 372 * z); ctx.closePath(); ctx.fill();
    ellipse(ctx, p.x, p.y - 380 * z, 9 * z, 9 * z, '#ffd76b');
    for (let i = 0; i < 4; i++) { // lit windows spiralling up
      ctx.fillStyle = 'rgba(255,205,100,0.95)';
      ctx.fillRect(p.x + Math.sin(i * 1.7) * 12 * z - 4 * z, p.y - (70 + i * 58) * z, 8 * z, 13 * z);
    }
  } else if (lm.kind === 'observatory') {
    ctx.fillStyle = '#b8a8c8';
    ctx.fillRect(p.x - 62 * z, p.y - 120 * z, 124 * z, 120 * z);
    ctx.fillStyle = '#9a86b4';
    ctx.fillRect(p.x + 34 * z, p.y - 120 * z, 28 * z, 120 * z);
    ctx.fillStyle = '#b87333'; // copper dome
    ctx.beginPath(); ctx.arc(p.x, p.y - 120 * z, 66 * z, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#d18a4a';
    ctx.beginPath(); ctx.arc(p.x - 14 * z, p.y - 132 * z, 48 * z, Math.PI, Math.PI * 1.55); ctx.fill();
    ctx.save(); // telescope slit + tube
    ctx.translate(p.x + 26 * z, p.y - 168 * z); ctx.rotate(-0.6);
    ctx.fillStyle = '#4a3a5d'; ctx.fillRect(0, -9 * z, 96 * z, 18 * z);
    ctx.fillStyle = '#e8b64c'; ctx.fillRect(88 * z, -11 * z, 10 * z, 22 * z);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,220,140,0.95)';
    for (let i = 0; i < 3; i++) ctx.fillRect(p.x - 44 * z + i * 36 * z, p.y - 78 * z, 17 * z, 24 * z);
  } else if (lm.kind === 'keep') {
    ctx.fillStyle = '#9aa4ae';
    ctx.fillRect(p.x - 96 * z, p.y - 130 * z, 192 * z, 130 * z);
    ctx.fillStyle = '#7e8a96';
    ctx.fillRect(p.x + 58 * z, p.y - 130 * z, 38 * z, 130 * z);
    for (const dx of [-96, 58]) { // twin towers
      ctx.fillStyle = '#aab4be';
      ctx.fillRect(p.x + dx * z, p.y - 216 * z, 44 * z, 216 * z);
      ctx.fillStyle = '#4a5d7a';
      ctx.beginPath();
      ctx.moveTo(p.x + (dx - 6) * z, p.y - 216 * z);
      ctx.lineTo(p.x + (dx + 50) * z, p.y - 216 * z);
      ctx.lineTo(p.x + (dx + 22) * z, p.y - 276 * z);
      ctx.closePath(); ctx.fill();
      // Banner snapping in the mountain wind.
      ctx.fillStyle = '#b8452e';
      const wave = Math.sin(t * 5 + dx) * 6 * z;
      ctx.beginPath();
      ctx.moveTo(p.x + (dx + 22) * z, p.y - 276 * z);
      ctx.lineTo(p.x + (dx + 58) * z, p.y - 266 * z + wave);
      ctx.lineTo(p.x + (dx + 22) * z, p.y - 252 * z);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#3d4652'; // gate
    ctx.beginPath(); ctx.arc(p.x, p.y - 8 * z, 30 * z, Math.PI, 0); ctx.fill();
    ctx.fillRect(p.x - 30 * z, p.y - 8 * z, 60 * z, 8 * z);
    ctx.fillStyle = '#e9eff4'; // snow caps
    ctx.fillRect(p.x - 96 * z, p.y - 138 * z, 192 * z, 10 * z);
  } else if (lm.kind === 'chapel') {
    ctx.fillStyle = '#cfc4ae';
    ctx.fillRect(p.x - 70 * z, p.y - 96 * z, 140 * z, 96 * z);
    ctx.fillStyle = '#5d7a8a';
    ctx.beginPath();
    ctx.moveTo(p.x - 82 * z, p.y - 96 * z); ctx.lineTo(p.x + 82 * z, p.y - 96 * z);
    ctx.lineTo(p.x, p.y - 168 * z); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#bfb298';
    ctx.fillRect(p.x - 22 * z, p.y - 238 * z, 44 * z, 150 * z); // bell tower
    ctx.fillStyle = '#4a6b7a';
    ctx.beginPath();
    ctx.moveTo(p.x - 30 * z, p.y - 238 * z); ctx.lineTo(p.x + 30 * z, p.y - 238 * z);
    ctx.lineTo(p.x, p.y - 300 * z); ctx.closePath(); ctx.fill();
    ellipse(ctx, p.x, p.y - 196 * z, 13 * z, 17 * z, '#e8b64c'); // the bell
    ctx.fillStyle = 'rgba(140,200,230,0.9)'; // tall arched windows
    for (const dx of [-46, 30]) {
      ctx.beginPath(); ctx.arc(p.x + (dx + 8) * z, p.y - 62 * z, 9 * z, Math.PI, 0);
      ctx.fillRect(p.x + dx * z, p.y - 62 * z, 16 * z, 44 * z); ctx.fill();
    }
  } else if (lm.kind === 'port') {
    // Docks, masts and striped market awnings.
    ctx.fillStyle = '#8a6844';
    ctx.fillRect(p.x - 130 * z, p.y + 26 * z, 260 * z, 20 * z);
    for (let i = 0; i < 3; i++) {
      const bx = p.x + (-96 + i * 88) * z, bob = Math.sin(t * 1.6 + i * 2) * 4 * z;
      ctx.fillStyle = ['#a34a38', '#3a6b8a', '#5d7a3a'][i];
      ctx.beginPath();
      ctx.moveTo(bx - 38 * z, p.y + 58 * z + bob); ctx.lineTo(bx + 38 * z, p.y + 58 * z + bob);
      ctx.lineTo(bx + 24 * z, p.y + 80 * z + bob); ctx.lineTo(bx - 24 * z, p.y + 80 * z + bob);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6b4a30'; ctx.lineWidth = 4 * z;
      ctx.beginPath(); ctx.moveTo(bx, p.y + 56 * z + bob); ctx.lineTo(bx, p.y - 74 * z + bob); ctx.stroke();
      ctx.fillStyle = 'rgba(245,238,220,0.95)';
      ctx.beginPath();
      ctx.moveTo(bx + 3 * z, p.y - 70 * z + bob);
      ctx.lineTo(bx + 34 * z, p.y + 44 * z + bob);
      ctx.lineTo(bx + 3 * z, p.y + 44 * z + bob);
      ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 3; i++) {
      const ax = p.x + (-110 + i * 84) * z;
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(ax, p.y - 44 * z, 62 * z, 44 * z);
      for (let sIdx = 0; sIdx < 4; sIdx++) {
        ctx.fillStyle = sIdx % 2 ? '#f3e5c3' : '#c95a3a';
        ctx.beginPath();
        ctx.moveTo(ax + (sIdx * 16 - 4) * z, p.y - 44 * z);
        ctx.lineTo(ax + (sIdx * 16 + 12) * z, p.y - 44 * z);
        ctx.lineTo(ax + (sIdx * 16 + 8) * z, p.y - 66 * z);
        ctx.lineTo(ax + (sIdx * 16) * z, p.y - 66 * z);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (lm.kind === 'village') {
    // The well at the heart of Bramblewick, ringed with lanterns.
    ellipse(ctx, p.x, p.y, 44 * z, 20 * z, '#9a938a');
    ellipse(ctx, p.x, p.y - 6 * z, 34 * z, 15 * z, '#2f6f96');
    ctx.strokeStyle = '#6b4a30'; ctx.lineWidth = 6 * z;
    ctx.beginPath(); ctx.moveTo(p.x - 38 * z, p.y - 4 * z); ctx.lineTo(p.x - 38 * z, p.y - 66 * z);
    ctx.moveTo(p.x + 38 * z, p.y - 4 * z); ctx.lineTo(p.x + 38 * z, p.y - 66 * z); ctx.stroke();
    ctx.fillStyle = '#a34a38';
    ctx.beginPath();
    ctx.moveTo(p.x - 52 * z, p.y - 64 * z); ctx.lineTo(p.x + 52 * z, p.y - 64 * z);
    ctx.lineTo(p.x, p.y - 98 * z); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + t * 0.15;
      const lx = p.x + Math.cos(a) * 86 * z, ly = p.y + Math.sin(a) * 34 * z;
      ellipse(ctx, lx, ly - 30 * z, 12 * z, 12 * z, 'rgba(255,190,80,0.35)');
      ellipse(ctx, lx, ly - 30 * z, 5 * z, 6 * z, '#ffd76b');
      ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 3 * z;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 24 * z); ctx.stroke();
    }
  } else if (lm.kind === 'lodge') {
    drawHouse(ctx, p, z, 1.5, 0.3, t);
    ctx.fillStyle = '#6b4a30';
    for (let i = 0; i < 4; i++) ctx.fillRect(p.x + (70 + i * 4) * z, p.y - (10 + i * 13) * z, 52 * z, 11 * z);
  } else if (lm.kind === 'stones') {
    ellipse(ctx, p.x, p.y, 120 * z, 46 * z, 'rgba(255,220,150,0.10)');
  }
  if (discovered) drawNamePlate(ctx, p.x, p.y + 26 * z, lm.name, z);
}

export function drawNamePlate(ctx, x, y, text, z = 1) {
  ctx.font = `600 ${Math.max(12, 19 * z)}px Georgia, serif`;
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = 'rgba(18,24,34,0.72)';
  roundRect(ctx, x - w / 2, y - 14, w, 27, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#f3e5c3'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Beacons: stone braziers, dark until lit, then a pillar of flame and light.
export function drawBeacons(ctx, cam, view, litSet, t, objectiveBeaconId) {
  for (const b of BEACONS) {
    const p = project(cam, view, b.x, b.y);
    const z = cam.zoom;
    if (p.x < -120 || p.y < -320 || p.x > view.w + 120 || p.y > view.h + 80) continue;
    const lit = litSet.has(b.id);
    shadow(ctx, p, 30, z);
    ctx.fillStyle = '#8d8578';
    ctx.beginPath();
    ctx.moveTo(p.x - 20 * z, p.y); ctx.lineTo(p.x - 12 * z, p.y - 74 * z);
    ctx.lineTo(p.x + 12 * z, p.y - 74 * z); ctx.lineTo(p.x + 20 * z, p.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d5648';
    ellipse(ctx, p.x, p.y - 76 * z, 24 * z, 9 * z, '#5d5648');
    if (lit) {
      const flick = Math.sin(t * 11 + b.x) * 4 * z;
      const grad = ctx.createRadialGradient(p.x, p.y - 96 * z, 4, p.x, p.y - 96 * z, 120 * z);
      grad.addColorStop(0, 'rgba(255,190,90,0.55)');
      grad.addColorStop(1, 'rgba(255,140,50,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x, p.y - 96 * z, 120 * z, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath();
      ctx.moveTo(p.x - 15 * z, p.y - 78 * z);
      ctx.quadraticCurveTo(p.x - 8 * z, p.y - 118 * z, p.x + flick, p.y - 148 * z);
      ctx.quadraticCurveTo(p.x + 10 * z, p.y - 116 * z, p.x + 15 * z, p.y - 78 * z);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath();
      ctx.moveTo(p.x - 8 * z, p.y - 78 * z);
      ctx.quadraticCurveTo(p.x, p.y - 108 * z, p.x + flick * 0.6, p.y - 126 * z);
      ctx.quadraticCurveTo(p.x + 7 * z, p.y - 104 * z, p.x + 8 * z, p.y - 78 * z);
      ctx.closePath(); ctx.fill();
      // Light pillar so a lit beacon pulls the eye across the map.
      const pillar = ctx.createLinearGradient(0, p.y - 420 * z, 0, p.y - 80 * z);
      pillar.addColorStop(0, 'rgba(255,200,100,0)');
      pillar.addColorStop(1, 'rgba(255,200,100,0.20)');
      ctx.fillStyle = pillar;
      ctx.fillRect(p.x - 13 * z, p.y - 420 * z, 26 * z, 340 * z);
    } else if (b.id === objectiveBeaconId) {
      const bob = Math.sin(t * 3.2) * 8 * z;
      ctx.fillStyle = '#ffd76b';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 128 * z + bob);
      ctx.lineTo(p.x - 13 * z, p.y - 152 * z + bob);
      ctx.lineTo(p.x + 13 * z, p.y - 152 * z + bob);
      ctx.closePath(); ctx.fill();
      ellipse(ctx, p.x, p.y - 6 * z, (46 + Math.sin(t * 3.2) * 7) * z, 17 * z, 'rgba(255,200,90,0.28)');
    }
  }
}

export function drawShard(ctx, cam, view, shard, t) {
  const p = project(cam, view, shard.x, shard.y, 34 + Math.sin(t * 2.4 + shard.x) * 7);
  const z = cam.zoom;
  if (p.x < -60 || p.y < -80 || p.x > view.w + 60 || p.y > view.h + 60) return;
  const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 42 * z);
  grad.addColorStop(0, 'rgba(150,225,255,0.6)');
  grad.addColorStop(1, 'rgba(150,225,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(p.x, p.y, 42 * z, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(Math.sin(t * 1.8 + shard.y) * 0.35);
  ctx.fillStyle = '#aee6ff';
  ctx.beginPath();
  ctx.moveTo(0, -22 * z); ctx.lineTo(11 * z, 0); ctx.lineTo(0, 24 * z); ctx.lineTo(-11 * z, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8f8ff';
  ctx.beginPath();
  ctx.moveTo(0, -22 * z); ctx.lineTo(5 * z, 0); ctx.lineTo(0, 24 * z); ctx.lineTo(-3 * z, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// A cloaked figure with a lantern — player and villagers share the rig.
export function drawPerson(ctx, cam, view, person, opts, t) {
  const p = project(cam, view, person.x, person.y);
  const z = cam.zoom;
  const moving = Math.hypot(person.vx || 0, person.vy || 0) > 18;
  const cycle = person.walkCycle !== undefined ? person.walkCycle : t * (moving ? 9 : 1.6) + person.x * 0.01;
  const bob = moving ? Math.abs(Math.sin(cycle)) * 5 * z : Math.sin(t * 2 + person.x) * 1.4 * z;
  const swim = opts.swimming;
  shadow(ctx, p, 22, z);
  if (swim) {
    ellipse(ctx, p.x, p.y, 30 * z, 12 * z, 'rgba(210,240,255,0.45)');
    ellipse(ctx, p.x, p.y, 20 * z, 8 * z, 'rgba(255,255,255,0.5)');
  }
  const baseY = p.y - (swim ? 16 * z : 0) - bob;
  const legSwing = moving && !swim ? Math.sin(cycle) * 13 * z : 0;
  if (!swim) {
    ctx.strokeStyle = '#3d4652'; ctx.lineWidth = 8 * z; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 6 * z, baseY - 26 * z); ctx.lineTo(p.x - 6 * z + legSwing, p.y - bob * 0.3);
    ctx.moveTo(p.x + 6 * z, baseY - 26 * z); ctx.lineTo(p.x + 6 * z - legSwing, p.y - bob * 0.3);
    ctx.stroke();
  }
  // Cloak body.
  ctx.fillStyle = opts.color;
  ctx.beginPath();
  ctx.moveTo(p.x - 17 * z, baseY - 4 * z);
  ctx.quadraticCurveTo(p.x - 19 * z, baseY - 44 * z, p.x - 9 * z, baseY - 56 * z);
  ctx.lineTo(p.x + 9 * z, baseY - 56 * z);
  ctx.quadraticCurveTo(p.x + 19 * z, baseY - 44 * z, p.x + 17 * z, baseY - 4 * z);
  ctx.quadraticCurveTo(p.x, baseY + 3 * z, p.x - 17 * z, baseY - 4 * z);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(p.x - 2.5 * z, baseY - 54 * z, 5 * z, 48 * z); // cloak trim
  // Head + hood / hair.
  ellipse(ctx, p.x, baseY - 66 * z, 12.5 * z, 13.5 * z, '#eec39a');
  ctx.fillStyle = opts.hood || shade(opts.color, -0.25);
  ctx.beginPath(); ctx.arc(p.x, baseY - 70 * z, 13.5 * z, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(p.x - 13.5 * z, baseY - 72 * z, 27 * z, 6 * z);
  // Facing eyes (only when heading roughly toward camera / sideways).
  const fx = Math.cos(person.angle || 0), fy = Math.sin(person.angle || 0);
  if (fy > -0.35) {
    ctx.fillStyle = '#2a2118';
    ellipse(ctx, p.x + fx * 6 * z - 4.5 * z, baseY - 64 * z, 1.9 * z, 2.4 * z, '#2a2118');
    ellipse(ctx, p.x + fx * 6 * z + 4.5 * z, baseY - 64 * z, 1.9 * z, 2.4 * z, '#2a2118');
  }
  if (opts.lantern) {
    const lx = p.x + 24 * z + fx * 8 * z, ly = baseY - 30 * z + Math.sin(t * 3.4) * 3 * z;
    const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, 66 * z);
    grad.addColorStop(0, 'rgba(255,205,110,0.65)');
    grad.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(lx, ly, 66 * z, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 3.4 * z;
    ctx.beginPath(); ctx.moveTo(p.x + 12 * z, baseY - 46 * z); ctx.lineTo(lx, ly - 12 * z); ctx.stroke();
    ctx.fillStyle = '#3d4652'; ctx.fillRect(lx - 7 * z, ly - 11 * z, 14 * z, 20 * z);
    ellipse(ctx, lx, ly, 5 * z, 7 * z, '#ffd76b');
  }
  if (opts.swingT > 0) {
    const f = 1 - opts.swingT;
    const a0 = (person.angle || 0) - 1.5 + f * 2.6;
    ctx.strokeStyle = 'rgba(230,245,255,0.9)'; ctx.lineWidth = 5 * z; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a0) * 22 * z, baseY - 44 * z + Math.sin(a0) * 12 * z);
    ctx.lineTo(p.x + Math.cos(a0) * 58 * z, baseY - 44 * z + Math.sin(a0) * 30 * z);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,220,255,0.35)'; ctx.lineWidth = 13 * z;
    ctx.beginPath(); ctx.arc(p.x, baseY - 40 * z, 52 * z, a0 - 0.5, a0 + 0.15); ctx.stroke();
  }
  if (opts.hurtT > 0) {
    ellipse(ctx, p.x, baseY - 38 * z, 30 * z, 42 * z, `rgba(255,70,50,${opts.hurtT * 0.3})`);
  }
  if (opts.name) drawNamePlate(ctx, p.x, p.y + 24 * z, opts.name, z);
}

export function drawCart(ctx, cam, view, cart, t, driverVisible) {
  const p = project(cam, view, cart.x, cart.y);
  const z = cam.zoom;
  shadow(ctx, p, 52, z);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, CAMERA.squash);
  ctx.rotate(cart.angle);
  ctx.scale(z, z);
  // Wheels with spokes.
  for (const [wx, wy] of [[-30, -30], [30, -30], [-30, 30], [30, 30]]) {
    ctx.fillStyle = '#4a3826';
    ctx.beginPath(); ctx.arc(wx, wy, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3.4;
    for (let i = 0; i < 3; i++) {
      const a = cart.wheelSpin + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(wx - Math.cos(a) * 12, wy - Math.sin(a) * 12);
      ctx.lineTo(wx + Math.cos(a) * 12, wy + Math.sin(a) * 12);
      ctx.stroke();
    }
  }
  // Bed, rails, cargo crates and barrels.
  ctx.fillStyle = '#8a6844';
  roundRect(ctx, -46, -30, 92, 60, 8); ctx.fill();
  ctx.fillStyle = '#a37c50';
  roundRect(ctx, -42, -26, 84, 52, 6); ctx.fill();
  ctx.fillStyle = '#b8894f'; ctx.fillRect(-40, -22, 30, 26);
  ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 2.4; ctx.strokeRect(-40, -22, 30, 26);
  ellipse(ctx, -24, 14, 13, 13, '#7a5a34');
  ellipse(ctx, -24, 14, 9, 9, '#96703f');
  ctx.fillStyle = '#5d7a3a'; ctx.fillRect(16, 6, 24, 18); // supply sack
  ctx.restore();

  // Mast and sail rise above the bed (drawn upright, not squashed).
  const mastTop = { x: p.x, y: p.y - 128 * z };
  ctx.strokeStyle = '#6b4a30'; ctx.lineWidth = 6 * z; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x, p.y - 8 * z); ctx.lineTo(mastTop.x, mastTop.y); ctx.stroke();
  const billow = Math.sin(cart.sailFlutter) * 7 * z + Math.min(26, cart.speed * 0.05) * z;
  const sailDir = Math.cos(cart.angle) >= 0 ? 1 : -1;
  ctx.fillStyle = 'rgba(246,238,218,0.97)';
  ctx.beginPath();
  ctx.moveTo(mastTop.x, mastTop.y);
  ctx.quadraticCurveTo(mastTop.x + sailDir * (44 * z + billow), mastTop.y + 52 * z,
    mastTop.x + sailDir * 40 * z, p.y - 22 * z);
  ctx.lineTo(mastTop.x, p.y - 22 * z);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c95a3a'; // ember stripe + pennant
  ctx.beginPath();
  ctx.moveTo(mastTop.x, mastTop.y + 30 * z);
  ctx.quadraticCurveTo(mastTop.x + sailDir * (30 * z + billow * 0.8), mastTop.y + 52 * z,
    mastTop.x + sailDir * 27 * z, p.y - 22 * z);
  ctx.lineTo(mastTop.x, p.y - 22 * z);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b64c';
  const wave = Math.sin(t * 6) * 4 * z;
  ctx.beginPath();
  ctx.moveTo(mastTop.x, mastTop.y);
  ctx.lineTo(mastTop.x + sailDir * 34 * z, mastTop.y + 7 * z + wave);
  ctx.lineTo(mastTop.x, mastTop.y + 15 * z);
  ctx.closePath(); ctx.fill();
  if (driverVisible) {
    // Driver silhouette at the reins, front of the bed.
    const dx = Math.cos(cart.angle) * 30 * z, dy = Math.sin(cart.angle) * 30 * z * CAMERA.squash;
    ellipse(ctx, p.x + dx, p.y + dy - 44 * z, 13 * z, 17 * z, '#2e6b6e');
    ellipse(ctx, p.x + dx, p.y + dy - 66 * z, 11 * z, 12 * z, '#eec39a');
    ctx.fillStyle = '#24555a';
    ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy - 70 * z, 12 * z, Math.PI, 0); ctx.fill();
  }
}

export function drawAnimal(ctx, cam, view, a, t) {
  const p = project(cam, view, a.x, a.y);
  const z = cam.zoom;
  if (p.x < -80 || p.y < -80 || p.x > view.w + 80 || p.y > view.h + 80) return;
  const speed = Math.hypot(a.vx, a.vy);
  const flip = Math.cos(a.angle) < 0 ? -1 : 1;
  shadow(ctx, p, a.kind === 'deer' ? 26 : 14, z);
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(flip * z, z);
  if (a.kind === 'deer') {
    const gait = Math.sin(t * (4 + speed * 0.05) + a.x) * Math.min(1, speed / 120) * 9;
    ctx.strokeStyle = '#8a6848'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const [lx, ph] of [[-16, 0], [-9, 2.6], [15, 3.4], [21, 0.8]]) {
      ctx.beginPath(); ctx.moveTo(lx, -22);
      ctx.lineTo(lx + Math.sin(t * 9 + ph) * gait * 0.7, 0); ctx.stroke();
    }
    ellipse(ctx, 0, -30, 27, 16, '#b08154');
    ellipse(ctx, -4, -34, 18, 11, '#c09468');
    ctx.strokeStyle = '#a87a50'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(20, -38); ctx.lineTo(34, -54); ctx.stroke();
    ellipse(ctx, 38, -56, 10, 8, '#b08154');
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(34, -62); ctx.lineTo(28, -80); ctx.moveTo(31, -72); ctx.lineTo(22, -76);
    ctx.moveTo(40, -62); ctx.lineTo(38, -82); ctx.moveTo(39, -74); ctx.lineTo(48, -80);
    ctx.stroke();
    ellipse(ctx, 41, -57, 2.2, 2.6, '#241a10');
    ellipse(ctx, -27, -36, 6, 5, '#f0e6d4'); // white tail
  } else {
    const hop = Math.abs(Math.sin(t * (6 + speed * 0.04) + a.y)) * Math.min(1, speed / 140) * 12;
    ellipse(ctx, 0, -12 - hop, 16, 11, '#a89a8a');
    ellipse(ctx, 14, -18 - hop, 8.5, 8, '#b4a696');
    ctx.fillStyle = '#a89a8a';
    ellipse(ctx, 10, -34 - hop, 3.6, 13, '#a89a8a');
    ellipse(ctx, 17, -33 - hop, 3.6, 12, '#9c8e7e');
    ellipse(ctx, 16, -19 - hop, 1.8, 2.2, '#241a10');
    ellipse(ctx, -16, -14 - hop, 5, 5, '#ffffff');
  }
  ctx.restore();
}

export function drawBird(ctx, cam, view, b, t) {
  const p = project(cam, view, b.x, b.y, 150 + Math.sin(t + b.flap) * 18);
  const z = cam.zoom;
  if (p.x < -60 || p.y < -60 || p.x > view.w + 60 || p.y > view.h + 60) return;
  const flap = Math.sin(t * 10 + b.flap * 7) * 9 * z;
  ctx.strokeStyle = 'rgba(40,50,66,0.85)'; ctx.lineWidth = 3.2 * z; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - 15 * z, p.y + flap);
  ctx.quadraticCurveTo(p.x - 6 * z, p.y - 5 * z, p.x, p.y);
  ctx.quadraticCurveTo(p.x + 6 * z, p.y - 5 * z, p.x + 15 * z, p.y + flap);
  ctx.stroke();
  const gp = project(cam, view, b.x + 26, b.y + 34);
  ellipse(ctx, gp.x, gp.y, 12 * z, 4.5 * z, 'rgba(20,30,20,0.16)');
}

export function drawSprite(ctx, cam, view, s, t) {
  if (s.hp <= 0) return;
  const bobY = Math.sin(t * 3.1 + s.bob) * 8;
  const p = project(cam, view, s.x, s.y, 40 + bobY);
  const z = cam.zoom;
  if (p.x < -80 || p.y < -120 || p.x > view.w + 80 || p.y > view.h + 80) return;
  const gp = project(cam, view, s.x, s.y);
  ellipse(ctx, gp.x, gp.y, 24 * z, 9 * z, 'rgba(30,20,40,0.3)');
  const flash = s.hitFlash > 0.4;
  // Bramble body: spiky dark orb with ember eyes.
  ctx.fillStyle = flash ? '#e8e0f0' : '#2e2438';
  ctx.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + t * 0.7;
    const r = (i % 2 ? 17 : 27) * z;
    const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = flash ? '#ffffff' : '#4a3a5d'; ctx.lineWidth = 3 * z;
  for (let i = 0; i < 5; i++) {
    const a = t * 0.9 + i * 1.26;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * 14 * z, p.y + Math.sin(a) * 14 * z);
    ctx.quadraticCurveTo(p.x + Math.cos(a + 0.7) * 30 * z, p.y + Math.sin(a + 0.7) * 30 * z,
      p.x + Math.cos(a + 1.3) * 36 * z, p.y + Math.sin(a + 1.3) * 36 * z);
    ctx.stroke();
  }
  const ex = Math.cos(s.angle) * 6 * z;
  ellipse(ctx, p.x + ex - 7 * z, p.y - 3 * z, 3.4 * z, 4.4 * z, '#ffb03a');
  ellipse(ctx, p.x + ex + 7 * z, p.y - 3 * z, 3.4 * z, 4.4 * z, '#ffb03a');
  if (s.hp < 3) { // health pips
    for (let i = 0; i < 3; i++) {
      ellipse(ctx, p.x + (i - 1) * 13 * z, p.y - 40 * z, 4.4 * z, 4.4 * z,
        i < s.hp ? '#ff8a3d' : 'rgba(255,255,255,0.25)');
    }
  }
}

export function drawParticles(ctx, cam, view, particles) {
  for (const pt of particles) {
    const p = project(cam, view, pt.x, pt.y, pt.height || 0);
    const f = Math.max(0, pt.life / pt.maxLife);
    ellipse(ctx, p.x, p.y, pt.size * cam.zoom * (1.6 - f * 0.6),
      pt.size * 0.7 * cam.zoom * (1.6 - f * 0.6), `rgba(${pt.color},${0.34 * f})`);
  }
}

// Day-night tint, lantern-friendly darkness, rain streaks, vignette.
export function drawAtmosphere(ctx, view, hour, weather, t) {
  const dayness = Math.max(0, Math.min(1, Math.sin(((hour - 6) / 12) * Math.PI)));
  const dusk = Math.max(0, 1 - Math.abs(hour - 18.6) / 1.6) + Math.max(0, 1 - Math.abs(hour - 6.4) / 1.4);
  if (dayness < 1) {
    ctx.fillStyle = `rgba(16,22,52,${(1 - dayness) * 0.42})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (dusk > 0.05) {
    ctx.fillStyle = `rgba(255,130,60,${Math.min(0.2, dusk * 0.16)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (weather === 'rain') {
    ctx.fillStyle = 'rgba(70,90,120,0.16)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.strokeStyle = 'rgba(190,220,245,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 173 + t * 620) % (view.w + 80)) - 40;
      const y = ((i * 291 + t * 980) % (view.h + 60)) - 30;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
  }
  const vig = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.52, view.w / 2, view.h / 2, view.h * 0.98);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,14,22,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, view.w, view.h);
}

export { LANDMARKS };

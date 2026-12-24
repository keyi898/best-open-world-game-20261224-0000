// player.js — the lantern-bearer: weighted movement, sprint stamina,
// swimming, sword swings and taking a hit.
import { PLAYER, WORLD } from './config.js';
import { biomeAt, roadDistance } from './terrain.js';

export class Player {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.angle = -Math.PI / 2;      // facing north, toward the road
    this.health = PLAYER.healthMax;
    this.stamina = PLAYER.staminaMax;
    this.coins = 0;
    this.shards = new Set();
    this.discovered = new Set();
    this.driving = false;
    this.swingT = 0;                // sword swing animation timer
    this.swingCd = 0;
    this.hurtT = 0;
    this.stepAcc = 0;               // distance since last footstep sound
    this.swimming = false;
    this.sprinting = false;
    this.walkCycle = 0;
  }

  get speed() { return Math.hypot(this.vx, this.vy); }

  update(dt, input, props, audio) {
    const axis = input.axis();
    this.swimming = biomeAt(this.x, this.y) === 'water';
    const wantSprint = input.down('shift') && axis.active && !this.swimming;
    this.sprinting = wantSprint && this.stamina > 1;
    if (this.sprinting) this.stamina = Math.max(0, this.stamina - dt * 26);
    else this.stamina = Math.min(PLAYER.staminaMax, this.stamina + dt * (axis.active ? 9 : 18));

    // Roads are packed and fast; deep snow and sand drag at your boots.
    const biome = biomeAt(this.x, this.y);
    let terrainFactor = roadDistance(this.x, this.y) < 30 ? 1.14 : 1;
    if (biome === 'snow') terrainFactor = 0.72;
    else if (biome === 'sand') terrainFactor = 0.8;
    else if (biome === 'pinewood') terrainFactor = 0.92;

    const topSpeed = this.swimming
      ? PLAYER.swimSpeed
      : (this.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * terrainFactor;

    if (axis.active) {
      this.vx += axis.x * PLAYER.accel * dt;
      this.vy += axis.y * PLAYER.accel * dt;
      const targetAngle = Math.atan2(axis.y, axis.x);
      this.angle = turnToward(this.angle, targetAngle, dt * 11);
    }
    const damp = Math.exp(-PLAYER.friction * dt * (axis.active ? 0.35 : 1));
    this.vx *= damp; this.vy *= damp;
    const sp = this.speed;
    if (sp > topSpeed) { this.vx *= topSpeed / sp; this.vy *= topSpeed / sp; }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(30, Math.min(WORLD.width - 30, this.x));
    this.y = Math.max(30, Math.min(WORLD.height - 30, this.y));
    resolveCollisions(this, PLAYER.radius, props);

    this.walkCycle += this.speed * dt * 0.055;
    this.stepAcc += this.speed * dt;
    if (this.stepAcc > (this.sprinting ? 120 : 92) && this.speed > 40 && !this.swimming) {
      this.stepAcc = 0;
      if (audio) audio.footstep(this.sprinting);
    }

    this.swingT = Math.max(0, this.swingT - dt * 3.4);
    this.swingCd = Math.max(0, this.swingCd - dt);
    this.hurtT = Math.max(0, this.hurtT - dt * 2.2);
    this.health = Math.min(PLAYER.healthMax, this.health + dt * 1.1); // slow recovery
  }

  trySwing() {
    if (this.swingCd > 0 || this.driving) return false;
    this.swingT = 1;
    this.swingCd = 0.42;
    return true;
  }

  takeHit(amount) {
    if (this.hurtT > 0.55) return false; // brief mercy invulnerability
    this.health = Math.max(1, this.health - amount); // the Vale is kind: never below 1
    this.hurtT = 1;
    return true;
  }
}

export function turnToward(current, target, maxStep) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + Math.max(-maxStep, Math.min(maxStep, diff));
}

// Push a circle out of every solid prop it overlaps.
export function resolveCollisions(body, radius, props) {
  for (const p of props) {
    if (!p.r) continue;
    const dx = body.x - p.x, dy = body.y - p.y;
    const dist = Math.hypot(dx, dy);
    const min = radius + p.r;
    if (dist > 0.001 && dist < min) {
      body.x = p.x + (dx / dist) * min;
      body.y = p.y + (dy / dist) * min;
    }
  }
}

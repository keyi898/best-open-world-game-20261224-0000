// vehicle.js — the wind-cart: a sail-rigged wagon with drift, terrain grip
// and a wake of dust. Roads reward it; snow and deep water punish it.
import { CART, WORLD } from './config.js';
import { biomeAt, roadDistance } from './terrain.js';
import { resolveCollisions } from './player.js';

export class WindCart {
  constructor(x, y, angle) {
    this.x = x; this.y = y; this.angle = angle;
    this.vx = 0; this.vy = 0;
    this.occupied = false;
    this.wheelSpin = 0;
    this.sailFlutter = 0;
    this.creakAcc = 0;
  }

  get speed() { return Math.hypot(this.vx, this.vy); }
  get forwardSpeed() { return this.vx * Math.cos(this.angle) + this.vy * Math.sin(this.angle); }

  update(dt, input, props, audio, particles) {
    const biome = biomeAt(this.x, this.y);
    const onRoad = roadDistance(this.x, this.y) < 34;
    let grip = onRoad ? CART.grip + 1.6 : CART.grip;
    let topSpeed = CART.maxSpeed * (onRoad ? 1.12 : 0.82);
    if (biome === 'sand') { topSpeed *= 0.72; grip *= 0.8; }
    if (biome === 'snow') { topSpeed *= 0.6; grip *= 0.55; }
    if (biome === 'water') { topSpeed = 90; grip = 1.4; } // it floats, barely

    const fwd = { x: Math.cos(this.angle), y: Math.sin(this.angle) };
    const side = { x: -fwd.y, y: fwd.x };
    let vF = this.vx * fwd.x + this.vy * fwd.y;
    let vS = this.vx * side.x + this.vy * side.y;

    if (this.occupied) {
      if (input.down('w', 'arrowup')) vF += CART.accel * dt;
      if (input.down('s', 'arrowdown')) vF -= (vF > 10 ? CART.brake : CART.accel * 0.55) * dt;
      if (input.down(' ')) vF -= Math.sign(vF) * CART.brake * 1.3 * dt; // handbrake
      const steer = (input.down('d', 'arrowright') ? 1 : 0) - (input.down('a', 'arrowleft') ? 1 : 0);
      const steerAuthority = Math.min(1, Math.abs(vF) / 180) * (vF < 0 ? -1 : 1);
      this.angle += steer * CART.steerRate * steerAuthority * dt;
    }

    vF = Math.max(-CART.reverseSpeed, Math.min(topSpeed, vF));
    vF *= Math.exp(-0.32 * dt);                       // rolling resistance
    vS *= Math.exp(-grip * dt);                       // lateral grip / drift
    this.vx = fwd.x * vF + side.x * vS;
    this.vy = fwd.y * vF + side.y * vS;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(40, Math.min(WORLD.width - 40, this.x));
    this.y = Math.max(40, Math.min(WORLD.height - 40, this.y));
    resolveCollisions(this, CART.radius, props);

    this.wheelSpin += vF * dt * 0.06;
    this.sailFlutter += dt * (2 + Math.abs(vF) * 0.02);
    this.creakAcc += Math.abs(vF) * dt;
    if (this.creakAcc > 260 && audio) { this.creakAcc = 0; audio.wheelCreak(Math.abs(vF)); }

    // Dust (or spray) kicked up at speed, stronger when drifting.
    if (particles && this.speed > 170 && Math.random() < 0.65) {
      particles.push({
        x: this.x - fwd.x * 34 + (Math.random() - 0.5) * 26,
        y: this.y - fwd.y * 34 + (Math.random() - 0.5) * 26,
        vx: -this.vx * 0.12 + (Math.random() - 0.5) * 40,
        vy: -this.vy * 0.12 + (Math.random() - 0.5) * 40,
        life: 0.9, maxLife: 0.9, size: 7 + Math.random() * 9,
        color: biome === 'water' ? '210,235,250' : biome === 'snow' ? '245,248,252' : '205,180,135',
      });
    }
  }
}

// audio.js — procedural WebAudio: wind, birdsong, footsteps, cart wheels,
// chimes and a soft plucked-string motif. No audio files, no network.

export class ValeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.nextBird = 0;
    this.nextNote = 0;
    this.noteIndex = 0;
  }

  // Browsers require a user gesture; main.js calls this on first input.
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startWind();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  startWind() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { // pinkish noise via leaky integration
      const white = Math.random() * 2 - 1;
      last = last * 0.97 + white * 0.03;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = ctx.createGain(); gain.gain.value = 0.16;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(); lfo.start();
    this.windGain = gain;
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, vol, freq) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start();
  }

  footstep(running) { this.noiseBurst(0.09, running ? 0.1 : 0.06, running ? 500 : 380); }
  wheelCreak(speed) { if (speed > 60) this.noiseBurst(0.07, Math.min(0.08, speed / 6000), 240); }
  swing() { this.noiseBurst(0.16, 0.14, 1400); }
  hit() { this.tone(160, 0.18, 'triangle', 0.25, 70); this.noiseBurst(0.12, 0.16, 700); }
  hurt() { this.tone(220, 0.25, 'sawtooth', 0.12, 130); }
  pickup() { this.tone(880, 0.22, 'sine', 0.18); this.tone(1318, 0.3, 'sine', 0.14, null, 0.07); }
  coin() { this.tone(1568, 0.14, 'square', 0.06); this.tone(2093, 0.22, 'square', 0.05, null, 0.06); }
  questDone() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16, null, i * 0.11)); }
  beaconLit() { [392, 587, 784, 1175].forEach((f, i) => this.tone(f, 0.9, 'sine', 0.18, null, i * 0.14)); }
  discover() { this.tone(659, 0.4, 'triangle', 0.14); this.tone(988, 0.55, 'triangle', 0.12, null, 0.12); }
  talk() { this.tone(440 + Math.random() * 120, 0.09, 'triangle', 0.07); }

  // Ambient birds by day, crickets by night, and a slow pentatonic motif.
  update(now, hour, weather) {
    if (!this.ctx || this.muted) return;
    if (this.windGain) this.windGain.gain.value = weather === 'rain' ? 0.26 : 0.16;
    if (now > this.nextBird) {
      this.nextBird = now + 2.5 + Math.random() * 6;
      if (hour > 6 && hour < 19 && weather !== 'rain') {
        const base = 2200 + Math.random() * 1400;
        this.tone(base, 0.12, 'sine', 0.035, base * 1.3);
        this.tone(base * 1.1, 0.1, 'sine', 0.03, base * 0.9, 0.16);
      } else if (hour >= 20 || hour < 5) {
        for (let i = 0; i < 3; i++) this.tone(4200, 0.05, 'sine', 0.015, null, i * 0.09);
      }
    }
    if (now > this.nextNote) {
      this.nextNote = now + 3.2 + Math.random() * 3.5;
      const scale = [262, 294, 330, 392, 440, 523, 587];
      const f = scale[this.noteIndex % scale.length];
      this.noteIndex += [1, 2, -1, 3][Math.floor(Math.random() * 4)];
      if (this.noteIndex < 0) this.noteIndex = 2;
      this.tone(f, 1.6, 'triangle', 0.045);
      this.tone(f * 2, 0.9, 'sine', 0.015);
    }
  }
}

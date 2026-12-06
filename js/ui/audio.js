// Audio: one shared AudioContext and master gain, sound effects and a
// procedural medieval score. Everything is synthesised — no audio files.
let ctx = null, master = null;

function context() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(muted) {
  if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, .08);
}

// ── Sound effects ─────────────────────────────────────────────
const TONES = {
  card: [700, .06, 'triangle', .05, .5], hit: [170, .32, 'sawtooth', .13, .4], hurt: [80, .4, 'square', .09, .45],
  kill: [440, .7, 'sine', .15, 2], win: [520, 1.2, 'sine', .15, 2], lose: [120, 1.1, 'sawtooth', .1, .4],
  magic: [880, .5, 'sine', .08, 2], shield: [1200, .25, 'triangle', .06, .7],
  whoosh: [140, .45, 'sawtooth', .05, 3.5],
};

export class Sound {
  // Jester's bells: a quick bright arpeggio.
  jingle() {
    [1568, 1976, 2349, 2637, 2349, 3136].forEach((f, i) => setTimeout(() => this.bell(f), i * 75));
  }

  bell(f) {
    try {
      const ac = context(), t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + .5);
      o.connect(g).connect(master); o.start(t); o.stop(t + .55);
    } catch { /* audio unavailable */ }
  }

  play(name) {
    try {
      const ac = context(), [f, d, type, vol, bend] = TONES[name], t = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * bend, t + d);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + d + .05);
    } catch { /* audio unavailable */ }
  }
}

// ── Music: an original tune in D Dorian, 6/8, 16 bars ─────────
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const EIGHTH = .21;
const CH = { Dm: [50, 57, 62], C: [48, 55, 60], F: [53, 60, 65], G: [55, 62, 67], Am: [45, 52, 57] };

// [midi, length in eighths]
const TUNE = [
  [62, 1], [65, 1], [69, 1], [67, 1], [65, 1], [64, 1], [62, 2], [64, 1], [65, 3],
  [69, 1], [72, 1], [71, 1], [69, 1], [67, 1], [65, 1], [67, 2], [65, 1], [64, 3],
  [62, 1], [65, 1], [69, 1], [74, 2], [72, 1], [71, 1], [69, 1], [67, 1], [69, 3],
  [67, 1], [65, 1], [64, 1], [65, 1], [64, 1], [60, 1], [62, 6],
  [74, 2], [72, 1], [71, 2], [69, 1], [67, 1], [69, 1], [71, 1], [72, 3],
  [74, 1], [72, 1], [71, 1], [69, 1], [67, 1], [65, 1], [64, 3], [69, 3],
  [74, 2], [76, 1], [77, 2], [76, 1], [74, 1], [72, 1], [71, 1], [69, 3],
  [67, 1], [65, 1], [64, 1], [65, 1], [67, 1], [64, 1], [62, 6],
];
const BARS = ['Dm', 'Dm', 'F', 'C', 'Dm', 'G', 'C', 'Dm', 'G', 'C', 'Dm', 'Am', 'Dm', 'G', 'C', 'Dm'];
const ARP = [0, 1, 2, 1, 2, 1];
const DRUM = { calm: { 0: .5, 3: .3 }, tense: { 0: .7, 2: .25, 3: .5, 4: .25, 5: .35 } };

// Flatten into one step per eighth note.
const STEPS = (() => {
  const steps = Array.from({ length: BARS.length * 6 }, (_, i) => ({ chord: CH[BARS[Math.floor(i / 6)]], beat: i % 6 }));
  let at = 0;
  for (const [note, len] of TUNE) { steps[at].note = [note, len]; at += len; }
  return steps;
})();

export class Music {
  #bus = null; #timer = null; #next = 0; #step = 0; #drone = [];
  mood = 'calm';

  get playing() { return Boolean(this.#timer); }

  start() {
    if (this.#timer) return;
    try {
      const ac = context();
      this.#bus = ac.createGain();
      this.#bus.gain.value = 0;
      this.#bus.gain.setTargetAtTime(.85, ac.currentTime, 1.2);
      this.#bus.connect(master);
      this.#startDrone(ac);
      this.#next = ac.currentTime + .1;
      this.#step = 0;
      this.#timer = setInterval(() => this.#schedule(), 60);
    } catch { /* audio unavailable */ }
  }

  stop() {
    if (!this.#timer) return;
    clearInterval(this.#timer);
    this.#timer = null;
    const bus = this.#bus, drone = this.#drone;
    bus.gain.setTargetAtTime(0, ctx.currentTime, .6);
    setTimeout(() => { drone.forEach(n => n.stop?.()); bus.disconnect(); }, 3000);
  }

  #schedule() {
    const ac = ctx;
    if (this.#next < ac.currentTime) this.#next = ac.currentTime + .05; // tab was asleep: don't burst
    while (this.#next < ac.currentTime + .3) {
      const s = STEPS[this.#step], t = this.#next;
      if (s.note) this.#flute(hz(s.note[0]), t, s.note[1] * EIGHTH);
      this.#lute(hz(s.chord[ARP[s.beat]]), t);
      const hit = DRUM[this.mood][s.beat];
      if (hit) this.#drum(t, hit);
      this.#next += EIGHTH;
      this.#step = (this.#step + 1) % STEPS.length;
    }
  }

  #startDrone(ac) {
    const filter = ac.createBiquadFilter(), gain = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
    filter.type = 'lowpass'; filter.frequency.value = 520; filter.Q.value = 2;
    gain.gain.value = .022;
    lfo.frequency.value = .15; depth.gain.value = 180;
    lfo.connect(depth).connect(filter.frequency);
    filter.connect(gain).connect(this.#bus);
    const voices = [38, 45, 50].map((m, i) => {
      const o = ac.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = (i - 1) * 6;
      o.connect(filter); o.start();
      return o;
    });
    lfo.start();
    this.#drone = [...voices, lfo];
  }

  // Recorder-like lead: triangle with delayed vibrato and soft breath attack.
  #flute(f, t, len) {
    const ac = ctx, o = ac.createOscillator(), g = ac.createGain(), vib = ac.createOscillator(), vd = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    vib.frequency.value = 5.2;
    vd.gain.setValueAtTime(0, t); vd.gain.linearRampToValueAtTime(f * .008, t + Math.min(len, .5));
    vib.connect(vd).connect(o.frequency);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.07, t + .04);
    g.gain.setValueAtTime(.06, t + len * .8);
    g.gain.exponentialRampToValueAtTime(.001, t + len + .08);
    o.connect(g).connect(this.#bus);
    o.start(t); vib.start(t); o.stop(t + len + .1); vib.stop(t + len + .1);
  }

  // Lute: bright sawtooth through a closing low-pass — a plucked string.
  #lute(f, t) {
    const ac = ctx, o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(260, t + .35);
    g.gain.setValueAtTime(.045, t); g.gain.exponentialRampToValueAtTime(.001, t + .9);
    o.connect(lp).connect(g).connect(this.#bus);
    o.start(t); o.stop(t + .95);
  }

  // Frame drum: pitched thump plus a short noise slap.
  #drum(t, vol) {
    const ac = ctx, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + .18);
    g.gain.setValueAtTime(.16 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .3);
    o.connect(g).connect(this.#bus);
    o.start(t); o.stop(t + .32);
    const len = Math.floor(ac.sampleRate * .06), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain();
    n.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 900; ng.gain.value = .05 * vol;
    n.connect(bp).connect(ng).connect(this.#bus);
    n.start(t);
  }
}

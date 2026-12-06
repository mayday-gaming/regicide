// Audio: one shared AudioContext with separate music and effects buses,
// sound effects and a procedural medieval score. Everything is synthesised.
let ctx = null, musicBus = null, sfxBus = null;
const volume = { music: .8, sfx: 1 };

function context() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.gain.value = volume.music;
    sfxBus.gain.value = volume.sfx;
    musicBus.connect(ctx.destination);
    sfxBus.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// 0…1 per channel; applied smoothly if audio is already running.
export function setVolume(channel, value) {
  volume[channel] = value;
  const bus = channel === 'music' ? musicBus : sfxBus;
  if (bus) bus.gain.setTargetAtTime(value, ctx.currentTime, .08);
}

const hz = midi => 440 * 2 ** ((midi - 69) / 12);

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
      o.connect(g).connect(sfxBus); o.start(t); o.stop(t + .55);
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
      o.connect(g).connect(sfxBus);
      o.start(t); o.stop(t + d + .05);
    } catch { /* audio unavailable */ }
  }
}

// ── Score: three original themes in 6/8, 16 bars each ─────────
// Jacks: D Dorian, recorder and lute. Queens: A minor, slower, a sung lead.
// Kings: D Mixolydian, faster, brass lead and war drums.
const CH = {
  Dm: [50, 57, 62], D: [50, 57, 62], C: [48, 55, 60], F: [53, 60, 65], G: [55, 62, 67], Am: [45, 52, 57],
  Em: [40, 47, 52], E: [40, 47, 56],
};

const THEMES = {
  jack: {
    eighth: .21, lead: 'flute', drone: [38, 45, 50], arp: [0, 1, 2, 1, 2, 1],
    drum: { calm: { 0: .5, 3: .3 }, tense: { 0: .7, 2: .25, 3: .5, 4: .25, 5: .35 } },
    bars: ['Dm', 'Dm', 'F', 'C', 'Dm', 'G', 'C', 'Dm', 'G', 'C', 'Dm', 'Am', 'Dm', 'G', 'C', 'Dm'],
    tune: [
      [62, 1], [65, 1], [69, 1], [67, 1], [65, 1], [64, 1], [62, 2], [64, 1], [65, 3],
      [69, 1], [72, 1], [71, 1], [69, 1], [67, 1], [65, 1], [67, 2], [65, 1], [64, 3],
      [62, 1], [65, 1], [69, 1], [74, 2], [72, 1], [71, 1], [69, 1], [67, 1], [69, 3],
      [67, 1], [65, 1], [64, 1], [65, 1], [64, 1], [60, 1], [62, 6],
      [74, 2], [72, 1], [71, 2], [69, 1], [67, 1], [69, 1], [71, 1], [72, 3],
      [74, 1], [72, 1], [71, 1], [69, 1], [67, 1], [65, 1], [64, 3], [69, 3],
      [74, 2], [76, 1], [77, 2], [76, 1], [74, 1], [72, 1], [71, 1], [69, 3],
      [67, 1], [65, 1], [64, 1], [65, 1], [67, 1], [64, 1], [62, 6],
    ],
  },
  queen: {
    eighth: .25, lead: 'voice', drone: [33, 40, 45], arp: [0, 1, 2, 2, 1, 0],
    drum: { calm: { 0: .4 }, tense: { 0: .6, 3: .4, 5: .3 } },
    bars: ['Am', 'Am', 'C', 'G', 'Am', 'F', 'Em', 'Am', 'C', 'Dm', 'Am', 'G', 'Am', 'C', 'E', 'Am'],
    tune: [
      [69, 3], [72, 2], [71, 1], [69, 2], [67, 1], [69, 3], [76, 3], [74, 2], [72, 1], [71, 6],
      [72, 2], [71, 1], [69, 2], [67, 1], [65, 3], [67, 3], [69, 2], [71, 1], [72, 2], [71, 1], [69, 6],
      [76, 2], [77, 1], [79, 3], [77, 2], [76, 1], [74, 3], [72, 2], [74, 1], [76, 3], [71, 6],
      [72, 1], [71, 1], [69, 1], [71, 1], [72, 1], [74, 1], [76, 3], [72, 3], [71, 2], [69, 1], [68, 3], [69, 6],
    ],
  },
  king: {
    eighth: .18, lead: 'brass', drone: [26, 38, 45], arp: [0, 2, 1, 2, 0, 2],
    drum: { calm: { 0: .7, 3: .5, 5: .25 }, tense: { 0: .9, 1: .3, 2: .4, 3: .7, 4: .4, 5: .5 } },
    bars: ['D', 'C', 'G', 'D', 'D', 'G', 'C', 'D', 'D', 'C', 'G', 'C', 'D', 'C', 'G', 'D'],
    tune: [
      [62, 2], [66, 1], [69, 3], [74, 2], [72, 1], [69, 3], [71, 1], [72, 1], [74, 1], [76, 3], [74, 6],
      [74, 2], [76, 1], [78, 2], [76, 1], [74, 2], [72, 1], [71, 3], [69, 1], [71, 1], [72, 1], [71, 2], [67, 1], [69, 6],
      [69, 2], [74, 1], [74, 3], [72, 2], [71, 1], [69, 3], [67, 2], [69, 1], [71, 3], [72, 6],
      [74, 1], [76, 1], [78, 1], [79, 2], [78, 1], [76, 2], [74, 1], [72, 3], [71, 2], [69, 1], [66, 3], [62, 6],
    ],
  },
};

// Flatten each theme into one step per eighth note.
for (const theme of Object.values(THEMES)) {
  theme.steps = Array.from({ length: theme.bars.length * 6 }, (_, i) => ({ chord: CH[theme.bars[Math.floor(i / 6)]], beat: i % 6 }));
  let at = 0;
  for (const [note, len] of theme.tune) { theme.steps[at].note = [note, len]; at += len; }
}
export const THEME_LENGTHS = Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, [t.tune.reduce((n, [, l]) => n + l, 0), t.bars.length * 6]]));

export const themeFor = rank => ({ 11: 'jack', 12: 'queen', 13: 'king' })[rank] ?? 'jack';

export class Music {
  #bus = null; #timer = null; #next = 0; #step = 0; #drone = []; #droneGain = null;
  #theme = THEMES.jack; #pending = null;
  mood = 'calm';

  get playing() { return Boolean(this.#timer); }

  // Changes theme at the next bar line, so the music never stumbles.
  set theme(name) {
    const t = THEMES[name];
    if (!t || t === this.#theme) return;
    if (this.#timer) this.#pending = t; else this.#theme = t;
  }

  start() {
    if (this.#timer) return;
    try {
      const ac = context();
      this.#bus = ac.createGain();
      this.#bus.gain.value = 0;
      this.#bus.gain.setTargetAtTime(.85, ac.currentTime, 1.2);
      this.#bus.connect(musicBus);
      this.#startDrone(ac, this.#theme.drone);
      this.#next = ac.currentTime + .1;
      this.#step = 0;
      this.#timer = setInterval(() => this.#schedule(), 60);
    } catch { /* audio unavailable */ }
  }

  stop(fade = .6) {
    if (!this.#timer) return;
    clearInterval(this.#timer);
    this.#timer = null;
    this.#release(this.#bus, this.#drone, fade);
  }

  // Victory: a brass fanfare over a drum roll, then silence.
  fanfare() {
    this.stop(.3);
    try {
      const ac = context(), bus = this.#oneShotBus(ac), t = ac.currentTime + .35, q = .16;
      const notes = [[62, 0, 1], [62, 1, 1], [62, 2, 1], [69, 3, 3], [66, 6, 1.5], [69, 7.5, 1.5], [74, 9, 6]];
      notes.forEach(([n, at, len]) => { this.#brass(hz(n), t + at * q, len * q, bus); this.#brass(hz(n - 12), t + at * q, len * q, bus, .5); });
      for (let i = 0; i < 18; i++) this.#drum(t + i * q * .5, .25 + i / 40, bus);
      this.#drum(t + 9 * q, 1, bus);
      setTimeout(() => bus.disconnect(), 5000);
    } catch { /* audio unavailable */ }
  }

  // Defeat: a slow descending lament on the recorder over a fading drone.
  lament() {
    this.stop(1.2);
    try {
      const ac = context(), bus = this.#oneShotBus(ac), t = ac.currentTime + .5, b = .42;
      [[69, 0, 2], [67, 2, 1], [65, 3, 2], [64, 5, 1], [62, 6, 6]].forEach(([n, at, len]) => this.#flute(hz(n), t + at * b, len * b, bus));
      [[50, 0], [45, 6]].forEach(([n, at]) => this.#lute(hz(n), t + at * b, bus));
      setTimeout(() => bus.disconnect(), 7000);
    } catch { /* audio unavailable */ }
  }

  #oneShotBus(ac) {
    const bus = ac.createGain();
    bus.gain.value = .9;
    bus.connect(musicBus);
    return bus;
  }

  #release(bus, drone, fade) {
    if (!bus) return;
    bus.gain.setTargetAtTime(0, ctx.currentTime, fade);
    setTimeout(() => { drone.forEach(n => n.stop?.()); bus.disconnect(); }, fade * 5000);
  }

  #schedule() {
    const ac = ctx;
    if (this.#next < ac.currentTime) this.#next = ac.currentTime + .05; // tab was asleep: don't burst
    while (this.#next < ac.currentTime + .3) {
      if (this.#pending && this.#step % 6 === 0) this.#switch(ac);
      const th = this.#theme, s = th.steps[this.#step], t = this.#next;
      if (s.note) this.#lead(th.lead, hz(s.note[0]), t, s.note[1] * th.eighth);
      this.#lute(hz(s.chord[th.arp[s.beat]]), t, this.#bus);
      const hit = th.drum[this.mood][s.beat];
      if (hit) this.#drum(t, hit, this.#bus);
      this.#next += th.eighth;
      this.#step = (this.#step + 1) % th.steps.length;
    }
  }

  #switch(ac) {
    this.#theme = this.#pending;
    this.#pending = null;
    this.#step = 0;
    this.#droneGain.gain.setTargetAtTime(0, ac.currentTime, .4);
    this.#drone.forEach(n => n.stop?.(ac.currentTime + 2));
    this.#startDrone(ac, this.#theme.drone);
  }

  #lead(kind, f, t, len) {
    if (kind === 'brass') this.#brass(f, t, len, this.#bus);
    else this.#flute(f, t, len, this.#bus, kind === 'voice' ? 'sine' : 'triangle');
  }

  #startDrone(ac, notes) {
    const filter = ac.createBiquadFilter(), gain = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
    filter.type = 'lowpass'; filter.frequency.value = 520; filter.Q.value = 2;
    gain.gain.setValueAtTime(0, ac.currentTime);
    gain.gain.linearRampToValueAtTime(.022, ac.currentTime + 1.5);
    lfo.frequency.value = .15; depth.gain.value = 180;
    lfo.connect(depth).connect(filter.frequency);
    filter.connect(gain).connect(this.#bus);
    const voices = notes.map((m, i) => {
      const o = ac.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = (i - 1) * 6;
      o.connect(filter); o.start();
      return o;
    });
    lfo.start();
    this.#drone = [...voices, lfo];
    this.#droneGain = gain;
  }

  // Recorder (triangle) or sung voice (sine): soft attack, delayed vibrato.
  #flute(f, t, len, out, type = 'triangle') {
    const ac = ctx, o = ac.createOscillator(), g = ac.createGain(), vib = ac.createOscillator(), vd = ac.createGain();
    o.type = type; o.frequency.value = f;
    vib.frequency.value = type === 'sine' ? 4.6 : 5.2;
    vd.gain.setValueAtTime(0, t); vd.gain.linearRampToValueAtTime(f * (type === 'sine' ? .012 : .008), t + Math.min(len, .5));
    vib.connect(vd).connect(o.frequency);
    const peak = type === 'sine' ? .085 : .07;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + (type === 'sine' ? .09 : .04));
    g.gain.setValueAtTime(peak * .85, t + len * .8);
    g.gain.exponentialRampToValueAtTime(.001, t + len + .1);
    o.connect(g).connect(out);
    o.start(t); vib.start(t); o.stop(t + len + .12); vib.stop(t + len + .12);
  }

  // Brass: sawtooth through a low-pass that opens on the attack — a medieval trumpet.
  #brass(f, t, len, out, level = 1) {
    const ac = ctx, o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.Q.value = 1.5;
    lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(2200, t + .06); lp.frequency.setTargetAtTime(1300, t + .08, .2);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.06 * level, t + .03);
    g.gain.setValueAtTime(.05 * level, t + len * .85);
    g.gain.exponentialRampToValueAtTime(.001, t + len + .08);
    o.connect(lp).connect(g).connect(out);
    o.start(t); o.stop(t + len + .1);
  }

  // Lute: bright sawtooth through a closing low-pass — a plucked string.
  #lute(f, t, out) {
    const ac = ctx, o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(260, t + .35);
    g.gain.setValueAtTime(.045, t); g.gain.exponentialRampToValueAtTime(.001, t + .9);
    o.connect(lp).connect(g).connect(out);
    o.start(t); o.stop(t + .95);
  }

  // Frame drum: pitched thump plus a short noise slap.
  #drum(t, vol, out) {
    const ac = ctx, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + .18);
    g.gain.setValueAtTime(.16 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .3);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + .32);
    const len = Math.floor(ac.sampleRate * .06), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain();
    n.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 900; ng.gain.value = .05 * vol;
    n.connect(bp).connect(ng).connect(out);
    n.start(t);
  }
}

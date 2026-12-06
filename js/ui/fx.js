// Facade over every visual effect: FLIP card motion, particles,
// floating text, strokes, seals and screen feedback.
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.9,.3,1.15)';
export const wait = ms => new Promise(r => setTimeout(r, REDUCED ? Math.min(ms, 120) : ms));

const SEGMENT = 'cubic-bezier(.3,.7,.4,1)';

// Two keyframes: one curve for the whole move. More keyframes: the timeline runs
// linearly and each segment gets its own curve, so the offsets are respected.
function animate(el, frames, opts = {}) {
  if (REDUCED || !el) return null;
  if (frames.length <= 2) return el.animate(frames, { easing: EASE, ...opts });
  return el.animate(frames.map(f => ({ easing: opts.easing ?? SEGMENT, ...f })), { ...opts, easing: 'linear' });
}

// ── FLIP: First, Last, Invert, Play ───────────────────────────
// Every element with data-k is tracked by key across a DOM mutation:
// moved → slides from its old place, new → flies in from `from`,
// gone → a ghost copy flies to `to`.
// `via` = { keys, el }: those cards travel through `el` (a strike on the enemy) before landing.
export function flip(mutate, { from, to, via } = {}) {
  const before = new Map();
  document.querySelectorAll('[data-k]').forEach(el =>
    before.set(el.dataset.k, { rect: el.getBoundingClientRect(), node: el.cloneNode(true) }));

  mutate();

  const seen = new Set();
  const hub = via && via.el.getBoundingClientRect();
  let stagger = 0, strike = 0;
  const move = (r, last, extra = '') =>
    `translate(${r.x - last.x}px,${r.y - last.y}px) scale(${r.width / last.width})${extra}`;

  document.querySelectorAll('[data-k]').forEach(el => {
    const key = el.dataset.k, last = el.getBoundingClientRect(), first = before.get(key)?.rect;
    seen.add(key);
    const face = el.firstElementChild;

    if (first && via?.keys.has(Number(key))) {
      const w = hub.width * .62, n = strike++;
      const mid = { x: hub.x + (hub.width - w) / 2 + (n - (via.keys.size - 1) / 2) * w * .3, y: hub.y + hub.height * .12, width: w };
      return animate(face, [
        { transform: move(first, last), offset: 0 },
        { transform: move(mid, last, ` rotate(${-8 + n * 8}deg)`), offset: .45, easing: 'cubic-bezier(.6,0,.9,.6)' },
        { transform: move(mid, last, ' scale(.92)'), offset: .55 },
        { transform: 'none' },
      ], { duration: 980, delay: n * 70, fill: 'backwards' });
    }

    const origin = first ?? from?.getBoundingClientRect();
    if (!origin || (first && first.x === last.x && first.y === last.y && first.width === last.width)) return;
    animate(face, [
      { transform: move(origin, last, first ? '' : ' rotate(-30deg)'), opacity: first ? 1 : 0 },
      { transform: 'none', opacity: 1 },
    ], { duration: first ? 460 : 580, delay: first ? 0 : 60 * stagger++, fill: 'backwards' });
  });

  if (!to) return;
  const target = to.getBoundingClientRect();
  before.forEach(({ rect, node }, key) => !seen.has(key) && ghost(node, rect, target));
}

function ghost(node, rect, target) {
  node.className = 'ghost';
  node.removeAttribute('data-k');
  Object.assign(node.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  document.body.append(node);
  const dx = target.x + target.width / 2 - (rect.x + rect.width / 2), dy = target.y + target.height / 2 - (rect.y + rect.height / 2);
  const a = animate(node, [
    { transform: 'none', opacity: 1 },
    { transform: `translate(${dx * .4}px,${dy * .4 - 40}px) rotate(12deg) scale(.8)`, opacity: 1, offset: .45 },
    { transform: `translate(${dx}px,${dy}px) rotate(30deg) scale(.15)`, opacity: 0 },
  ], { duration: 620, easing: 'cubic-bezier(.5,0,.6,1)' });
  a ? (a.onfinish = () => node.remove()) : node.remove();
}

// ── One-shot element effects ──────────────────────────────────
export const shake = (el, power = 8) => animate(el, [
  { transform: 'none' }, { transform: `translate(${-power}px,2px) rotate(-1.5deg)` },
  { transform: `translate(${power}px,-3px) rotate(1.5deg)` }, { transform: `translate(${-power / 2}px,1px)` }, { transform: 'none' },
], { duration: 420, easing: 'ease-out' });

export const lunge = el => animate(el, [
  { transform: 'none', filter: 'brightness(1)' },
  { transform: 'scale(1.14) translate(6%,4%) rotate(3deg)', filter: 'brightness(1.6)', offset: .35 },
  { transform: 'none', filter: 'brightness(1)' },
], { duration: 560 });

export const enter = el => animate(el, [
  { transform: 'perspective(800px) translateY(-30%) rotateY(100deg) scale(.6)', opacity: 0, filter: 'brightness(3)' },
  { transform: 'perspective(800px) rotateY(-12deg) scale(1.05)', opacity: 1, filter: 'brightness(1.5)', offset: .6 },
  { transform: 'none', opacity: 1, filter: 'brightness(1)' },
], { duration: 900 });

export const dissolve = el => animate(el, [
  { transform: 'none', opacity: 1, filter: 'brightness(1) blur(0)' },
  { transform: 'scale(1.08) rotate(-2deg)', opacity: 1, filter: 'brightness(2.5) blur(0)', offset: .3 },
  { transform: 'scale(1.3) rotate(6deg)', opacity: 0, filter: 'brightness(4) blur(6px)' },
], { duration: 800, fill: 'forwards', easing: 'ease-in' });

// Overlay an SVG layer on top of an element, removed after `ms`.
function layer(el, html, cls = 'fxl', ms = 1200) {
  const b = el.getBoundingClientRect(), d = document.createElement('div');
  d.className = cls;
  Object.assign(d.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.width}px`, height: `${b.height}px` });
  d.innerHTML = html;
  document.body.append(d);
  setTimeout(() => d.remove(), ms);
  return d;
}

// Sword strokes: each path draws itself across the target, then fades.
export function slash(el, colors, count = 1, { spread = 1 } = {}) {
  const paths = Array.from({ length: count }, (_, i) => {
    const o = (i - (count - 1) / 2) * 16 * spread;
    return `<path pathLength="1" d="M${8 + o} ${14 - o * .3}Q50 ${46 + o * .2} ${92 + o} ${86 + o * .3}" stroke="${colors[i % colors.length]}" stroke-width="${4 - i * .6}"/>`;
  }).join('');
  const d = layer(el, `<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%" style="filter:drop-shadow(0 0 6px #fff) drop-shadow(0 0 14px ${colors[0]})">${paths}</svg>`);
  d.querySelectorAll('path').forEach((p, i) => {
    p.style.strokeDasharray = '1';
    animate(p, [{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: .35 }, { strokeDashoffset: 0, opacity: 0 }],
      { duration: 700, delay: i * 80, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
  });
}

// Wax seal stamped on a card: the defeated monarch's mark.
export function seal(el, text) {
  const b = el.getBoundingClientRect(), size = b.width * .78;
  const d = layer({ getBoundingClientRect: () => ({ x: b.x + (b.width - size) / 2, y: b.y + b.height * .3, width: size, height: size }) },
    `<svg viewBox="0 0 100 100"><path d="M50 3c6 0 8 5 13 6s10-2 14 2 1 9 4 13 8 6 8 12-5 8-6 13 2 10-2 14-9 1-13 4-6 8-12 8-8-5-13-6-10 2-14-2-1-9-4-13-8-6-8-12 5-8 6-13-2-10 2-14 9-1 13-4 6-8 12-8z" fill="url(#gWax)"/><circle cx="50" cy="50" r="31" fill="none" stroke="#ff8a9b" stroke-opacity=".5" stroke-width="1.5"/></svg><b>${text}</b>`,
    'seal', 1500);
  d.style.fontSize = `${size * .2}px`;
  animate(d, [
    { transform: 'scale(3) rotate(-30deg)', opacity: 0 },
    { transform: 'scale(.9) rotate(4deg)', opacity: 1, offset: .55, easing: 'cubic-bezier(.7,0,1,.5)' },
    { transform: 'scale(1) rotate(0)', opacity: 1, offset: .7 },
    { transform: 'scale(1)', opacity: 1, offset: .9 },
    { transform: 'scale(1.1)', opacity: 0 },
  ], { duration: 1500, fill: 'forwards' });
}

// Spade shield raised in front of the enemy.
export function shieldUp(el) {
  const d = layer(el, `<svg viewBox="0 0 100 140" width="100%" height="100%"><path d="M50 18 86 30v34c0 30-18 48-36 58-18-10-36-28-36-58V30z" fill="rgba(127,166,255,.22)" stroke="#bcd0ff" stroke-width="2.5" style="filter:drop-shadow(0 0 12px #7fa6ff)"/><use href="#s-S" x="34" y="48" width="32" height="32" fill="#cfe0ff"/></svg>`);
  animate(d, [
    { transform: 'scale(.5)', opacity: 0 },
    { transform: 'scale(1.08)', opacity: 1, offset: .3 },
    { transform: 'scale(1)', opacity: 1, offset: .7 },
    { transform: 'scale(1.15)', opacity: 0 },
  ], { duration: 1100, fill: 'forwards' });
}

export function flash(el) {
  animate(el, [{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
}

export function floatText(anchor, text, color = '#fff', size = 1) {
  const b = anchor.getBoundingClientRect(), t = document.createElement('div');
  t.className = 'float';
  t.textContent = text;
  Object.assign(t.style, { left: `${b.x + b.width / 2}px`, top: `${b.y + b.height * .38}px`, color, fontSize: `${size}em` });
  document.body.append(t);
  const a = animate(t, [
    { transform: 'translate(-50%,0) scale(.3)', opacity: 0 },
    { transform: 'translate(-50%,-14px) scale(1.25)', opacity: 1, offset: .18 },
    { transform: 'translate(-50%,-26px) scale(1)', opacity: 1, offset: .55 },
    { transform: 'translate(-50%,-90px) scale(.9)', opacity: 0 },
  ], { duration: 1300, easing: 'ease-out' });
  a ? (a.onfinish = () => t.remove()) : setTimeout(() => t.remove(), 900);
}

export function banner(el, title, subtitle = '', tone = '') {
  el.className = tone;
  el.innerHTML = `<b>${title}</b><span>${subtitle}</span>`;
  animate(el, [
    { opacity: 0, transform: 'translate(-50%,-50%) scale(1.6)', letterSpacing: '.4em' },
    { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', letterSpacing: '.06em', offset: .2 },
    { opacity: 1, transform: 'translate(-50%,-50%) scale(.98)', offset: .8 },
    { opacity: 0, transform: 'translate(-50%,-50%) scale(.9)' },
  ], { duration: 1500, easing: 'ease-out' });
}

// ── Particles: drifting embers + bursts on one canvas ─────────
export class Particles {
  #ctx; #embers = []; #sparks = []; #w = 0; #h = 0;

  constructor(canvas) {
    this.#ctx = canvas.getContext('2d');
    const resize = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      this.#w = innerWidth; this.#h = innerHeight;
      canvas.width = this.#w * dpr; canvas.height = this.#h * dpr;
      this.#ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    addEventListener('resize', resize);
    resize();
    if (REDUCED) return;
    for (let i = 0; i < 60; i++) this.#embers.push({ x: Math.random() * this.#w, y: Math.random() * this.#h, r: Math.random() * 1.8 + .4, v: Math.random() * .45 + .15, p: Math.random() * 6.3 });
    requestAnimationFrame(t => this.#tick(t));
  }

  burst(el, colors, count = 80) {
    if (REDUCED) return;
    const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, s = Math.random() * 7 + 1.5;
      this.#sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2.5, life: 1, r: Math.random() * 2.6 + 1, c: colors[i % colors.length] });
    }
  }

  // Sparks that home in on a target: cards returning from the graveyard, life flowing.
  stream(fromEl, toEl, color, count = 24) {
    if (REDUCED) return;
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    for (let i = 0; i < count; i++) {
      this.#sparks.push({ x: a.x + a.width / 2, y: a.y + a.height / 2, vx: (Math.random() - .5) * 8, vy: -Math.random() * 6 - 2,
        life: 1.4 + i * .02, r: Math.random() * 2 + 1.5, c: color, tx: b.x + b.width / 2, ty: b.y + b.height / 2 });
    }
  }

  #tick(t) {
    const ctx = this.#ctx;
    ctx.clearRect(0, 0, this.#w, this.#h);
    ctx.globalCompositeOperation = 'lighter';
    for (const e of this.#embers) {
      e.y -= e.v; e.x += Math.sin(t / 1400 + e.p) * .3;
      if (e.y < -10) { e.y = this.#h + 10; e.x = Math.random() * this.#w; }
      ctx.fillStyle = `rgba(255,${150 + e.r * 30 | 0},70,${.35 + .35 * Math.sin(t / 500 + e.p)})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 6.3); ctx.fill();
    }
    this.#sparks = this.#sparks.filter(p => (p.life -= .016) > 0);
    for (const p of this.#sparks) {
      if (p.tx !== undefined) {
        p.vx = p.vx * .9 + (p.tx - p.x) * .012; p.vy = p.vy * .9 + (p.ty - p.y) * .012;
        if (Math.hypot(p.tx - p.x, p.ty - p.y) < 8) p.life = 0;
      } else p.vy += .12;
      p.x += p.vx; p.y += p.vy; p.vx *= .98;
      ctx.globalAlpha = Math.min(1, p.life); ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (.5 + Math.min(1, p.life)), 0, 6.3); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(n => this.#tick(n));
  }
}

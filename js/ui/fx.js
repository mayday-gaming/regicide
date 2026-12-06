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
export function flip(mutate, { from, to, via, enterDelay = 0 } = {}) {
  const before = new Map();
  const box = el => (el.firstElementChild ?? el).getBoundingClientRect();
  document.querySelectorAll('[data-k]').forEach(el =>
    before.set(el.dataset.k, { rect: box(el), node: el.cloneNode(true) }));

  mutate();

  const seen = new Set();
  const hub = via && via.el.getBoundingClientRect();
  let stagger = 0, strike = 0;
  const move = (r, last, extra = '') =>
    `translate(${r.x - last.x}px,${r.y - last.y}px) scale(${r.width / last.width})${extra}`;

  document.querySelectorAll('[data-k]').forEach(el => {
    const key = el.dataset.k, last = box(el), first = before.get(key)?.rect;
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
    ], { duration: first ? 460 : 580, delay: first ? 0 : enterDelay + 60 * stagger++, fill: 'backwards' });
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

// ── Characters: the monarch's portrait is animated part by part ─
const part = (card, name) => card.querySelector(`.p-${name}`);

// Takes a blow: knocked back in 3D, head snaps, crown wobbles, red flash. Scales with damage.
export function hurt(card, damage = 10) {
  const k = Math.min(1.6, .6 + damage / 15);
  animate(card, [
    { transform: 'none' },
    { transform: `perspective(700px) rotateY(${22 * k}deg) rotateZ(${-5 * k}deg) translateX(${-7 * k}%) scale(${1 - .05 * k})`, offset: .14, easing: 'cubic-bezier(.2,.9,.3,1)' },
    { transform: `perspective(700px) rotateY(${-7 * k}deg) rotateZ(${2 * k}deg) translateX(${2 * k}%)`, offset: .45 },
    { transform: 'none' },
  ], { duration: 720 });
  animate(part(card, 'head'), [
    { transform: 'none' }, { transform: `rotate(${-16 * k}deg) translate(-2px,-3px)`, offset: .15 },
    { transform: `rotate(${5 * k}deg)`, offset: .5 }, { transform: 'none' },
  ], { duration: 760 });
  animate(part(card, 'crown'), [
    { transform: 'none' }, { transform: `translate(-2px,${-6 * k}px) rotate(${-14 * k}deg)`, offset: .18 },
    { transform: `rotate(${8 * k}deg)`, offset: .5 }, { transform: 'rotate(-3deg)', offset: .75 }, { transform: 'none' },
  ], { duration: 950 });
  animate(part(card, 'tint'), [{ opacity: .6 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
}

// Attacks: eyes ignite, it rears back, then lunges at the target. Resolves at the moment of impact.
export async function strike(card, target) {
  const a = card.getBoundingClientRect(), b = target.getBoundingClientRect();
  const dx = (b.x + b.width / 2 - (a.x + a.width / 2)) * .3, dy = (b.y + b.height / 2 - (a.y + a.height / 2)) * .3;
  const stage = card.closest('main');
  if (stage) { stage.style.zIndex = 6; setTimeout(() => { stage.style.zIndex = ''; }, 950); }
  animate(part(card, 'eyes'), [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: 1300 });
  animate(part(card, 'halo'), [{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: .35 }, { transform: 'scale(1)' }], { duration: 1000 });
  const nod = [{ transform: 'none' }, { transform: 'rotate(8deg) translateY(2px)', offset: .35 }, { transform: 'rotate(-10deg)', offset: .52 }, { transform: 'none' }];
  animate(part(card, 'head'), nod, { duration: 900 });
  animate(part(card, 'crown'), nod, { duration: 900 });
  animate(card, [
    { transform: 'none', filter: 'brightness(1)' },
    { transform: 'perspective(700px) translate(-4%,-5%) rotateZ(-5deg) rotateX(8deg) scale(.93)', filter: 'brightness(1.15)', offset: .38, easing: 'cubic-bezier(.6,0,1,.6)' },
    { transform: `perspective(700px) translate(${dx}px,${dy}px) rotateZ(7deg) scale(1.16)`, filter: 'brightness(1.7)', offset: .52 },
    { transform: `perspective(700px) translate(${dx * .85}px,${dy * .85}px) rotateZ(5deg) scale(1.12)`, offset: .62 },
    { transform: 'none', filter: 'brightness(1)' },
  ], { duration: 900 });
  await wait(470);
}

// Defeated: the head drops, the crown tumbles off the card, the halo dies.
export function topple(card) {
  animate(part(card, 'crown'), [
    { transform: 'none', opacity: 1 }, { transform: 'translate(4px,-10px) rotate(-20deg)', offset: .25 },
    { transform: 'translate(22px,75px) rotate(120deg)', opacity: 1, offset: .85, easing: 'cubic-bezier(.5,0,1,.5)' },
    { transform: 'translate(24px,71px) rotate(112deg)', opacity: 0 },
  ], { duration: 900, fill: 'forwards' });
  animate(part(card, 'head'), [{ transform: 'none' }, { transform: 'rotate(18deg) translateY(4px)' }], { duration: 700, fill: 'forwards', easing: 'cubic-bezier(.5,0,.3,1)' });
  animate(part(card, 'eyes'), [{ opacity: 0 }, { opacity: 0 }], { duration: 10, fill: 'forwards' });
  animate(part(card, 'halo'), [{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: 'forwards' });
}

// The player's chosen cards gather strength before they fly.
export function charge(els, color) {
  els.forEach((el, i) => animate(el?.firstElementChild, [
    { transform: 'none', filter: 'brightness(1)', transformOrigin: '50% 50%' },
    { transform: 'translateY(-14%) scale(1.1) rotate(-3deg)', filter: `brightness(1.45) drop-shadow(0 0 12px ${color})`, transformOrigin: '50% 50%' },
  ], { duration: 260, delay: i * 50, fill: 'forwards', easing: 'cubic-bezier(.3,1.6,.5,1)' }));
}

// ── The Jester: summoned card that swallows the hand and deals a new one ─
const AT = 'translate(-50%,-50%)';

export function summonJester(stage, html) {
  const r = stage.getBoundingClientRect(), d = document.createElement('div');
  d.className = 'jester-card';
  d.innerHTML = html;
  const h = Math.min(r.height * .95, 300);
  Object.assign(d.style, { left: `${r.x + r.width / 2}px`, top: `${r.y + r.height / 2}px`, height: `${h}px`, width: `${h * .714}px` });
  document.body.append(d);
  animate(d, [
    { transform: `${AT} translateY(-120%) rotate(-220deg) scale(.3)`, opacity: 0 },
    { transform: `${AT} rotate(14deg) scale(1.12)`, opacity: 1, offset: .65 },
    { transform: `${AT} rotate(-4deg) scale(.98)`, offset: .82 },
    { transform: `${AT} rotate(0) scale(1)`, opacity: 1 },
  ], { duration: 850, fill: 'forwards' });
  return d;
}

// Shuffling spin: two turns around its axis, swelling as it works.
export const juggle = card => animate(card, [
  { transform: `${AT} perspective(800px) rotateY(0) scale(1)` },
  { transform: `${AT} perspective(800px) rotateY(360deg) scale(1.12)`, offset: .5 },
  { transform: `${AT} perspective(800px) rotateY(720deg) scale(1)` },
], { duration: 1100, fill: 'forwards' });

// A bow, then off it goes in a puff.
export function dismissJester(card) {
  const a = animate(card, [
    { transform: `${AT} rotate(0) scale(1)`, opacity: 1 },
    { transform: `${AT} translateY(5%) rotate(-10deg) scale(.94)`, opacity: 1, offset: .35 },
    { transform: `${AT} translateY(-40%) rotate(25deg) scale(.4)`, opacity: 0 },
  ], { duration: 650, fill: 'forwards' });
  a ? (a.onfinish = () => card.remove()) : card.remove();
}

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

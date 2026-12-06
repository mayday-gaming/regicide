// View: renders a game snapshot into the DOM. It never mutates the game;
// UI-only state (selection, busy, forecast) is read through the injected `ui` port.
import { SUIT, FACE, title } from '../core/cards.js';
import { value, total } from '../core/rules.js';
import { POWERS } from '../core/powers.js';

const LEGEND_ORDER = ['H', 'D', 'C', 'S'];
import { cardSVG, medalSVG } from './art.js';
import { flip } from './fx.js';

const $ = id => document.getElementById(id);
const byValue = (a, b) => value(a) - value(b) || a.rank - b.rank || a.suit.localeCompare(b.suit);
const icon = suit => `<svg viewBox="0 0 100 100"><use href="#s-${suit}" fill="currentColor"/></svg>`;
const pct = (n, of) => `${Math.max(0, Math.min(100, (n / of) * 100))}%`;

export class View {
  el = Object.fromEntries(['track', 'tavern', 'discard', 'nTav', 'nDis', 'coins', 'jester', 'mid', 'ewrap', 'enemy', 'table', 'legend', 'suitsBtn',
    'ename', 'hpBar', 'hpGhost', 'hpTxt', 'atk', 'immune', 'status', 'preview', 'acts',
    'me', 'lifeTxt', 'lifeBar', 'lifeSel', 'lifeMark', 'lifeNote', 'hand', 'flash', 'banner', 'end', 'endBody']
    .map(id => [id, $(id)]));
  #ui; #enemyId = null;
  advice = null; // the advisor's last suggestion, shown while the selection matches it
  state = null;

  constructor(ui) { this.#ui = ui; }

  render(state, { animate = false, via = null, from = this.el.tavern, to = this.el.discard, enterDelay = 0 } = {}) {
    this.state = state;
    this.advice = null;
    const draw = () => this.#draw(state);
    animate ? flip(draw, { from, to, via, enterDelay }) : draw();
  }

  refresh() { if (this.state) this.#draw(this.state); }

  // Disable every control at once, without re-rendering (an animation may be using the DOM).
  lock() {
    this.el.acts.querySelectorAll('button').forEach(b => { b.disabled = true; });
    this.el.jester.disabled = true;
  }

  showEnd({ win, reason, tier, state, annals }) {
    const used = (state.maxJesters ?? 2) - state.jesters;
    const label = tier === 'apprendista' ? 'Vittoria da apprendista' : `Vittoria d'${tier}`;
    const note = !annals ? '' : annals.newBest && !win ? `<p class="record">Nuovo record: ${state.defeated} sovrani deposti!</p>`
      : win && annals.streak > 1 ? `<p class="record">${annals.streak} vittorie di fila!</p>` : '';
    this.el.endBody.innerHTML = win
      ? `${medalSVG(tier)}<h2 class="title">Il regno è salvo</h2><p class="tag">Hai deposto tutti e dodici i sovrani. ${label} · Giullari chiamati: ${used}</p>${note}`
      : `<h2 class="title">Sei caduto</h2><p class="tag">${reason} Sovrani deposti: ${state.defeated} su 12.</p>${note}`;
    this.el.end.hidden = false;
  }

  #draw(s) {
    const busy = this.#ui.busy();
    const picked = s.hand.filter(c => this.#ui.selection.has(c.id));
    const forecast = busy ? null : this.#ui.preview();
    this.#hud(s, busy);
    if (s.enemy) this.#enemy(s.enemy);
    this.el.table.innerHTML = s.table.map(c => `<div class="tc" data-k="${c.id}"><div class="face">${cardSVG(c)}</div></div>`).join('');
    this.#action(s, picked, forecast, busy);
    this.#life(s, picked);
    this.#hand(s, picked, forecast, busy);
    this.#legend(s, picked);
  }

  // The suit legend: live — the enemy's immune suit is struck, the suits you picked glow.
  #legend(s, picked) {
    const { legend } = this.el;
    if (legend.hidden) return;
    const chosen = new Set(picked.map(c => c.suit)), immune = s.enemy?.suit;
    legend.innerHTML = `<div class="lg-h"><h3>I semi</h3><button class="icon" data-close aria-label="Chiudi la legenda">×</button></div>
      <ul>${LEGEND_ORDER.map(k => `<li class="${k === immune ? 'off' : ''}${chosen.has(k) ? ' on' : ''}">
        <svg viewBox="0 0 100 100" style="color:${SUIT[k].color}"><use href="#s-${k}" fill="currentColor"/></svg>
        <div><b>${SUIT[k].name} · ${POWERS[k].name}</b><span>${POWERS[k].text}</span></div>${k === immune ? '<em>immune</em>' : ''}</li>`).join('')}</ul>
      <p class="vals"><span>A <b>1</b></span><span>J <b>10</b></span><span>Q <b>15</b></span><span>K <b>20</b></span></p>
      <p class="combo">Combo: carte uguali con totale fino a 10, oppure un Asso più una carta. Ogni seme giocato attiva il suo potere.</p>`;
  }

  #hud(s, busy) {
    this.el.track.innerHTML = Array.from({ length: 12 }, (_, i) =>
      `<i class="${i < s.defeated ? 'done' : i === s.defeated && s.enemy ? 'cur' : ''}">${'JQK'[Math.floor(i / 4)]}</i>`).join('');
    this.el.nTav.textContent = s.tavern.length;
    this.el.nDis.textContent = s.discard.length;
    this.el.coins.innerHTML = Array.from({ length: s.maxJesters ?? 2 }, (_, i) => `<span class="coin${i >= s.jesters ? ' used' : ''}"></span>`).join('');
    const { jester } = this.el;
    jester.disabled = busy || !s.jesters || !['play', 'defend'].includes(s.phase);
    jester.classList.toggle('hint', !jester.disabled && (s.phase === 'defend' ? total(s.hand) < s.need : !s.hand.length || Boolean(this.advice?.jester)));
  }

  #enemy(e) {
    const { el } = this;
    if (e.id !== this.#enemyId) {
      this.#enemyId = e.id;
      el.enemy.getAnimations().forEach(a => a.cancel());
      el.enemy.innerHTML = cardSVG(e);
      el.ewrap.style.setProperty('--eg', SUIT[e.suit].color);
      el.ename.textContent = title(e);
      el.ename.style.color = el.immune.style.color = SUIT[e.suit].color;
      el.immune.innerHTML = `${icon(e.suit)} immune a ${SUIT[e.suit].name}`;
      el.immune.title = `Il potere di ${SUIT[e.suit].name} (${POWERS[e.suit].name}) non ha effetto su di lui`;
    }
    const left = Math.max(0, e.hp - e.damage), cracks = e.damage ? Math.ceil((5 * Math.min(e.damage, e.hp)) / e.hp) : 0;
    el.enemy.querySelectorAll('.p-crack path').forEach((p, i) => { p.style.strokeDashoffset = i < cracks ? 0 : 1; });
    el.enemy.classList.toggle('rage', left > 0 && left / e.hp <= .4);
    el.hpBar.style.width = el.hpGhost.style.width = pct(left, e.hp);
    el.hpTxt.textContent = `${left} / ${e.hp}`;
    el.atk.innerHTML = `⚔ ${Math.max(0, e.atk - e.shield)}${e.shield ? ` <small>scudo −${e.shield}</small>` : ''}`;
  }

  // One headline, one line of detail, the buttons. Nothing else.
  #action(s, picked, f, busy) {
    const { status, preview, acts } = this.el;
    status.classList.toggle('danger', s.phase === 'defend');
    if (s.phase === 'play') {
      status.textContent = !s.hand.length ? 'Mano vuota'
        : !picked.length ? 'Scegli le carte da giocare'
        : !f ? 'Così non si può'
        : f.kills ? 'Colpo mortale!' : `Colpo da ${f.damage}`;
      const advised = this.advice && (this.advice.jester || this.advice.yield
        || (picked.length === this.advice.ids.length && picked.every(c => this.advice.ids.includes(c.id))));
      preview.innerHTML = advised ? `<span class="advice">✦ ${this.advice.reason}</span>`
        : !s.hand.length ? '<span class="dim">Cedi il passo o chiama il Giullare.</span>'
        : !picked.length ? '<span class="dim">Più carte solo se uguali (totale ≤ 10), o un Asso con un’altra.</span>'
        : !f ? '<span class="bad">Carte uguali con totale fino a 10, oppure un Asso più una carta.</span>'
        : this.#forecast(f);
      acts.innerHTML = `<button class="btn pri" data-cmd="play" ${busy || !f ? 'disabled' : ''}>Colpisci!</button>
        <button class="btn ghosty" data-cmd="yield" title="Cedi il passo" ${busy ? 'disabled' : ''}><span class="long">Cedi il passo</span><span class="short">Passa</span></button>
        <button class="btn ghosty sage" data-cmd="advise" title="Consiglio: la giocata migliore e perché" aria-label="Consiglio" ${busy ? 'disabled' : ''}>✦<span class="long"> Consiglio</span></button>`;
    } else if (s.phase === 'defend') {
      const sum = total(picked), life = total(s.hand);
      const best = this.#ui.suggestion(), isBest = best.length && best.length === picked.length && picked.every(c => best.includes(c.id));
      status.textContent = `Para! Scarta almeno ${s.need}`;
      preview.innerHTML = life < s.need ? '<span class="bad">La tua mano non basta: chiama il Giullare!</span>'
        : `<span class="${sum >= s.need ? 'ok' : ''}">Scelte: <b>${sum}</b> su ${s.need}</span>${isBest ? '<span class="dim">la parata che costa meno</span>' : ''}`;
      acts.innerHTML = `<button class="btn red" data-cmd="defend" ${busy || sum < s.need ? 'disabled' : ''}>Para il colpo</button>
        ${life >= s.need && !isBest ? `<button class="btn ghosty" data-cmd="suggest" ${busy ? 'disabled' : ''}>Proposta</button>` : ''}`;
    } else {
      status.textContent = preview.innerHTML = acts.innerHTML = '';
    }
  }

  #forecast(f) {
    const powers = f.powers.map(({ suit, active }) =>
      `<span class="pw" style="color:${SUIT[suit].color}">${active ? POWERS[suit].label(f.total) : `<s>${POWERS[suit].label(f.total)}</s>`}</span>`).join('');
    const after = f.exact ? '<span class="gold">si arrende e passa con te</span>'
      : f.kills ? '<span class="gold">cadrà</span>'
      : !f.counter ? '<span class="ok">lo scudo lo ferma</span>'
      : f.counter > f.handAfter && !f.draws ? `<span class="bad">risponde ⚔ ${f.counter}: non pari!</span>`
      : `<span>risponde ⚔ ${f.counter}</span>`;
    return `${powers}${after}`;
  }

  // The player's life is the value of the hand, measured against the next blow.
  #life(s, picked) {
    const { el } = this, life = total(s.hand), sum = total(picked);
    const threat = s.phase === 'defend' ? s.need : s.enemy ? Math.max(0, s.enemy.atk - s.enemy.shield) : 0;
    const scale = Math.max(life, threat, 20) * 1.08;
    el.lifeTxt.textContent = life;
    el.lifeBar.style.width = pct(life, scale);
    el.lifeSel.style.left = pct(life - sum, scale);
    el.lifeSel.style.width = pct(sum, scale);
    el.lifeMark.style.left = pct(threat, scale);
    el.lifeMark.hidden = !threat;
    el.me.classList.toggle('danger', life < threat);
    el.lifeNote.innerHTML = !threat ? 'Nessun colpo in arrivo'
      : life >= threat ? `Prossimo colpo ⚔ ${threat}: <span class="ok">lo reggi</span>`
      : `Prossimo colpo ⚔ ${threat}: <span class="bad">non lo reggi</span>`;
  }

  #hand(s, picked, forecast, busy) {
    const sel = this.#ui.selection, cards = [...s.hand].sort(byValue), mid = (cards.length - 1) / 2;
    const glow = s.phase === 'defend' ? '#7fa6ff' : picked.length && !forecast && !busy ? '#ff4d6a' : '#e8c46a';
    this.el.hand.style.setProperty('--glow', glow);
    this.el.hand.innerHTML = cards.map((c, i) => {
      const off = i - mid, badge = c.rank === 1 || FACE[c.rank] ? `<span class="val">${value(c)}</span>` : '';
      return `<button class="card${sel.has(c.id) ? ' sel' : ''}" data-k="${c.id}" aria-pressed="${sel.has(c.id)}"
        style="--a:${off * 2.2}deg;--o:${(off * off * .005).toFixed(3)}"><div class="face">${cardSVG(c)}${badge}</div></button>`;
    }).join('');
  }
}

// Game model: a finite state machine driven by commands.
// It is synchronous and DOM-free; every transition publishes a domain event
// carrying an immutable snapshot, so the UI can replay it at its own pace.
import { createTavern, createCastle, createEnemy, shuffle, title } from './cards.js';
import { total, isValidPlay, bestDefense, HAND_SIZE, JESTERS } from './rules.js';
import { POWERS, resolvePowers } from './powers.js';
import { forecast } from './forecast.js';
import { advise } from './advisor.js';

export const Phase = Object.freeze({ PLAY: 'play', DEFEND: 'defend', WON: 'won', LOST: 'lost' });

// State pattern as a transition table: which commands each phase accepts.
const ALLOWED = {
  [Phase.PLAY]: new Set(['play', 'yield', 'jester']),
  [Phase.DEFEND]: new Set(['defend', 'jester']),
};

const TIERS = ['oro', 'argento', 'bronzo'];

// Official rules, or the unofficial apprentice mode with one extra Jester.
export const MODES = Object.freeze({ official: { jesters: JESTERS }, apprentice: { jesters: JESTERS + 1 } });

export class Game {
  #bus; #rng;
  state = null;

  constructor(bus, rng = Math.random) {
    this.#bus = bus;
    this.#rng = rng;
  }

  start({ mode = 'official' } = {}) {
    const { jesters } = MODES[mode] ?? MODES.official;
    this.state = {
      tavern: createTavern(this.#rng), castle: createCastle(this.#rng),
      hand: [], table: [], discard: [], enemy: null,
      mode: MODES[mode] ? mode : 'official', maxJesters: jesters,
      jesters, defeated: 0, need: 0, phase: Phase.PLAY,
    };
    this.draw(HAND_SIZE);
    this.#reveal();
    this.#emit('start', { enemy: this.state.enemy });
  }

  // Memento: resume a saved snapshot. Rejects anything that is not a coherent game.
  restore(saved) {
    const piles = ['tavern', 'castle', 'hand', 'table', 'discard'];
    const ok = saved && [Phase.PLAY, Phase.DEFEND].includes(saved.phase) && saved.enemy
      && piles.every(p => Array.isArray(saved[p]))
      && piles.reduce((n, p) => n + saved[p].length, 1) === 52
      && Number.isInteger(saved.jesters) && Number.isInteger(saved.defeated);
    if (!ok) return false;
    this.state = { mode: 'official', maxJesters: JESTERS, ...structuredClone(saved) };
    this.#emit('resume', { enemy: this.state.enemy });
    return true;
  }

  // Query: the cheapest parry for the current blow, as card ids.
  suggestDefense() {
    if (!this.can('defend')) return [];
    return bestDefense(this.state.hand, this.state.need)?.map(c => c.id) ?? [];
  }

  can(command) {
    return ALLOWED[this.state?.phase]?.has(command) ?? false;
  }

  // Read-only query used by the UI to forecast the outcome of a selection.
  preview(ids) {
    const cards = this.#pick(ids);
    if (!this.can('play') || !isValidPlay(cards)) return null;
    return forecast(this.state, cards);
  }

  // Query: the advisor's best play for this turn (ids + reason), or null.
  advise() {
    return this.can('play') ? advise(this.state) : null;
  }

  // Value of the hand: the player's "life" — what is left to parry with.
  get life() {
    return total(this.state?.hand ?? []);
  }

  // ── Commands ────────────────────────────────────────────────
  play(ids) {
    const cards = this.#pick(ids);
    if (!this.can('play') || !isValidPlay(cards)) return false;
    const { enemy, table } = this.state;
    this.#take(ids);
    table.push(...cards);

    const ctx = { total: total(cards), multiplier: 1 };
    const effects = resolvePowers(cards, enemy.suit)
      .filter(p => p.active)
      .map(p => POWERS[p.suit].apply(this, ctx));
    const damage = ctx.total * ctx.multiplier;
    enemy.damage += damage;

    this.#emit('play', { cards, damage, effects });
    enemy.damage >= enemy.hp ? this.#defeat() : this.#counterattack();
    return true;
  }

  yield() {
    if (!this.can('yield')) return false;
    this.#emit('yield');
    this.#counterattack();
    return true;
  }

  defend(ids) {
    const cards = this.#pick(ids);
    if (!this.can('defend') || total(cards) < this.state.need) return false;
    this.#take(ids);
    this.state.discard.push(...cards);
    this.state.need = 0;
    this.state.phase = Phase.PLAY;
    this.#emit('defend', { cards });
    this.#checkStuck();
    return true;
  }

  jester() {
    const s = this.state;
    if (!this.can('jester') || s.jesters === 0) return false;
    s.discard.push(...s.hand);
    s.hand = [];
    s.jesters--;
    this.#emit('jester', { drawn: this.draw(HAND_SIZE) });
    this.#checkDefense();
    return true;
  }

  // ── Services used by power strategies ───────────────────────
  draw(n) {
    const { hand, tavern } = this.state;
    let drawn = 0;
    while (drawn < n && hand.length < HAND_SIZE && tavern.length) {
      hand.push(tavern.shift());
      drawn++;
    }
    return drawn;
  }

  heal(n) {
    const { discard, tavern } = this.state;
    shuffle(discard, this.#rng);
    const cards = discard.splice(0, Math.min(n, discard.length));
    tavern.push(...cards);
    return cards.length;
  }

  shield(n) {
    return (this.state.enemy.shield += n);
  }

  // ── Transitions ─────────────────────────────────────────────
  #defeat() {
    const s = this.state, e = s.enemy;
    const exact = e.damage === e.hp;
    const card = { id: e.id, rank: e.rank, suit: e.suit };
    exact ? s.tavern.unshift(card) : s.discard.push(card);
    s.discard.push(...s.table);
    s.table = [];
    s.defeated++;
    this.#emit('defeat', { enemy: e, exact, name: title(e) });

    if (!this.#reveal()) return this.#end(true);
    s.phase = Phase.PLAY;
    this.#emit('reveal', { enemy: s.enemy });
    this.#checkStuck();
  }

  #counterattack() {
    const s = this.state;
    const amount = Math.max(0, s.enemy.atk - s.enemy.shield);
    if (amount === 0) {
      s.phase = Phase.PLAY;
      this.#emit('blocked');
      return this.#checkStuck();
    }
    s.need = amount;
    s.phase = Phase.DEFEND;
    this.#emit('attack', { amount });
    this.#checkDefense();
  }

  #checkDefense() {
    const s = this.state;
    if (s.phase === Phase.DEFEND && total(s.hand) < s.need && s.jesters === 0)
      this.#end(false, `Le tue carte non bastano a parare un fendente di ${s.need}.`);
  }

  #checkStuck() {
    const s = this.state;
    if (s.phase === Phase.PLAY && !s.hand.length && !s.jesters && s.enemy.shield >= s.enemy.atk)
      this.#end(false, 'Sei rimasto senz’armi in mano.');
  }

  #end(win, reason = '') {
    this.state.phase = win ? Phase.WON : Phase.LOST;
    const s = this.state, tier = !win ? null : s.mode === 'apprentice' ? 'apprendista' : TIERS[s.maxJesters - s.jesters];
    this.#emit('end', { win, reason, tier });
  }

  #reveal() {
    const card = this.state.castle.shift();
    this.state.enemy = card ? createEnemy(card) : null;
    return Boolean(card);
  }

  #pick(ids) {
    const set = new Set(ids);
    return this.state.hand.filter(c => set.has(c.id));
  }

  #take(ids) {
    const set = new Set(ids);
    this.state.hand = this.state.hand.filter(c => !set.has(c.id));
  }

  #emit(type, data = {}) {
    this.#bus.emit(type, { ...data, state: structuredClone(this.state) });
  }
}

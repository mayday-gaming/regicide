// Headless smoke test: plays thousands of games with a greedy bot and
// checks invariants (52 cards always accounted for, no illegal states).
import { EventBus } from '../js/core/events.js';
import { Game, Phase } from '../js/core/game.js';
import { isValidPlay, total, value, bestDefense } from '../js/core/rules.js';
import { forecast } from '../js/core/forecast.js';
import { advise, legalPlays } from '../js/core/advisor.js';
import { record, emptyStats, nemesisOf } from '../js/core/stats.js';
import assert from 'node:assert/strict';

assert.ok(isValidPlay([{ rank: 1 }, { rank: 9 }]));
assert.ok(isValidPlay([{ rank: 3 }, { rank: 3 }, { rank: 3 }]));
assert.ok(!isValidPlay([{ rank: 4 }, { rank: 4 }, { rank: 4 }]));
assert.ok(!isValidPlay([{ rank: 1 }, { rank: 2 }, { rank: 2 }]));
assert.equal(value({ rank: 13 }), 20);

// bestDefense: least value lost, then fewest cards
const hand = [{ rank: 2 }, { rank: 3 }, { rank: 5 }, { rank: 9 }, { rank: 11 }];
assert.equal(total(bestDefense(hand, 10)), 10);           // 2+3+5 or 11(J=10): both 10 → fewer cards = J
assert.equal(bestDefense(hand, 10).length, 1);
assert.equal(total(bestDefense(hand, 4)), 5);              // 5 alone beats 2+3 on cards, same value
assert.equal(bestDefense(hand, 100), null);

// forecast: what the UI shows before a play
const C = (rank, suit) => ({ id: `${rank}${suit}`, rank, suit });
const duel = (hand, enemy, extra = {}) => ({
  phase: 'play', hand, tavern: Array.from({ length: 20 }, (_, i) => C(1 + (i % 10), 'H')), discard: [C(2, 'S'), C(3, 'S')],
  enemy: { id: 'E', rank: 11, suit: 'S', hp: 20, atk: 10, damage: 0, shield: 0, ...enemy }, jesters: 2, ...extra,
});
{
  const f = forecast(duel([C(7, 'C'), C(3, 'H')], {}), [C(7, 'C')]);
  assert.equal(f.damage, 14); assert.ok(f.double); assert.equal(f.counter, 10); assert.equal(f.handAfter, 3);
  const g = forecast(duel([C(8, 'S')], {}), [C(8, 'S')]);                 // spade enemy: shield cancelled
  assert.equal(g.shieldGain, 0); assert.equal(g.counter, 10);
  const h = forecast(duel([C(6, 'D'), C(2, 'C')], { suit: 'C' }), [C(6, 'D')]);
  assert.equal(h.drawn, 6); assert.equal(h.damage, 6);
  const k = forecast(duel([C(10, 'H')], { damage: 10 }), [C(10, 'H')]);
  assert.ok(k.kills && k.exact);
}

// advisor: prefers the exact kill, avoids suicidal plays, calls the Jester when doomed
{
  assert.equal(legalPlays([C(1, 'H'), C(5, 'S'), C(5, 'D')]).length, 3 + 2 + 1); // singles, ace pairs, 5+5
  const exact = advise(duel([C(10, 'H'), C(9, 'D'), C(4, 'C')], { damage: 10 }));
  assert.deepEqual(exact.ids, ['10H']);
  assert.match(exact.reason, /Colpo esatto/);
  const careful = advise(duel([C(9, 'C'), C(10, 'D'), C(2, 'H')], { suit: 'H', hp: 40, atk: 20, rank: 13 }));
  assert.notDeepEqual(careful.ids, ['10D', '9C']);
  const doomed = advise(duel([C(2, 'H')], { atk: 20, rank: 13, hp: 40, suit: 'H' }, { tavern: [] }));
  assert.ok(doomed.jester);
}

// stats: wins, tiers, records, streaks and nemesis per mode
{
  let s = emptyStats();
  const st = (defeated, extra = {}) => ({ state: { mode: 'official', defeated, enemy: { rank: 12, suit: 'H' }, ...extra } });
  ({ stats: s } = record(s, 'defeat', { ...st(0), exact: true }));
  let r = record(s, 'end', { ...st(5), win: false }); s = r.stats;
  assert.ok(r.newBest); assert.equal(s.official.games, 1); assert.deepEqual(nemesisOf(s.official), ['Regina di Cuori', 1]);
  r = record(s, 'end', { ...st(12), win: true, tier: 'oro' }); s = r.stats;
  assert.equal(s.official.wins, 1); assert.equal(s.official.tiers.oro, 1); assert.equal(s.official.best, 12); assert.equal(s.official.exact, 1);
  r = record(s, 'end', { state: { mode: 'apprentice', defeated: 3, enemy: null }, win: false }); s = r.stats;
  assert.equal(s.apprentice.games, 1); assert.equal(s.official.games, 2);
}

// apprentice mode: three Jesters, its own tier
{
  const g = new Game(new EventBus());
  g.start({ mode: 'apprentice' });
  assert.equal(g.state.jesters, 3); assert.equal(g.state.maxJesters, 3);
  g.start();
  assert.equal(g.state.jesters, 2); assert.equal(g.state.mode, 'official');
}

// restore: a snapshot round-trips, garbage is rejected
{
  const bus = new EventBus(), a = new Game(bus);
  let saved = null;
  bus.on('*', (_, { state }) => { saved = state; });
  a.start();
  const b = new Game(new EventBus());
  assert.ok(b.restore(saved));
  assert.deepEqual(b.state, a.state);
  assert.ok(!b.restore({ phase: 'play' }));
  assert.ok(!b.restore(null));
}

const count = (s, type) => s.tavern.length + s.castle.length + s.hand.length + s.table.length + s.discard.length + (s.enemy && type !== 'defeat' ? 1 : 0);
let wins = 0, events = 0;
const GAMES = 3000;

for (let g = 0; g < GAMES; g++) {
  const bus = new EventBus();
  const game = new Game(bus);
  bus.on('*', (type, { state }) => {
    events++;
    assert.equal(count(state, type), 52, `card count after ${type}`);
  });
  game.start();
  for (let turn = 0; turn < 500; turn++) {
    const s = game.state;
    if (s.phase === Phase.WON) { wins++; break; }
    if (s.phase === Phase.LOST) break;
    if (s.phase === Phase.DEFEND) {
      const ids = game.suggestDefense();
      if (ids.length) assert.ok(game.defend(ids));
      else assert.ok(game.jester());
      continue;
    }
    const best = [...s.hand].sort((a, b) => value(b) - value(a))[0];
    if (best) assert.ok(game.play([best.id]));
    else if (s.jesters) game.jester(); else game.yield();
  }
}
console.log(`ok · ${GAMES} partite · ${wins} vittorie del bot · ${events} eventi verificati`);

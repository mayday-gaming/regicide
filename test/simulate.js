// Headless smoke test: plays thousands of games with a greedy bot and
// checks invariants (52 cards always accounted for, no illegal states).
import { EventBus } from '../js/core/events.js';
import { Game, Phase } from '../js/core/game.js';
import { isValidPlay, total, value, bestDefense } from '../js/core/rules.js';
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

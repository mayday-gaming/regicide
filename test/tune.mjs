// Self-play tuning of the advisor's weights: random local search with a fixed seed.
// Run: node test/tune.mjs [games per trial] [trials]
import { EventBus } from '../js/core/events.js';
import { Game, Phase } from '../js/core/game.js';
import { advise, WEIGHTS } from '../js/core/advisor.js';

const games = Number(process.argv[2] ?? 400), trials = Number(process.argv[3] ?? 40);
const seeded = seed => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

function play(W, seed) {
  let deposed = 0, wins = 0;
  for (let i = 0; i < games; i++) {
    const g = new Game(new EventBus(), seeded(seed + i));
    g.start();
    for (let t = 0; t < 600; t++) {
      const s = g.state;
      if (s.phase === Phase.WON) { wins++; break; }
      if (s.phase === Phase.LOST) break;
      if (s.phase === Phase.DEFEND) { const ids = g.suggestDefense(); ids.length ? g.defend(ids) : g.jester(); continue; }
      const a = advise(s, W);
      if (a.jester) g.jester(); else if (!a.ids.length) g.yield(); else g.play(a.ids);
    }
    deposed += g.state.defeated;
  }
  return { avg: deposed / games, wins };
}

const rnd = seeded(7);
let best = { ...WEIGHTS }, bestScore = play(best, 1000).avg;
console.log('start', bestScore.toFixed(3));
for (let t = 0; t < trials; t++) {
  const cand = Object.fromEntries(Object.entries(best).map(([k, v]) => [k, rnd() < .4 ? +(v * (.6 + rnd() * .8)).toFixed(3) : v]));
  const score = play(cand, 1000).avg;
  if (score > bestScore) { best = cand; bestScore = score; console.log(`trial ${t}: ${score.toFixed(3)}`, JSON.stringify(best)); }
}
const check = play(best, 50000);
console.log('held-out', check.avg.toFixed(3), 'wins', check.wins, '/', games, '\nbest', JSON.stringify(best));

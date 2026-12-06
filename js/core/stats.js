// Annals: a pure reducer that folds game events into lifetime statistics,
// kept separately for the official rules and the apprentice mode.
import { title } from './cards.js';

const blank = () => ({
  games: 0, wins: 0, tiers: { oro: 0, argento: 0, bronzo: 0, apprendista: 0 },
  best: 0, deposed: 0, exact: 0, streak: 0, bestStreak: 0, nemesis: {},
});

export const emptyStats = () => ({ official: blank(), apprentice: blank() });

// Returns the next stats and, on 'end', whether a personal record fell.
export function record(stats, type, { state, exact, win, tier }) {
  const mode = state.mode === 'apprentice' ? 'apprentice' : 'official';
  const next = structuredClone(stats ?? emptyStats());
  const m = (next[mode] ??= blank());
  let newBest = false;
  if (type === 'defeat') {
    m.deposed++;
    if (exact) m.exact++;
  }
  if (type === 'end') {
    m.games++;
    newBest = state.defeated > m.best;
    m.best = Math.max(m.best, state.defeated);
    if (win) {
      m.wins++;
      m.tiers[tier] = (m.tiers[tier] ?? 0) + 1;
      m.bestStreak = Math.max(m.bestStreak, ++m.streak);
    } else {
      m.streak = 0;
      if (state.enemy) { const who = title(state.enemy); m.nemesis[who] = (m.nemesis[who] ?? 0) + 1; }
    }
  }
  return { stats: next, newBest };
}

export const nemesisOf = m => Object.entries(m.nemesis).sort((a, b) => b[1] - a[1])[0] ?? null;

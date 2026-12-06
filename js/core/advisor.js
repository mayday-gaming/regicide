// Advisor: scores every legal play with a transparent heuristic and explains
// the best one in plain words. Pure: state in, advice out.
import { isValidPlay } from './rules.js';
import { forecast } from './forecast.js';
import { title } from './cards.js';

const AVG_CARD = 5.5; // mean value of a tavern card

// Heuristic weights (tuned by self-play, see test/tune.mjs).
export const WEIGHTS = { spend: .64, kill: 144, exact: 34, overkill: 1.5, progress: 33, doom: 345, margin: 1.2, marginCap: 22, shield: 2.8, draw: 2.2, healLow: 1.7, heal: .24 };

export function legalPlays(hand) {
  const plays = [];
  for (let mask = 1; mask < 1 << hand.length; mask++) {
    const pick = hand.filter((_, i) => mask & (1 << i));
    if (isValidPlay(pick)) plays.push(pick);
  }
  return plays;
}

export function evaluate(state, cards, W = WEIGHTS) {
  const f = forecast(state, cards), why = [];
  let score = -f.total * W.spend; // every card spent is life spent

  if (f.kills) {
    score += W.kill + (f.exact ? W.exact : 0) - (f.damage - f.left) * W.overkill; // overkill is waste
    why.push(f.exact ? `colpo esatto: ${title(state.enemy)} passa dalla tua parte` : `abbatti ${title(state.enemy)}`);
  } else {
    const margin = f.handAfter + f.drawn * AVG_CARD - f.counter;
    score += (f.damage / f.left) * W.progress;
    if (margin < 0) score -= W.doom;
    else score += Math.min(margin, W.marginCap) * W.margin;
    if (f.shieldGain) { score += Math.min(f.shieldGain, state.enemy.atk - state.enemy.shield) * W.shield; why.push(`♠ riduci il suo colpo a ${f.counter}`); }
  }
  if (f.drawn) { score += f.drawn * W.draw; why.push(`♦ peschi ${f.drawn} carte`); }
  if (f.healed) { score += f.healed * (state.tavern.length < 10 ? W.healLow : W.heal); why.push(`♥ rimetti ${f.healed} carte nel mazzo`); }
  if (f.double && !f.kills) why.push(`♣ raddoppi il danno a ${f.damage}`);
  if (!f.kills) {
    const safe = f.handAfter + (f.draws ? f.drawn * AVG_CARD : 0) >= f.counter;
    why.push(!f.counter ? 'e la sua risposta non ti tocca' : safe ? `e reggi la risposta (⚔ ${f.counter})` : 'ma la risposta potrebbe travolgerti');
  }
  return { cards, score, forecast: f, why };
}

// Best play for the current turn, or the Jester when every play loses.
export function advise(state, W = WEIGHTS) {
  if (state.phase !== 'play' || !state.enemy) return null;
  const ranked = legalPlays(state.hand).map(c => evaluate(state, c, W)).sort((a, b) => b.score - a.score);
  const best = ranked[0];
  if ((!best || best.score < -200) && state.jesters > 0)
    return { jester: true, ids: [], reason: 'Nessuna giocata ti salva: chiama il Giullare.' };
  if (!best) return { yield: true, ids: [], reason: 'Non hai carte: cedi il passo.' };
  const text = best.why.join(', ');
  return { ids: best.cards.map(c => c.id), score: best.score, reason: text.charAt(0).toUpperCase() + text.slice(1) + '.' };
}

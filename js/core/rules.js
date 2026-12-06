// Pure rule functions: card values and legal plays.
import { FACE } from './cards.js';

export const HAND_SIZE = 8;
export const JESTERS = 2;
export const COMBO_LIMIT = 10;

export const value = card => FACE[card.rank]?.value ?? card.rank;
export const total = cards => cards.reduce((sum, c) => sum + value(c), 0);

// One card; an Ace paired with exactly one other card;
// or 2–4 cards of the same rank whose total is ≤ 10.
export function isValidPlay(cards) {
  if (cards.length === 0) return false;
  if (cards.length === 1) return true;
  if (cards.some(c => c.rank === 1)) return cards.length === 2;
  return cards.length <= 4
    && cards.every(c => c.rank === cards[0].rank)
    && total(cards) <= COMBO_LIMIT;
}

// The cheapest way to parry: the subset of the hand whose total reaches `need`
// with the least value lost; on a tie, the one that keeps more cards in hand.
export function bestDefense(hand, need) {
  let best = null, bestSum = Infinity;
  for (let mask = 1; mask < 1 << hand.length; mask++) {
    const pick = hand.filter((_, i) => mask & (1 << i)), sum = total(pick);
    if (sum >= need && (sum < bestSum || (sum === bestSum && pick.length < best.length))) {
      best = pick;
      bestSum = sum;
    }
  }
  return best;
}

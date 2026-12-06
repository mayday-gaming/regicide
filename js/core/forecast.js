// Pure forecast of a play: what it deals, what its suit powers do and how the
// monarch answers. Shared by the UI preview and by the advisor.
import { total, HAND_SIZE } from './rules.js';
import { resolvePowers } from './powers.js';

export function forecast(state, cards) {
  const { enemy, hand, tavern, discard } = state;
  const powers = resolvePowers(cards, enemy.suit);
  const active = suit => powers.some(p => p.suit === suit && p.active);
  const sum = total(cards);
  const damage = sum * (active('C') ? 2 : 1);
  const left = enemy.hp - enemy.damage;
  const shieldGain = active('S') ? sum : 0;
  const healed = active('H') ? Math.min(sum, discard.length) : 0;
  const drawn = active('D') ? Math.min(sum, HAND_SIZE - (hand.length - cards.length), tavern.length + healed) : 0;
  return {
    total: sum, damage, powers, left,
    kills: damage >= left, exact: damage === left,
    counter: Math.max(0, enemy.atk - enemy.shield - shieldGain),
    handAfter: total(hand) - sum, draws: active('D'),
    drawn, healed, shieldGain, double: active('C'),
  };
}

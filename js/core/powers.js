// Strategy: one object per suit power. Each strategy acts on the game
// through its small service API (heal, draw, shield) and on the turn context.
// ORDER encodes the rule that ♥ resolves before ♦; ♣ only sets a multiplier.
export const POWERS = Object.freeze({
  H: { name: 'Guarigione',   hint: 'carte dal cimitero al mazzo', label: n => `♥ +${n} al mazzo`, apply: (game, ctx) => `${game.heal(ctx.total)} carte risorgono` },
  D: { name: 'Rifornimento', hint: 'peschi carte',               label: n => `♦ pesca ${n}`,          apply: (game, ctx) => `peschi ${game.draw(ctx.total)}` },
  S: { name: 'Scudo',        hint: 'riduce il suo fendente',     label: n => `♠ scudo ${n}`,                apply: (game, ctx) => `scudo ${game.shield(ctx.total)}` },
  C: { name: 'Furia',        hint: 'danno doppio',               label: () => '♣ danno ×2',          apply: (_, ctx) => { ctx.multiplier = 2; return 'furia'; } },
});

export const ORDER = ['H', 'D', 'S', 'C'];

// Which powers a play triggers, and which the enemy is immune to.
export function resolvePowers(cards, enemySuit) {
  const suits = new Set(cards.map(c => c.suit));
  return ORDER.filter(s => suits.has(s)).map(suit => ({ suit, active: suit !== enemySuit }));
}

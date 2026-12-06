// Factory: cards, decks and enemies. Pure data, no DOM.
export const SUITS = ['H', 'D', 'C', 'S'];

export const SUIT = Object.freeze({
  H: { name: 'Cuori',  glyph: '♥', color: '#ff4d6a' },
  D: { name: 'Quadri', glyph: '♦', color: '#ffb347' },
  C: { name: 'Fiori',  glyph: '♣', color: '#3fd69a' },
  S: { name: 'Picche', glyph: '♠', color: '#7fa6ff' },
});

export const FACE = Object.freeze({
  11: { name: 'Fante',  label: 'J', hp: 20, atk: 10, value: 10 },
  12: { name: 'Regina', label: 'Q', hp: 30, atk: 15, value: 15 },
  13: { name: 'Re',     label: 'K', hp: 40, atk: 20, value: 20 },
});

let seq = 0;
export const createCard = (rank, suit) => ({ id: ++seq, rank, suit });

export const label = rank => FACE[rank]?.label ?? (rank === 1 ? 'A' : String(rank));
export const title = card => `${FACE[card.rank]?.name ?? label(card.rank)} di ${SUIT[card.suit].name}`;

export function shuffle(list, rng = Math.random) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Tavern: A–10 of every suit (solo mode has no jester cards).
export const createTavern = rng =>
  shuffle(SUITS.flatMap(s => Array.from({ length: 10 }, (_, i) => createCard(i + 1, s))), rng);

// Castle: Jacks on top, then Queens, then Kings — each rank shuffled on its own.
export const createCastle = rng =>
  [11, 12, 13].flatMap(r => shuffle(SUITS.map(s => createCard(r, s)), rng));

export const createEnemy = card => ({
  ...card, hp: FACE[card.rank].hp, atk: FACE[card.rank].atk, damage: 0, shield: 0,
});

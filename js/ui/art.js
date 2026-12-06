// Card artwork as SVG strings. Shared gradients and suit symbols live in index.html <defs>.
import { SUIT, label, title } from '../core/cards.js';

const PIPS = {
  2: [[50, 34], [50, 106]],
  3: [[50, 34], [50, 70], [50, 106]],
  4: [[33, 34], [67, 34], [33, 106], [67, 106]],
  5: [[33, 34], [67, 34], [50, 70], [33, 106], [67, 106]],
  6: [[33, 34], [67, 34], [33, 70], [67, 70], [33, 106], [67, 106]],
  7: [[33, 34], [67, 34], [50, 52], [33, 70], [67, 70], [33, 106], [67, 106]],
  8: [[33, 34], [67, 34], [50, 52], [33, 70], [67, 70], [50, 88], [33, 106], [67, 106]],
  9: [[33, 34], [67, 34], [33, 58], [67, 58], [50, 70], [33, 82], [67, 82], [33, 106], [67, 106]],
  10: [[33, 34], [67, 34], [50, 46], [33, 58], [67, 58], [33, 82], [67, 82], [50, 94], [33, 106], [67, 106]],
};

const pip = (suit, x, y, size, flip = false) =>
  `<use href="#s-${suit}" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" fill="${SUIT[suit].color}"${flip ? ` transform="rotate(180 ${x} ${y})"` : ''}/>`;

const CROWNS = {
  13: c => `<path d="M31 51 29 29l10 10 11-17 11 17 10-10-2 22z" fill="url(#gGold)" stroke="#5a3a0a" stroke-width=".6"/><rect x="30" y="48" width="40" height="7" rx="2" fill="url(#gGold)" stroke="#5a3a0a" stroke-width=".5"/><circle cx="50" cy="51.5" r="2.4" fill="${c}"/><circle cx="39" cy="51.5" r="1.6" fill="${c}"/><circle cx="61" cy="51.5" r="1.6" fill="${c}"/><path d="M50 22v-8M46.5 17.5h7" stroke="url(#gGold)" stroke-width="2.2" stroke-linecap="round"/>`,
  12: c => `<path d="M36 55q14-15 28 0l-3 2q-11-10-22 0z" fill="url(#gGold)"/><path d="M38 51l2-9 4 6 6-12 6 12 4-6 2 9" fill="none" stroke="url(#gGold)" stroke-width="1.8" stroke-linejoin="round"/><circle cx="50" cy="44" r="2.8" fill="${c}"/><path d="M37 58q-6 14-3 30M63 58q6 14 3 30" stroke="${c}" stroke-opacity=".6" stroke-width="3" fill="none"/>`,
  11: c => `<path d="M33 57q0-18 17-18 18 0 19 15-9-4-19-3-10 1-17 6z" fill="${c}"/><path d="M33 57q8-5 17-6 10-1 19 3" stroke="url(#gGold)" stroke-width="1.4" fill="none"/><path d="M63 45q14-16 24-11-11 2-19 15" fill="url(#gGold)"/>`,
};

export const crown = (rank, color) => CROWNS[rank](color);

const portrait = ({ rank, suit }) => `
  <path d="M14 126V52a36 36 0 0 1 72 0v74z" fill="#0b050d" stroke="url(#gGold)" stroke-width=".7"/>
  <circle cx="50" cy="62" r="34" fill="url(#h${suit})"/>
  <path d="M16 126c2-26 17-37 34-37s32 11 34 37z" fill="url(#r${suit})" stroke="url(#gGold)" stroke-width=".7"/>
  <path d="M32 96q18 16 36 0" stroke="#f3e7d3" stroke-width="3" stroke-dasharray="1 3" fill="none" opacity=".8"/>
  <rect x="45" y="74" width="10" height="16" fill="#140a12"/>
  <ellipse cx="50" cy="64" rx="12.5" ry="15" fill="#140a12" stroke="url(#gGold)" stroke-width=".9"/>
  ${crown(rank, SUIT[suit].color)}${pip(suit, 50, 111, 13)}`;

const ace = ({ suit }) => `
  <circle cx="50" cy="70" r="31" fill="none" stroke="${SUIT[suit].color}" stroke-opacity=".45" stroke-dasharray="2 3"/>
  <circle cx="50" cy="70" r="27" fill="none" stroke="url(#gGold)" stroke-width=".8"/>
  <circle cx="50" cy="70" r="24" fill="url(#h${suit})"/>${pip(suit, 50, 70, 34)}`;

const center = card =>
  card.rank === 1 ? ace(card)
  : card.rank > 10 ? portrait(card)
  : PIPS[card.rank].map(([x, y]) => pip(card.suit, x, y, 17, y > 72)).join('');

export function cardSVG(card) {
  const l = label(card.rank), color = SUIT[card.suit].color;
  const corner = `<text x="11" y="19" text-anchor="middle" font-family="MedievalSharp,serif" font-size="${l.length > 1 ? 11 : 14}" fill="${color}">${l}</text>${pip(card.suit, 11, 27, 10)}`;
  return `<svg viewBox="0 0 100 140" role="img" aria-label="${title(card)}">
    <rect x="1" y="1" width="98" height="138" rx="9" fill="url(#gFace)" stroke="url(#gGold)" stroke-width="1.6"/>
    <rect x="5" y="5" width="90" height="130" rx="6" fill="none" stroke="url(#gGold)" stroke-width=".4" opacity=".7"/>
    ${center(card)}${corner}<g transform="rotate(180 50 70)">${corner}</g></svg>`;
}

const MEDALS = { oro: ['#fff3b0', '#e8c46a', '#8a5d1c'], argento: ['#ffffff', '#c9d1dc', '#6d7682'], bronzo: ['#ffd2a8', '#c47a3c', '#5e3010'] };

export const medalSVG = tier => {
  const [a, b, c] = MEDALS[tier];
  return `<svg class="medal" viewBox="0 0 100 100"><defs><radialGradient id="md" cx=".35" cy=".3"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient></defs>
    <circle cx="50" cy="50" r="46" fill="url(#md)"/><circle cx="50" cy="50" r="38" fill="none" stroke="${c}" stroke-width="2"/><g transform="translate(0 6)">${crown(13, '#ff4d6a')}</g></svg>`;
};

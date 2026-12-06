// Director: one animation script per domain event (Strategy keyed by event type).
// Each script renders the event's snapshot, plays its effects and resolves
// when the beat is over, so the Sequencer can chain them.
import { SUIT, title } from '../core/cards.js';
import * as fx from './fx.js';
import { jesterSVG } from './art.js';
import { themeFor } from './audio.js';

const GOLD = ['#ffe9a8', '#fff'];

export const createDirector = ({ view, particles, sound, music, haptics }) => {
  const { el } = view;
  const colorsOf = cards => [...new Set(cards.map(c => SUIT[c.suit].color)), ...GOLD];

  // Visual signature of each active suit power, played on impact.
  const POWER_FX = {
    H: () => particles.stream(el.discard, el.tavern, SUIT.H.color, 26),
    D: () => particles.stream(el.tavern, el.hand, SUIT.D.color, 18),
    S: () => { fx.shieldUp(el.enemy); sound.play('shield'); },
    C: () => fx.floatText(el.ename, 'Furia ×2', SUIT.C.color, 1.4),
  };

  return {
    async start({ state, enemy }) {
      music.theme = themeFor(enemy.rank);
      view.render(state, { animate: true });
      fx.enter(el.enemy);
      fx.banner(el.banner, title(enemy), 'ti sbarra il passo');
      await fx.wait(1300);
    },

    async resume({ state, enemy }) {
      music.theme = themeFor(enemy.rank);
      view.render(state, { animate: true });
      fx.enter(el.enemy);
      fx.banner(el.banner, 'Bentornato', `${title(enemy)} ti attendeva`);
      await fx.wait(1300);
    },

    async play({ state, cards, damage }) {
      const keys = new Set(cards.map(c => c.id));
      fx.charge(cards.map(c => el.hand.querySelector(`[data-k="${c.id}"]`)), colorsOf(cards)[0]);
      sound.play('magic');
      await fx.wait(300);
      view.render(state, { animate: true, via: { keys, el: el.enemy } });
      sound.play('card');
      await fx.wait(440);
      sound.play('hit');
      haptics.buzz('strike');
      fx.slash(el.enemy, colorsOf(cards), Math.min(3, cards.length + (damage >= 15 ? 1 : 0)));
      fx.hurt(el.enemy, damage);
      if (damage >= 15) fx.shake(el.mid, 5);
      particles.burst(el.enemy, colorsOf(cards), 30 + damage * 2);
      fx.floatText(el.enemy, `−${damage}`, '#fff', 2.8);
      new Set(cards.map(c => c.suit)).forEach(s => s !== state.enemy.suit && POWER_FX[s]());
      await fx.wait(800);
    },

    async defeat({ state, exact, name }) {
      sound.play('kill');
      haptics.buzz('kill');
      fx.topple(el.enemy);
      await fx.wait(500);
      fx.seal(el.enemy, exact ? 'Fedele' : 'Deposto');
      await fx.wait(820);
      particles.burst(el.enemy, [SUIT[state.enemy.suit].color, ...GOLD], 150);
      fx.dissolve(el.enemy);
      view.render(state, { animate: true });
      if (exact) {
        fx.banner(el.banner, 'Colpo esatto', `${name} passa dalla tua parte`);
        particles.stream(el.enemy, el.tavern, '#e8c46a', 30);
      }
      await fx.wait(exact ? 1400 : 900);
    },

    async reveal({ state, enemy }) {
      music.theme = themeFor(enemy.rank);
      view.render(state, { animate: true });
      fx.enter(el.enemy);
      setTimeout(() => particles.burst(el.enemy, ['#c9a46a', '#8a6a4a', '#fff3c0'], 40), 520);
      fx.banner(el.banner, title(enemy), state.castle.length ? `${state.castle.length} sovrani attendono nel castello` : 'l’ultimo sovrano');
      await fx.wait(1400);
    },

    async attack({ state, amount }) {
      sound.play('whoosh');
      await fx.strike(el.enemy, el.hand);
      sound.play('hurt');
      haptics.buzz('hurt');
      fx.flash(el.flash);
      fx.slash(el.hand, ['#ff3355', '#ff8a9b', '#ffd0d7'], 3, { spread: 1.6 });
      fx.shake(el.hand, 12);
      fx.shake(el.me, 8);
      fx.floatText(el.me, `⚔ ${amount}`, '#ff8a9b', 2);
      await fx.wait(520);
      view.render(state);
      fx.banner(el.banner, 'Para il colpo!', `scarta carte per almeno ${amount}`, 'red');
      await fx.wait(700);
    },

    async blocked({ state }) {
      sound.play('whoosh');
      const impact = fx.strike(el.enemy, el.hand);
      setTimeout(() => fx.shieldUp(el.enemy), 150);
      await impact;
      sound.play('shield');
      fx.floatText(el.enemy, 'Respinto!', SUIT.S.color, 1.8);
      view.render(state);
      await fx.wait(800);
    },

    async defend({ state, cards }) {
      sound.play('card');
      view.render(state, { animate: true });
      fx.floatText(el.me, 'Parato', SUIT.S.color, 1.5);
      await fx.wait(650);
    },

    async yield({ state }) {
      view.render(state);
      fx.floatText(el.me, 'Cedi il passo…', '#c4adb0', 1.2);
      await fx.wait(400);
    },

    // The Jester tumbles in, swallows your hand, spins, deals 8 new cards and bows out.
    async jester({ state }) {
      const confetti = ['#ff4d6a', '#ffb347', '#3fd69a', '#7fa6ff', '#ffe9a8'];
      sound.jingle();
      haptics.buzz('jester');
      const card = fx.summonJester(el.mid, jesterSVG());
      setTimeout(() => particles.burst(card, confetti, 90), 520);
      await fx.wait(800);
      sound.play('magic');
      view.render(state, { animate: true, from: card, to: card, enterDelay: 650 });
      fx.juggle(card);
      await fx.wait(1250);
      sound.jingle();
      fx.dismissJester(card);
      particles.burst(card, confetti, 140);
      fx.banner(el.banner, 'Il Giullare', 'la sorte è rimescolata');
      await fx.wait(900);
    },

    async end(payload) {
      view.render(payload.state);
      payload.win ? music.fanfare() : music.lament();
      if (!payload.win) { fx.flash(el.flash); fx.banner(el.banner, 'Sei caduto', '', 'red'); }
      await fx.wait(payload.win ? 500 : 1500);
      if (payload.win) for (let i = 0; i < 6; i++) setTimeout(() => particles.burst(el.ewrap, ['#e8c46a', '#ff4d6a', '#3fd69a', '#7fa6ff'], 90), i * 250);
      view.showEnd(payload);
    },
  };
};

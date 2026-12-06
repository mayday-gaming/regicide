// Composition root: builds the objects and wires them together.
//   input → Command → Game (FSM) → EventBus → Sequencer → Director → View/FX/Audio
import { EventBus } from './core/events.js';
import { Game } from './core/game.js';
import { View } from './ui/view.js';
import { Particles } from './ui/fx.js';
import { Sound, Music, setMuted } from './ui/audio.js';
import { Sequencer } from './ui/sequencer.js';
import { createDirector } from './ui/director.js';
import { Coach } from './ui/coach.js';
import { cardSVG } from './ui/art.js';

const $ = id => document.getElementById(id);
const bus = new EventBus();
const game = new Game(bus);
const sequencer = new Sequencer();
const selection = new Set();
const sound = new Sound();
const music = new Music();
const coach = new Coach();
const particles = new Particles($('bg'));
const view = new View({
  selection,
  busy: () => sequencer.busy,
  preview: () => game.preview([...selection]),
});
const director = createDirector({ view, particles, sound });
let tourPending = false;

// Every domain event becomes one beat of animation; the music follows the danger.
bus.on('*', (type, payload) => sequencer.push(async () => {
  await director[type]?.(payload);
  music.mood = payload.state.phase === 'defend' ? 'tense' : 'calm';
  if (type === 'end') music.stop();
}));

sequencer.onIdle = async () => {
  view.refresh();
  if (tourPending) {
    tourPending = false;
    await coach.run();
  }
};

// Command pattern: every player intent is a named, guarded command.
const commands = {
  play: ids => game.play(ids),
  yield: () => game.yield(),
  defend: ids => game.defend(ids),
  jester: () => game.jester(),
};

function execute(name) {
  if (sequencer.busy || !commands[name]) return;
  const ids = [...selection];
  selection.clear();
  if (!commands[name](ids)) { ids.forEach(id => selection.add(id)); view.refresh(); }
}

function toggle(id) {
  if (sequencer.busy || !game.can('play') && !game.can('defend')) return;
  selection.has(id) ? selection.delete(id) : selection.add(id);
  sound.play('card');
  view.refresh();
}

function newGame() {
  selection.clear();
  $('end').hidden = true;
  music.mood = 'calm';
  if ($('mute').getAttribute('aria-pressed') !== 'true') music.start();
  game.start();
}

async function lockLandscape() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch { /* not allowed here: the rotate overlay still enforces landscape */ }
}

// Suit legend: opens under the top bar, stays open while you pick cards,
// closes on its own button, its × or a tap anywhere else.
function setLegend(open) {
  const legend = $('legend');
  legend.hidden = !open;
  $('suitsBtn').setAttribute('aria-expanded', open);
  if (open) {
    const top = $('top').getBoundingClientRect().bottom + 6;
    legend.style.top = `${top}px`;
    legend.style.maxHeight = `${Math.max(140, $('foot').getBoundingClientRect().top - top - 6)}px`;
  }
  // Only opening needs a render: closing must not rebuild the button being tapped.
  if (open) view.refresh();
}

// ── Input bindings ────────────────────────────────────────────
$('hand').addEventListener('click', e => {
  const card = e.target.closest('[data-k]');
  if (card) toggle(Number(card.dataset.k));
});
$('acts').addEventListener('click', e => execute(e.target.closest('[data-cmd]')?.dataset.cmd));
$('jester').addEventListener('click', () => execute('jester'));
$('suitsBtn').addEventListener('click', () => setLegend($('legend').hidden));
$('legend').addEventListener('click', e => { if (e.target.closest('[data-close]')) setLegend(false); });
document.addEventListener('pointerdown', e => {
  if (!$('legend').hidden && !e.target.closest('#legend, #suitsBtn, #hand')) setLegend(false);
});
$('mute').addEventListener('click', e => {
  const muted = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', muted);
  setMuted(muted);
  muted ? music.stop() : game.state && !['won', 'lost'].includes(game.state.phase) && music.start();
});
for (const id of ['help', 'rulesOpen']) $(id).addEventListener('click', () => { $('rules').hidden = false; });
$('rulesClose').addEventListener('click', () => { $('rules').hidden = true; });
$('tour').addEventListener('click', () => {
  $('rules').hidden = true;
  if (!$('game').hidden) coach.run();
  else tourPending = true;
});
$('again').addEventListener('click', newGame);
$('go').addEventListener('click', async () => {
  sound.play('magic');
  await lockLandscape();
  $('start').hidden = true;
  $('game').hidden = false;
  tourPending ||= !coach.seen;
  newGame();
});
addEventListener('keydown', e => {
  const keys = { Enter: game.can('defend') ? 'defend' : 'play', p: 'yield', j: 'jester' };
  if (keys[e.key] && $('start').hidden && $('coach').hidden) execute(keys[e.key]);
});

$('crowns').innerHTML = [[11, 'C'], [13, 'H'], [12, 'S']]
  .map(([rank, suit]) => `<div class="hero">${cardSVG({ rank, suit })}</div>`).join('');

// Composition root: builds the objects and wires them together.
//   input → Command → Game (FSM) → EventBus → Sequencer → Director → View/FX/Audio
import { EventBus } from './core/events.js';
import { Game } from './core/game.js';
import { record, emptyStats, nemesisOf } from './core/stats.js';
import { View } from './ui/view.js';
import { Particles } from './ui/fx.js';
import { Sound, Music, setVolume } from './ui/audio.js';
import { Haptics } from './ui/haptics.js';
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
const haptics = new Haptics();
const coach = new Coach();
const particles = new Particles($('bg'));
const view = new View({
  selection,
  busy: () => sequencer.busy,
  preview: () => game.preview([...selection]),
  suggestion: () => game.suggestDefense(),
});
const director = createDirector({ view, particles, sound, music, haptics });
let tourPending = false;
let suggestPending = false;

// Autosave: every event snapshot is written; a finished game clears it.
const SAVE = 'regicide.save.v1';
const store = {
  read() { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } },
  write(state) { try { localStorage.setItem(SAVE, JSON.stringify(state)); } catch { /* full or private */ } },
  clear() { try { localStorage.removeItem(SAVE); } catch { /* private */ } },
};

// Annals: lifetime statistics folded from events, kept on this device.
const ANNALS = 'regicide.annals.v1';
let annals = (() => { try { return JSON.parse(localStorage.getItem(ANNALS)) ?? emptyStats(); } catch { return emptyStats(); } })();
const saveAnnals = () => { try { localStorage.setItem(ANNALS, JSON.stringify(annals)); } catch { /* private */ } };

// Every domain event is saved and recorded at once, then becomes one beat of animation.
bus.on('*', (type, payload) => {
  ['won', 'lost'].includes(payload.state.phase) ? store.clear() : store.write(payload.state);
  if (type === 'attack') suggestPending = true;
  if (type === 'defeat' || type === 'end') {
    const r = record(annals, type, payload);
    annals = r.stats;
    saveAnnals();
    const m = annals[payload.state.mode === 'apprentice' ? 'apprentice' : 'official'];
    if (type === 'end') payload.annals = { newBest: r.newBest, streak: m.streak };
  }
});
bus.on('*', (type, payload) => sequencer.push(async () => {
  await director[type]?.(payload);
  music.mood = payload.state.phase === 'defend' ? 'tense' : 'calm';
}));

sequencer.onIdle = async () => {
  // When a blow lands, the cheapest parry is preselected: one tap to confirm.
  if (suggestPending && game.can('defend')) {
    suggestPending = false;
    suggest();
  }
  view.refresh();
  if (tourPending) {
    tourPending = false;
    await coach.run();
  }
};

// Command pattern: every player intent is a named, guarded command.
const commands = {
  suggest: () => { suggest(); view.refresh(); return true; },
  advise: () => {
    const advice = game.advise();
    if (!advice) return false;
    advice.ids.forEach(id => selection.add(id));
    view.advice = advice;
    view.refresh();
    return true;
  },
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
  else if (sequencer.busy) view.lock();
}

function suggest() {
  selection.clear();
  game.suggestDefense().forEach(id => selection.add(id));
}

function toggle(id) {
  if (sequencer.busy || !game.can('play') && !game.can('defend')) return;
  selection.has(id) ? selection.delete(id) : selection.add(id);
  sound.play('card');
  haptics.buzz('tap');
  view.refresh();
}

function enterGame(begin) {
  selection.clear();
  $('end').hidden = true;
  $('start').hidden = true;
  $('game').hidden = false;
  music.mood = 'calm';
  if (settings.music > 0) music.start();
  begin();
}

const newGame = () => enterGame(() => { store.clear(); game.start({ mode: settings.mode }); });

async function lockLandscape() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch { /* not allowed here: the rotate overlay still enforces landscape */ }
}

// Suit legend: opens under the top bar, stays open while you pick cards,
// closes on its own button, its × or a tap anywhere else.
const PANELS = { legend: 'suitsBtn', settings: 'soundBtn' };
function setPanel(name, open) {
  const panel = $(name);
  if (open) for (const other of Object.keys(PANELS)) if (other !== name) setPanel(other, false);
  panel.hidden = !open;
  $(PANELS[name]).setAttribute('aria-expanded', open);
  if (!open) return; // closing must not rebuild the button being tapped
  const top = $('top').getBoundingClientRect().bottom + 6;
  panel.style.top = `${top}px`;
  if (name === 'legend') {
    panel.style.maxHeight = `${Math.max(140, $('foot').getBoundingClientRect().top - top - 6)}px`;
    view.refresh();
  }
}
const setLegend = open => setPanel('legend', open);

// Settings: music and effects volume, vibration — remembered on this device.
const settings = (() => {
  const base = { music: 80, sfx: 100, vibe: true, mode: 'official' };
  try { return { ...base, ...JSON.parse(localStorage.getItem('regicide.settings')) }; } catch { return base; }
})();
function applySettings() {
  setVolume('music', settings.music / 100);
  setVolume('sfx', settings.sfx / 100);
  haptics.enabled = settings.vibe;
  $('volMusic').value = settings.music; $('volMusicOut').textContent = settings.music;
  $('volSfx').value = settings.sfx; $('volSfxOut').textContent = settings.sfx;
  $('vibe').checked = settings.vibe;
  $('vibeNote').hidden = haptics.supported;
  $('soundBtn').classList.toggle('off', !settings.music && !settings.sfx);
  const inGame = !$('game').hidden && game.state && ['play', 'defend'].includes(game.state.phase);
  if (!settings.music) music.stop(.2); else if (inGame) music.start();
  try { localStorage.setItem('regicide.settings', JSON.stringify(settings)); } catch { /* private mode */ }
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
  if (!$('settings').hidden && !e.target.closest('#settings, #soundBtn')) setPanel('settings', false);
});
$('soundBtn').addEventListener('click', () => setPanel('settings', $('settings').hidden));
$('settings').addEventListener('click', e => { if (e.target.closest('[data-close]')) setPanel('settings', false); });
for (const [id, key] of [['volMusic', 'music'], ['volSfx', 'sfx']]) {
  $(id).addEventListener('input', e => { settings[key] = Number(e.target.value); applySettings(); });
}
$('vibe').addEventListener('change', e => {
  settings.vibe = e.target.checked;
  applySettings();
  haptics.buzz('strike');
});
for (const id of ['help', 'rulesOpen']) $(id).addEventListener('click', () => { $('rules').hidden = false; });
$('rulesClose').addEventListener('click', () => { $('rules').hidden = true; });
$('tour').addEventListener('click', () => {
  $('rules').hidden = true;
  if (!$('game').hidden) coach.run();
  else tourPending = true;
});
$('again').addEventListener('click', newGame);

// Apprentice mode switch on the start screen.
$('apprentice').checked = settings.mode === 'apprentice';
$('apprentice').addEventListener('change', e => {
  settings.mode = e.target.checked ? 'apprentice' : 'official';
  applySettings();
});

// The Annals overlay: official and apprentice columns side by side.
function showAnnals() {
  const rows = [
    ['Partite concluse', m => m.games],
    ['Vittorie', m => m.wins],
    ['· d’oro / d’argento / di bronzo', m => `${m.tiers.oro} / ${m.tiers.argento} / ${m.tiers.bronzo}`],
    ['Record di sovrani deposti', m => `${m.best} / 12`],
    ['Sovrani deposti in tutto', m => m.deposed],
    ['Colpi esatti', m => m.exact],
    ['Serie di vittorie migliore', m => m.bestStreak],
    ['Il sovrano più letale', m => { const n = nemesisOf(m); return n ? `${n[0]} (${n[1]})` : '—'; }],
  ];
  const { official: o, apprentice: a } = annals;
  $('annalsBody').innerHTML = !o.games && !a.games && !o.deposed && !a.deposed
    ? '<p class="empty">Nessuna battaglia ancora narrata. Gli annali si scrivono a ogni partita conclusa.</p>'
    : `<table><thead><tr><th></th><th>Ufficiale</th><th>Apprendista</th></tr></thead><tbody>${rows.map(([label, get]) =>
        `<tr><td>${label}</td><td>${get(o)}</td><td>${get(a)}</td></tr>`).join('')}</tbody></table>`;
  $('annalsReset').textContent = 'Azzera';
  $('annals').hidden = false;
}
for (const id of ['annalsOpen', 'annalsEnd']) $(id).addEventListener('click', showAnnals);
$('annalsClose').addEventListener('click', () => { $('annals').hidden = true; });
$('annalsReset').addEventListener('click', e => {
  if (e.currentTarget.textContent !== 'Conferma azzeramento') { e.currentTarget.textContent = 'Conferma azzeramento'; return; }
  annals = emptyStats();
  saveAnnals();
  showAnnals();
});
$('go').addEventListener('click', async () => {
  sound.play('magic');
  await lockLandscape();
  tourPending ||= !coach.seen;
  newGame();
});
$('resume').addEventListener('click', async () => {
  sound.play('magic');
  await lockLandscape();
  enterGame(() => {
    if (!game.restore(store.read())) { store.clear(); game.start(); }
    if (game.can('defend')) suggestPending = true;
  });
});
addEventListener('keydown', e => {
  const keys = { Enter: game.can('defend') ? 'defend' : 'play', p: 'yield', j: 'jester', c: 'advise' };
  if (keys[e.key] && $('start').hidden && $('coach').hidden) execute(keys[e.key]);
});

// PWA: offline support and installation. Both fail quietly where not allowed
// (e.g. inside a sandboxed frame); the game works the same without them.
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
{
  const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
  let deferred = null;
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    $('install').hidden = false;
  });
  $('installBtn').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice.catch(() => {});
    deferred = null;
    $('install').hidden = true;
  });
  addEventListener('appinstalled', () => { $('install').hidden = true; });
  const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (iOS && !standalone && window.top === window) $('iosHint').hidden = false;
}

// Start screen: offer to resume a saved battle.
{
  const saved = store.read();
  if (saved?.enemy && ['play', 'defend'].includes(saved.phase)) {
    $('resume').hidden = false;
    $('go').textContent = 'Nuova partita';
    $('go').classList.remove('pri');
    $('savedInfo').hidden = false;
    $('savedInfo').textContent = `Battaglia in corso${saved.mode === 'apprentice' ? ' (apprendista)' : ''}: sovrano ${saved.defeated + 1} di 12, Giullari rimasti ${saved.jesters}.`;
  }
}

applySettings();

$('crowns').innerHTML = [[11, 'C'], [13, 'H'], [12, 'S']]
  .map(([rank, suit]) => `<div class="hero">${cardSVG({ rank, suit })}</div>`).join('');

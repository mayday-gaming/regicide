// Coach: a short spotlight tour. Each step dims the screen, lights one
// element and explains it in a parchment bubble. Resolves when finished.
const KEY = 'regicide.coach.v2';

export const COACH_STEPS = [
  { target: 'ewrap', title: 'Il sovrano', text: 'Devi abbattere dodici sovrani, uno alla volta. Accanto vedi la sua vita, la forza del suo fendente e il seme a cui è immune.' },
  { target: 'hand', title: 'Le tue carte', text: 'Tocca una carta e premi «Colpisci!». Puoi unire carte uguali (totale fino a 10) oppure un Asso con un’altra carta.' },
  { target: 'suitsBtn', title: 'I semi', text: 'Ogni seme ha un potere. Tocca qui quando vuoi per ripassarli: la legenda illumina i semi delle carte che hai scelto.' },
  { target: 'actside', title: 'Prima di colpire', text: 'Qui leggi cosa succederà: danno inferto, poteri del seme e quanto forte risponderà il sovrano.' },
  { target: 'me', title: 'La tua vita', text: 'Sono le carte in mano: con loro pari i colpi. Se un fendente vale più della tua mano, cadi. Il segno ⚔ mostra il prossimo colpo.' },
  { target: 'jester', title: 'Il Giullare', text: 'Due volte per partita: butti la mano e ne peschi una nuova di 8 carte. Tienilo per i momenti disperati.' },
];

export class Coach {
  #root = document.getElementById('coach');

  get seen() {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
  }

  run(steps = COACH_STEPS) {
    return new Promise(done => {
      let i = 0;
      const root = this.#root;
      const finish = () => {
        root.hidden = true;
        removeEventListener('resize', place);
        try { localStorage.setItem(KEY, '1'); } catch { /* private mode */ }
        done();
      };
      const place = () => {
        const step = steps[i], r = document.getElementById(step.target).getBoundingClientRect();
        const spot = root.querySelector('.spot'), tip = root.querySelector('.tip');
        Object.assign(spot.style, { left: `${r.x - 6}px`, top: `${r.y - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
        tip.innerHTML = `<b>${step.title}</b><p>${step.text}</p><div class="row"><button class="btn" data-c="skip">Salta</button><button class="btn pri" data-c="next">${i < steps.length - 1 ? 'Avanti' : 'Alla battaglia!'}</button></div><small>${i + 1} / ${steps.length}</small>`;
        const tw = tip.offsetWidth, th = tip.offsetHeight, m = 12;
        const below = r.bottom + th + m < innerHeight, right = r.right + tw + m < innerWidth;
        const x = r.top > innerHeight * .5 || !right ? Math.min(Math.max(m, r.x + r.width / 2 - tw / 2), innerWidth - tw - m) : r.right + m;
        const y = r.top > innerHeight * .5 ? r.y - th - m : right ? Math.min(Math.max(m, r.y + r.height / 2 - th / 2), innerHeight - th - m) : below ? r.bottom + m : m;
        Object.assign(tip.style, { left: `${x}px`, top: `${y}px` });
        tip.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
      };
      root.onclick = e => {
        const c = e.target.closest('[data-c]')?.dataset.c;
        if (c === 'skip') return finish();
        if (c === 'next') ++i < steps.length ? place() : finish();
      };
      root.hidden = false;
      addEventListener('resize', place);
      place();
    });
  }
}

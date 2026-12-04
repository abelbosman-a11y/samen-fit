// Scherm: everything on screen. The rules live in js/samenfit.js; this only shows and taps.
(function () {
  'use strict';
  const SF = window.SamenFit;
  const opslag = (function () {
    try { return SF.maakLocalStorageOpslag(SF.opslagNaamVoor(location)); } catch (e) { return SF.maakGeheugenOpslag(); }
  })();
  let app;
  try {
    app = SF.maakSamenfit({ oefeningen: OEFENINGEN, schema: SCHEMA, opslag });
  } catch (e) {
    document.getElementById('app').textContent = 'Kan de opslag niet lezen: ' + e.message;
    return;
  }

  const root = document.getElementById('app');
  let scherm = { naam: 'thuis' };
  let wie = null; // chosen at the start of a training
  let dagKeuze = null;
  let feestScherm = null;
  let rustTimer = null;
  let rustEinde = 0;

  function el(tag, attrs, ...kinderen) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const k of kinderen.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
    return e;
  }
  const knop = (tekst, onclick, klasse = '') => el('button', { class: klasse, onclick, type: 'button' }, tekst);
  const kleur = (id) => (id === 'a' ? 'a' : 'b');
  const eenheid = (soort) => (soort === 'seconden' ? ' s' : '×');

  function ga(naam, extra) {
    stopRustTimer();
    scherm = { naam, ...extra };
    teken();
  }

  function teken() {
    root.replaceChildren();
    if (!app.ingericht()) return root.append(tekenInrichten());
    const t = app.toestand();
    if (t.fase !== 'geen' && scherm.naam !== 'training') scherm = { naam: 'training' };
    if (scherm.naam === 'training' && t.fase === 'geen') scherm = feestScherm ? { naam: 'klaar' } : { naam: 'thuis' };
    const map = { thuis: tekenThuis, kies: tekenKies, training: tekenTraining, klaar: tekenKlaar, voortgang: tekenVoortgang, instellingen: tekenInstellingen };
    root.append(map[scherm.naam]());
    window.scrollTo(0, 0);
  }

  // --- first start ---------------------------------------------------------------------------
  function tekenInrichten() {
    const n1 = el('input', { id: 'n1', maxlength: 20, autocomplete: 'off' });
    const n2 = el('input', { id: 'n2', maxlength: 20, autocomplete: 'off' });
    const fout = el('p', { class: 'fout' });
    return el('div', {},
      el('h1', {}, 'Samen fit'),
      el('p', {}, 'Welkom! Wie sporten er samen?'),
      el('label', {}, 'Eerste naam'), n1,
      el('label', {}, 'Tweede naam'), n2, fout,
      knop('Beginnen', () => {
        try { app.richtIn(n1.value, n2.value); teken(); } catch (e) { fout.textContent = e.message; }
      }, 'groot'));
  }

  // --- home ----------------------------------------------------------------------------------
  function weekKaart() {
    const w = app.weekOverzicht();
    return el('div', { class: 'kaart' },
      el('h2', { style: 'margin-top:0' }, w.beiden ? 'Deze week: jullie allebei gehaald! 🎉' : 'Deze week'),
      w.sporters.map((s) => {
        const voorstel = app.weekdoelVoorstel(s.id);
        return el('div', {},
          el('div', { class: 'sporter-kop' }, el('span', { class: kleur(s.id) }, s.naam), el('span', { class: 'zacht' }, s.gedaan + ' van ' + s.weekdoel)),
          el('div', { class: 'punten' }, Array.from({ length: Math.max(s.weekdoel, s.gedaan) }, (_, i) => el('div', { class: 'punt' + (i < s.gedaan ? ' vol' : '') }))),
          voorstel && el('div', { class: 'feest' },
            s.naam + ', je haalde 2 weken je weekdoel. Wil je naar ' + voorstel + ' trainingen per week?',
            el('div', { class: 'rij' }, knop('Ja!', () => { app.neemVoorstelAan(s.id); teken(); }), knop('Nu nog niet', () => { app.wijsVoorstelAf(s.id); teken(); }, 'rustig'))));
      }));
  }

  function tekenThuis() {
    const sp = app.sporters();
    return el('div', {},
      el('h1', {}, 'Samen fit'),
      weekKaart(),
      knop('Start training', () => { wie = null; dagKeuze = null; ga('kies'); }, 'groot'),
      knop('Voortgang', () => ga('voortgang'), 'groot rustig'),
      knop('Namen en weekdoel', () => ga('instellingen'), 'link'),
      el('p', { class: 'zacht' }, sp.map((s) => s.naam).join(' & ')));
  }

  // --- choose who and which training -----------------------------------------------------------
  function tekenKies() {
    const sp = app.sporters();
    const opties = [{ id: 'samen', naam: 'Samen', door: sp.map((s) => s.id) }, ...sp.map((s) => ({ id: s.id, naam: s.naam + ' alleen', door: [s.id] }))];
    const gekozen = opties.find((o) => o.id === wie);
    const dag = gekozen ? (dagKeuze || app.volgendeDag(gekozen.door)) : null;
    return el('div', {},
      knop('← Terug', () => ga('thuis'), 'link terug'),
      el('h1', {}, 'Wie sport er?'),
      el('div', { class: 'keuze' }, opties.map((o) => knop(o.naam, () => { wie = o.id; dagKeuze = null; teken(); }, o.id === wie ? '' : 'rustig'))),
      gekozen && el('div', {},
        el('h2', {}, 'Welke training?'),
        el('div', { class: 'rij' }, app.schema().map((d) => knop(d.naam, () => { dagKeuze = d.dag; teken(); }, d.dag === dag ? '' : 'rustig'))),
        el('p', { class: 'zacht' }, app.schema().find((d) => d.dag === dag).oefeningen.join(' · ')),
        knop('Start!', () => { app.startTraining({ door: gekozen.door, dag }); ga('training'); }, 'groot')));
  }

  // --- the training ----------------------------------------------------------------------------
  function stopRustTimer() { if (rustTimer) { clearInterval(rustTimer); rustTimer = null; } }

  function stopKnop() {
    return knop('Stoppen', () => {
      if (!confirm('Stoppen? Wat je al deed blijft bewaard.')) return;
      const r = app.stop();
      feestScherm = r.opgeslagen ? r : null;
      ga(r.opgeslagen ? 'klaar' : 'thuis');
    }, 'link');
  }

  function tekenTraining() {
    const t = app.toestand();
    if (t.fase === 'rust') return tekenRust(t);
    const eenh = eenheid(t.oefening.soort);
    return el('div', {},
      el('div', { class: 'zacht' }, 'Oefening ' + t.positie + ' van ' + t.aantalOefeningen + ' · set ' + t.setNummer + ' van ' + t.aantalSets),
      el('div', { class: 'voortgangsbalk' }, el('div', { style: 'width:' + Math.round(((t.positie - 1) * t.aantalSets + t.setNummer - 1) / (t.aantalOefeningen * t.aantalSets) * 100) + '%' })),
      el('h1', {}, t.oefening.naam),
      el('p', { class: 'zacht' }, t.oefening.uitleg),
      t.sporters.map((s) => el('div', { class: 'kaart' },
        el('div', { class: 'sporter-kop' }, el('span', { class: kleur(s.id) }, s.naam), el('span', { class: 'zacht' }, 'doel ' + s.doel + eenh)),
        t.kanAanpassen && el('div', { class: 'rij klein-stepper', style: 'margin:6px 0' },
          el('span', { class: 'zacht' }, 'Doel'),
          knop('−', () => { app.pasAan(s.id, { doel: s.doel - t.stap }); teken(); }, 'rustig'),
          knop('+', () => { app.pasAan(s.id, { doel: s.doel + t.stap }); teken(); }, 'rustig')),
        el('div', { class: 'zacht' }, 'Niveau: ' + s.niveau.naam + (s.niveau.aantal > 1 ? ' (' + (s.niveau.index + 1) + '/' + s.niveau.aantal + ')' : '')),
        t.kanAanpassen && s.niveau.aantal > 1 && el('div', { class: 'rij klein-stepper' },
          s.niveau.index > 0 && knop('Makkelijker', () => { app.pasAan(s.id, { niveau: s.niveau.index - 1 }); teken(); }, 'rustig'),
          s.niveau.index < s.niveau.aantal - 1 && knop('Moeilijker', () => { app.pasAan(s.id, { niveau: s.niveau.index + 1 }); teken(); }, 'rustig')),
        el('div', { class: 'stepper' },
          knop('−', () => { app.zetAantal(s.id, Math.max(0, s.invoer - t.stap)); teken(); }, 'rustig'),
          el('div', { class: 'waarde' }, s.invoer + eenh),
          knop('+', () => { app.zetAantal(s.id, s.invoer + t.stap); teken(); })),
        s.sets.length > 0 && el('div', { class: 'zacht' }, 'Al gedaan: ' + s.sets.join(', ')))),
      knop('✓ Set klaar', () => {
        const r = app.klaarMetSet();
        if (r.uitkomst === 'klaar') { feestScherm = r; ga('klaar'); return; }
        if (r.uitkomst === 'rust') { rustEinde = Date.now() + t.rustSeconden * 1000; }
        teken();
      }, 'groot'),
      stopKnop());
  }

  function tekenRust(t) {
    if (!rustEinde || rustEinde < Date.now() - 3600 * 1000) rustEinde = Date.now() + t.rustSeconden * 1000;
    const tijd = el('div', { class: 'tijd' });
    const werk = () => {
      const rest = Math.max(0, Math.ceil((rustEinde - Date.now()) / 1000));
      tijd.textContent = rest;
      if (rest === 0) {
        stopRustTimer();
        try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* no vibration */ }
      }
    };
    werk();
    stopRustTimer();
    rustTimer = setInterval(werk, 250);
    const volgende = t.setNummer === 1 ? 'Volgende: ' + t.oefening.naam : 'Volgende set van ' + t.oefening.naam;
    return el('div', {},
      el('div', { class: 'rust' }, el('div', {}, 'Rust even'), tijd, el('div', { class: 'zacht' }, volgende)),
      knop('Klaar, door!', () => { app.slaRustOver(); ga('training'); }, 'groot'),
      stopKnop());
  }

  function feestTekst(f) {
    const naam = (id) => app.sporters().find((s) => s.id === id).naam;
    const o = (id) => (OEFENINGEN.find((x) => x.id === id) || {}).naam;
    if (f.soort === 'record') return '🏆 Nieuw record voor ' + naam(f.sporter) + ': ' + f.waarde + ' bij ' + o(f.oefening) + ' (' + f.niveau + ')';
    if (f.soort === 'niveau') return '⬆️ ' + naam(f.sporter) + ' gaat omhoog bij ' + o(f.oefening) + ': ' + f.niveau;
    if (f.soort === 'weekdoel') return '🎯 ' + naam(f.sporter) + ' haalt het weekdoel!';
    return '🎉 Jullie halen allebei het weekdoel deze week!';
  }

  function tekenKlaar() {
    const r = feestScherm;
    return el('div', {},
      el('h1', {}, 'Goed gedaan! 💪'),
      r && r.telt === false && el('p', { class: 'zacht' }, 'Dit was een korte training: hij telt niet mee voor het weekdoel, maar staat wel in jullie voortgang.'),
      r && r.feesten && r.feesten.map((f) => el('div', { class: 'feest' }, feestTekst(f))),
      weekKaart(),
      knop('Klaar', () => { feestScherm = null; ga('thuis'); }, 'groot'));
  }

  // --- voortgang -------------------------------------------------------------------------------
  function grafiek(reeks, klasse) {
    if (reeks.length < 2) return el('div', { class: 'zacht' }, 'Nog te weinig trainingen voor een lijn.');
    const w = 300, h = 100, pad = 8;
    const max = Math.max(...reeks.map((r) => r.beste)), min = Math.min(...reeks.map((r) => r.beste));
    const x = (i) => pad + (i * (w - 2 * pad)) / (reeks.length - 1);
    const y = (v) => h - pad - (max === min ? 0.5 : (v - min) / (max - min)) * (h - 2 * pad);
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.setAttribute('class', 'grafiek ' + klasse);
    const lijn = document.createElementNS(ns, 'polyline');
    lijn.setAttribute('points', reeks.map((r, i) => x(i) + ',' + y(r.beste)).join(' '));
    lijn.setAttribute('fill', 'none');
    lijn.setAttribute('stroke', 'currentColor');
    lijn.setAttribute('stroke-width', '3');
    svg.append(lijn);
    reeks.forEach((r, i) => {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', x(i)); c.setAttribute('cy', y(r.beste)); c.setAttribute('r', 4); c.setAttribute('fill', 'currentColor');
      svg.append(c);
    });
    return svg;
  }

  function tekenVoortgang() {
    const v = app.voortgang();
    return el('div', {},
      knop('← Terug', () => ga('thuis'), 'link terug'),
      el('h1', {}, 'Voortgang'),
      el('div', { class: 'kaart' },
        el('div', {}, el('b', {}, v.totalen.trainingen), ' trainingen samen gedaan, waarvan ', el('b', {}, v.totalen.samen), ' echt samen 🙌'),
        v.totalen.perSporter.map((s) => el('div', { class: 'zacht' }, s.naam + ': ' + s.trainingen + ' trainingen, ' + s.herhalingen + ' herhalingen, ' + s.seconden + ' seconden'))),
      v.oefeningen.length === 0 && el('p', { class: 'zacht' }, 'Doe een eerste training, dan zie je hier hoe jullie vooruitgaan.'),
      v.oefeningen.map((o) => el('div', { class: 'kaart' },
        el('h2', { style: 'margin-top:0' }, o.naam),
        o.sporters.filter((s) => s.reeks.length > 0).map((s) => {
          const e = eenheid(o.soort);
          return el('div', {},
            el('div', { class: 'sporter-kop ' + kleur(s.id) }, s.naam),
            el('div', { class: 'toenennu' },
              el('div', {}, el('span', { class: 'zacht' }, 'Toen'), el('b', {}, s.toenEnNu.toen.waarde + e), el('span', { class: 'zacht' }, s.toenEnNu.toen.niveau)),
              el('div', {}, el('span', { class: 'zacht' }, 'Nu'), el('b', {}, s.toenEnNu.nu.waarde + e), el('span', { class: 'zacht' }, s.toenEnNu.nu.niveau))),
            grafiek(s.reeks, kleur(s.id)),
            el('div', { class: 'zacht' }, 'Records: ' + s.records.map((r) => r.niveau + ' ' + r.waarde + e).join(' · ')));
        }))));
  }

  // --- settings --------------------------------------------------------------------------------
  function tekenInstellingen() {
    const fout = el('p', { class: 'fout' });
    return el('div', {},
      knop('← Terug', () => ga('thuis'), 'link terug'),
      el('h1', {}, 'Namen en weekdoel'),
      app.sporters().map((s) => {
        const naam = el('input', { value: s.naam, maxlength: 20 });
        const doel = el('select', {}, [1, 2, 3, 4, 5, 6, 7].map((n) => { const o = el('option', { value: n }, n + ' per week'); if (n === s.weekdoel) o.selected = true; return o; }));
        return el('div', { class: 'kaart' },
          el('label', {}, 'Naam'), naam,
          el('label', {}, 'Weekdoel'), doel,
          knop('Bewaren', () => {
            try { app.hernoem(s.id, naam.value); app.zetWeekdoel(s.id, Number(doel.value)); fout.textContent = ''; ga('thuis'); } catch (e) { fout.textContent = e.message; }
          }, 'rustig'));
      }), fout);
  }

  teken();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

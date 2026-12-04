// Samenfit: all rules of the app: the two sporters, a training in progress, the finished trainingen,
// weeks, records, voortgang and celebrations. No screen or browser code.
// Needs js/doel.js (loaded first). `opslag` loads and saves the whole record (js/opslag.js).
(function (root, factory) {
  const doel = typeof module === 'object' && module.exports ? require('./doel.js') : root.SamenFit;
  const api = factory(doel);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SamenFit = Object.assign(root.SamenFit || {}, api);
})(typeof self !== 'undefined' ? self : this, function (doelModule) {
  'use strict';

  const { stapVan, volgendeDoel } = doelModule;

  const OPSLAG_VERSIE = 1;
  const RUST_SECONDEN = 60;
  const START_WEEKDOEL = 2;
  const VOORSTEL_WEEKDOEL = 3; // what the app suggests after two weeks in a row at the weekdoel
  const WEKEN_VOOR_VOORSTEL = 2;
  const MAX_WEEKDOEL = 7;
  const MAX_NAAM = 20;
  const MAX_AANTAL = 999;
  const CODE_TEKENS = 'abcdefghijklmnopqrstuvwxyz0123456789';

  // Everything that is saved, as one versioned record: { versie, sporters, trainingen, bezig }.
  // `sporters`: exactly two, { id: 'a' | 'b', naam, weekdoel, voorstelAfgewezenWeek }.
  // `trainingen`: the finished ones, never changed after they are saved:
  //   { id, tijd, dag, door: [sporterId], totaal, oefeningen: [{ oefening, perSporter: { <id>: { niveau, doel, sets } } }] }
  //   where `niveau` is the index in the oefening's ladder, `doel` the doel she used and `sets` what she did.
  // `bezig`: the training in progress (kept, so a reloaded page continues), or null.
  function legeOpslag() {
    return { versie: OPSLAG_VERSIE, sporters: [], trainingen: [], bezig: null };
  }

  // An unknown version is refused, never overwritten.
  function leesOpgeslagen(opgeslagen) {
    if (opgeslagen === null || opgeslagen === undefined) return legeOpslag();
    if (opgeslagen.versie !== OPSLAG_VERSIE) throw new Error('Onbekende opslagversie: ' + opgeslagen.versie);
    return opgeslagen;
  }

  function willekeurigeId(lengte = 12) {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(lengte));
    return Array.from(bytes, (b) => CODE_TEKENS[b % CODE_TEKENS.length]).join('');
  }

  // Weeks run from Monday 00:00 in the device's time.
  function weekStart(ms) {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getTime();
  }

  function weekVerder(startMs, weken) {
    const d = new Date(startMs);
    d.setDate(d.getDate() + 7 * weken);
    return d.getTime();
  }

  const hoogste = (lijst) => lijst.reduce((m, x) => Math.max(m, x), 0);

  function maakSamenfit({ oefeningen, schema, opslag, klok = () => Date.now(), maakId = willekeurigeId }) {
    const record = leesOpgeslagen(opslag.laad());
    const bewaar = () => opslag.bewaar(record);

    const oefeningVan = (id) => oefeningen.find((o) => o.id === id);
    const dagVan = (dag) => schema.find((d) => d.dag === dag);
    const sporterVan = (id) => record.sporters.find((s) => s.id === id);

    // --- the two sporters ------------------------------------------------------------------

    const ingericht = () => record.sporters.length === 2;
    const sporters = () => record.sporters.map(({ id, naam, weekdoel }) => ({ id, naam, weekdoel }));

    function schoneNaam(naam) {
      const schoon = String(naam === undefined || naam === null ? '' : naam).trim();
      if (!schoon) throw new Error('Vul een naam in');
      if (schoon.length > MAX_NAAM) throw new Error('Een naam mag hoogstens ' + MAX_NAAM + ' tekens zijn');
      return schoon;
    }

    // The first start: the names of the two of us.
    function richtIn(naam1, naam2) {
      if (ingericht()) throw new Error('De app is al ingericht');
      const namen = [schoneNaam(naam1), schoneNaam(naam2)];
      if (namen[0].toLowerCase() === namen[1].toLowerCase()) throw new Error('Kies twee verschillende namen');
      record.sporters = ['a', 'b'].map((id, i) => ({ id, naam: namen[i], weekdoel: START_WEEKDOEL, voorstelAfgewezenWeek: 0 }));
      bewaar();
    }

    function hernoem(id, naam) {
      const s = sporterVan(id);
      if (!s) throw new Error('Onbekende sporter');
      const nieuw = schoneNaam(naam);
      if (record.sporters.some((x) => x.id !== id && x.naam.toLowerCase() === nieuw.toLowerCase())) throw new Error('Kies twee verschillende namen');
      s.naam = nieuw;
      bewaar();
    }

    function zetWeekdoel(id, aantal) {
      const s = sporterVan(id);
      if (!s) throw new Error('Onbekende sporter');
      if (!Number.isInteger(aantal) || aantal < 1 || aantal > MAX_WEEKDOEL) throw new Error('Een weekdoel is 1 tot ' + MAX_WEEKDOEL + ' trainingen');
      s.weekdoel = aantal;
      bewaar();
    }

    // --- what was done before ----------------------------------------------------------------

    const opTijd = () => record.trainingen.slice().sort((a, b) => a.tijd - b.tijd);

    // What a sporter did in an oefening, oldest first: { tijd, niveau, doel, sets }.
    function logs(sporterId, oefeningId) {
      const uit = [];
      for (const t of opTijd()) {
        const o = t.oefeningen.find((x) => x.oefening === oefeningId);
        const p = o && o.perSporter[sporterId];
        if (p && p.sets.length > 0) uit.push({ tijd: t.tijd, niveau: p.niveau, doel: p.doel, sets: p.sets });
      }
      return uit;
    }

    // The doel and niveau a sporter starts an oefening with: from the last time she did it.
    function startVoor(sporterId, oefeningId) {
      const l = logs(sporterId, oefeningId);
      const { niveau, doel } = volgendeDoel(oefeningVan(oefeningId), l.length ? l[l.length - 1] : null);
      return { niveau, doel };
    }

    // A training counts (for the weekdoel) when at least half of its oefeningen were done.
    const telt = (t) => t.oefeningen.length * 2 >= t.totaal;

    function aantalInWeek(sporterId, start, trainingen = record.trainingen) {
      const eind = weekVerder(start, 1);
      return trainingen.filter((t) => t.door.includes(sporterId) && telt(t) && t.tijd >= start && t.tijd < eind).length;
    }

    // The training that comes next for the ones who work out: they alternate.
    function volgendeDag(door) {
      const dagen = schema.map((d) => d.dag);
      const laatste = opTijd().filter((t) => t.door.some((id) => door.includes(id))).pop();
      if (!laatste) return dagen[0];
      return dagen[(dagen.indexOf(laatste.dag) + 1) % dagen.length];
    }

    // --- a training in progress --------------------------------------------------------------

    const huidig = () => record.bezig.oefeningen[record.bezig.index];

    function zetInvoer() {
      const b = record.bezig;
      b.invoer = Object.fromEntries(b.door.map((id) => [id, huidig().perSporter[id].doel]));
    }

    // `door`: who work out, ['a'], ['b'] or both. `dag`: which training.
    function startTraining({ door, dag }) {
      if (!ingericht()) throw new Error('Vul eerst jullie namen in');
      if (record.bezig) throw new Error('Er is al een training bezig');
      if (!Array.isArray(door) || door.length === 0 || new Set(door).size !== door.length || door.some((id) => !sporterVan(id))) {
        throw new Error('Kies wie er sport');
      }
      const d = dagVan(dag);
      if (!d) throw new Error('Training ' + dag + ' bestaat niet');
      const wie = record.sporters.map((s) => s.id).filter((id) => door.includes(id));
      record.bezig = {
        id: maakId(),
        tijd: klok(),
        dag,
        door: wie,
        index: 0,
        setIndex: 0,
        rust: false,
        invoer: {},
        oefeningen: d.oefeningen.map(({ oefening, sets }) => ({
          oefening,
          sets,
          perSporter: Object.fromEntries(wie.map((id) => [id, { ...startVoor(id, oefening), sets: [] }])),
        })),
      };
      zetInvoer();
      bewaar();
    }

    // Before the first set of an oefening a sporter can change the doel or the niveau (a new niveau
    // starts at its own start doel). Returns whether it was changed.
    function pasAan(sporterId, { doel, niveau } = {}) {
      const b = record.bezig;
      if (!b || b.rust || b.setIndex !== 0 || !b.door.includes(sporterId)) return false;
      const o = oefeningVan(huidig().oefening);
      const p = huidig().perSporter[sporterId];
      if (niveau !== undefined) {
        if (!Number.isInteger(niveau) || niveau < 0 || niveau >= o.niveaus.length) return false;
        p.niveau = niveau;
        p.doel = o.niveaus[niveau].startDoel;
      }
      if (doel !== undefined) {
        if (!Number.isInteger(doel) || doel < stapVan(o) || doel > MAX_AANTAL) return false;
        p.doel = doel;
      }
      b.invoer[sporterId] = p.doel;
      bewaar();
      return true;
    }

    // What a sporter did in the set on screen (starts at the doel).
    function zetAantal(sporterId, aantal) {
      const b = record.bezig;
      if (!b || b.rust || !b.door.includes(sporterId)) return false;
      if (!Number.isInteger(aantal) || aantal < 0 || aantal > MAX_AANTAL) return false;
      b.invoer[sporterId] = aantal;
      bewaar();
      return true;
    }

    // ✓: the set is done for everyone who works out. A rest follows, unless it was the last set.
    function klaarMetSet() {
      const b = record.bezig;
      if (!b || b.rust) return { uitkomst: 'niets' };
      const nu = huidig();
      for (const id of b.door) nu.perSporter[id].sets.push(b.invoer[id]);
      b.setIndex++;
      if (b.setIndex >= nu.sets) {
        b.index++;
        b.setIndex = 0;
      }
      if (b.index >= b.oefeningen.length) return { uitkomst: 'klaar', ...rondAf() };
      b.rust = true;
      zetInvoer();
      bewaar();
      return { uitkomst: 'rust' };
    }

    function slaRustOver() {
      if (!record.bezig || !record.bezig.rust) return;
      record.bezig.rust = false;
      bewaar();
    }

    // Stop and throw away what was done.
    function weggooien() {
      record.bezig = null;
      bewaar();
    }

    // Finish the training, also when it is not at its end (stopping early): what was done is kept.
    // Nothing done at all: nothing is kept. Returns { opgeslagen, training, telt, feesten }.
    function rondAf() {
      const b = record.bezig;
      if (!b) return { opgeslagen: false };
      const gedaan = b.oefeningen
        .map((o) => ({ oefening: o.oefening, perSporter: Object.fromEntries(Object.entries(o.perSporter).filter(([, p]) => p.sets.length > 0)) }))
        .filter((o) => Object.keys(o.perSporter).length > 0);
      if (gedaan.length === 0) {
        weggooien();
        return { opgeslagen: false };
      }
      const training = { id: b.id, tijd: b.tijd, dag: b.dag, door: b.door.slice(), totaal: b.oefeningen.length, oefeningen: gedaan };
      const feesten = maakFeesten(training);
      record.trainingen.push(training);
      record.bezig = null;
      bewaar();
      return { opgeslagen: true, training, telt: telt(training), feesten };
    }

    // The celebrations a finished training earns (called before it is added to the record): a new
    // record (better than any earlier set at that niveau), a new niveau, a reached weekdoel, and
    // both reaching the weekdoel.
    function maakFeesten(training) {
      const feesten = [];
      const wie = sporters();
      const start = weekStart(training.tijd);
      for (const o of training.oefeningen) {
        const def = oefeningVan(o.oefening);
        for (const [id, p] of Object.entries(o.perSporter)) {
          const eerder = logs(id, o.oefening).filter((l) => l.niveau === p.niveau);
          const beste = hoogste(p.sets);
          if (eerder.length > 0 && beste > hoogste(eerder.map((l) => hoogste(l.sets)))) {
            feesten.push({ soort: 'record', sporter: id, oefening: o.oefening, niveau: def.niveaus[p.niveau].naam, waarde: beste });
          }
          const volgende = volgendeDoel(def, p);
          if (volgende.nieuwNiveau) feesten.push({ soort: 'niveau', sporter: id, oefening: o.oefening, niveau: def.niveaus[volgende.niveau].naam });
        }
      }
      const gehaald = (trainingen) => wie.filter((s) => aantalInWeek(s.id, start, trainingen) >= s.weekdoel).map((s) => s.id);
      const voor = gehaald(record.trainingen);
      const na = gehaald(record.trainingen.concat(telt(training) ? [training] : []));
      for (const id of na.filter((x) => !voor.includes(x))) feesten.push({ soort: 'weekdoel', sporter: id });
      if (na.length === 2 && voor.length < 2) feesten.push({ soort: 'duo-weekdoel' });
      return feesten;
    }

    // What the screen shows for the training in progress.
    function toestand() {
      const b = record.bezig;
      if (!b) return { fase: 'geen' };
      const nu = huidig();
      const o = oefeningVan(nu.oefening);
      return {
        fase: b.rust ? 'rust' : 'oefening',
        dag: b.dag,
        positie: b.index + 1,
        aantalOefeningen: b.oefeningen.length,
        oefening: { id: o.id, naam: o.naam, uitleg: o.uitleg, soort: o.soort },
        setNummer: b.setIndex + 1,
        aantalSets: nu.sets,
        rustSeconden: RUST_SECONDEN,
        stap: stapVan(o),
        kanAanpassen: b.setIndex === 0 && !b.rust,
        sporters: b.door.map((id) => {
          const p = nu.perSporter[id];
          return {
            id,
            naam: sporterVan(id).naam,
            doel: p.doel,
            niveau: { index: p.niveau, naam: o.niveaus[p.niveau].naam, aantal: o.niveaus.length },
            invoer: b.invoer[id],
            sets: p.sets.slice(),
          };
        }),
      };
    }

    // --- weeks and the weekdoel --------------------------------------------------------------

    function weekOverzicht() {
      const start = weekStart(klok());
      const wie = sporters().map((s) => {
        const gedaan = aantalInWeek(s.id, start);
        return { ...s, gedaan, gehaald: gedaan >= s.weekdoel };
      });
      return { start, sporters: wie, beiden: wie.length === 2 && wie.every((s) => s.gehaald) };
    }

    // After two weeks in a row at the weekdoel the app suggests 3 (null when there is nothing to
    // suggest, or when it was said no to this week).
    function weekdoelVoorstel(sporterId) {
      const s = sporterVan(sporterId);
      if (!s || s.weekdoel >= VOORSTEL_WEEKDOEL) return null;
      const start = weekStart(klok());
      if (s.voorstelAfgewezenWeek === start) return null;
      for (let n = 1; n <= WEKEN_VOOR_VOORSTEL; n++) {
        if (aantalInWeek(sporterId, weekVerder(start, -n)) < s.weekdoel) return null;
      }
      return VOORSTEL_WEEKDOEL;
    }

    function neemVoorstelAan(sporterId) {
      if (weekdoelVoorstel(sporterId) === null) return false;
      zetWeekdoel(sporterId, VOORSTEL_WEEKDOEL);
      return true;
    }

    function wijsVoorstelAf(sporterId) {
      const s = sporterVan(sporterId);
      if (!s) return;
      s.voorstelAfgewezenWeek = weekStart(klok());
      bewaar();
    }

    // --- voortgang ---------------------------------------------------------------------------

    // Per oefening and sporter: the best set of every training (for a chart), "toen en nu" (the
    // first training next to the best at the niveau she is on now) and the records per niveau.
    function voortgangPerOefening(oefeningId) {
      const o = oefeningVan(oefeningId);
      return {
        id: o.id,
        naam: o.naam,
        soort: o.soort,
        sporters: sporters().map((s) => {
          const l = logs(s.id, o.id);
          if (l.length === 0) return { id: s.id, naam: s.naam, reeks: [], toenEnNu: null, records: [] };
          const reeks = l.map((x) => ({ tijd: x.tijd, beste: hoogste(x.sets), niveau: x.niveau }));
          const nuNiveau = l[l.length - 1].niveau;
          const records = o.niveaus
            .map((n, i) => ({ niveau: n.naam, index: i, waarde: hoogste(reeks.filter((r) => r.niveau === i).map((r) => r.beste)) }))
            .filter((r) => r.waarde > 0);
          return {
            id: s.id,
            naam: s.naam,
            reeks,
            toenEnNu: {
              toen: { waarde: reeks[0].beste, niveau: o.niveaus[reeks[0].niveau].naam },
              nu: { waarde: hoogste(reeks.filter((r) => r.niveau === nuNiveau).map((r) => r.beste)), niveau: o.niveaus[nuNiveau].naam },
            },
            records,
          };
        }),
      };
    }

    // How much the duo did: trainingen, trainingen together, and per sporter the trainingen,
    // herhalingen and seconden.
    function totalen() {
      const perSporter = sporters().map((s) => {
        let herhalingen = 0;
        let seconden = 0;
        let aantal = 0;
        for (const t of record.trainingen) {
          if (!t.door.includes(s.id)) continue;
          aantal++;
          for (const o of t.oefeningen) {
            const p = o.perSporter[s.id];
            if (!p) continue;
            const som = p.sets.reduce((x, y) => x + y, 0);
            if (oefeningVan(o.oefening).soort === 'seconden') seconden += som;
            else herhalingen += som;
          }
        }
        return { id: s.id, naam: s.naam, trainingen: aantal, herhalingen, seconden };
      });
      return { trainingen: record.trainingen.length, samen: record.trainingen.filter((t) => t.door.length === 2).length, perSporter };
    }

    function voortgang() {
      return {
        week: weekOverzicht(),
        oefeningen: oefeningen.map((o) => voortgangPerOefening(o.id)).filter((o) => o.sporters.some((s) => s.reeks.length > 0)),
        totalen: totalen(),
      };
    }

    return {
      ingericht, sporters, richtIn, hernoem, zetWeekdoel,
      volgendeDag, startTraining, pasAan, zetAantal, klaarMetSet, slaRustOver, weggooien, stop: rondAf, toestand,
      weekOverzicht, weekdoelVoorstel, neemVoorstelAan, wijsVoorstelAf,
      voortgang, voortgangPerOefening, totalen,
      schema: () => schema.map((d) => ({ dag: d.dag, naam: d.naam, oefeningen: d.oefeningen.map((x) => oefeningVan(x.oefening).naam) })),
    };
  }

  return { maakSamenfit, weekStart, OPSLAG_VERSIE, RUST_SECONDEN, START_WEEKDOEL };
});

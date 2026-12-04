const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { maakSamenfit, weekStart } = require('../js/samenfit.js');
const { maakGeheugenOpslag } = require('../js/opslag.js');

function leesData(naam, bestand) {
  const tekst = fs.readFileSync(path.join(__dirname, '..', 'data', bestand), 'utf8');
  return JSON.parse(new RegExp('^var ' + naam + ' = ([\\s\\S]*);\\s*$').exec(tekst)[1]);
}
const OEFENINGEN = leesData('OEFENINGEN', 'oefeningen.js');
const SCHEMA = leesData('SCHEMA', 'schema.js');

// 2026-03-02 is a Monday.
const MA = new Date(2026, 2, 2, 10, 0, 0).getTime();
const DAG = 24 * 3600 * 1000;

function maak({ nu = MA, opslag = maakGeheugenOpslag() } = {}) {
  const k = { nu };
  let n = 0;
  const app = maakSamenfit({ oefeningen: OEFENINGEN, schema: SCHEMA, opslag, klok: () => k.nu, maakId: () => 't' + ++n });
  return { app, k, opslag };
}
function ingericht(opties) {
  const m = maak(opties);
  m.app.richtIn('Abel', 'Sanne');
  return m;
}

// Do a whole training: `doe(sporterId, oefeningId, setNummer, doel)` gives the herhalingen (default: the doel).
function trainDoor(app, { door, dag, doe = (id, o, s, doel) => doel }) {
  app.startTraining({ door, dag });
  for (;;) {
    const t = app.toestand();
    for (const s of t.sporters) app.zetAantal(s.id, doe(s.id, t.oefening.id, t.setNummer, s.doel));
    const r = app.klaarMetSet();
    if (r.uitkomst === 'klaar') return r;
    app.slaRustOver();
  }
}

test('the app needs two different names first', () => {
  const { app } = maak();
  assert.equal(app.ingericht(), false);
  assert.throws(() => app.richtIn('', 'Sanne'));
  assert.throws(() => app.richtIn('Abel', 'abel'));
  assert.throws(() => app.startTraining({ door: ['a'], dag: 'A' }));
  app.richtIn('Abel', 'Sanne');
  assert.deepEqual(app.sporters().map((s) => [s.id, s.naam, s.weekdoel]), [['a', 'Abel', 2], ['b', 'Sanne', 2]]);
  assert.throws(() => app.richtIn('X', 'Y'));
});

test('names can be changed, weekdoel is 1 to 7', () => {
  const { app } = ingericht();
  app.hernoem('a', 'Bram');
  assert.equal(app.sporters()[0].naam, 'Bram');
  assert.throws(() => app.hernoem('a', 'sanne'));
  app.zetWeekdoel('b', 4);
  assert.equal(app.sporters()[1].weekdoel, 4);
  assert.throws(() => app.zetWeekdoel('b', 0));
  assert.throws(() => app.zetWeekdoel('b', 8));
});

test('a first training starts at the start doel and goes through 5 oefeningen x 3 sets with rest in between', () => {
  const { app } = ingericht();
  app.startTraining({ door: ['a', 'b'], dag: 'A' });
  let t = app.toestand();
  assert.equal(t.fase, 'oefening');
  assert.equal(t.positie, 1);
  assert.equal(t.aantalOefeningen, 5);
  assert.equal(t.sporters[0].doel, OEFENINGEN.find((o) => o.id === t.oefening.id).niveaus[0].startDoel);
  assert.equal(t.sporters[0].invoer, t.sporters[0].doel);
  let rusten = 0;
  let sets = 0;
  for (;;) {
    sets++;
    const r = app.klaarMetSet();
    if (r.uitkomst === 'klaar') break;
    assert.equal(r.uitkomst, 'rust');
    assert.equal(app.toestand().fase, 'rust');
    assert.equal(app.klaarMetSet().uitkomst, 'niets');
    rusten++;
    app.slaRustOver();
  }
  assert.equal(sets, 15);
  assert.equal(rusten, 14);
  assert.equal(app.toestand().fase, 'geen');
});

test('each sporter can do a different number in a set', () => {
  const { app } = ingericht();
  app.startTraining({ door: ['a', 'b'], dag: 'A' });
  assert.ok(app.zetAantal('a', 10));
  assert.ok(app.zetAantal('b', 8));
  assert.equal(app.zetAantal('a', -1), false);
  assert.equal(app.zetAantal('a', 1.5), false);
  app.klaarMetSet();
  app.slaRustOver();
  const t = app.toestand();
  assert.deepEqual(t.sporters.map((s) => s.sets), [[10], [8]]);
  assert.equal(t.sporters[0].invoer, t.sporters[0].doel); // input starts at the doel again
});

test('someone can work out alone', () => {
  const { app } = ingericht();
  const r = trainDoor(app, { door: ['b'], dag: 'A' });
  assert.deepEqual(r.training.door, ['b']);
  assert.equal(app.totalen().samen, 0);
  assert.equal(app.totalen().perSporter[0].trainingen, 0);
  assert.equal(app.totalen().perSporter[1].trainingen, 1);
});

test('the doel and niveau can be changed only before the first set of an oefening', () => {
  const { app } = ingericht();
  app.startTraining({ door: ['a'], dag: 'A' });
  const eerste = app.toestand();
  assert.equal(eerste.kanAanpassen, true);
  assert.ok(app.pasAan('a', { doel: eerste.sporters[0].doel + 3 }));
  assert.equal(app.toestand().sporters[0].doel, eerste.sporters[0].doel + 3);
  assert.equal(app.toestand().sporters[0].invoer, eerste.sporters[0].doel + 3);
  assert.equal(app.pasAan('a', { doel: 0 }), false);
  assert.ok(app.pasAan('a', { niveau: 1 }));
  assert.equal(app.toestand().sporters[0].niveau.index, 1);
  app.klaarMetSet();
  app.slaRustOver();
  assert.equal(app.toestand().kanAanpassen, false);
  assert.equal(app.pasAan('a', { doel: 20 }), false);
});

test('the next time the doel follows the last training: all sets reached, one more', () => {
  const { app, k } = ingericht();
  trainDoor(app, { door: ['a'], dag: 'A' });
  k.nu += 2 * DAG;
  app.startTraining({ door: ['a'], dag: 'A' });
  const t = app.toestand();
  const eerst = OEFENINGEN.find((o) => o.id === t.oefening.id).niveaus[0].startDoel;
  assert.equal(t.sporters[0].doel, eerst + 1);
});

test('missing half of the sets lowers the doel, but not below the minimum', () => {
  const { app, k } = ingericht();
  trainDoor(app, { door: ['a'], dag: 'A', doe: (id, o, s, doel) => (s === 1 ? doel : 0) });
  k.nu += 2 * DAG;
  app.startTraining({ door: ['a'], dag: 'A' });
  const t = app.toestand();
  const eerst = OEFENINGEN.find((o) => o.id === t.oefening.id).niveaus[0].startDoel;
  assert.equal(t.sporters[0].doel, Math.max(eerst - 1, 1));
});

test('trainings alternate A and B for the ones who work out', () => {
  const { app, k } = ingericht();
  assert.equal(app.volgendeDag(['a', 'b']), 'A');
  trainDoor(app, { door: ['a'], dag: 'A' });
  k.nu += DAG;
  assert.equal(app.volgendeDag(['a']), 'B');
  assert.equal(app.volgendeDag(['b']), 'A');
  assert.equal(app.volgendeDag(['a', 'b']), 'B');
  trainDoor(app, { door: ['a'], dag: 'B' });
  assert.equal(app.volgendeDag(['a']), 'A');
});

test('stopping early keeps what was done; nothing done keeps nothing', () => {
  const { app } = ingericht();
  app.startTraining({ door: ['a'], dag: 'A' });
  assert.equal(app.stop().opgeslagen, false);
  assert.equal(app.totalen().trainingen, 0);

  app.startTraining({ door: ['a'], dag: 'A' });
  app.klaarMetSet();
  const r = app.stop();
  assert.equal(r.opgeslagen, true);
  assert.equal(r.telt, false); // 1 of 5 oefeningen
  assert.equal(app.totalen().trainingen, 1);
  assert.equal(app.toestand().fase, 'geen');
});

test('a training counts for the weekdoel when at least half of the oefeningen are done', () => {
  const { app } = ingericht();
  app.startTraining({ door: ['a'], dag: 'A' });
  for (let i = 0; i < 9; i++) { app.klaarMetSet(); app.slaRustOver(); } // 3 oefeningen
  assert.equal(app.weekOverzicht().sporters[0].gedaan, 0);
  const r = app.stop();
  assert.equal(r.telt, true);
  assert.equal(app.weekOverzicht().sporters[0].gedaan, 1);
});

test('a training in progress survives a reload', () => {
  const { app, opslag } = ingericht();
  app.startTraining({ door: ['a', 'b'], dag: 'A' });
  app.klaarMetSet();
  const again = maakSamenfit({ oefeningen: OEFENINGEN, schema: SCHEMA, opslag, klok: () => MA });
  assert.equal(again.toestand().fase, 'rust');
  assert.equal(again.toestand().setNummer, 2);
  assert.throws(() => again.startTraining({ door: ['a'], dag: 'A' }));
});

test('an unknown opslag version is refused', () => {
  const opslag = maakGeheugenOpslag();
  opslag.bewaar({ versie: 99 });
  assert.throws(() => maakSamenfit({ oefeningen: OEFENINGEN, schema: SCHEMA, opslag }));
});

test('weeks run Monday to Sunday: a Sunday and the next Monday are different weeks', () => {
  const zondag = MA + 6 * DAG;
  const maandagMiddernacht = new Date(2026, 2, 2).getTime();
  assert.equal(weekStart(zondag), maandagMiddernacht);
  assert.equal(weekStart(MA + 7 * DAG), new Date(2026, 2, 9).getTime());
  const { app, k } = ingericht({ nu: zondag });
  trainDoor(app, { door: ['a'], dag: 'A' });
  assert.equal(app.weekOverzicht().sporters[0].gedaan, 1);
  k.nu = MA + 7 * DAG + 3600 * 1000;
  assert.equal(app.weekOverzicht().sporters[0].gedaan, 0);
});

test('two days in week 1 and three in week 2 is fine', () => {
  const { app, k } = ingericht();
  for (const d of [0, 2]) { k.nu = MA + d * DAG; trainDoor(app, { door: ['a'], dag: app.volgendeDag(['a']) }); }
  assert.equal(app.weekOverzicht().sporters[0].gedaan, 2);
  for (const d of [7, 9, 11]) { k.nu = MA + d * DAG; trainDoor(app, { door: ['a'], dag: app.volgendeDag(['a']) }); }
  assert.equal(app.weekOverzicht().sporters[0].gedaan, 3);
});

test('weekdoel and duo-weekdoel celebrations', () => {
  const { app, k } = ingericht();
  let r = trainDoor(app, { door: ['a'], dag: 'A' });
  assert.equal(r.feesten.filter((f) => f.soort === 'weekdoel').length, 0);
  k.nu += DAG;
  r = trainDoor(app, { door: ['a'], dag: 'B' });
  assert.deepEqual(r.feesten.filter((f) => f.soort === 'weekdoel').map((f) => f.sporter), ['a']);
  assert.equal(r.feesten.some((f) => f.soort === 'duo-weekdoel'), false);
  k.nu += DAG;
  r = trainDoor(app, { door: ['a'], dag: 'A' }); // third: no second celebration
  assert.equal(r.feesten.some((f) => f.soort === 'weekdoel'), false);
  k.nu += DAG;
  trainDoor(app, { door: ['b'], dag: 'A' });
  k.nu += DAG;
  r = trainDoor(app, { door: ['b'], dag: 'B' });
  assert.ok(r.feesten.some((f) => f.soort === 'weekdoel' && f.sporter === 'b'));
  assert.ok(r.feesten.some((f) => f.soort === 'duo-weekdoel'));
});

test('a record is only celebrated when there is an earlier training at that niveau', () => {
  const { app, k } = ingericht();
  let r = trainDoor(app, { door: ['a'], dag: 'A' });
  assert.equal(r.feesten.some((f) => f.soort === 'record'), false);
  k.nu += DAG;
  r = trainDoor(app, { door: ['a'], dag: 'A', doe: (id, o, s, doel) => doel + 2 });
  const records = r.feesten.filter((f) => f.soort === 'record');
  assert.equal(records.length, 5);
  assert.ok(records.every((f) => f.sporter === 'a'));
  k.nu += DAG;
  r = trainDoor(app, { door: ['a'], dag: 'A', doe: (id, o, s, doel) => 1 });
  assert.equal(r.feesten.some((f) => f.soort === 'record'), false);
});

test('reaching the omhoogBij doel earns a new niveau, and the next training starts there', () => {
  const { app, k } = ingericht();
  const pushup = OEFENINGEN.find((o) => o.id === 'pushup');
  const eerste = pushup.niveaus[0];
  app.startTraining({ door: ['a'], dag: 'A' });
  assert.ok(app.pasAan('a', { doel: eerste.omhoogBij }));
  for (;;) {
    const t = app.toestand();
    if (t.oefening.id !== 'pushup') break;
    const r = app.klaarMetSet();
    if (r.uitkomst === 'klaar') break;
    app.slaRustOver();
  }
  const r = app.stop();
  const niveauFeest = r.feesten.find((f) => f.soort === 'niveau' && f.oefening === 'pushup');
  assert.ok(niveauFeest);
  assert.equal(niveauFeest.niveau, pushup.niveaus[1].naam);
  k.nu += DAG;
  app.startTraining({ door: ['a'], dag: 'A' });
  const t = app.toestand();
  assert.equal(t.sporters[0].niveau.index, 1);
  assert.equal(t.sporters[0].doel, pushup.niveaus[1].startDoel);
});

test('weekdoel suggestion: 3 after two weeks in a row at the weekdoel, and a no lasts the week', () => {
  const { app, k } = ingericht();
  for (const week of [0, 1]) for (const d of [0, 2]) {
    k.nu = MA + (week * 7 + d) * DAG;
    trainDoor(app, { door: ['a'], dag: app.volgendeDag(['a']) });
  }
  k.nu = MA + 14 * DAG + 3600 * 1000;
  assert.equal(app.weekdoelVoorstel('a'), 3);
  assert.equal(app.weekdoelVoorstel('b'), null);
  app.wijsVoorstelAf('a');
  assert.equal(app.weekdoelVoorstel('a'), null);
  k.nu += 7 * DAG;
  assert.equal(app.weekdoelVoorstel('a'), null); // the week in between was missed
  k.nu = MA + 14 * DAG + 3600 * 1000;
  assert.equal(app.neemVoorstelAan('a'), false);
});

test('accepting the suggestion makes the weekdoel 3', () => {
  const { app, k } = ingericht();
  for (const week of [0, 1]) for (const d of [0, 2]) {
    k.nu = MA + (week * 7 + d) * DAG;
    trainDoor(app, { door: ['a'], dag: app.volgendeDag(['a']) });
  }
  k.nu = MA + 14 * DAG;
  assert.ok(app.neemVoorstelAan('a'));
  assert.equal(app.sporters()[0].weekdoel, 3);
  assert.equal(app.weekdoelVoorstel('a'), null);
});

test('voortgang: reeks, toen en nu, records per niveau and totalen', () => {
  const { app, k } = ingericht();
  trainDoor(app, { door: ['a', 'b'], dag: 'A' });
  k.nu += 2 * DAG;
  trainDoor(app, { door: ['a'], dag: 'A', doe: (id, o, s, doel) => doel + 1 });
  const v = app.voortgang();
  assert.equal(v.oefeningen.length, 5); // only what was done
  const push = v.oefeningen.find((o) => o.id === 'pushup');
  const a = push.sporters[0];
  assert.equal(a.reeks.length, 2);
  assert.ok(a.reeks[1].beste > a.reeks[0].beste);
  assert.equal(a.toenEnNu.toen.waarde, a.reeks[0].beste);
  assert.equal(a.toenEnNu.nu.waarde, a.reeks[1].beste);
  assert.equal(a.records.length, 1);
  assert.equal(push.sporters[1].reeks.length, 1);
  assert.equal(v.totalen.trainingen, 2);
  assert.equal(v.totalen.samen, 1);
  assert.equal(v.totalen.perSporter[0].trainingen, 2);
  assert.ok(v.totalen.perSporter[0].herhalingen > 0);
  assert.ok(v.totalen.perSporter[0].seconden > 0); // plank and superman count seconds
});

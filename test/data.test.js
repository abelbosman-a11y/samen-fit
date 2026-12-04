const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// A data file is `var NAAM = <json>;` (strict JSON in a script, so it also loads from file://).
function leesData(naam, bestand) {
  const tekst = fs.readFileSync(path.join(__dirname, '..', 'data', bestand), 'utf8');
  const m = new RegExp('^var ' + naam + ' = ([\\s\\S]*);\\s*$').exec(tekst);
  assert.ok(m, bestand + ' is not `var ' + naam + ' = <json>;`');
  return JSON.parse(m[1]);
}
const OEFENINGEN = leesData('OEFENINGEN', 'oefeningen.js');
const SCHEMA = leesData('SCHEMA', 'schema.js');

test('every oefening has an id, a name, an explanation, a soort and a ladder of niveaus', () => {
  const ids = new Set();
  for (const o of OEFENINGEN) {
    assert.ok(o.id && o.naam && o.uitleg, JSON.stringify(o.id));
    assert.ok(!ids.has(o.id), 'id twice: ' + o.id);
    ids.add(o.id);
    assert.ok(['herhalingen', 'seconden'].includes(o.soort), o.id);
    assert.ok(o.niveaus.length >= 1, o.id);
  }
});

test('in every ladder the doel can rise, and only the last niveau has no limit', () => {
  for (const o of OEFENINGEN) {
    const stap = o.soort === 'seconden' ? 5 : 1;
    o.niveaus.forEach((n, i) => {
      assert.ok(n.id && n.naam && n.startDoel >= stap, `${o.id}/${i}`);
      if (i === o.niveaus.length - 1) assert.equal(n.omhoogBij, null, `${o.id}: the last niveau has no limit`);
      else assert.ok(n.omhoogBij > n.startDoel, `${o.id}/${i}: the limit must be above the start doel`);
    });
  }
});

test('the schema has trainingen A and B of 5 oefeningen of 3 sets, all known', () => {
  const ids = new Set(OEFENINGEN.map((o) => o.id));
  assert.deepEqual(SCHEMA.map((t) => t.dag), ['A', 'B']);
  const gebruikt = [];
  for (const t of SCHEMA) {
    assert.equal(t.oefeningen.length, 5, t.dag);
    for (const o of t.oefeningen) {
      assert.ok(ids.has(o.oefening), 'unknown oefening ' + o.oefening);
      assert.equal(o.sets, 3);
      gebruikt.push(o.oefening);
    }
  }
  assert.equal(new Set(gebruikt).size, gebruikt.length, 'an oefening in two trainingen');
  assert.deepEqual([...ids].sort(), gebruikt.slice().sort(), 'an oefening that no training uses');
});

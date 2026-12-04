const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { inhoud } = require('../tools/bestandenlijst.js');

test('data/bestanden.js lists every file of the app (run: node tools/bestandenlijst.js)', () => {
  assert.equal(fs.readFileSync(path.join(__dirname, '..', 'data', 'bestanden.js'), 'utf8'), inhoud());
});

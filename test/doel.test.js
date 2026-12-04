const { test } = require('node:test');
const assert = require('node:assert/strict');
const { stapVan, beginDoel, volgendeDoel } = require('../js/doel.js');

const pushup = {
  soort: 'herhalingen',
  niveaus: [
    { naam: 'muur', startDoel: 8, omhoogBij: 16 },
    { naam: 'knieen', startDoel: 6, omhoogBij: 16 },
    { naam: 'volledig', startDoel: 5, omhoogBij: null },
  ],
};
const plank = { soort: 'seconden', niveaus: [{ naam: 'knieen', startDoel: 15, omhoogBij: 45 }, { naam: 'tenen', startDoel: 20, omhoogBij: null }] };

test('the first time she starts at the start doel of the first niveau', () => {
  assert.deepEqual(volgendeDoel(pushup, null), { niveau: 0, doel: 8, nieuwNiveau: false });
  assert.deepEqual(beginDoel(pushup, 1), { niveau: 1, doel: 6 });
});

test('every set reached: one higher', () => {
  assert.deepEqual(volgendeDoel(pushup, { niveau: 0, doel: 10, sets: [10, 11, 10] }), { niveau: 0, doel: 11, nieuwNiveau: false });
});

test('one set missed: the same', () => {
  assert.equal(volgendeDoel(pushup, { niveau: 0, doel: 10, sets: [10, 10, 8] }).doel, 10);
});

test('half of the sets or more missed: one lower', () => {
  assert.equal(volgendeDoel(pushup, { niveau: 0, doel: 10, sets: [10, 8, 7] }).doel, 9, '2 of 3');
  assert.equal(volgendeDoel(pushup, { niveau: 0, doel: 10, sets: [7, 7, 7] }).doel, 9, '3 of 3');
  assert.equal(volgendeDoel(pushup, { niveau: 0, doel: 10, sets: [10, 8] }).doel, 9, '1 of 2 is half');
  assert.equal(volgendeDoel(pushup, { niveau: 0, doel: 10, sets: [8] }).doel, 9, '1 of 1');
});

test('the doel never goes under 1, or under 5 seconds', () => {
  assert.equal(volgendeDoel(pushup, { niveau: 0, doel: 1, sets: [0, 0, 0] }).doel, 1);
  assert.equal(volgendeDoel(plank, { niveau: 0, doel: 5, sets: [2, 3, 1] }).doel, 5);
});

test('seconds move in steps of 5', () => {
  assert.equal(stapVan(plank), 5);
  assert.equal(stapVan(pushup), 1);
  assert.equal(volgendeDoel(plank, { niveau: 0, doel: 20, sets: [20, 25, 21] }).doel, 25);
  assert.equal(volgendeDoel(plank, { niveau: 0, doel: 20, sets: [10, 12, 20] }).doel, 15);
});

test('reaching the niveau\'s limit starts the next niveau at its own start doel', () => {
  assert.deepEqual(volgendeDoel(pushup, { niveau: 0, doel: 15, sets: [15, 16, 15] }), { niveau: 1, doel: 6, nieuwNiveau: true });
  assert.deepEqual(volgendeDoel(plank, { niveau: 0, doel: 40, sets: [40, 45, 40] }), { niveau: 1, doel: 20, nieuwNiveau: true });
});

test('below the limit, or without a harder niveau, it stays on the niveau', () => {
  assert.equal(volgendeDoel(pushup, { niveau: 0, doel: 14, sets: [14, 14, 14] }).niveau, 0);
  const laatste = volgendeDoel(pushup, { niveau: 2, doel: 30, sets: [30, 30, 30] });
  assert.deepEqual(laatste, { niveau: 2, doel: 31, nieuwNiveau: false }, 'the last niveau just keeps growing');
});

test('a training without a single set changes nothing', () => {
  assert.deepEqual(volgendeDoel(pushup, { niveau: 1, doel: 9, sets: [] }), { niveau: 1, doel: 9, nieuwNiveau: false });
});

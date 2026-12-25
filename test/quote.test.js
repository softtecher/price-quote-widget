import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateQuote, checkConfig, clampToField, defaultAnswers, formatMoney } from '../src/quote.js';

const cleaning = {
  base: 40, minimum: 75, taxRate: 0.1,
  fields: [
    { id: 'rooms', type: 'number', label: 'Bedrooms', min: 1, max: 6, price: 20, included: 1 },
    { id: 'depth', type: 'choice', label: 'Type', options: [
      { id: 'regular', label: 'Regular' }, { id: 'deep', label: 'Deep clean', multiply: 1.5 }] },
    { id: 'oven', type: 'toggle', label: 'Inside the oven', price: 15 },
  ],
};

test('adds base, paid units and extras, then multiplies and taxes', () => {
  const q = calculateQuote(cleaning, { rooms: 3, depth: 'deep', oven: true });
  assert.equal(q.subtotal, 142.5);           // (40 + 2*20 + 15) * 1.5
  assert.equal(q.tax, 14.25);
  assert.equal(q.total, 156.75);
});

test('price lines always add up to the subtotal', () => {
  for (const rooms of [1, 2, 6]) for (const depth of ['regular', 'deep']) for (const oven of [true, false]) {
    const q = calculateQuote(cleaning, { rooms, depth, oven });
    const sum = q.lines.reduce((s, l) => s + Math.round(l.amount * 100), 0);
    assert.equal(sum, Math.round(q.subtotal * 100));
  }
});

test('never goes under the minimum price', () => {
  assert.equal(calculateQuote(cleaning, { rooms: 1 }).subtotal, 75);
});

test('keeps numbers inside their limits, whatever is typed', () => {
  const f = { min: 1, max: 6, step: 1 };
  assert.equal(clampToField(99, f), 6);
  assert.equal(clampToField(-4, f), 1);
  assert.equal(clampToField('abc', f), 1);
  assert.equal(clampToField(2.4, f), 2);
  assert.equal(calculateQuote(cleaning, { rooms: 500 }).lines[1].amount, 100);
});

test('avoids floating point errors', () => {
  const q = calculateQuote({ fields: [{ id: 'n', type: 'number', label: 'Items', price: 0.1 }] }, { n: 3 });
  assert.equal(q.total, 0.3);
});

test('uses the first option when the answer is unknown', () => {
  assert.equal(defaultAnswers(cleaning).depth, 'regular');
  assert.equal(calculateQuote(cleaning, { rooms: 3, depth: 'nope' }).subtotal, 80);
});

test('explains a broken config', () => {
  assert.throws(() => checkConfig({}), /fields/);
  assert.throws(() => checkConfig({ fields: [{ id: 'a', type: 'slider' }] }), /unknown type "slider"/);
  assert.throws(() => checkConfig({ fields: [{ id: 'a', type: 'toggle' }, { id: 'a', type: 'toggle' }] }), /Two fields/);
  assert.throws(() => checkConfig({ fields: [{ id: 'a', type: 'choice', options: [] }] }), /at least one option/);
});

test('formats money', () => {
  assert.equal(formatMoney(1200), '$1,200');
  assert.equal(formatMoney(12.5), '$12.50');
});

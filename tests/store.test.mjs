import test from 'node:test';
import assert from 'node:assert/strict';
import { freshPrices } from '../js/store.js';

test('цены после последнего сбора берутся из журнала', () => {
  const p = [{ sku: 'A', price: 100 }, { sku: 'B', price: 200 }, { sku: 'C', price: 300 }];
  const j = [
    { at: '2026-12-08T12:00:00Z', items: [{ sku: 'A', to: 120, result: 'applied' }, { sku: 'C', to: 1, result: 'rejected' }] },
    { at: '2026-12-08T11:00:00Z', items: [{ sku: 'A', to: 110, result: 'applied' }] },
    { at: '2026-12-08T09:00:00Z', items: [{ sku: 'B', to: 250, result: 'applied' }] },
  ];
  assert.deepEqual(freshPrices(p, j, '2026-12-08T10:00:00Z').map((x) => x.price), [120, 200, 300]);
});

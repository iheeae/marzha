import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/analytics.js';
import { computeAll } from '../js/core.js';
import { Demo } from '../js/demo.js';
import { hidden, inStock } from '../js/instock.js';
import { today } from '../js/ui.js';

const db = await new Demo().load();
for (const s of ['DM-104', 'DM-112', 'DM-117']) db.products.find((p) => p.sku === s).stock = 0;
const full = A.prepare({ ...db, rows: computeAll(db.products, db), today: today() }), part = inStock(full), R = A.period('30', today());
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} и ${b}`);

test('распроданные уходят отовсюду, числа остальных не меняются', () => {
  const gone = db.products.filter((p) => !p.stock).map((p) => p.sku), a = A.group(full, 'sku', R), b = A.group(part, 'sku', R);
  assert.equal(gone.length, 4); assert.equal(b.size, a.size - 4);
  for (const [s, t] of b) assert.deepEqual(t, a.get(s));
  const seen = [A.adsList(part, R), A.weakSpots(part, R), A.priceMoves(part), A.table(part, R, { by: 'sku', sort: 'profit', conds: [] }).rows.map((r) => ({ sku: r.key }))].flat().map((x) => x.sku);
  assert.ok(seen.length && !seen.some((s) => gone.includes(s)));
  assert.ok(![...A.abc(part, R).keys()].some((s) => gone.includes(s)));
});

test('видимое и скрытое в сумме дают весь магазин', () => {
  const a = A.total(full, R), b = A.total(part, R), h = hidden(full, part, R);
  assert.equal(h.n, 4); assert.ok(h.rev > 0);
  near(b.rev + h.rev, a.rev); near(b.profit + h.profit, a.profit);
  for (const by of ['category', 'day', 'month']) near([...A.group(part, by, R).values()].reduce(A.add, A.zero()).profit, b.profit);
});

test('полный расчёт от фильтра не портится', () => {
  const was = A.total(A.prepare({ ...db, rows: computeAll(db.products, db), today: today() }), R);
  assert.deepEqual(A.total(full, R), was);
});

test('ничего нет в наличии: пусто, но без ошибок', () => {
  const x = inStock({ ...full, rows: full.rows.map((r) => ({ ...r, p: { ...r.p, stock: 0 } })) });
  assert.equal(A.total(x, R).rev, 0); assert.deepEqual(A.priceMoves(x), []);
});

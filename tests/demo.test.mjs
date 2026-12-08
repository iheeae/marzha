import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/analytics.js';
import { batchErrors, computeAll, parseProposal } from '../js/core.js';
import { Demo } from '../js/demo.js';
import { today } from '../js/ui.js';

test('демо заполнено: есть что показать в каждом разделе, и цифры правдоподобны', async () => {
  const db = await new Demo().load(), rows = computeAll(db.products, db), a = A.prepare({ ...db, rows, today: today() }), R = A.period('30', today());
  for (const b of db.batches) assert.deepEqual(batchErrors(b), [], b.name);
  for (const p of db.proposals) assert.deepEqual(parseProposal(p.data).errors, []);
  const t = A.total(a, R), m = A.metric('margin').get(t);
  assert.ok(m > 5 && m < 35, `маржа ${m}`);
  assert.ok(A.canCompare(a, A.period('90', today())), 'хватает истории на 90 дней с прошлым периодом');
  const ids = A.todo(a, { open: 1 }).map((x) => x.id).sort();
  assert.deepEqual(ids, ['ads', 'ask', 'cost', 'dead', 'late', 'loss', 'low', 'none', 'quarantine', 'up']);
  assert.deepEqual([...new Set(A.supply(a).map((x) => x.state))].sort(), ['dead', 'late', 'none', 'ok', 'over', 'soon']);
  const pay = A.paybacks(a);
  assert.ok(pay.some((b) => b.waiting) && pay.some((b) => b.days === 0) && pay.some((b) => b.days > 0) && pay.some((b) => b.end < 0), 'партии всех видов');
  assert.ok(new Set(A.priceMoves(a).map((x) => x.state)).size >= 4);
  assert.ok(A.weakSpots(a, R).length >= 3 && new Set(A.adsList(a, R).map((x) => x.state)).size >= 4);
  assert.deepEqual([...new Set(db.journal.flatMap((j) => j.items.map((i) => i.result)))].sort(), ['applied', 'quarantine', 'rejected']);
  for (const l of [db.shop.weeks, db.shop.months, db.shop.geo]) assert.ok(l.length >= 6);
  assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify(A.aiAnalytics(a, 'x'))));
});

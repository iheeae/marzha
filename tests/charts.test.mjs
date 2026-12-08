import test from 'node:test';
import assert from 'node:assert/strict';
import { chart, scatter, ticks } from '../js/charts.js';

test('шкала конечна на любых данных', () => {
  for (const [a, b] of [[25, 25], [25, 25 + 1e-13], [0, 0], [-3, -3], [0, 1e-12], [0, 3], [-60, 100], [1e9, 1e9 + 1], [-1e-15, 0]]) {
    const t = ticks(a, b);
    assert.ok(t.length >= 2 && t.length < 15, `${a}…${b}: ${t.length}`);
    assert.ok(t[0] <= a + 1e-6 && t.at(-1) >= b - 1e-6, `${a}…${b}: ${t}`);
  }
});

test('графики без NaN: убыток, ровная линия, один столбец', () => {
  const d = ['2026-12-01', '2026-12-02', '2026-12-03'];
  for (const s of [chart(d, [{ name: 'а', cls: 'x', type: 'bar', values: [5, -3, null] }], { zero: true }), chart(d, [{ name: 'а', cls: 'x', values: [7, 7, 7 + 1e-14] }]), chart(['2026-12'], [{ name: 'а', cls: 'x', type: 'bar', values: [-4] }], { zero: true }), scatter([{ x: 1, y: 5, r: 5, cls: '', name: 'а', href: '#' }, { x: 1, y: 5, r: 5, cls: '', name: 'б', href: '#' }])]) assert.ok(!/NaN|Infinity|undefined/.test(s));
});

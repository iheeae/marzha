import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';

const t = (o = {}) => ({ mode: 'price', pct: 25, usn: 6, vat: 0, extra: 0, boost: { value: 0 }, shows: { value: 0 }, loss: { value: 0 }, ...o });
const fees = [{ type: 'FEE', kind: 'pct', value: 20 }, { type: 'DELIVERY_TO_CUSTOMER', kind: 'rub', value: 150 }];
const product = (o = {}) => ({ sku: 'A', name: 'Товар', price: 3000, fees: { FBS: fees }, comp: {}, ...o });
const settings = (o = {}) => ({ ...C.DEFAULT_SETTINGS, boost: { mode: 'off' }, shows: { mode: 'off' }, loss: { mode: 'off' }, sku: { A: { cost: 1000 } }, ...o });
const run = (p, s) => C.computeAll([p], { settings: s, batches: [] })[0];

test('числа из плана: минимальная цена', () => {
  assert.equal(C.minPrice(1000, fees, t()), 2347);
  assert.equal(C.minPrice(1000, fees, t({ boost: { value: 8 } })), 2805);
  assert.equal(C.minPrice(1000, fees, t({ boost: { value: 8 }, shows: { value: 60 } })), 2952);
  assert.equal(C.minPrice(1000, fees, t({ mode: 'cost', boost: { value: 8 } })), 2122);
});

test('на минимуме цель выполнена, на рубль ниже — нет', () => {
  for (const cost of [37, 412.55, 1000, 25990]) for (const mode of ['price', 'cost']) for (const vat of [0, 5, 22]) {
    const f = [{ type: 'FEE', kind: 'pct', value: 17.5 }, { type: 'DELIVERY_TO_CUSTOMER', kind: 'pct', value: 5, min: 80, max: 500 }, { type: 'SORTING', kind: 'rub', value: 45 }];
    const tt = t({ mode, vat, pct: 20, boost: { value: 6 }, shows: { value: 12 }, loss: { value: 9 }, extra: 15 });
    const p = C.minPrice(cost, f, tt);
    const share = (x) => { const b = C.breakdown(x, cost, f, tt); return mode === 'cost' ? b.pctCost : b.pctPrice; };
    assert.ok(share(p) >= 20 - 0.05, `${cost} ${mode} ${vat}: ${share(p)}`);
    assert.ok(share(p - 1) < 20 + 0.01);
  }
});

test('недостижимая цель', () => {
  assert.equal(C.minPrice(1000, [{ type: 'FEE', kind: 'pct', value: 60 }], t({ boost: { value: 15 } })), null);
  const r = run(product({ fees: { FBS: [{ type: 'FEE', kind: 'pct', value: 75 }] } }), settings());
  assert.equal(r.c.why, 'target');
  assert.equal(r.a.action, 'target');
});

test('НДС внутри цены: 5% и УСН 6%', () => {
  const b = C.breakdown(1050, 0, [], t({ vat: 5 }));
  assert.equal(b.rows.find((r) => r.id === 'vat').sum, 50);
  assert.equal(b.rows.find((r) => r.id === 'usn').sum, 60);
  assert.ok(Math.abs(C.taxShare(6, 5) * 1050 - 110) < 1e-9);
});

const batch = (o = {}) => ({ id: 'b1', date: '2026-12-01', cur: 'USD', rates: { USD: 100 }, items: [{ sku: 'A', qty: 100, price: 8 }], expenses: [{ name: 'Доставка', amount: 15000, cur: 'RUB' }, { name: 'Прочее', amount: 5000, cur: 'RUB' }], ...o });

test('себестоимость партии из плана: 1000 ₽', () => {
  const c = C.batchCost(batch());
  assert.equal(c.total, 100000);
  assert.equal(c.items[0].unit, 1000);
});

test('несколько товаров: расходы делятся без остатка при любом способе', () => {
  const b = batch({ items: [{ sku: 'A', qty: 30, price: 10 }, { sku: 'B', qty: 70, price: 2.5 }], expenses: [{ name: 'Доставка', amount: 120, cur: 'USD' }, { name: 'Пошлина', amount: 3333, cur: 'RUB' }] });
  for (const alloc of ['value', 'qty', 'weight']) {
    const c = C.batchCost({ ...b, alloc }, { A: 0.5, B: 2 });
    const sum = c.items.reduce((s, i) => s + i.unit * i.qty, 0);
    assert.ok(Math.abs(sum - c.total) < 1, `${alloc}: ${sum} ≠ ${c.total}`);
    assert.equal(c.alloc, alloc);
  }
  assert.equal(C.batchCost({ ...b, alloc: 'weight' }, { A: 0.5 }).alloc, 'value');
});

test('ошибки партии', () => {
  assert.ok(C.batchErrors(batch({ rates: {} })).some((x) => /курс/.test(x)));
  assert.ok(C.batchErrors(batch({ items: [{ sku: 'A', qty: 1.5, price: 1 }] })).length);
  assert.ok(C.batchErrors(batch({ items: [{ sku: 'A', qty: 1, price: 1 }, { sku: 'A', qty: 2, price: 1 }] })).length);
  assert.equal(C.batchCost(batch({ items: [] })), null);
});

test('последняя партия и среднее', () => {
  const bs = [batch({ expenses: [] }), batch({ id: 'b2', date: '2026-12-05', expenses: [], items: [{ sku: 'A', qty: 300, price: 10 }] })];
  assert.equal(C.costOf('A', { batches: bs, settings: C.DEFAULT_SETTINGS }).value, 1000);
  assert.equal(C.costOf('A', { batches: bs, settings: { ...C.DEFAULT_SETTINGS, costMethod: 'avg' } }).value, 950);
  assert.equal(C.costOf('Z', { batches: bs, settings: C.DEFAULT_SETTINGS }), null);
});

test('тарифы Маркета: процент, рубли, границы и запасной путь', () => {
  const tar = (type, amount, par) => ({ type, amount, parameters: Object.entries(par).map(([name, value]) => ({ name, value: String(value) })) });
  const at = (p) => [
    tar('FEE', p * 0.15, { value: 15, valueType: 'relative' }),
    tar('SORTING', 20, { value: 20, valueType: 'absolute' }), tar('SORTING', 45, { value: 45, valueType: 'absolute' }),
    tar('DELIVERY_TO_CUSTOMER', Math.min(500, Math.max(80, p * 0.05)), { value: 5, valueType: 'relative', minValue: 80, maxValue: 500 }),
    tar('AGENCY_COMMISSION', 10 + p * 0.012, { value: 999, valueType: 'relative' }),
  ];
  const f = C.normalizeFees(at(1000), 1000, at(2000), 2000);
  const sum = (p) => f.reduce((s, x) => s + C.feeAt(x, p), 0);
  for (const p of [500, 1000, 5000, 20000]) assert.ok(Math.abs(sum(p) - (p * 0.15 + 45 + Math.min(500, Math.max(80, p * 0.05)) + 10 + p * 0.012)) < 0.01, p);
  assert.equal(f.find((x) => x.type === 'AGENCY_COMMISSION').kind, 'lin');
});

test('советы', () => {
  const s = settings(); // минимум 2347
  assert.equal(run(product({ price: 2000 }), s).a.action, 'raise');
  assert.equal(run(product({ price: 2000 }), s).a.price, 2347);
  assert.match(run(product({ price: 1200 }), s).a.title, /убыток/);
  let r = run(product({ comp: { market: 2600, marketShop: 'X' } }), s).a;
  assert.deepEqual([r.action, r.price], ['lower', 2600]);
  r = run(product({ comp: { market: 2600 }, green: 2500 }), s).a;
  assert.deepEqual([r.action, r.price], ['lower', 2500]);
  r = run(product({ comp: { market: 2600 }, green: 2100 }), s).a;
  assert.equal(r.price, 2600, 'порог Маркета ниже минимума — не опускаемся к нему');
  assert.equal(run(product({ comp: { market: 2000 } }), s).a.action, 'wait');
  r = run(product({ price: 2500, comp: { market: 3000 } }), s).a;
  assert.deepEqual([r.action, r.price], ['raise', 3000]);
  assert.equal(run(product({ comp: { market: 2000, marketIsUs: true } }), s).a.action, 'ok');
  assert.equal(run(product(), { ...s, sku: {} }).a.action, 'cost');
  assert.equal(run(product({ fees: {} }), s).a.action, 'fees');
  assert.equal(run(product({ price: 2000 }), { ...s, sku: { A: { cost: 1000, hold: true } } }).a.action, 'hold');
});

test('совет никогда не предлагает цену ниже минимума', () => {
  let n = 0;
  for (let i = 0; i < 4000; i++) {
    const rnd = (a, b) => Math.round(a + ((Math.sin(++n * 12.9898) * 43758.5453) % 1 + 1) % 1 * (b - a));
    const p = product({ price: rnd(300, 6000), green: rnd(0, 1) ? rnd(300, 6000) : null, comp: rnd(0, 3) ? { market: rnd(300, 6000) } : { outside: rnd(300, 6000) } });
    const { c, a } = run(p, settings({ undercutRub: rnd(0, 50), sku: { A: { cost: rnd(100, 2500), boostPct: rnd(0, 15) } } }));
    if (a.price != null && c.min != null) assert.ok(a.price >= c.min, JSON.stringify({ p, min: c.min, a }));
  }
});

test('самая дорогая модель работы задаёт минимум', () => {
  const r = run(product({ fees: { FBY: [{ type: 'FEE', kind: 'pct', value: 10 }], FBS: fees } }), settings());
  assert.equal(r.c.model, 'FBS');
  assert.equal(r.c.min, 2347);
});

test('проверка изменения цены', () => {
  const env = { limits: C.DEFAULT_LIMITS, now: '2026-12-08T12:00:00Z' };
  const ok = { sku: 'A', from: 1000, to: 1100, min: 900 };
  assert.deepEqual(C.checkChange(ok, env), []);
  const bad = (ch, e = {}) => C.checkChange({ ...ok, ...ch }, { ...env, ...e }).join('; ');
  assert.match(bad({ to: 10 }), /Шаг/);
  assert.match(bad({ to: 880 }), /Ниже минимальной/);
  assert.match(bad({ min: null }), /Нет минимальной/);
  assert.match(bad({ to: 1100.5 }), /целым/);
  assert.match(bad({}, { current: 990 }), /уже другая/);
  assert.match(bad({}, { last: '2026-12-08T10:00:00Z' }), /можно раз/);
  assert.match(bad({}, { today: 100 }), /лимит/);
  assert.match(bad({}, { limits: { ...C.DEFAULT_LIMITS, stop: true } }), /стоп-кран/);
  assert.match(bad({}, { limits: { ...C.DEFAULT_LIMITS, blocked: ['A'] } }), /не трогать/);
  assert.deepEqual(C.checkChange({ ...ok, min: 1300 }, env), [], 'поднимать к минимуму по шагам можно');
  assert.deepEqual(C.checkChange({ ...ok, from: 1000, to: 600, min: null }, { ...env, kind: 'rollback' }), []);
});

test('шаг не выходит за лимит', () => {
  for (const from of [99, 101, 1003, 2599]) for (const to of [1, from * 3]) {
    const s = C.step(from, to);
    assert.ok(s.partial);
    assert.ok((Math.abs(s.price - from) / from) * 100 <= 15.0001);
  }
  assert.deepEqual(C.step(1000, 1050), { price: 1050, partial: false });
});

test('заявка ассистента: мусор и опасные ссылки отбрасываются', () => {
  const p = C.parseProposal({ id: 'x', items: [{ sku: 'A', from: '1 000', to: 1099.6, reason: '<b>', links: ['javascript:alert(1)', 'https://market.yandex.ru/x', 'https://a"onclick=1'] }, { sku: 'A', from: 1, to: 2 }, {}] });
  assert.equal(p.items.length, 1);
  assert.deepEqual([p.items[0].from, p.items[0].to, p.items[0].links.length], [1000, 1100, 1]);
  assert.equal(p.errors.length, 2);
  assert.ok(C.parseProposal(null).errors.length);
  assert.ok(C.parseProposal({ items: 'x' }).errors.length);
});

test('акции', () => {
  const { p, c } = run(product(), settings());
  assert.equal(C.promoVerdict({ max: 2000 }, p, c).ok, false);
  assert.equal(C.promoVerdict({ max: 2500 }, p, c).ok, true);
  assert.equal(C.promoVerdict({ max: null }, p, c).ok, true);
});

test('разбор чисел', () => {
  assert.equal(C.num('1 234,50 ₽'), 1234.5);
  assert.equal(C.num('12%'), 12);
  assert.equal(C.num(''), null);
  assert.equal(C.num('abc'), null);
  assert.equal(C.num('1.2.3'), null);
});

test('цена в ноль: на рубль ниже уже убыток', () => {
  const { c } = run(product(), settings());
  assert.ok(C.breakdown(c.zero, 1000, c.fees, c.terms).profit >= 0);
  assert.ok(C.breakdown(c.zero - 1, 1000, c.fees, c.terms).profit < 0);
  assert.ok(c.zero > 1000 && c.zero < c.min);
});

test('партия в пути не меняет себестоимость, пока не придёт', () => {
  const b = (date, price, arrives) => ({ id: date, date, arrives, cur: 'RUB', rates: {}, items: [{ sku: 'A', qty: 10, price }], expenses: [] });
  const at = (today, batches) => C.costOf('A', { batches, today }).value;
  const l = [b('2026-10-01', 300), b('2026-11-01', 500, '2026-12-20')];
  assert.equal(at('2026-12-08', l), 300); assert.equal(at('2026-12-20', l), 500); assert.equal(at('2026-12-08', [l[1]]), 500, 'других партий нет');
});

// Выдуманный магазин: посмотреть инструмент без ключа и токена. Всё живёт в памяти вкладки.
import { DEFAULT_LIMITS, DEFAULT_SETTINGS, checkChange } from './core.js';
import { newId } from './store.js';
import { addDays, today } from './ui.js';

const LIST = [
  // название, категория, закупка $, вес кг, цена ₽, конкурент ×, продаж в день, буст %
  ['Лампа настольная с зажимом, белая', 'Настольные лампы', 6.2, 0.9, 2190, 0.93, 2.1, 6],
  ['Лампа настольная с зажимом, чёрная', 'Настольные лампы', 6.2, 0.9, 1490, 1.08, 3.4, 6],
  ['Ночник-проектор «Созвездия»', 'Ночники', 4.8, 0.4, 1690, 0.97, 1.6, 8],
  ['Органайзер для кабелей, 5 шт.', 'Аксессуары для кабелей', 0.9, 0.08, 490, 1.22, 5.2, 0],
  ['Подставка для ноутбука складная', 'Подставки для ноутбуков', 5.4, 0.35, 1790, 1.11, 2.7, 5],
  ['Подставка для телефона магнитная', 'Держатели для телефонов', 2.1, 0.15, 890, 0.82, 1.9, 7],
  ['Коврик для мыши 900×400', 'Коврики для мыши', 3.1, 0.55, 990, 0.78, 2.2, 6],
  ['Кухонные весы до 5 кг', 'Кухонные весы', 4.1, 0.45, 1390, 1.02, 1.8, 4],
  ['Термокружка 450 мл, зелёная', 'Термокружки', 3.6, 0.35, 1290, 0.95, 2.5, 9],
  ['Термокружка 450 мл, песочная', 'Термокружки', 3.6, 0.35, 1290, 1.0, 1.3, 9],
  ['Набор контейнеров, 7 предметов', 'Контейнеры для еды', 7.8, 1.6, 2490, 1.14, 0.9, 5],
  ['Аккумулятор внешний 10 000 мА·ч', 'Внешние аккумуляторы', 7.1, 0.24, 1990, 0.88, 3.1, 8],
  ['Кабель USB-C, 2 м, нейлон', 'Кабели', 1.2, 0.06, 590, 1.05, 6.4, 3],
  ['Зарядное устройство 65 Вт', 'Зарядные устройства', 8.9, 0.18, 2790, 1.09, 1.7, 6],
  ['Рюкзак городской 20 л', 'Рюкзаки', 11.5, 0.8, 3790, 0.96, 0.8, 7],
  ['Увлажнитель воздуха 300 мл', 'Увлажнители воздуха', 4.4, 0.4, 1190, 0.99, 1.1, 8],
  ['Щётка для одежды электрическая', 'Машинки от катышков', 3.3, 0.3, 1090, 1.18, 1.4, 4],
  ['Фонарь налобный, зарядка USB', 'Фонари', 2.9, 0.12, 990, null, 0.6, 0],
];
const fees = (w) => [
  { type: 'FEE', kind: 'pct', value: 16, variants: 1 },
  { type: 'DELIVERY_TO_CUSTOMER', kind: 'pct', value: 4.5, min: 60, max: 450, variants: 1 },
  { type: 'MIDDLE_MILE', kind: 'rub', value: Math.round(35 + w * 22), variants: 1 },
  { type: 'SORTING', kind: 'rub', value: 25, variants: 2 },
  { type: 'AGENCY_COMMISSION', kind: 'pct', value: 1.6, variants: 1 },
];

function build() {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const T = today(), days = Array.from({ length: 62 }, (_, i) => addDays(T, i - 62));
  const sales = {}, hist = {}, products = [];
  LIST.forEach(([name, category, usd, weight, price, k, perDay, boost], i) => {
    const sku = `DM-${String(101 + i)}`;
    const rival = k ? Math.round((price * k) / 10) * 10 - 1 : null;
    const sum = (a, b) => {
      const t = { shows: 0, all: 0, clicks: 0, cart: 0, ordered: 0, orderedSum: 0, delivered: 0, deliveredSum: 0, cancelled: 0, returned: 0 };
      for (const d of days.slice(a, b)) { const v = sales[d][sku]; Object.keys(t).forEach((q, n) => (t[q] += v[n])); }
      return t;
    };
    days.forEach((d, n) => {
      const wk = [1.15, 0.95, 0.9, 0.92, 0.98, 1.0, 1.2][new Date(d).getUTCDay()];
      const q = Math.max(0, Math.round(perDay * wk * (1 + n * 0.004) + (rnd() - 0.5) * 2.2));
      const cart = Math.round(q * (2.4 + rnd())), clicks = Math.round(cart * (3 + rnd())) + 4, shows = clicks * (14 + Math.round(rnd() * 8));
      const no = rnd() < 0.18 && q ? 1 : 0, got = Math.max(0, q - no);
      (sales[d] ||= {})[sku] = [shows, shows * 6, clicks, cart, q, q * price, got, got * price, no, rnd() < 0.05 && got ? 1 : 0];
      const was = n < 24 ? Math.round((price * 1.06) / 10) * 10 : price;
      const rv = rival ? Math.round(rival * (1 + Math.sin(n / 9 + i) * 0.04 * (1 - n / 62))) : null;
      (hist[d] ||= {})[sku] = [was, rv, rival ? Math.round(rival * 1.03) : null, Math.round(price * 0.97), 40];
    });
    (hist[T] ||= {})[sku] = [price, rival, rival ? Math.round(rival * 1.03) : null, Math.round(price * 0.97), 40];
    products.push({
      sku, name, category, categoryId: 1000 + i, price, old: i % 3 ? null : Math.round((price * 1.35) / 10) * 10, minPromo: i === 4 ? 900 : null, stock: [46, 12, 0, 120, 33, 18, 64, 7, 25, 3, 14, 52, 210, 19, 8, 30, 22, 5][i],
      url: null, dims: { length: 22, width: 14, height: 8, weight }, fees: { FBS: fees(weight) },
      comp: rival ? { market: rival, marketShop: ['Дом и свет', 'Полка', 'Быстрый склад', 'Мастер цен'][i % 4], marketIsUs: i === 9, outside: Math.round(rival * 1.03), outsideName: 'другая площадка', lowest: rival } : {},
      green: Math.round(price * (k ? Math.min(1.05, k + 0.01) : 0.97)), red: Math.round(price * 1.1), quarantine: false,
      fact: { boostPct: boost || null, showsRub: i % 4 === 0 ? 18 + i : null, lossRub: 11.4, lossApprox: perDay < 1, feePct: 24.5, feeUnits: Math.round(perDay * 30) },
      promos: i < 9 ? [{ id: 'p1', name: 'Декабрьские скидки', to: addDays(T, 16), in: i % 2 === 0, max: Math.round(price * (0.8 + (i % 5) * 0.05)), price: null }] : [],
      s30: sum(32, 62), p30: sum(2, 32),
    });
  });
  const it = (a, b) => products.slice(a, b).map((p, n) => ({ sku: p.sku, qty: [100, 200, 150, 400, 120, 180][n % 6], price: LIST[a + n][2], weight: p.dims.weight }));
  const batches = [
    { id: 'demo-2', date: addDays(T, -20), name: 'Партия 2, море', cur: 'USD', rates: { USD: 92.4 }, alloc: 'weight', items: it(0, 9), expenses: [{ name: 'Доставка до Москвы', amount: 1450, cur: 'USD' }, { name: 'Пошлина и оформление', amount: 98000, cur: 'RUB' }, { name: 'Комиссия за перевод', amount: 21000, cur: 'RUB' }] },
    { id: 'demo-1', date: addDays(T, -55), name: 'Партия 1, авто', cur: 'USD', rates: { USD: 90.1 }, alloc: 'value', items: it(9, 16), expenses: [{ name: 'Доставка', amount: 1200, cur: 'USD' }, { name: 'Оформление', amount: 61000, cur: 'RUB' }] },
  ];
  const P = (n) => products[n];
  const proposals = [{ file: 'demo.json', data: { id: 'demo', created: new Date(Date.now() - 2 * 3600e3).toISOString(), by: 'Ассистент', comment: 'Проверил карточки конкурентов. По трём товарам есть что поправить.', items: [
    { sku: P(1).sku, from: P(1).price, to: 1590, reason: 'Цена ниже минимума, а у ближайшего магазина дороже. Поднимаем первым шагом.', links: [] },
    { sku: P(4).sku, from: P(4).price, to: 1890, reason: 'Дешевле соседей почти на 10%, остатков на 12 дней. Поднять безопасно.', links: [] },
    { sku: P(11).sku, from: P(11).price, to: 1750, reason: 'Конкурент снизил цену, хочу встать рядом.', links: [] },
  ] } }];
  const geo = products.map((p) => ({ offerId: p.sku, deliveredItems: p.s30.delivered, localSales: Math.round(p.s30.delivered * 0.4), clusterMoscow: Math.round(p.s30.delivered * 0.46), clusterSaintPetersburg: Math.round(p.s30.delivered * 0.22), clusterEkaterinburg: Math.round(p.s30.delivered * 0.13), clusterRostovOnDon: Math.round(p.s30.delivered * 0.11), clusterKazan: Math.round(p.s30.delivered * 0.08) }));
  const weeks = [5, 4, 3, 2, 1].map((w) => { const g = 210000 + (5 - w) * 14000; return { period: `${addDays(T, -7 * w).split('-').reverse().slice(0, 2).join('.')} – ${addDays(T, -7 * w + 6).split('-').reverse().slice(0, 2).join('.')}`, gmv: g, ordersDelivered: Math.round(g / 1650), ordersAvgPrice: 1650, servicesWithoutPromotion: Math.round(g * 0.24), promotionServices: Math.round(g * 0.06), boost: Math.round(g * 0.045), promotionWithShows: Math.round(g * 0.015), shows: 46000 + w * 900, toCartConversion: 1.9, toOrderConversion: 34 }; });
  const now = new Date().toISOString();
  return {
    products, sales, hist, proposals, batches, decisions: {}, journal: [], state: { ok: true, at: now },
    meta: { business: { name: 'Демо-магазин', onlyDefaultPrice: true, subscription: 'NONE' }, shops: [{ id: 1, name: 'Демо-магазин', model: 'FBS' }], date: T },
    status: { ok: true, updated: now, parts: { catalog: { title: 'Каталог и цены', ok: now }, market: { title: 'Цены конкурентов', ok: now, note: 'цены рынка есть у 17 из 18 товаров' }, sales: { title: 'Показы и продажи по дням', ok: now } } },
    shop: { weeks, months: [], geo, rank: { 1001: { name: 'Настольные лампы', updated: T, rows: [{ day: addDays(T, -1), position: 41, sellersCount: 630, share: 0.7, gmv: 5400, nearestCompetitorGmv: 5900 }] } } },
    settings: { ...structuredClone(DEFAULT_SETTINGS), target: { mode: 'price', pct: 18 } }, limits: structuredClone(DEFAULT_LIMITS),
  };
}

export class Demo {
  constructor() { this.db = build(); this.by = 'Вы'; }
  async load() { return structuredClone(this.db); }
  async saveSettings(fn) { return structuredClone((this.db.settings = fn(structuredClone(this.db.settings)))); }
  async saveLimits(fn) { return structuredClone((this.db.limits = fn(structuredClone(this.db.limits)))); }
  async saveBatches(fn) { return structuredClone((this.db.batches = fn(structuredClone(this.db.batches)))); }
  async decide(id, d) { this.db.decisions[id] = d; return structuredClone(this.db.decisions); }
  async approve({ items, kind = 'change', proposal = null }) {
    const id = newId(), at = new Date().toISOString();
    const rows = items.map((i) => {
      const p = this.db.products.find((x) => x.sku === i.sku);
      const errs = checkChange(i, { limits: this.db.limits, current: p.price, kind });
      if (errs.length) return { sku: i.sku, from: i.from, to: i.to, result: 'rejected', why: errs.join('. ') };
      p.price = i.to;
      return { sku: i.sku, from: i.from, to: i.to, min: i.min, result: 'applied' };
    });
    this.db.journal.push({ id, kind, at, by: this.by, proposal, items: rows });
    return { id };
  }
  async result(id) { return structuredClone(this.db.journal.find((e) => e.id === id)); }
}

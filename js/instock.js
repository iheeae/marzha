// Галочка «Убрать товары без остатков». Тот же расчёт аналитики, но виден только товар, который сейчас в наличии.
// Сами числа по товару не меняются: дни берутся из полного расчёта, из них убираются распроданные.
import { day, total } from './analytics.js';

const KEY = 'marzha.instock';
export const saved = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const remember = (on) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* без хранилища живёт до перезагрузки */ } };

export const has = (r) => r.p.stock > 0;
export function inStock(A) {
  const rows = A.rows.filter(has), by = new Map(rows.map((r) => [r.p.sku, r])), days = new Map();
  const get = (d) => days.get(d) || days.set(d, new Map([...day(A, d)].filter(([s]) => by.has(s)))).get(d);
  return { ...A, rows, by, cache: { has: () => true, get } };
}
// Что осталось за скобками: сколько товаров и сколько они наторговали за период
export function hidden(full, part, range) {
  const a = total(full, range), b = total(part, range);
  return { n: full.rows.length - part.rows.length, rev: a.rev - b.rev, profit: a.profit - b.profit };
}

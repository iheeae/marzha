// Линейка цены: цена в ноль, минимум, наша цена и конкурент на одной шкале.
import { esc, ok, rub } from './ui.js';

export function ruler({ zero, min, price, rival, green, big }) {
  const pts = [zero, min, price, rival].filter((x) => ok(x) && x > 0);
  if (!ok(price) || pts.length < 2) return '<div class="ruler empty"></div>';
  const lo0 = Math.min(...pts), hi0 = Math.max(...pts, big && ok(green) ? green : 0);
  const pad = Math.max((hi0 - lo0) * 0.1, hi0 * 0.03);
  const lo = Math.max(0, lo0 - pad), hi = hi0 + pad;
  const x = (v) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100));
  const zone = [];
  const c = ok(zero) ? x(zero) : 0, m = ok(min) ? x(min) : null;
  if (ok(zero)) zone.push(`<i class="z loss" data-l="0" data-w="${c}"></i>`);
  if (m != null) zone.push(`<i class="z thin" data-l="${c}" data-w="${Math.max(0, m - c)}"></i><i class="z good" data-l="${m}" data-w="${100 - m}"></i>`);
  const mark = (cls, v, name) => (ok(v) && v > 0 ? `<b class="m ${cls}" data-l="${x(v)}" title="${esc(name)}: ${rub(v)}"></b>` : '');
  const label = [ok(zero) && `без прибыли ${rub(zero)}`, ok(min) && `минимум ${rub(min)}`, `ваша цена ${rub(price)}`, ok(rival) && `конкурент ${rub(rival)}`].filter(Boolean).join(', ');
  const tags = big ? tagRow([['В ноль', zero, 'zero'], ['Минимум', min, 'min'], ['Конкурент', rival, 'rival'], ['Выгодная цена', green, 'green']], x) : '';
  const own = big ? `<div class="own-row"><span class="own" data-l="${x(price)}">Ваша цена <strong>${rub(price)}</strong></span></div>` : '';
  return `<div class="ruler ${big ? 'big' : ''}" role="img" aria-label="${esc(label)}">${own}<div class="bar">${zone.join('')}${mark('min', min, 'Минимум')}${mark('rival', rival, 'Конкурент')}${big ? mark('green', green, 'Выгодная по Маркету') : ''}${mark('price', price, 'Ваша цена')}</div>${tags}</div>`;
}

// Подписи под большой линейкой: раскладываем по строкам, чтобы не налезали
function tagRow(list, x) {
  const rows = [], space = innerWidth < 860 ? 38 : 17;
  for (const [name, v, cls] of list.filter((t) => ok(t[1]) && t[1] > 0).sort((a, b) => a[1] - b[1])) {
    const p = x(v);
    let r = rows.find((q) => p - q.at(-1).p > space);
    if (!r) rows.push((r = []));
    r.push({ p, html: `<span class="tag ${cls}" data-l="${p}">${name}<strong>${rub(v)}</strong></span>` });
  }
  return rows.map((r) => `<div class="tags">${r.map((t) => t.html).join('')}</div>`).join('');
}

// CSP запрещает style в разметке, поэтому положение ставим после вставки
export function place(root) {
  for (const el of root.querySelectorAll('[data-l]')) {
    el.style.left = `${el.dataset.l}%`;
    if (el.matches('.tag, .own')) el.style.transform = `translateX(-${el.dataset.l}%)`;
  }
  for (const el of root.querySelectorAll('[data-w]')) el.style.width = `${el.dataset.w}%`;
}

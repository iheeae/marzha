// Линии и столбцы по дням без библиотек. Цвета в CSS.
import { esc } from './ui.js';

export const short = (v) => (Math.abs(v) >= 1e6 ? `${+(v / 1e6).toFixed(1)} млн` : Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(v >= 10000 ? 0 : 1)} тыс` : `${Math.abs(v) < 10 ? +v.toFixed(1) : Math.round(v)}`).replace('.', ',').replace('-', '−');
export function ticks(lo, hi, n = 4) {
  // почти ровная линия: раздвигаем края, иначе шаг шкалы меньше точности числа и цикл не кончится
  if (hi - lo <= Math.max(Math.abs(lo), Math.abs(hi)) * 1e-4) { const k = Math.max(Math.abs(hi) * 0.1, 0.5); lo -= lo === 0 ? 0 : k; hi += k; }
  const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw));
  const st = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw);
  if (hi <= 4 && lo === 0) return Array.from({ length: Math.ceil(hi) + 1 }, (_, i) => i);
  const out = [];
  for (let v = Math.floor(lo / st) * st; v < hi + st * 0.999; v += st) out.push(+v.toFixed(6));
  return out;
}
const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const dm = (d) => (d.length === 7 ? `${MON[+d.slice(5) - 1]} ${d.slice(2, 4)}` : `${+d.slice(8)}.${d.slice(5, 7)}`);

// series: [{ name, cls, type: 'line'|'bar', values: [число|null] }], days: [ISO]
export function chart(days, series, { width = 720, height = 220, zero = false, title = '' } = {}) {
  const all = series.flatMap((s) => s.values).filter((v) => v != null);
  if (!all.length || days.length < (series[0].type === 'bar' ? 1 : 2)) return '<p class="quiet">Данных пока мало: график появится через пару дней.</p>';
  const L = 54, R = 10, T = 10, B = 24, w = width - L - R, h = height - T - B;
  const tk = ticks(zero ? Math.min(0, ...all) : Math.min(...all), Math.max(zero ? 0 : -Infinity, ...all));
  const lo = tk[0], hi = tk.at(-1) === lo ? lo + 1 : tk.at(-1);
  const slot = w / days.length;
  const X = (i) => L + slot * (i + 0.5), Y = (v) => T + h - ((v - lo) / (hi - lo)) * h;
  const grid = tk.map((v) => `<line class="grid" x1="${L}" x2="${width - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${short(v)}</text>`).join('');
  const every = Math.ceil(days.length / Math.max(2, Math.floor(w / 70)));
  const xl = days.map((d, i) => (i % every === 0 ? `<text class="ax" x="${X(i)}" y="${height - 6}" text-anchor="middle">${dm(d)}</text>` : '')).join('');
  const body = series.map((s) => {
    if (s.type === 'bar') return s.values.map((v, i) => (v ? `<rect class="bar ${s.cls}${v < 0 ? ' neg' : ''}${s.soft?.(i) ? ' soft' : ''}" x="${X(i) - Math.min(14, slot * 0.36)}" y="${Math.min(Y(v), Y(0))}" width="${Math.max(1, Math.min(28, slot * 0.72))}" height="${Math.abs(Y(v) - Y(0))}" rx="1.5"/>` : '')).join('');
    let d = '', pen = false;
    s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`; pen = true; });
    return `<path class="ln ${s.cls}" d="${d}"/>`;
  }).join('');
  const hit = days.map((_, i) => `<rect class="hit" data-i="${i}" x="${L + slot * i}" y="${T}" width="${slot}" height="${h}"/>`).join('');
  const leg = series.length > 1 ? `<div class="legend">${series.map((s) => `<span class="${s.cls}">${esc(s.name)}</span>`).join('')}</div>` : '';
  return `${leg}<div class="chart"><svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}">${grid}${xl}${body}<line class="cross" y1="${T}" y2="${T + h}" x1="-9" x2="-9"/>${hit}</svg><div class="tip" hidden></div></div>`;
}

export function hover(box, html) {
  const tip = box.querySelector('.tip'), cross = box.querySelector('.cross');
  if (!tip) return;
  const move = (e) => {
    const t = e.target.closest?.('.hit');
    if (!t) return;
    tip.innerHTML = html(+t.dataset.i);
    tip.hidden = false;
    const x = +t.getAttribute('x') + +t.getAttribute('width') / 2;
    cross.setAttribute('x1', x); cross.setAttribute('x2', x);
    const k = box.querySelector('svg').getBoundingClientRect().width / box.querySelector('svg').viewBox.baseVal.width;
    tip.style.left = `${Math.max(0, Math.min(box.clientWidth - tip.offsetWidth, x * k - tip.offsetWidth / 2))}px`;
  };
  box.addEventListener('pointermove', move);
  box.addEventListener('pointerdown', move);
  box.addEventListener('pointerleave', () => { tip.hidden = true; cross.setAttribute('x1', -9); cross.setAttribute('x2', -9); });
}

// Карта: точка на товар. pts: [{ x, y, r, cls, name, html, href }]. По x – корень, иначе мелкие слипаются у края.
export function scatter(pts, { width = 720, height = 380, xName = '', yName = '', line = null } = {}) {
  if (pts.length < 2) return '<p class="quiet">Для карты нужно хотя бы два товара с продажами и себестоимостью.</p>';
  const L = 48, R = 14, T = 14, B = 42, w = width - L - R, h = height - T - B;
  const q = [...pts.map((p) => p.y), line ?? 0, 0].sort((a, b) => a - b), yt = ticks(Math.max(q[0], -60), Math.min(q.at(-1), 100), 5), lo = yt[0], hi = yt.at(-1);
  const mx = Math.max(...pts.map((p) => p.x), 1), step = ticks(0, mx, 4).filter((v) => v > 0), big = step.at(-1);
  const X = (v) => L + 12 + Math.sqrt(Math.max(0, v) / big) * (w - 24), Y = (v) => T + h - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * h;
  const g = yt.map((v) => `<line class="grid${v === 0 ? ' base' : ''}" x1="${L}" x2="${width - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${short(v)}%</text>`).join('');
  const x = [...new Set([big / 16, big / 4, big].map((v) => Math.round(v)))].filter(Boolean).map((v) => `<text class="ax" x="${X(v)}" y="${T + h + 18}" text-anchor="middle">${short(v)}</text>`).join('');
  const goal = line == null ? '' : `<line class="goal" x1="${L}" x2="${width - R}" y1="${Y(line)}" y2="${Y(line)}"/><text class="ax" x="${L + 4}" y="${Y(line) - 6}">ваша цель</text>`;
  const at = pts.map((p, i) => ({ ...p, i, cx: X(p.x), cy: Y(p.y) })), busy = at.map((p) => [p.cx - p.r, p.cy - p.r, p.cx + p.r, p.cy + p.r]);
  if (line != null) busy.push([L, Y(line) - 18, L + 74, Y(line)]);
  // подписываем крупные точки, пока есть место
  let names = 0;
  const label = [...at].sort((a, b) => b.r - a.r).map((p) => {
    if (names >= (width < 560 ? 3 : 7)) return '';
    const t = p.name.length > 24 ? `${p.name.slice(0, 23)}…` : p.name, W = t.length * 7, left = p.cx + p.r + 6 + W > width - R, x0 = left ? p.cx - p.r - 6 - W : p.cx + p.r + 6, box = [x0, p.cy - 9, x0 + W, p.cy + 9];
    if (x0 < L || busy.some((b, i) => i !== p.i && b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) return '';
    busy.push(box); names++;
    return `<text class="lab" x="${left ? p.cx - p.r - 6 : x0}" y="${p.cy + 4}" ${left ? 'text-anchor="end"' : ''}>${esc(t)}</text>`;
  }).join('');
  const dots = [...at].sort((a, b) => b.r - a.r).map((p) => `<a href="${esc(p.href)}" data-i="${p.i}" aria-label="${esc(p.name)}"><circle class="pt ${p.cls}" cx="${p.cx}" cy="${p.cy}" r="${p.r}"/><circle class="hit" cx="${p.cx}" cy="${p.cy}" r="${Math.max(13, p.r + 4)}"/></a>`).join('');
  return `<div class="chart map"><svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="${esc(`${yName} и ${xName}`)}">${g}${x}${goal}${dots}${label}<text class="ax" x="${width - R}" y="${height - 4}" text-anchor="end">${esc(xName)}</text></svg><div class="tip" hidden></div></div>`;
}
export function hoverMap(box, html) {
  const tip = box.querySelector('.tip'), svg = box.querySelector('svg');
  if (!tip) return;
  const show = (e) => {
    const a = e.target.closest?.('a[data-i]');
    if (!a) { tip.hidden = true; return; }
    tip.innerHTML = html(+a.dataset.i);
    tip.hidden = false;
    const c = a.querySelector('.pt').getBoundingClientRect(), b = box.getBoundingClientRect();
    const up = c.top - b.top - tip.offsetHeight - 8;
    tip.style.left = `${Math.max(0, Math.min(box.clientWidth - tip.offsetWidth, c.left - b.left + c.width / 2 - tip.offsetWidth / 2))}px`;
    tip.style.top = `${up > 0 ? up : c.bottom - b.top + 8}px`;
  };
  svg.addEventListener('pointermove', show); svg.addEventListener('focusin', show);
  svg.addEventListener('pointerleave', () => (tip.hidden = true)); svg.addEventListener('focusout', () => (tip.hidden = true));
}

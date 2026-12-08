// Линии и столбцы по дням без библиотек. Цвета в CSS.
import { esc } from './ui.js';

const short = (v) => (Math.abs(v) >= 1e6 ? `${+(v / 1e6).toFixed(1)} млн` : Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(v >= 10000 ? 0 : 1)} тыс` : `${Math.round(v)}`).replace('.', ',');
function ticks(lo, hi, n = 4) {
  const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw));
  const st = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= raw);
  if (hi <= 4 && lo === 0) return Array.from({ length: Math.ceil(hi) + 1 }, (_, i) => i);
  const out = [];
  for (let v = Math.floor(lo / st) * st; v < hi + st * 0.999; v += st) out.push(+v.toFixed(6));
  return out;
}
const dm = (d) => `${+d.slice(8)}.${d.slice(5, 7)}`;

// series: [{ name, cls, type: 'line'|'bar', values: [число|null] }], days: [ISO]
export function chart(days, series, { width = 720, height = 220, zero = false, title = '' } = {}) {
  const all = series.flatMap((s) => s.values).filter((v) => v != null);
  if (!all.length || days.length < 2) return '<p class="quiet">Данных пока мало: график появится через пару дней.</p>';
  const L = 54, R = 10, T = 10, B = 24, w = width - L - R, h = height - T - B;
  const tk = ticks(zero ? 0 : Math.min(...all), Math.max(...all));
  const lo = tk[0], hi = tk.at(-1) === lo ? lo + 1 : tk.at(-1);
  const slot = w / days.length;
  const X = (i) => L + slot * (i + 0.5), Y = (v) => T + h - ((v - lo) / (hi - lo)) * h;
  const grid = tk.map((v) => `<line class="grid" x1="${L}" x2="${width - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${short(v)}</text>`).join('');
  const every = Math.ceil(days.length / Math.max(2, Math.floor(w / 70)));
  const xl = days.map((d, i) => (i % every === 0 ? `<text class="ax" x="${X(i)}" y="${height - 6}" text-anchor="middle">${dm(d)}</text>` : '')).join('');
  const body = series.map((s) => {
    if (s.type === 'bar') return s.values.map((v, i) => (v > 0 ? `<rect class="bar ${s.cls}" x="${X(i) - slot * 0.36}" y="${Y(v)}" width="${Math.max(1, slot * 0.72)}" height="${Math.max(0, T + h - Y(v))}" rx="1.5"/>` : '')).join('');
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

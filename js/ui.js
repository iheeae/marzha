// Мелкие помощники интерфейса: поиск элементов, экранирование, форматы, окна и подсказки.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const none = '–';
export const ok = (x) => typeof x === 'number' && Number.isFinite(x);
const minus = (s) => s.replace('-', '−');
export const n0 = (x) => (ok(x) ? minus(nf.format(x)) : none);
export const rub = (x) => (ok(x) ? `${minus(nf.format(Math.round(x)))}\u00a0₽` : none);
export const rub2 = (x) => (ok(x) ? `${minus(nf2.format(x))}\u00a0₽` : none);
export const pct = (x) => (ok(x) ? `${minus(nf1.format(x))}%` : none);
export const date = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : none);
export const when = (iso) => (iso ? new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : none);
export const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
export const today = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
export const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

export const icon = (n) => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;

let timer;
export function toast(msg, kind = '') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = `toast show ${kind}`;
  clearTimeout(timer);
  timer = setTimeout(() => (el.className = 'toast'), kind === 'bad' ? 7000 : 3500);
}

// Окно поверх страницы. Фокус уходит внутрь и возвращается обратно.
export function openSheet(html, { wide } = {}) {
  const d = $('#sheet');
  $('#sheet-body').innerHTML = html;
  d.classList.toggle('wide', !!wide);
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return $('#sheet-body');
}
export const closeSheet = () => { const d = $('#sheet'); if (d.open) d.close(); };

// Вопрос поверх всего. Без поля: true или false. С полем: строка или null.
export function ask(title, { text = '', yes = 'Да', danger = false, input = null } = {}) {
  const d = $('#ask');
  d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${input == null ? '' : `<label class="f"><span>${esc(input)}</span><input name="v" maxlength="500" autofocus></label>`}<div class="acts"><button class="btn ${danger ? 'danger' : ''}" value="yes">${esc(yes)}</button><button class="btn ghost" value="no" formnovalidate>Отмена</button></div></form>`;
  d.returnValue = '';
  d.showModal();
  return new Promise((done) => d.addEventListener('close', () => { const y = d.returnValue === 'yes'; done(input == null ? y : y ? $('input', d).value.trim() : null); }, { once: true }));
}

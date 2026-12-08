// Светлая или тёмная тема. Обычный скрипт, а не модуль: ставит тему до первой отрисовки, чтобы страница не мигала.
(() => {
  const KEY = 'marzha.theme', root = document.documentElement, sys = matchMedia('(prefers-color-scheme: dark)');
  const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  let own = saved(); // пока не выбрали сами, идём за системой
  const now = () => (own === 'dark' || own === 'light' ? own : sys.matches ? 'dark' : 'light');
  const paint = () => {
    const t = now(), b = document.getElementById('theme'), next = t === 'dark' ? 'Светлая тема' : 'Тёмная тема';
    root.dataset.theme = t;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#10181c' : '#f2f5f6');
    if (!b) return;
    b.querySelector('span').textContent = next;
    b.querySelector('use').setAttribute('href', t === 'dark' ? '#i-sun' : '#i-moon');
    b.setAttribute('aria-label', next);
  };
  paint();
  sys.addEventListener('change', paint);
  document.addEventListener('DOMContentLoaded', () => {
    paint();
    document.getElementById('theme').addEventListener('click', () => {
      own = now() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, own); } catch { /* без хранилища тема живёт до перезагрузки */ }
      paint();
    });
  });
})();

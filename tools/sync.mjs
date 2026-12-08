// Формулы правятся только в js/core.js и js/analytics.js. Этот скрипт раскладывает копии по соседним репам, --check только сверяет.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(here, 'js/core.js');
const up = join(here, '..');
const copies = [
  [src, 'marzha-data/tools/core.mjs'], [src, 'marzha-exec/tools/core.mjs'],
  [join(here, 'js/analytics.js'), 'marzha-data/tools/analytics.mjs'],
  [join(up, 'marzha-data/tools/ym.mjs'), 'marzha-exec/tools/ym.mjs'],
  [join(up, 'marzha-data/tests/mock.mjs'), 'marzha-exec/tests/mock.mjs'],
];
// в соседних репах модули лежат с расширением .mjs
const text = (f) => readFileSync(f, 'utf8').replace("from './core.js'", "from './core.mjs'");
let bad = 0;
for (const [from, to] of copies) {
  const dst = join(up, to);
  if (!existsSync(dirname(dst)) || !existsSync(from)) { console.log(`нет соседней репы: ${to}`); continue; }
  const same = existsSync(dst) && readFileSync(dst, 'utf8') === text(from);
  if (process.argv.includes('--check')) { if (!same) { bad++; console.log(`копия устарела: ${to}`); } } else if (!same) { writeFileSync(dst, text(from)); console.log(`обновлено: ${to}`); }
}
if (bad) process.exitCode = 1;

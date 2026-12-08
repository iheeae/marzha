// Формулы правятся только в js/core.js. Этот скрипт раскладывает копии по соседним репам, --check только сверяет.
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(here, 'js/core.js');
const up = join(here, '..');
const copies = [
  [src, 'marzha-data/tools/core.mjs'], [src, 'marzha-exec/tools/core.mjs'],
  [join(up, 'marzha-data/tools/ym.mjs'), 'marzha-exec/tools/ym.mjs'],
  [join(up, 'marzha-data/tests/mock.mjs'), 'marzha-exec/tests/mock.mjs'],
];
let bad = 0;
for (const [from, to] of copies) {
  const dst = join(up, to);
  if (!existsSync(dirname(dst)) || !existsSync(from)) { console.log(`нет соседней репы: ${to}`); continue; }
  const same = existsSync(dst) && readFileSync(dst, 'utf8') === readFileSync(from, 'utf8');
  if (process.argv.includes('--check')) { if (!same) { bad++; console.log(`копия устарела: ${to}`); } } else if (!same) { copyFileSync(from, dst); console.log(`обновлено: ${to}`); }
}
if (bad) process.exitCode = 1;

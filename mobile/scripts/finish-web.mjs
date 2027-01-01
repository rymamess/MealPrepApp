// Après `expo export --platform web` : inscrit dans le service worker la liste des fichiers à garder pour
// l'ouverture hors ligne, et une version qui change dès que l'un d'eux change.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const files = readdirSync(dist, { recursive: true })
  .filter((f) => statSync(path.join(dist, f)).isFile() && !['sw.js', 'metadata.json'].includes(f) && !f.endsWith('.map'))
  .sort();

const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(path.join(dist, f)));

const urls = files.map((f) => '/' + f.split(path.sep).map(encodeURIComponent).join('/'));
const sw = readFileSync(path.join(dist, 'sw.js'), 'utf8')
  .replace('__VERSION__', hash.digest('hex').slice(0, 12))
  .replace('[/* __PRECACHE__ */]', JSON.stringify(urls));
writeFileSync(path.join(dist, 'sw.js'), sw);
console.log(`Service worker : ${urls.length} fichiers gardés hors ligne.`);

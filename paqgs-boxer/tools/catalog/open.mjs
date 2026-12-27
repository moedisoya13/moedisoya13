/* The open-questions catalogue, put together: the page (catalog/open/index.html) with its questions and films.

     node tools/catalog/film.mjs <out>      (the films; about 0.3 s a picture: run several with ids side by side)
     node tools/catalog/open.mjs <out>  ->  <out>/index.html, <out>/data.json (groups, questions, each film's size and panes)
   Published are index.html, data.json and films/*.mp4, *.jpg. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), out = resolve(process.argv[2] ?? '');
if (!process.argv[2]) { console.error('usage: node tools/catalog/open.mjs <out>'); process.exit(2); }
const { groups, questions, films } = JSON.parse(readFileSync(join(HERE, 'catalog/open/open.json'), 'utf8')), F = {}, missing = [];
for (const f of films) { const p = join(out, 'films', f.id); if (['.json', '.mp4', '.jpg'].every((e) => existsSync(p + e))) F[f.id] = JSON.parse(readFileSync(p + '.json', 'utf8')); else missing.push(f.id); }
for (const q of questions) for (const [id] of q.films ?? []) if (!films.some((f) => f.id === id)) missing.push(`${q.id}: ${id}`);
if (missing.length) { console.error('not filmed: ' + missing.join(', ')); process.exit(1); }
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: HERE }).toString().trim();
writeFileSync(join(out, 'data.json'), JSON.stringify({ built: new Date().toISOString().slice(0, 10), commit, groups, questions, films: F }));
copyFileSync(join(HERE, 'catalog/open/index.html'), join(out, 'index.html'));
console.log(`${questions.length} questions, ${Object.keys(F).length} films, commit ${commit} -> ${out}`);

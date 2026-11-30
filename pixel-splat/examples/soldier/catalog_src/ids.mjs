import { pathToFileURL } from 'node:url';
const src = process.argv[2];
const { FOOTWORK } = await import(pathToFileURL(`${src}/ladder.mjs`).href);
const { ENTRIES } = await import(pathToFileURL(`${src}/footwork.mjs`).href);
console.log('ENTRIES', ENTRIES.map(e => e.id).join(' '));
console.log('FOOTWORK', FOOTWORK.filter(e => /inout/.test(e.id)).map(e => `${e.id}(loop ${e.loop})`).join(' '));

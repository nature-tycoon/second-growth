// Build a static review next to a local JSON manifest. Photos stay on Commons.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

const path = process.argv[2];
if (!path) throw Error('Usage: node tools/animal-reference-board.mjs path/to/review.json');
const { title, versions, rows } = JSON.parse(readFileSync(path, 'utf8'));
const dir = dirname(path);
function escape(value) {
  if (typeof value !== 'string' || !value.trim()) throw Error('Missing review field');
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}
function photo({ file, author, license, original }) {
  const name = file.replaceAll(' ', '_');
  const hash = createHash('md5').update(name).digest('hex');
  const id = encodeURIComponent(name);
  const base = hash[0] + '/' + hash.slice(0, 2) + '/' + id;
  const src = 'https://upload.wikimedia.org/wikipedia/commons/' +
    (original ? base : 'thumb/' + base + '/960px-' + id);
  return `<figure><a href="https://commons.wikimedia.org/wiki/File:${id}">
    <img src="${src}" alt="${escape(file)}"><figcaption>${escape(author)} · ${escape(license)} ↗</figcaption></a></figure>`;
}
if (!rows?.length || versions?.length < 2) throw Error('Need references and at least two versions');
const content = rows.map(({ view, note, photos, renders }) => {
  if (!photos.length || renders.length !== versions.length) throw Error('Incomplete view ' + view);
  const models = renders.map((file, i) => {
    if (!/^[\w./ -]+\.(png|jpe?g|webp)$/i.test(file)) throw Error('Expected a local image');
    readFileSync(join(dir, file));
    return `<figure><a href="${file}"><img src="${file}" alt="${escape(view)}">
      <figcaption>${escape(versions[i])}</figcaption></a></figure>`;
  }).join('');
  return `<section><h2>${escape(view)}</h2><p>${escape(note)}</p>
    <div>${photos.map(photo).join('')}${models}</div></section>`;
}).join('');
writeFileSync(join(dir, 'board.html'), `<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title><style>
body{font:16px/1.45 system-ui;background:#f5f3eb;color:#233931;margin:3vw}
h1,h2{font-family:Georgia,serif;font-weight:normal;margin:0}h1{font-size:2.3em}
section{border-top:1px solid #bdbfb4;padding:20px 0}p{margin:6px 0 16px;max-width:85ch}
div{display:grid;grid-auto-columns:minmax(230px,1fr);grid-auto-flow:column;gap:10px;overflow:auto}
figure{margin:0}img{width:100%;height:clamp(165px,18vw,370px);object-fit:contain;background:#e6e6dc;display:block}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}figcaption{padding:6px 0;font-size:14px}
</style><h1>${escape(title)}</h1><p>Open a photograph for its source or a render for the full view. Photographs need internet access.</p>${content}`);

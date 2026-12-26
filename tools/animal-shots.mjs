// Before/after pictures and shading cost of one animal, for reshaping it (.claude/skills/animal-model).
// Takes the same nine views of the close-up model (side, three-quarter, the head three ways, walking,
// golden hour, from behind for the tail and rump, the game's closest zoom) and three of the usual one, from tools/animal-closeup-review.html,
// saved as JPEGs named <key>-<model>-<view>-<tag>.jpg; then, unless --no-bench, times each model filling
// a 1440x900 frame at 2x (?bench=1) three times, beside the comparison species.
//   node tools/animal-shots.mjs <map:key> <outDir> <tag> [compare=map:key,map:key] [--no-bench] [--day=N] [--views=side,rear] [--models=close]
// (--pose=P: every view in review pose P, e.g. crop for a grazer's full dip; --day=N: the look on day N of the game year, 0 = 1 March: antlers through their year, winter coats)
// e.g. node tools/animal-shots.mjs pnw:cougar docs/ideas/x/s6 before pnw:bobcat,amazon:jaguar
// For true "before" pictures, run it in a detached worktree of the base commit (CLOSEUP_ROOT=<checkout>).
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { openBrowser, projectRoot } from './browser-session.mjs';

// --sheet=walk,run,crop,lie draws a compact diagnostic matrix, without a benchmark.
const args = process.argv.slice(2);
const poses = args.find(a => a.startsWith('--sheet='))?.slice(8).split(',');
const bench = !poses && !args.includes('--no-bench');
const poseArg = args.find(a => a.startsWith('--pose='))?.slice(7); // (--pose=crop: every view grazing, head down; the walk view grazes on the move)
const dayArg = args.find(a => a.startsWith('--day='))?.slice(6), extraQ = args.find(a => a.startsWith('--q='))?.slice(4); // (--q=fly=3.15&pitch=-0.4: raw review-page settings, e.g. a bird's fly slot and body pitch)
const viewsArg = args.find(a => a.startsWith('--views='))?.slice(8)?.split(','), modelsArg = args.find(a => a.startsWith('--models='))?.slice(9)?.split(','); // (--views=side,rear,quarter --models=close: only those, for a quick before/after over many species)
const dayQ = (dayArg != null ? `&day=${dayArg}` : '') + (extraQ ? `&${extraQ}` : '');
const [id, out, tag0 = 'now', compare = ''] = args.filter(a => !a.startsWith('--'));
if (!id || !out) { console.log('usage: node tools/animal-shots.mjs <map:key> <outDir> <tag> [compare] [--no-bench]'); process.exit(1); }
const tag = poseArg ? `${poseArg}-${tag0}` : tag0, key = id.split(':')[1], species = [id, ...compare.split(',').filter(Boolean)].join(',');
const SHOTS = poseArg ? [
  ['side', `view=side&framing=fit&pose=${poseArg}`], ['quarter', `view=quarter&framing=fit&pose=${poseArg}`], ['head', `view=quarter&framing=head&pose=${poseArg}`],
  ['headside', `view=side&framing=head&pose=${poseArg}`], ['front', `view=front&framing=fit&pose=${poseArg}`], ['walk', 'view=side&pose=grazewalk&framing=fit'],
  ['game', `view=game&framing=game&pose=${poseArg}`],
] : [
  ['side', 'view=side&framing=fit'], ['quarter', 'view=quarter&framing=fit'], ['head', 'view=quarter&framing=head'],
  ['headside', 'view=side&framing=head'], ['front', 'view=front&framing=head'], ['walk', 'view=side&pose=walk&framing=fit'],
  ['golden', 'view=quarter&framing=fit&light=golden'], ['rear', 'view=rear&framing=fit'], ['game', 'view=game&framing=game'],
];
// A diagnostic sheet uses one page and one set of compiled models per LOD.
// Draw through the actual review controls so poses stay in sync with the viewer.
function poseSheet({ poses, views, count, model }) {
  const articles = [...document.querySelectorAll('article')];
  if (articles.length !== count) throw Error('Missing comparison look');
  const controls = ['pose','view','framing'].map(id => document.getElementById(id));
  const sheet = document.createElement('canvas'), w = 288, h = 216, label = 24;
  sheet.width = w * views.length * count;
  sheet.height = (h + label) * poses.length;
  if (!poses.length || !views.length || sheet.width > 2304 || sheet.height > 1920)
    throw Error('Choose up to eight columns and eight pose rows');
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#18251f';
  ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.font = '13px system-ui';
  ctx.fillStyle = '#fff';
  const headings = articles.map(a => a.querySelector('h2').textContent.split(' · ')[0]);
  for (const [row,pose] of poses.entries()) {
    for (const [col,name] of views.entries()) {
      const [view, framing] = { head:['quarter','head'], headside:['side','head'],
        headfront:['front','head'], game:['game','game'] }[name] || [name,'fit'];
      [pose,view,framing].forEach((value,i) => {
        controls[i].value = value;
        if (!value || controls[i].value !== value) throw Error('Unknown '+controls[i].id+' '+value);
      });
      controls[0].dispatchEvent(new Event('change'));
      for (const [i,article] of articles.entries()) {
        const x = (i * views.length + col) * w, y = row * (h + label);
        ctx.drawImage(article.querySelector('canvas'),x,y+label,w,h);
        ctx.fillText([headings[i],pose,name,model].join(' · '),x+6,y+17,w-12);
      }
    }
  }
  return sheet.toDataURL('image/jpeg',.9);
}

if (poses && (poseArg || modelsArg?.some(m => !['detail','close'].includes(m))))
  throw Error('Use --sheet instead of --pose and choose close or detail');
await mkdir(out, { recursive: true });
const browser = await openBrowser({ label: 'animal-shots', ...(process.env.CLOSEUP_ROOT ? { root: process.env.CLOSEUP_ROOT } : {}), software: false, width: 1600, height: 1200, pixelRatio: 2 });
try {
  if (poses) for (const model of modelsArg || ['close']) {
    const views = viewsArg || ['side','quarter'];
    const options = { poses, views, count:species.split(',').length, model };
    await browser.navigate(`/tools/animal-closeup-review.html?species=${species}&model=${model}${dayQ}`);
    await browser.waitFor('document.body.dataset.ready === "1"', 'Review page did not draw');
    const url = await browser.evaluate('(' + poseSheet + ')(' + JSON.stringify(options) + ')');
    if (!url.startsWith('data:image/jpeg;base64,')) throw Error('Pose sheet failed');
    const file = join(out, `${key}-${model}-sheet-${tag}.jpg`);
    await writeFile(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(options.count * poses.length * views.length, 'views in', file);
  }
  else for (const model of modelsArg?.includes('far') ? ['close', 'detail', 'far'] : ['close', 'detail']) for (const [view, q] of SHOTS) { // (far: only when asked for, --models=far)
    if (model !== 'close' && !['side', 'quarter', 'game'].includes(view)) continue;
    if (viewsArg && !viewsArg.includes(view) || modelsArg && !modelsArg.includes(model)) continue;
    await browser.navigate(`/tools/animal-closeup-review.html?species=${species}&model=${model}&${q}${dayQ}`);
    await browser.waitFor('document.body.dataset.ready === "1"', 'Review page did not draw');
    const [title, url] = await browser.evaluate(`(() => { const a = document.querySelector('article'); return [a.querySelector('h2').textContent, a.querySelector('canvas').toDataURL('image/png')]; })()`);
    const png = join(out, `${key}-${model}-${view}-${tag}.png`), jpg = png.replace(/\.png$/, '.jpg');
    await writeFile(png, Buffer.from(url.split(',')[1], 'base64'));
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '62', png, '--out', jpg], { stdio: 'ignore' }); // (JPEG: small enough to commit)
    await unlink(png);
    if (view === 'side') console.log(model, title);
  }
  if (bench) for (const model of ['close', 'detail']) {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      await browser.navigate(`/tools/animal-closeup-review.html?species=${species}&model=${model}&bench=1${dayQ}`);
      await browser.waitFor('!!document.body.dataset.bench', 'no bench result', 120000);
      runs.push(JSON.parse(await browser.evaluate('document.body.dataset.bench')));
    }
    console.log('bench ms', model, runs.map(r => Object.entries(r).map(([k, v]) => `${k} ${v}`).join(', ')).join(' | '));
  }
  browser.assertHealthy?.();
} finally { await browser.close(); }
console.log('pictures in', out, `(root ${process.env.CLOSEUP_ROOT || projectRoot})`);

// Check the actual published tree: every relative HTML/CSS asset must resolve,
// and the game copy must be byte-for-byte identical to the tested source.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWebsite } from './build-website.mjs';
import { landscapePath, publicWebsitePaths, websiteFacts, websiteOrigin, websiteText } from './website-discovery.mjs';
import { GUIDE_CSP, guidePaths } from './build-field-guide.mjs';
import { fieldGuide } from './field-guide-data.mjs';
import { helpPaths } from './build-help.mjs';
import { changedUrls } from './indexnow.mjs';
import { BIOMES } from '../js/biome.js';

const root = fileURLToPath(new URL('../', import.meta.url));
async function files(directory) {
  return (await Promise.all((await readdir(directory, { withFileTypes: true })).map(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  }))).flat();
}
const homepage = await readFile(join(root, 'website/index.html'), 'utf8');
const review = process.argv.includes('--review');
assert.ok(review || !homepage.includes('data-review="true"'), 'This is an artwork review, not a release. Use --review for local checks. Approve fresh visuals before publishing.');
assert.ok(!/(?:src|poster)="assets\//.test(homepage), 'Do not reuse outdated game artwork in this revision');
const freshFiles = new Set();
for (const name of ['header-provenance.json', 'content-provenance.json']) {
  const provenance = JSON.parse(await readFile(join(root, 'website/review-media', name), 'utf8'));
  if (name === 'header-provenance.json') assert.equal(provenance.map, 'pnw');
  else {
    assert.equal(provenance.captures.length, 14, 'Three creek stages, eight regional views and three details');
    const regions = provenance.captures.filter(capture => capture.file.startsWith('landscape-'));
    assert.equal(regions.length, Object.keys(BIOMES).length, 'One fresh image per landscape');
    // (Sussex's open mosaic only shows after years of play: its still is a played run, tools/weald-rewild-plan.mjs)
    assert.ok(regions.every(capture => capture.moment?.key || capture.kind.startsWith('played ')), 'Regional images must use recorded keystone moments or a played run');
    assert.equal(provenance.sequence.stages.before.fishAccess, 0);
    assert.equal(provenance.sequence.stages.planted.fishAccess, 1);
    assert.equal(provenance.sequence.stages.later.day - provenance.sequence.stages.before.day, 240);
    assert.equal(provenance.sequence.stages.later.planted, provenance.sequence.stages.planted.planted, 'No extra planting during the creek comparison');
  }
  for (const capture of provenance.captures) {
    const bytes = await readFile(join(root, 'website/review-media', capture.file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), capture.sha256, 'Image must match its fresh capture provenance');
    assert.ok(bytes.length < 1_500_000, 'Keep individual website images below 1.5 MB');
    freshFiles.add(capture.file);
  }
}
// Video loops (tools/capture-site-video.mjs): every file hashed, a size cap, both formats and a poster.
const videoProvenance = JSON.parse(await readFile(join(root, 'website/review-media/video/video-provenance.json'), 'utf8'));
for (const id of ['hollis-creek-flyover', 'map-to-forest-floor']) assert.ok(videoProvenance.clips.some(clip => clip.id === id), `Missing the ${id} clip`);
assert.ok(videoProvenance.clips.filter(clip => clip.moment?.key).length >= 2, 'At least two keystone moment clips');
// The hero and the descent fill the screen, so they are filmed bigger and sharper (10 MB); every other clip 5 MB.
const fullScreenClips = new Set(['hollis-creek-flyover', 'hollis-creek-flyover-vertical', 'map-to-forest-floor']);
for (const clip of videoProvenance.clips) {
  const videoCap = fullScreenClips.has(clip.id) ? 10_000_000 : 5_000_000;
  assert.match(clip.sourceRevision, /^[0-9a-f]{40}$/, `${clip.id}: record the game revision it was filmed from`);
  assert.ok(clip.seconds >= 6 && clip.seconds <= 12 && clip.frames === clip.seconds * clip.fps, `${clip.id}: 6–12 s at a fixed frame rate`);
  assert.ok(Math.max(clip.width, clip.height) >= 1600, `${clip.id}: at least 1600 px on the long side`);
  assert.ok(clip.camera?.shots?.length, `${clip.id}: record the camera path`);
  assert.deepEqual(clip.files.map(file => file.file.split('.').pop()).sort(), ['jpg', 'mp4', 'webm'], `${clip.id}: an MP4, a WebM and a poster`);
  for (const file of clip.files) {
    const bytes = await readFile(join(root, 'website/review-media/video', file.file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256, `${file.file} must match its capture provenance`);
    if (file.role === 'video') {
      assert.ok(bytes.length <= videoCap, `${file.file}: keep it at ${videoCap / 1e6} MB or less`);
      assert.ok(file.checked?.duration, `${file.file}: the capture must have played it back`);
    } else assert.ok(bytes.length < 1_500_000, `${file.file}: keep posters below 1.5 MB`);
    freshFiles.add('video/' + file.file);
  }
}
// The first-visit intro film's 1080p (tools/film-intro.mjs) lives beside the loops, its provenance
// in assets/intro/intro-film.json with the game's 720p
{
  const film = JSON.parse(await readFile(join(root, 'assets/intro/intro-film.json'), 'utf8'));
  for (const file of film.outputs.filter(out => out.id === 'site').flatMap(out => out.files).filter(f => !f.game)) { // (game: the game's copy in assets/intro/, held by intro-film-check)
    const bytes = await readFile(join(root, file.file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256, `${file.file} must match the intro film's provenance`);
    assert.ok(bytes.length <= 30_000_000 && file.checked?.duration, `${file.file}: 30 MB or less, played back when filmed`); // (constant quality: docs/ideas/2026-11-21-first-minutes/film-playback.md)
    freshFiles.add(file.file.replace(/^website\/review-media\//, ''));
  }
}
const extras = JSON.parse(await readFile(join(root,'website/review-media/extras.json'),'utf8'));
for (const [file, record] of Object.entries(extras)) {
  assert.ok(record.source && /^[0-9a-f]{40}$/.test(record.revision));
  const bytes = await readFile(join(root,'website/review-media',file));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,file);
  assert.ok(bytes.length < (file.endsWith('.mp4') ? 5_000_000 : 1_500_000),file);
  freshFiles.add(file);
}
// Nothing but recorded captures in review-media: generated art can't slip in beside them.
for (const dir of ['', 'video/']) for (const name of await readdir(join(root, 'website/review-media', dir))) {
  if (/\.(?:jpe?g|png|webp|avif|gif|mp4|webm)$/i.test(name)) assert.ok(freshFiles.has(dir + name), `review-media/${dir}${name}: game captures only, each with recorded provenance`);
}
// Generated art (ChatGPT key art, capsules, cards, logo lockups: docs/key-art-prompts.md) lives in
// website/art/ with a provenance line each, and only ever appears labelled as an illustration.
const artProvenance = JSON.parse(await readFile(join(root, 'website/art/art-provenance.json'), 'utf8'));
const artUses = ['key-art', 'capsule', 'social-card', 'logo', 'wordmark', 'illustration'];
const captureHashes = new Set();
for (const file of freshFiles) captureHashes.add(createHash('sha256').update(await readFile(join(root, 'website/review-media', file))).digest('hex'));
captureHashes.add(createHash('sha256').update(await readFile(join(root, 'website/share.jpg'))).digest('hex'));
const artFiles = new Map();
for (const art of artProvenance.art) {
  assert.match(art.file, /^[a-z0-9-]+\.(?:jpg|png|webp|svg)$/, `art ${art.file}: a plain file name in website/art/`);
  assert.ok(artUses.includes(art.use), `art/${art.file}: use is one of ${artUses.join(', ')}`);
  for (const field of ['tool', 'prompt']) assert.ok(art[field]?.trim(), `art/${art.file}: record the ${field}`);
  assert.match(art.date, /^\d{4}-\d{2}-\d{2}$/, `art/${art.file}: record the date it was made`);
  assert.ok(art.source === null ? ['logo', 'wordmark'].includes(art.use) : freshFiles.has(art.source.replace(/^review-media\//, '')), `art/${art.file}: name the game capture it started from (review-media/…); only a logo or wordmark may have none`);
  const bytes = await readFile(join(root, 'website/art', art.file));
  const hash = createHash('sha256').update(bytes).digest('hex');
  assert.equal(hash, art.sha256, `art/${art.file} must match its provenance`);
  assert.ok(!captureHashes.has(hash), `art/${art.file} is byte-identical to a game capture; keep generated art and captures apart`);
  assert.ok(bytes.length < 1_500_000, `art/${art.file}: keep it below 1.5 MB`);
  artFiles.set(art.file, art);
}
async function checkArtSlots(name, html) {
  const artRef = /(?:src|srcset|href|poster|content|data-[\w-]+)="(?:\.\.\/|\/|https:\/\/secondgrowth\.earth\/)?art\/([^"?#\s]+)/g;
  // Inside a labelled illustration figure, or a logo/wordmark anywhere that isn't a game-capture slot.
  const figures = [...html.matchAll(/<figure\b[^>]*class="[^"]*\billustration\b[^"]*"[^>]*>[\s\S]*?<\/figure>/g)].map(([figure]) => figure);
  for (const figure of figures) {
    assert.match(websiteText(figure.match(/<figcaption>([\s\S]*?)<\/figcaption>/)?.[1] || ''), /^Illustration\b/, `${name}: an illustration figure's caption starts with "Illustration"`);
    assert.ok(!/review-media\//.test(figure), `${name}: an illustration figure holds no game capture`);
  }
  const outside = figures.reduce((rest, figure) => rest.replace(figure, ''), html);
  for (const [, file] of html.matchAll(artRef)) assert.ok(artFiles.has(file), `${name}: art/${file} has no line in website/art/art-provenance.json`);
  for (const [, file] of outside.matchAll(artRef)) assert.ok(['logo', 'wordmark'].includes(artFiles.get(file).use), `${name}: art/${file} is generated art; show it only in a <figure class="illustration"> captioned "Illustration"`);
  for (const tag of outside.match(/<[^>]*\b(?:og:image|twitter:image)\b[^>]*>/g) || []) assert.ok(!/art\//.test(tag), `${name}: share images are game captures`);
}
await checkArtSlots('index.html', homepage);
const mediaAttribute = /(?:src|srcset|data-image|poster|data-(?:wide-|tall-)?(?:mp4|webm))="review-media\/([^"?]+)"/g;
for (const match of homepage.matchAll(mediaAttribute)) assert.ok(freshFiles.has(match[1]), 'Homepage imagery and footage must have recorded fresh provenance');
// The landing page's footage: the hero flyover (wide and upright), the descent, and the keystone reel.
for (const id of ['creek-years', 'hollis-creek-flyover', 'hollis-creek-flyover-vertical', 'map-to-forest-floor']) assert.ok(homepage.includes(`review-media/video/${id}.mp4`) && homepage.includes(`review-media/video/${id}.webm`), `Homepage plays ${id} in both formats`);
assert.ok(homepage.match(/class="moment-clip"/g)?.length >= 2, 'At least two keystone clips on the homepage');
assert.ok(!/<video\b[^>]*\bautoplay\b/.test(homepage), 'site.js starts footage after load and never with reduced motion or Save-Data, so no autoplay attribute');
assert.ok([...homepage.matchAll(/<video\b[^>]*>/g)].every(([tag]) => /\bmuted\b/.test(tag) && /\bplaysinline\b/.test(tag) && /preload="none"/.test(tag)), 'Every homepage video is muted, inline and downloads nothing up front');
// Media captured from a much older game: a warning, not a failure (recapturing is a manual step on a
// Mac with a GPU). The game's date is its release stamp (js/release.js, set at deploy) or the
// checkout's last commit; the media's is the date of the revision it was captured from.
{
  const { RELEASE } = await import('../js/release.js');
  const git = (...args) => { try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  const gameDate = RELEASE.match(/^\d{4}-\d{2}-\d{2}/)?.[0] || git('show', '-s', '--format=%cs', 'HEAD');
  const stale = [];
  for (const [name, path] of [['header stills', 'header-provenance.json'], ['content stills', 'content-provenance.json'], ['video loops', 'video/video-provenance.json']]) {
    const provenance = JSON.parse(await readFile(join(root, 'website/review-media', path), 'utf8'));
    const revisions = [...new Set([provenance.sourceRevision, ...(provenance.clips || []).map(clip => clip.sourceRevision)].filter(Boolean))];
    for (const revision of revisions) {
      // (CI checks out one commit, so an older revision may be missing: then the capture date stands in)
      const capturedDate = git('show', '-s', '--format=%cs', revision) || provenance.capturedAt.slice(0, 10);
      const days = Math.round((Date.parse(gameDate) - Date.parse(capturedDate)) / 864e5);
      const gameCommits = git('rev-list', '--count', `${revision}..HEAD`, '--', 'js', 'vendor', 'index.html', 'styles.css');
      if (days > 30 || Number(gameCommits) > 80) stale.push(`${name} (${path}) were captured from ${revision.slice(0, 7)} on ${capturedDate}, ${days} days${gameCommits ? ` and ${gameCommits} game commits` : ''} before this game (${gameDate})`);
    }
  }
  for (const line of stale) console.warn('WARNING: ' + line + '. Recapture: see docs/website-notes.md.');
}
assert.ok(!/Fresh captures? needed|This sequence is planned|visual-slot/.test(homepage), 'Finished homepage must not contain image placeholders');
const output = await buildWebsite();
const publishedHome = await readFile(join(output, 'index.html'), 'utf8');
const gallery = await readFile(join(output, 'visuals.html'), 'utf8');
await checkArtSlots('visuals.html', gallery);
const privacy = await readFile(join(output, 'privacy/index.html'), 'utf8');
const facts = websiteFacts(homepage);
assert.equal(facts.maps.length, Object.keys(BIOMES).length, 'Every game map is a landscape on the homepage');
assert.ok(facts.questions.length >= 6, 'Keep clear player questions in crawlable HTML');
for (const map of facts.maps) assert.ok(websiteText(gallery).includes(map.copy), `${map.name} must have a readable description without JavaScript`);
for (const [path, page] of [['/', publishedHome], ['/visuals.html', gallery], ['/privacy/', privacy]]) {
  assert.ok(page.includes(`<link rel="canonical" href="${websiteOrigin}${path}">`), 'Each content page needs its own canonical URL');
  assert.ok(/rel="describedby" href="(?:\.\.\/)?llms\.txt"/.test(page), 'Publish a discovery link for the AI guide');
  if (!review) assert.ok(!/data-review="true"|noindex|nofollow|class="review-bar"|Homepage preview|Website review/.test(page), 'Remove all preview notices and indexing restrictions before release');
}
const robots = await readFile(join(output, 'robots.txt'), 'utf8');
assert.match(robots, /^User-agent: \*\s*\nAllow: \/\s*$/m, 'Search and AI bots inherit the public wildcard rule');
assert.ok(!/^Disallow:\s*\S/m.test(robots), 'Do not accidentally block public assets or crawlers');
assert.ok(robots.includes('Sitemap: ' + websiteOrigin + '/sitemap.xml'));
const sitemap = await readFile(join(output, 'sitemap.xml'), 'utf8');
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
const guide = fieldGuide();
// Example visits open protected copies and are distinct from the single game launch.
const launches = html => [...html.matchAll(/<a [^>]*href="(?:\.\.\/)*play\/(?:\?map=[a-z]+)?"/g)].length;
assert.equal(launches(publishedHome),1);
assert.equal(launches(await readFile(join(output,'guide/index.html'),'utf8')),1);
const destinations = facts.maps.map(m => landscapePath(m.map));
for (const map of facts.maps) {
  const path = landscapePath(map.map);
  assert.equal('/' + map.page, path);
  assert.ok(publishedHome.includes(`<a class="map-choice" href="${map.page}"`), 'Direct landscape link');
  const html = await readFile(join(output,path,'index.html'),'utf8');
  assert.ok(html.includes(`rel="canonical" href="${websiteOrigin}${path}"`) && html.includes(`href="../../${map.play}"`));
  assert.equal(launches(html),1,map.name);
  for (const phase of ['start','forest']) {
    const file = map.map + '-' + phase + '.jpg';
    assert.ok(html.includes(file) && extras[file].source.map === map.map);
  }
  assert.deepEqual(extras[map.map+'-start.jpg'].source.frame,extras[map.map+'-forest.jpg'].source.frame);
}
assert.deepEqual(locations, [...publicWebsitePaths, ...guidePaths(guide), ...helpPaths, ...destinations].map(path => websiteOrigin + path));
// lastmod comes from git history; a shallow clone gives none rather than every page dated today.
assert.ok([...sitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].every(([, d]) => /^\d{4}-\d{2}-\d{2}$/.test(d)), 'sitemap lastmod is a plain date');
// IndexNow: one key file, its name is its content, and only new or re-dated pages are sent.
const keyFiles = (await readdir(join(output))).filter(f => /^[0-9a-f]{32}\.txt$/.test(f));
assert.equal(keyFiles.length, 1, 'Exactly one IndexNow key file at the site root');
assert.equal(await readFile(join(output, keyFiles[0]), 'utf8'), keyFiles[0].slice(0, -4), 'The IndexNow key file holds its own name');
const u = (loc, mod) => `<url><loc>${loc}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`;
assert.deepEqual(changedUrls(u('a', '2026-01-01') + u('b', '2026-01-01'), u('a', '2026-01-01') + u('b', '2026-02-01') + u('c')), ['b', 'c']);
assert.equal(changedUrls('', sitemap).length, locations.length, 'With no old sitemap IndexNow sends every page');
// The game's page is the site's /play/: its own title, canonical and share card.
const play = await readFile(join(output, 'play/index.html'), 'utf8');
assert.ok(play.includes(`<link rel="canonical" href="${websiteOrigin}/play/">`) && /<title>Play Second Growth[^<]+<\/title>/.test(play) && play.includes('og:image'), '/play/ has a descriptive title, canonical and share card');
// Field guide: every species has a page and a portrait that matches its capture.
const guideProvenance = JSON.parse(await readFile(join(root, 'website/guide-media/guide-provenance.json'), 'utf8'));
assert.equal(Object.keys(guideProvenance.portraits).length, guide.length, 'One portrait per species, none left over: rerun tools/capture-field-guide.mjs');
for (const entry of guide) {
  const portrait = guideProvenance.portraits[entry.slug];
  assert.ok(portrait, `${entry.name}: no portrait`);
  assert.ok(portrait.card, `${entry.slug}: no card-size portrait: rerun tools/capture-field-guide.mjs`);
  for (const { file, sha256 } of [portrait, portrait.card]) {
    const bytes = await readFile(join(root, 'website/guide-media', file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, `${file} must match its capture`);
    assert.ok(bytes.length < 200_000, `${file}: keep portraits under 200 KB`);
  }
  const html = await readFile(join(output, 'guide', entry.slug, 'index.html'), 'utf8');
  assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="${GUIDE_CSP}">`), `${entry.slug}: the guide's policy`);
  assert.ok(html.includes(`<link rel="canonical" href="${websiteOrigin}/guide/${entry.slug}/">`), `${entry.slug}: its own canonical URL`);
  assert.ok(html.includes(`<h1>${entry.name.replace(/&/g, '&amp;').replace(/'/g, "'")}</h1>`), `${entry.slug}: titled with the species`);
  assert.equal(launches(html),1,entry.slug);
  assert.ok(html.includes(`href="../../play/?map=${entry.maps[0].id}"`));
  for (const map of entry.maps) assert.ok(html.includes(`href="../..${landscapePath(map.id)}"`), `${entry.slug}: explores ${map.id}`);
}
const animals = guide.filter(entry => entry.kind === 'animal').length;
for (const [key, count] of Object.entries({maps: facts.maps.length, animals, plants: guide.length - animals})) {
  assert.ok(publishedHome.includes(`data-count="${key}">${count}<`), `Published homepage counts ${key} from the guide`);
}
assert.ok(publishedHome.includes('<a class="guide-line" href="guide/">'));
assert.ok(!/<script\b(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>/.test(await readFile(join(output, 'guide/index.html'), 'utf8')), 'Guide pages run no inline script');
for (const url of locations) {
  const path = new URL(url).pathname;
  await readFile(join(output, path.endsWith('/') ? path + 'index.html' : path));
}
const llms = await readFile(join(output, 'llms.txt'), 'utf8');
assert.ok(llms.startsWith('# Second Growth\n\n> '), 'Keep the llms.txt proposal format');
const markdown = await readFile(join(output, 'index.md'), 'utf8');
assert.ok(markdown.includes(facts.description) && markdown.includes(facts.modelNote));
for (const map of facts.maps) assert.ok(markdown.includes(map.copy) && markdown.includes(map['moment-description']), 'Markdown landscape facts must follow the homepage');
for (const {question, answer} of facts.questions) assert.ok(markdown.includes(question) && markdown.includes(answer), 'Markdown answers must follow visible player information');
for (const [, url] of (llms + '\n' + markdown).matchAll(/\]\((https:\/\/secondgrowth\.earth\/[^)]*)\)/g)) {
  const path = new URL(url).pathname;
  await readFile(join(output, path.endsWith('/') ? path + 'index.html' : path));
}
const schema = JSON.parse(publishedHome.match(/<script type="application\/ld\+json" id="site-schema">([\s\S]*?)<\/script>/)[1]);
const graph = schema['@graph'];
assert.equal(schema['@context'], 'https://schema.org');
assert.equal(new Set(graph.map(node => node['@id'])).size, graph.length, 'Use stable distinct entity IDs');
const game = graph.find(node => node['@type'].includes('VideoGame'));
assert.equal(game.name, 'Second Growth');
assert.equal(game.description, facts.description);
assert.equal(game.url, websiteOrigin + '/play/');
assert.equal(game.isAccessibleForFree, true);
assert.equal(game.offers.price, '0');
assert.equal(game.featureList.length, Object.keys(BIOMES).length);
assert.ok(!graph.some(node => node.aggregateRating || node.review), 'Never invent reviews or ratings for search markup');
assert.deepEqual(graph.find(node => node['@type'] === 'FAQPage').mainEntity.map(node => ({question: node.name, answer: node.acceptedAnswer.text})), facts.questions, 'Structured answers must match visible answers exactly');
for (const [attribute, property] of [['property', 'og:image'], ['name', 'twitter:image']]) {
  assert.ok(publishedHome.includes(`<meta ${attribute}="${property}" content="${websiteOrigin}/share.jpg">`), `${property} uses the 1200×630 crop of the approved hero`);
}
assert.deepEqual([...homepage.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1].split('?')[0]), ['gtm.js', 'site.js'], 'Homepage may load only Tag Manager and its static image selectors, never the game engine');
assert.ok(!(await readFile(join(output, 'play/index.html'), 'utf8')).includes('googletagmanager'), 'Tag Manager stays off the game');
assert.equal((homepage.match(/href="play\/"/g) || []).length, 1, 'One homepage Play link goes straight to the hosted game');
// Each landscape's "Play" link opens the game's start screen on that map (main.js reads ?map=).
// (BIOMES imported at the top)
for (const map of facts.maps) {
  assert.ok(Object.hasOwn(BIOMES, map.map), `${map.name}: unknown game map ${map.map}`);
  assert.equal(map.play, `play/?map=${map.map}`, `${map.name} needs its own play link`);
}

for (const name of ['index.html', 'visuals.html', 'privacy/index.html', 'site.css', 'guide.css', 'play/index.html', 'guide/index.html', ...destinations.map(path => path.slice(1)+'index.html'), ...guide.map(e => `guide/${e.slug}/index.html`)]) {
  const path = join(output, name), source = await readFile(path, 'utf8');
  const links = [...source.matchAll(/(?:src|srcset|href|data-image|poster|data-(?:wide-|tall-)?(?:mp4|webm))="([^"#]+)"|url\(['"]?([^)'"\s]+)['"]?\)/g)].map(m => m[1] || m[2]);
  for (const link of links) {
    if (/^(?:https?:|data:|mailto:|#)/.test(link)) continue;
    const file = link.split(/[?#]/)[0], target = resolve(dirname(path), decodeURIComponent(file));
    assert.ok(!relative(output, target).startsWith('..'), `Asset escapes website: ${link}`);
    try { await readFile(file.endsWith('/') ? join(target, 'index.html') : target); }
    catch (error) { throw new Error(`${name}: missing asset ${link}`, { cause: error }); }
  }
}
for (const file of await files(join(output, 'play'))) {
  const original = join(root, relative(join(output, 'play'), file));
  assert.deepEqual(await readFile(file), await readFile(original), `Game package changed: ${original}`);
}
const manifest = JSON.parse(await readFile(join(output, 'play/manifest.json'), 'utf8'));
assert.equal(manifest.start_url, './');
assert.equal(manifest.scope, './');
assert.equal((await readFile(join(output, 'CNAME'), 'utf8')).trim(), 'secondgrowth.earth');
assert.ok(!(await readdir(output)).includes('tools'), 'Developer tools must not be published');
for (const name of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'share.jpg']) await readFile(join(output, name));
for (const file of await readdir(join(output, 'art')).catch(() => [])) assert.ok(file === 'art-provenance.json' || artFiles.has(file), `art/${file}: only art with recorded provenance is published (legacy artwork stays in Git)`);
console.log('PASS public indexing, robots, sitemap, llms.txt, Markdown facts, matching structured data, homepage links, fresh imagery, and exact game package');

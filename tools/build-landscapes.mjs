// Stable public names, independent of the shorter game IDs.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { page, esc } from './build-field-guide.mjs';
import { slugify } from './field-guide-data.mjs';

import { landscapePath } from './website-discovery.mjs';

const challenges = {
  pnw: ['Open the salmon run', 'Follow the creek upstream with the fish passage overlay. Remove the culvert, then look for bare banks where young alders could shade the water.'],
  amazon: ['Close a gap in the canopy', 'Start at a surviving patch of trees. Clear pasture grass along the stream and grow a corridor that howlers can travel through.'],
  serengeti: ['Make room for the migration', 'Find the fence across the route. Open a gap and bring back native grasses. Watch how the herd chooses a crossing as the grass greens up.'],
  atlanta: ['Connect two gardens', 'Leave the streets and houses in place. Replace a strip of lawn with milkweed and other native flowers, then look for monarchs between yards.'],
  chinandega: ['Grow a living fence', 'Connect a stretch of pasture to the stream with shade trees. Down at the coast, look for places to bring tidal water back to the mangroves.'],
  reef: ['Give coral a foothold', 'Pick a patch of loose rubble. Stabilize it before placing coral fragments, then check how much algae grows back.'],
  sumatra: ['Bring water back to peat', 'Look for straight drainage channels. Block them to hold water in the peat, then reconnect patches of forest with native trees.'],
  weald: ['Let a pasture grow wild', 'Open the fences and release grazers. Watch where cattle keep the grass short and where thorn scrub shelters young oaks.'],
};

export async function buildLandscapes(output, maps, guide, portraits) {
  for (const m of maps) {
    const id = m.map, path = landscapePath(id), name = esc(m.name);
    const [task, action] = challenges[id];
    const local = guide.filter(e => e.maps.some(place => place.id === id));
    const featured = m.species.split(' · ').map(n => {
      const e = local.find(e => e.slug === slugify(n) || e.slug.startsWith(slugify(n)+'-'));
      if (!e) throw Error('Unknown local species '+id+' '+n);
      return `<a href="../../guide/${e.slug}/"><img src="../../guide-media/${portraits[e.slug].card.file}" loading="lazy" width="240" height="180" alt="">${esc(e.name)}</a>`;
    });
    const top = {
      backdrop: `<div class="g-backdrop"><img src="../../${m.image}" alt="${esc(m.alt)}"></div>`,
      content: `<div class="land-intro wrap"><p class="eyebrow">${esc(m.region)}</p><h1>${name}</h1><p>${esc(m.copy)}</p>
        <a class="button" href="../../${m.play}">Play ${name} ↗</a></div>`
    };
    const body = `<section class="land-study"><p class="eyebrow">Your first challenge</p><h2>${task}</h2><p>${action}</p>
      <div class="land-pair">${['start','forest'].map((phase,i)=>`<figure><img src="../../review-media/${id}-${phase}.jpg" width="1280" height="800" alt="${name} · ${i?'restored habitat study':'starting landscape'}"><figcaption>${i?'One possible restoration':'At the start'}</figcaption></figure>`).join('')}</div>
      <small>Same viewpoint in the game. The restored scene is staged to show what can grow here.</small></section>
      <section class="land-study"><p class="eyebrow">What to watch for</p><h2>${esc(m['moment-title'])}</h2><p>${esc(m['moment-description'])}</p>
      <div class="land-species">${featured.join('')}</div>
      <a class="more-all" href="../../guide/#${id}">Explore all ${local.length} species →</a></section>
      <nav class="land-links" aria-label="Other landscapes">${maps.filter(o=>o!==m).map(o=>`<a href="../..${landscapePath(o.map)}">${esc(o.name)}</a>`).join('')}</nav>`;
    const html = page({title:m.name+' | Second Growth',description:m.copy,path,depth:2,land:id,top,body,image:m.image,
      schema:{'@context':'https://schema.org','@type':'WebPage',name:m.name,description:m.copy,url:'https://secondgrowth.earth'+path}});
    await mkdir(join(output,path),{recursive:true});
    await writeFile(join(output,path,'index.html'),html);
  }
}

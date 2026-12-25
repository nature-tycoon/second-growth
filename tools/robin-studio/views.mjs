// One sheet of review-page pictures in one browser: [MODEL=far|detail|close] node tools/robin-studio/views.mjs map:key OUT.jpg [rest|motion|flight|levels, or several: motion,levels] [WxH per picture]
import { openBrowser } from '../browser-session.mjs'; import { writeFileSync } from 'node:fs';
const [id, out, set = 'rest', size = '640x480'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const fit = (view, more = '', label = view) => [label, `view=${view}&framing=fit&${more}`];
export const SETS = {
  rest: [fit('side'), fit('quarter'), fit('rear'), fit('above'), ['face side', 'view=side&framing=head'], ['face quarter', 'view=quarter&framing=head'], ['face front', 'view=front&framing=head'], ['front', 'view=front&framing=fit'], ['game zoom', 'view=game&framing=game']],
  motion: [fit('side', 'pose=walk&phase=0.785', 'hop, feet back'), fit('side', 'pose=walk&phase=2.356', 'hop, feet ahead'), fit('quarter', 'pose=walk&phase=0.785', 'hop'), fit('side', 'pose=graze', 'dipping'), fit('side', 'pose=crop', 'pecking'), fit('quarter', 'pose=crop', 'pecking')],
  flight: [fit('above', 'pose=fly&phase=0', 'gliding, above'), fit('side', 'pose=fly&phase=0', 'gliding, side'), fit('below', 'pose=fly&phase=0', 'from below'), fit('quarter', 'pose=fly&phase=0.785', 'wingbeat'), fit('quarter', 'pose=fly&phase=2.356', 'wingbeat'), fit('rear', 'pose=fly&phase=0', 'behind'),
    fit('side', 'fly=3.05', 'bounding, wings shut'), fit('side', 'fly=0.5', 'opening'), fit('side', 'fly=1.8', 'legs down to land'), fit('quarter', 'fly=1.8&pitch=0.5', 'landing, braking'), fit('side', 'fly=0.15', 'just off'), fit('quarter', 'fly=5.8', 'wings up, standing')],
  wingbeat: [0, 0.785, 1.571, 2.356].flatMap(p => ['quarter', 'rear', 'below'].map(v => fit(v, `fly=1&phase=${p}`, `${v}, beat ${p}`))),
  heads: [['face side', 'view=side&framing=head'], ['face quarter', 'view=quarter&framing=head'], ['face front', 'view=front&framing=head']],
  beats: ['side', 'rear', 'quarter'].flatMap(v => ['1.571', '4.712', '0'].map(p => fit(v, `fly=1&phase=${p}`, `${v}, beat ${p}`))), // (the wings right up and right down: phase 1.5*PI/rig.flap is the bottom of the downbeat)
  bat: [['up', 0.604], ['coming down', 1.208], ['down', 1.812], ['going up', 2.417]].flatMap(([t, p]) => ['side', 'rear', 'quarter'].map(v => [`${v}, wings ${t}`, `view=${v}&framing=fit&pose=fly&phase=${p}`])).concat(['above', 'below', 'front'].map(v => fit(v, "pose=fly&phase=1.1", v))), // (the bat's whole beat, for flap 2.6)
  legs: ['1.42', '2'].flatMap(f => ['side', 'below', 'quarter'].map(v => fit(v, `fly=${f}`, `${v}, legs ${f}`))), // (feet swung forward: does the shank stay on the thigh?)
  faces: ['close', 'detail', 'far'].flatMap(m => ['side', 'quarter', 'front'].map(v => [`${m}, ${v}`, `view=${v}&framing=head&model=${m}`])), // (the face at all three distances, in one browser)
  walk: [0, 1.047, 2.094, 3.142, 4.189, 5.236].map(p => fit('side', `pose=walk&phase=${p}`, `walking, step ${p}`)), // (one whole step cycle of a bird that walks)
  belly: ['side', 'rear', 'below', 'quarter'].map(v => fit(v, 'fly=1&phase=0', `tucked legs, ${v}`)), // (how the thighs fold away)
  cling: [['thin trunk', 3, 1], ['thin trunk', 3, 0], ['thick trunk', 8, 1]].flatMap(([t, R, b]) => ['side', 'quarter', 'rear'].map(v => fit(v, `cling=${R}&blow=${b}`, `${t}, ${b ? 'striking' : 'looking'}, ${v}`))), // (rig.cling)
  hover: [['forward stroke', 0], ['front', Math.PI / 4], ['back stroke', Math.PI / 2], ['back', 3 * Math.PI / 4]].flatMap(([t, p]) => ['side', 'quarter', 'above'].map(v => fit(v, `fly=1&hover=1&phase=${p}`, `${v}, ${t}`))), // (rig.hover, for rig.flap 2)
  strokes: [['up', Math.PI / 4], ['down', 3 * Math.PI / 4]].flatMap(([t, p]) => ['far', 'detail', 'close'].flatMap(m => ['side', 'rear', 'quarter'].map(v => fit(v, `model=${m}&fly=1&phase=${p}`, `${m} ${v}, wings ${t}`)))), // (the full stroke at each level, for rig.flap 2)
  quick: [fit('side'), fit('quarter'), fit('rear'), fit('quarter', 'fly=1&phase=0'), fit('rear', 'fly=1&phase=0'), fit('below', 'fly=1&phase=0'), fit('quarter', 'fly=1&phase=1.571'), fit('rear', 'fly=1&phase=1.571'), fit('side', 'fly=3.05'), fit('above', 'fly=1&phase=0'), fit('quarter', 'fly=3.05'), fit('quarter', 'pose=crop')], // the views that go wrong most, in one look
  levels: ['', 'model=close&'].flatMap(m => [fit('side', m, (m ? 'close' : 'usual') + ' side'), fit('quarter', m, 'quarter'), ['face', 'view=quarter&framing=head&' + m]]),
};
const b = await openBrowser({ label: 'bird-views', software: false, width: 1600, height: 1200, pixelRatio: 2 }), pics = [];
try {
  for (const [name, label, q] of set.split(',').flatMap(n => SETS[n].map(v => [n, ...v]))) {
    await b.navigate(`/tools/animal-closeup-review.html?species=${id}&${['levels', 'faces', 'strokes'].includes(name) ? '' : `model=${process.env.MODEL || 'close'}&`}${q}`);
    await b.waitFor('document.body.dataset.ready === "1"', 'review page did not draw');
    pics.push([label, await b.evaluate(`document.querySelector('article canvas').toDataURL('image/jpeg',.92)`)]);
  }
  const url = await b.evaluate(`(async (pics, w, h) => { const c = document.createElement('canvas'), n = 3; c.width = w * n; c.height = h * Math.ceil(pics.length / n); const x = c.getContext('2d'); x.font = '500 18px system-ui';
    for (const [i, [label, src]] of pics.entries()) { const im = new Image(); im.src = src; await im.decode(); x.drawImage(im, i % n * w, (i / n | 0) * h, w, h); x.fillStyle = '#1c2a22'; x.fillText(label, i % n * w + 12, (i / n | 0) * h + 26); } return c.toDataURL('image/jpeg', .9); })(${JSON.stringify(pics)}, ${w}, ${h})`);
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log(out, 'errors', b.errors.length, b.errors.slice(0, 3).join(' | ').slice(0, 900));
} finally { await b.close(); }

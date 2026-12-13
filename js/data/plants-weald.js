// Low Weald plant species (the Sussex map).
// Months: 0=Mar 1=Apr 2=May 3=Jun 4=Jul 5=Aug 6=Sep 7=Oct 8=Nov 9=Dec 10=Jan 11=Feb
// moist / light are preferred ranges on a 0..1 scale. soil = minimum soil health.
// grow = maturity gained per day in ideal conditions. spread = daily seeding chance once mature.
// The Weald clay is heavy and badly drained: waterlogged all winter, baked hard in summer. The
// rewilding story is what grows back on it once the plough stops and free-roaming animals are let in: thorny
// scrub (blackthorn, hawthorn, dog rose, bramble) first, sallow on the bare, rooted ground, and young
// oaks coming up inside the thorns where the grazers can't reach them (Vera's wood-pasture; decision 0033).

/** @param {import('./contracts.js').DefinePlant} def
 * @param {function(import('./contracts.js').SeedMix):void} mix
 * @param {function(string):import('./contracts.js').PlantDefinition} get */
export default function buildWealdPlants(def, mix, get) {
  // ---------- Groundcover ----------
  // The dairy and arable years left fields of sown ryegrass: native, but a fertilised one-species
  // sward that feeds nothing else. Like a lawn it counts as farmland, not grassland.
  // (weedy: it doesn't make the field grassland; exotic: a sown, fertilised cultivar, not habitat; life 6: without fertiliser the sown plants thin out
  // and the native grasses seed into the gaps)
  def({ key: 'ryegrass', name: 'Perennial ryegrass ley', sci: 'Lolium perenne', layer: 0, weedy: true, exotic: true,
    moist: [0.15, 0.85], light: [0.5, 1], grow: 0.03, spread: 0.008, radius: 1, life: 6, compete: 0.45, graze: 1, cost: 1,
    look: { type: 'grass', leaf: '#6fae46', dry: '#b9b46e' },
    desc: 'The sown, fertilised dairy sward: bright green, one species, and almost nothing lives in it. Without the fertiliser it slowly gives way to native grasses and wildflowers; grazing and trampling help them in.' });
  def({ key: 'bent', name: 'Common bent', sci: 'Agrostis capillaris', layer: 0, moist: [0.1, 0.75], light: [0.45, 1],
    grow: 0.022, spread: 0.028, radius: 2, life: 10, graze: 0.8, cost: 3,
    look: { type: 'grass', leaf: '#8aa864', dry: '#c8b47a' },
    desc: 'A fine native grass of unimproved pasture. Purple-brown seed heads haze the fields in July.' });
  def({ key: 'yorkshirefog', name: 'Yorkshire fog', sci: 'Holcus lanatus', layer: 0, moist: [0.3, 0.9], light: [0.4, 1],
    grow: 0.026, spread: 0.03, radius: 2, life: 6, graze: 0.6, cost: 2,
    look: { type: 'tallgrass', leaf: '#9aac7a', dry: '#c8b0a0' },
    desc: 'A soft, grey-green tussock grass with pinkish flower heads. The first native grass back into worn-out fields on wet clay, and the tussocks shelter voles.' });
  def({ key: 'buttercup', name: 'Meadow buttercup', sci: 'Ranunculus acris', layer: 0, moist: [0.35, 0.9], light: [0.5, 1],
    grow: 0.022, spread: 0.026, radius: 2, life: 6, graze: 0.1, cost: 3,
    look: { type: 'forb', leaf: '#5f8f48', flower: '#f6d21e', bloom: [2, 3] },
    desc: 'Turns damp pasture yellow in May. Grazers leave it alone, so it does well wherever they feed.' });
  def({ key: 'knapweed', name: 'Common knapweed', sci: 'Centaurea nigra', layer: 0, moist: [0.1, 0.75], light: [0.55, 1],
    grow: 0.02, spread: 0.022, radius: 2, life: 10, graze: 0.3, cost: 4,
    look: { type: 'forb', leaf: '#5f7f4a', flower: '#a84a9a', bloom: [3, 4, 5] },
    desc: 'Purple thistle-like flowers all summer, one of the best nectar plants for butterflies and bumblebees.' });
  def({ key: 'trefoil', name: "Bird's-foot trefoil", sci: 'Lotus corniculatus', layer: 0, moist: [0.0, 0.7], light: [0.6, 1], nfix: true,
    grow: 0.02, spread: 0.022, radius: 2, life: 8, graze: 0.5, cost: 4,
    look: { type: 'forb', leaf: '#5c8a40', flower: '#f2b81e', bloom: [2, 3, 4] },
    desc: '"Eggs and bacon": yellow flowers tipped red. Fixes nitrogen and feeds common blue butterfly caterpillars.' });
  def({ key: 'oxeye', name: 'Oxeye daisy', sci: 'Leucanthemum vulgare', layer: 0, moist: [0.05, 0.7], light: [0.6, 1],
    grow: 0.024, spread: 0.028, radius: 2, life: 5, graze: 0.3, cost: 3,
    look: { type: 'forb', leaf: '#6a9050', flower: '#f6f4ea', bloom: [2, 3] },
    desc: 'Big white daisies that are among the first wildflowers back into old arable fields.' });
  // (an annual: short life, seeds hard each July)
  def({ key: 'rattle', name: 'Yellow rattle', sci: 'Rhinanthus minor', layer: 0, moist: [0.1, 0.8], light: [0.55, 1],
    grow: 0.03, spread: 0.03, radius: 2, life: 2, graze: 0.4, cost: 3,
    weakensGrass: 0.5, // (a hemiparasite on grass roots: grass beside it grows and seeds at about half strength, sim/hay.js)
    look: { type: 'forb', leaf: '#7a9448', flower: '#f0d040', bloom: [2, 3] },
    desc: 'The meadow-maker. Its roots tap into the grasses around it and weaken them, so wildflowers get room in a sward that would otherwise smother them. The ripe seeds rattle in their pods in July, which told farmers it was time to cut hay.' });
  def({ key: 'fleabane', name: 'Common fleabane', sci: 'Pulicaria dysenterica', layer: 0, moist: [0.5, 0.95], light: [0.5, 1],
    grow: 0.022, spread: 0.024, radius: 2, life: 8, graze: 0.1, cost: 3,
    look: { type: 'forb', leaf: '#7a9a62', flower: '#f0c020', bloom: [4, 5] },
    desc: 'A late-summer yellow daisy of wet clay grassland, buzzing with hoverflies. Grazers avoid it.' });
  // (weedy: native, but a sign of bare, disturbed or nitrogen-rich ground, not grassland)
  def({ key: 'thistle', name: 'Creeping thistle', sci: 'Cirsium arvense', layer: 0, weedy: true, clonal: true, moist: [0.15, 0.85], light: [0.55, 1],
    grow: 0.03, spread: 0.035, radius: 3, life: 6, graze: 0.05, cost: 2,
    look: { type: 'tallforb', leaf: '#5a7e48', flower: '#b878c0', bloom: [3, 4, 5], plume: true },
    desc: 'Floods old arable land in the first years. Farmers hate it; butterflies love it: in 2009 millions of painted ladies laid their eggs on the thistles of a Sussex rewilding. It fades as grassland and scrub close over.' });
  def({ key: 'ragwort', name: 'Common ragwort', sci: 'Jacobaea vulgaris', layer: 0, weedy: true, moist: [0.05, 0.7], light: [0.6, 1],
    grow: 0.028, spread: 0.03, radius: 3, life: 3, graze: 0, cost: 2,
    look: { type: 'tallforb', leaf: '#4e7a3e', flower: '#f4c818', bloom: [4, 5, 6] },
    desc: 'Poisonous to grazers, which leave it alone, and food for the black-and-orange cinnabar moth caterpillar. Booms on bare ground and dies back as the sward thickens.' });
  def({ key: 'rush', name: 'Soft rush', sci: 'Juncus effusus', layer: 0, moist: [0.65, 1], light: [0.4, 1], wetOK: true,
    grow: 0.02, spread: 0.022, radius: 2, life: 15, graze: 0.1, cost: 3,
    look: { type: 'sedge', leaf: '#4e7a36' },
    desc: 'Dark tufts of rush wherever the clay holds water. Snipe and frogs hide in it.' });
  def({ key: 'meadowsweet', name: 'Meadowsweet', sci: 'Filipendula ulmaria', layer: 0, moist: [0.6, 1], light: [0.35, 1], wetOK: true,
    grow: 0.02, spread: 0.022, radius: 2, life: 15, graze: 0.3, cost: 4,
    look: { type: 'tallforb', leaf: '#4f8040', flower: '#f6f0d8', bloom: [3, 4], plume: true },
    desc: 'Frothy cream flowers that scent the riverbanks in high summer.' });
  def({ key: 'iris', name: 'Yellow flag iris', sci: 'Iris pseudacorus', layer: 0, moist: [0.8, 1], light: [0.45, 1], wetOK: true, aquatic: true,
    grow: 0.018, spread: 0.022, radius: 2, life: 25, graze: 0.05, cost: 5,
    look: { type: 'cattail', leaf: '#5a8a3e', head: '#e8c020', flowerHead: 'petals' },
    desc: 'Big yellow flowers at the water\'s edge in June. Its roots clean the water.' });
  def({ key: 'reed', name: 'Common reed', sci: 'Phragmites australis', layer: 0, moist: [0.85, 1], light: [0.5, 1], aquatic: true, clonal: true,
    grow: 0.026, spread: 0.03, radius: 3, life: 30, graze: 0.3, cost: 4,
    look: { type: 'tule', leaf: '#6a8a48' },
    desc: 'Reed beds round the ponds, where reed warblers sling their nests and water rails creep.' });
  def({ key: 'bluebell', name: 'Bluebell', sci: 'Hyacinthoides non-scripta', layer: 0, moist: [0.3, 0.8], light: [0.0, 0.6], soil: 0.35,
    grow: 0.01, spread: 0.008, radius: 2, life: 60, compete: 0.5, graze: 0.2, cost: 8,
    dormant: [4, 5, 6, 7], // (flowers and leafs before the canopy closes, then rests underground)
    look: { type: 'forb', leaf: '#3e7a3a', flower: '#5a5ad8', bloom: [1, 2] },
    desc: 'Blue carpets under the old woods in May. Bluebells spread so slowly that a sheet of them marks ancient woodland, centuries old.' });
  def({ key: 'bracken', name: 'Bracken', sci: 'Pteridium aquilinum', layer: 0, clonal: true, moist: [0.1, 0.75], light: [0.2, 1],
    grow: 0.025, spread: 0.014, radius: 3, life: 40, compete: 0.6, graze: 0, cost: 3,
    look: { type: 'fern', leaf: '#5a8a3a' },
    desc: 'A tall fern that spreads through woodland edges. Grazers leave it, but pigs dig out its roots in winter.' });
  def({ key: 'balsam', name: 'Himalayan balsam', sci: 'Impatiens glandulifera', layer: 0, native: false, invasive: true, moist: [0.55, 1], light: [0.3, 1], wetOK: true,
    grow: 0.04, spread: 0.04, radius: 4, life: 1, compete: 0.75, graze: 0.4, cost: 0,
    look: { type: 'tallforb', leaf: '#5a8a42', flower: '#e070b0', bloom: [4, 5, 6] },
    desc: 'INVASIVE. Pink flowers taller than a person, and seed pods that explode metres downstream. It smothers riverbanks then dies in winter, leaving the banks bare to wash away. Pull it before it seeds; grazers help.' });

  // ---------- Shrubs ----------
  // The thorny ones are the nurseries: grazers can't reach a young oak growing up inside them.
  def({ key: 'blackthorn', name: 'Blackthorn', sci: 'Prunus spinosa', layer: 1, clonal: true, moist: [0.15, 0.85], light: [0.4, 1],
    grow: 0.011, spread: 0.016, radius: 3, life: 40, browse: 0.3, cost: 8,
    look: { type: 'shrub', leaf: '#3a6232', flower: '#f6f4ee', bloom: [0], crownBloom: true, berry: '#3a3a68', fruit: [6, 7, 8], fall: '#8a6a3a', deciduous: true, scale: 0.85 }, // (a low, dark, dense thicket)
    desc: 'White blossom on black twigs in March, then sloes in autumn. It suckers outwards in a thorny front a metre or two a year, and the turtle doves and nightingales nest inside it.' });
  def({ key: 'hawthorn', name: 'Hawthorn', sci: 'Crataegus monogyna', layer: 1, moist: [0.1, 0.85], light: [0.4, 1],
    grow: 0.009, spread: 0.014, radius: 4, life: 150, browse: 0.4, cost: 9,
    look: { type: 'shrub', leaf: '#4e7e3a', flower: '#f6f0e8', bloom: [2], crownBloom: true, berry: '#b8201e', fruit: [6, 7, 8, 9], fall: '#a8603a', deciduous: true, scale: 1.25 }, // (grows into a small tree, bigger than the blackthorn round it)
    desc: 'May blossom, then red haws that thrushes and redwings strip all winter. Thrushes spread the seeds into open grassland, and each bush becomes a fortress for a young oak.' });
  def({ key: 'dogrose', name: 'Dog rose', sci: 'Rosa canina', layer: 1, clonal: true, moist: [0.1, 0.8], light: [0.45, 1],
    grow: 0.01, spread: 0.014, radius: 3, life: 25, browse: 0.35, cost: 8,
    look: { type: 'shrub', leaf: '#5a8a48', flower: '#f4b8c8', bloom: [2, 3], berry: '#d8301e', fruit: [6, 7, 8, 9, 10], fall: '#b0603a', deciduous: true, small: true },
    desc: 'Pale pink roses scrambling through the thorn scrub, and scarlet hips into winter.' });
  def({ key: 'bramble', name: 'Bramble', sci: 'Rubus fruticosus', layer: 1, clonal: true, moist: [0.1, 0.9], light: [0.3, 1],
    grow: 0.016, spread: 0.016, radius: 2, life: 30, browse: 0.5, cost: 6,
    look: { type: 'bramble', leaf: '#3e6a30', flower: '#f4e8ec', bloom: [3, 4], berry: '#1e1424', fruit: [5, 6] },
    desc: 'Native blackberry. Ponies and longhorns browse it, but it arches out over the grass faster than they eat it, and nightingales sing from deep inside.' });
  def({ key: 'sallow', name: 'Goat willow (sallow)', sci: 'Salix caprea', layer: 1, moist: [0.35, 1], light: [0.55, 1], wetOK: true,
    grow: 0.014, spread: 0.02, radius: 6, life: 40, browse: 0.8, beaverFood: true, cost: 9,
    look: { type: 'willow', leaf: '#7a9a62', flower: '#f0d860', bloom: [0], fall: '#c8b848', deciduous: true },
    desc: 'Pussy willow. Its fluffy seed blows in and comes up on bare ground: soil the pigs have rooted, or the old plough furrows. Purple emperor caterpillars eat nothing else, and the sallow of a Sussex rewilding made it the best purple emperor site in Britain.' });
  def({ key: 'hazel', name: 'Hazel', sci: 'Corylus avellana', layer: 1, moist: [0.2, 0.8], light: [0.15, 1], soil: 0.2,
    grow: 0.009, spread: 0.01, radius: 3, life: 80, browse: 0.6, cost: 10,
    look: { type: 'shrub', leaf: '#5a8a44', flower: '#e8d870', bloom: [11, 0], fall: '#d8b840', deciduous: true, airy: true, habit: 'vase' }, // (many upright stems from one stool)
    desc: 'Yellow catkins in February and nuts in autumn. The old coppice of the Weald woods, and home to the hazel dormouse.' });
  def({ key: 'guelder', name: 'Guelder rose', sci: 'Viburnum opulus', layer: 1, moist: [0.55, 1], light: [0.3, 1], wetOK: true,
    grow: 0.009, spread: 0.012, radius: 3, life: 40, browse: 0.4, cost: 10,
    look: { type: 'shrub', leaf: '#5a8a44', flower: '#f6f4ea', bloom: [2, 3], berry: '#e0201e', fruit: [6, 7, 8], fall: '#b8302a', deciduous: true, flowerHead: 'umbel' }, // (flat lacecap heads)
    desc: 'Lacy white flowers and glassy red berries along streams and wet woods.' });
  def({ key: 'elder', name: 'Elder', sci: 'Sambucus nigra', layer: 1, moist: [0.25, 0.85], light: [0.25, 1],
    grow: 0.013, spread: 0.014, radius: 4, life: 30, browse: 0.2, cost: 8,
    look: { type: 'shrub', leaf: '#628e4a', flower: '#f4f0d8', bloom: [2, 3], berry: '#2a1a2a', fruit: [5, 6], fall: '#8a8a48', deciduous: true, habit: 'vase', flowerHead: 'umbel', scale: 1.15 }, // (arching stems, flat plates of flowers, hanging berry clusters)
    desc: 'Flat plates of creamy flowers, then black berries. Thrives on the rich, disturbed ground round badger setts and rooting pigs.' });
  def({ key: 'dogwood', name: 'Common dogwood', sci: 'Cornus sanguinea', layer: 1, clonal: true, moist: [0.2, 0.9], light: [0.3, 1],
    grow: 0.01, spread: 0.012, radius: 3, life: 30, browse: 0.5, cost: 9,
    look: { type: 'dogwood', leaf: '#5a8a44', flower: '#f2eedc', bloom: [3], berry: '#1e1e2a', fruit: [6, 7], fall: '#a8303a', deciduous: true, stem: '#9a2a2a' },
    desc: 'Red winter stems and black berries. It suckers into thickets along woodland edges.' });
  def({ key: 'holly', name: 'Holly', sci: 'Ilex aquifolium', layer: 1, moist: [0.2, 0.8], light: [0.0, 0.85], soil: 0.25,
    grow: 0.005, spread: 0.008, radius: 3, life: 200, browse: 0.3, cost: 12,
    look: { type: 'holly', leaf: '#244a2a', berry: '#c8181e', fruit: [8, 9, 10] },
    desc: 'Evergreen and prickly in the shade of the old oaks. Winter cover for roosting birds and berries for thrushes.' });

  // ---------- Trees ----------
  // barkStrip: how much grey squirrels go for its bark in May-July, 0..1 (sim/bark-stripping.js); oak and
  // the smooth-barked field maple and hornbeam most (beech, the worst hit in English woods, isn't on this clay)
  def({ key: 'oak', barkStrip: 1, leafOut: 6, name: 'Pedunculate oak', sci: 'Quercus robur', layer: 2, cached: true, masting: true, heightM: 28, moist: [0.2, 0.85], light: [0.55, 1],
    grow: 0.0028, spread: 0.006, radius: 4, life: 600, mast: 1, cost: 26,
    look: { type: 'oak', leaf: '#4e7a38', fall: '#a8782e', deciduous: true, bark: '#5e564a' },
    desc: 'The tree of the Weald. Oaks feed more kinds of insect than any other British tree, and the old ones live 600 years or more. Jays bury the acorns; the seedlings only survive the grazers where thorns protect them, and once they are big enough, they shade out the thorns.' });
  def({ key: 'ash', barkStrip: 0.3, leafOut: 8, name: 'Ash', sci: 'Fraxinus excelsior', layer: 2, heightM: 28, moist: [0.35, 0.9], light: [0.4, 1], soil: 0.2,
    grow: 0.004, spread: 0.012, radius: 5, life: 200, browse: 0.5, cost: 20,
    look: { type: 'ash', leaf: '#66964e', fall: '#c8c060', deciduous: true, bark: '#8a8880', habit: 'vase' }, // (limbs swept up into a high, open dome)
    desc: 'A tall, airy tree with winged seeds. Ash dieback, a fungus from Asia, is killing most of Britain\'s ash; a few resistant trees survive.' });
  def({ key: 'fieldmaple', barkStrip: 0.8, name: 'Field maple', sci: 'Acer campestre', layer: 2, heightM: 15, moist: [0.15, 0.8], light: [0.3, 1],
    grow: 0.0038, spread: 0.009, radius: 4, life: 250, browse: 0.6, cost: 18,
    look: { type: 'balanites', leaf: '#5a8a40', fall: '#e8c030', deciduous: true, bark: '#6a5e4e' }, // (small, round and low-branched)
    desc: 'A small, round-crowned hedgerow tree that turns butter-yellow in autumn.' });
  def({ key: 'hornbeam', barkStrip: 0.7, name: 'Hornbeam', sci: 'Carpinus betulus', layer: 2, heightM: 22, moist: [0.3, 0.85], light: [0.1, 1], soil: 0.2,
    grow: 0.0034, spread: 0.008, radius: 4, life: 300, browse: 0.5, cost: 20,
    look: { type: 'mahogany', leaf: '#4a7a3a', fall: '#c89a3a', deciduous: true, bark: '#8a8c88', scale: 0.95 }, // (a dense, tall oval crown on a smooth grey trunk)
    desc: 'Grey fluted trunks in the old Wealden woods. Coppiced for centuries for firewood and charcoal.' });
  def({ key: 'crab', name: 'Crab apple', sci: 'Malus sylvestris', layer: 2, heightM: 9, moist: [0.2, 0.8], light: [0.45, 1],
    grow: 0.0036, spread: 0.008, radius: 3, life: 100, browse: 0.7, cost: 16,
    look: { type: 'understory', leaf: '#5a8a44', flower: '#f6d8e0', bloom: [1, 2], crownBloom: true, bloomTint: 0.6, berry: '#c8c040', fruit: [6, 7], fall: '#b8983a', deciduous: true, bark: '#5a4e44' },
    desc: 'Wild apple, pink-white in spring. Badgers, foxes, deer and the pigs all come for the windfalls.' });
  def({ key: 'service', barkStrip: 0.4, name: 'Wild service tree', sci: 'Sorbus torminalis', layer: 2, heightM: 20, moist: [0.3, 0.8], light: [0.25, 1], soil: 0.3,
    grow: 0.003, spread: 0.006, radius: 4, life: 250, browse: 0.7, cost: 24,
    look: { type: 'maple', leaf: '#40703a', flower: '#f6f2e6', bloom: [2], fall: '#c8402a', deciduous: true, bark: '#6a5a4a' }, // (a broad dome of dark, glossy leaves)
    desc: 'A rare tree of the Weald clay and a sign of ancient woodland. Its brown "chequer" berries were once sold in Sussex markets.' });
  def({ key: 'birch', barkStrip: 0.3, name: 'Silver birch', sci: 'Betula pendula', layer: 2, heightM: 22, moist: [0.15, 0.8], light: [0.6, 1],
    grow: 0.0058, spread: 0.014, radius: 7, life: 80, browse: 0.4, beaverFood: true, cost: 14,
    look: { type: 'cottonwood', leaf: '#84ac58', fall: '#e8c83c', deciduous: true, bark: '#ece8e0', habit: 'spire', scale: 0.93 }, // (narrow and light, on a white stem)
    desc: 'A pioneer with white bark. Its tiny winged seeds blow into open ground, and it lives fast and dies young.' });
  def({ key: 'alder', name: 'Alder', sci: 'Alnus glutinosa', layer: 2, heightM: 22, moist: [0.55, 1], light: [0.45, 1], nfix: true, wetOK: true,
    grow: 0.005, spread: 0.012, radius: 5, life: 100, browse: 0.3, beaverFood: true, cost: 16,
    look: { type: 'alder', leaf: '#3a6836', fall: '#6a7a40', deciduous: true, bark: '#5a5650', habit: 'spire' }, // (a dark cone of a crown)
    desc: 'Lines the river with dark leaves and fixes nitrogen in its roots. Otters hold up in the roots along the bank.' });
  def({ key: 'crackwillow', name: 'Crack willow', sci: 'Salix × fragilis', layer: 2, heightM: 20, moist: [0.65, 1], light: [0.55, 1], wetOK: true,
    grow: 0.0065, spread: 0.01, radius: 5, life: 60, browse: 0.8, beaverFood: true, cost: 14,
    look: { type: 'sausage', leaf: '#8aa872', fall: '#d0c050', deciduous: true, bark: '#7a7266', habit: 'vase' }, // (a broad, untidy crown off a short, thick trunk)
    desc: 'Big, leaning willows along the Adur. Branches snap off in floods, wash downstream and root where they land, and the beavers coppice it.' });

  // ---------- Seed mixes ----------
  for (const m of [
    { key: 'mix_meadow', name: 'Weald meadow seed', layer: 0, cost: 3, density: 0.75,
      species: ['bent', 'yorkshirefog', 'buttercup', 'knapweed', 'trefoil', 'oxeye', 'rattle'],
      desc: 'Native grass and wildflower seed harvested from old Sussex meadows, with yellow rattle to hold the grasses back. Sow it straight into the old ryegrass ley: it is harrowed in. Rewilding lets most fields come back on their own, but a sowing speeds up the worst ones.' },
    { key: 'mix_wet', name: 'Wet meadow & pond edge', layer: 0, cost: 4, density: 0.75,
      species: ['rush', 'meadowsweet', 'fleabane', 'iris', 'reed'],
      desc: 'For the waterlogged clay, the pond margins and the river\'s floodplain.' },
    { key: 'mix_woodland', name: 'Woodland floor', layer: 0, cost: 8, density: 0.5,
      species: ['bluebell', 'bracken'],
      desc: 'Bluebells for shade under grown trees. Slow: give them decades.' },
    { key: 'mix_thorn', name: 'Thorn scrub', layer: 1, cost: 8, density: 0.45,
      species: ['blackthorn', 'hawthorn', 'dogrose', 'bramble'],
      desc: 'The thorny pioneers. Grazers browse round the edges but can\'t get in, so young trees come up safely inside.' },
    { key: 'mix_hedge', name: 'Hedgerow', layer: 1, cost: 9, density: 0.5, fenceLine: true,
      species: ['hawthorn', 'blackthorn', 'hazel', 'dogrose', 'elder', 'dogwood'],
      desc: 'Laid along a field boundary: a thick hedge that birds nest in and animals travel along.' },
    { key: 'mix_streamside', name: 'Streamside shrubs', layer: 1, cost: 9, density: 0.45,
      species: ['sallow', 'guelder', 'dogwood', 'elder'],
      desc: 'Sallow, guelder rose and dogwood for wet ground and stream banks.' },
    { key: 'mix_oakwood', name: 'Weald oak wood', layer: 2, cost: 24, density: 0.25,
      species: ['oak', 'oak', 'hornbeam', 'fieldmaple', 'service', 'crab'],
      desc: 'Oak with hornbeam, field maple, wild service and crab apple: the trees of the Wealden woods.' },
    { key: 'mix_wettree', name: 'Riverside trees', layer: 2, cost: 16, density: 0.28,
      species: ['alder', 'crackwillow', 'ash', 'birch'],
      desc: 'Alder and willow for the river and the wet hollows.' },
  ]) mix(m);

  // behaviour flags the simulation reads (fire, floods, seed dispersal, nectar)
  for (const k of ['sallow', 'crackwillow', 'alder', 'birch']) get(k).gravelOK = true;      // colonise bare ground and gravel bars
  for (const k of ['hawthorn', 'blackthorn', 'dogrose', 'bramble', 'elder', 'holly', 'guelder', 'crab', 'dogwood']) get(k).birdSpread = true; // thrushes carry the seeds out into the grass
  for (const k of ['blackthorn', 'hawthorn', 'dogrose', 'bramble', 'sallow', 'hazel', 'guelder', 'elder', 'dogwood', 'holly'])
    get(k).resprout = true;                                                              // grow back from the roots after browsing or fire
  Object.entries({ oak: 0.85, hornbeam: 0.4, ash: 0.4, fieldmaple: 0.4, service: 0.4, crab: 0.3, alder: 0.3, crackwillow: 0.3, birch: 0.2 })
    .forEach(([k, v]) => { get(k).fireSurvival = v; });
  for (const [k, months, amount] of [['blackthorn', [0], 0.5], ['sallow', [0], 0.6], ['hawthorn', [2], 0.5], ['bramble', [3, 4], 0.6],
    ['knapweed', [3, 4, 5], 0.6], ['rattle', [2, 3], 0.3], ['thistle', [4, 5], 0.5], ['fleabane', [4, 5], 0.4], ['crab', [1, 2], 0.4]]) get(k).nectar = { months, amount };
  // How much deer, cattle and ponies seek out each young tree (browse, 0..1) and which grow back after
  // it (decision 0033). Oak seedlings are browsed hard in open grass; ash, maple and sallow too.
  Object.entries({ oak: 0.7, ash: 0.6, fieldmaple: 0.6, hornbeam: 0.5, service: 0.7, crab: 0.6, birch: 0.4, alder: 0.3, crackwillow: 0.8 })
    .forEach(([k, v]) => { get(k).browse = v; });
  for (const k of ['oak', 'ash', 'fieldmaple', 'hornbeam', 'alder', 'crackwillow', 'birch', 'service']) get(k).resprout = true; // broadleaves coppice back from a browsed stem
  for (const k of ['blackthorn', 'hawthorn', 'dogrose', 'bramble', 'holly']) get(k).thorny = true; // the thorny nurseries
  for (const k of ['oak', 'sallow', 'blackthorn', 'hawthorn', 'birch']) get(k).caterpillars = true; // the insect food songbirds raise their young on
  get('sallow').host = 'emperor';
}

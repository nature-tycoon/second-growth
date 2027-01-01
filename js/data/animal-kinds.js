// Traits: what an animal does, asked by name wherever behaviour or drawing differs, instead of
// asking which species it is (AGENTS.md: ask a trait, never a species name). Each drawn body kind
// (sprite.kind) has defaults here; a species overrides any of them with a field of the same name
// on its definition (js/data/animals-*.js), so a new species needs data only, and a fix written
// for one animal reaches every animal with the trait.
//
//   idleEat       'graze': standing idle, it lowers its head to graze now and then (actors.js), and
//                 turns its back to water with its head up rather than seem to drink backwards
//                 (steering.js); 'nibble': drawn nibbling the same way, off reef and not in flight,
//                 with no meal of its own in the simulation (eating-pose.js, decision 0043)
//   floats        on open water it floats or paddles at the surface (actors.js); a bird afloat is
//                 drawn with its legs tucked under it, paddling (actors-fly.js dabblePose)
//   dabbles       a dabbling duck: afloat, it tips up now and then, head and front under and tail
//                 up, for a few seconds (drawing only: eating-pose.js dabbleTip, actors-fly.js)
//   alwaysFlying  drawn on the wing even when the simulation has it at rest: bats, and mantas
//                 "flying" through the water (actors.js)
//   flitsLow      flies low over the flowers rather than up over the trees (actors.js)
//   sitsInCrowns  false: a landed bird stays on the ground or water, not up in a tree's crown,
//                 unless it is at its nest (actors.js)
//   crownHeight   how far up a tree's height a climber sits in the crown (actors.js; default 0.62)
//   hops          a bird that hops as it walks on the ground (actors.js)
//   climb         how a tree climber gets about the crowns (canopy-motion.js, animal-model.js):
//                 'walk' on all fours along the branches, 'clamber' four-handed and slow,
//                 'hang' upside down beneath them; an ape's long arms (sprite.ape) make it 'swing'
//   firmSkin      scales, shells, skin or fins: a firmer edge to the light than fur or feathers
//                 (animal-model.js)
//   groundFeed    a bird that feeds on the ground (bird-behavior.js)
//   hoverFeeds    seeks nectar on the wing and hovers with its bill at a bloom
//   perches       false: a bird that never picks a tree to perch in (bird-behavior.js)
//   nestHole      a bird that nests in a cavity: a tree hole or a nest box (bird-behavior.js)
//   nestType      the nest it builds in spring (sim/bird-nests.js, drawn by render3d/bird-nests.js):
//                 'cup' in a tree fork or shrub, 'platform' of sticks high in a tall tree, 'hole' in
//                 a snag, big trunk or nest box (any nestHole bird), 'ground' a scrape or bowl (near
//                 water for waterfowl and waders), 'bank' a burrow in a creek bank; false for none
//   leadsBrood    a bird whose downy young leave the nest within a day of hatching and follow
//                 her to water in a line, then swim close behind her (ducks; sim/bird-nests.js)
//   colonial      a bird that nests in a colony: several stick platforms in one tall stand near
//                 water, the same stand year after year (herons, egrets, storks; sim/bird-nests.js)
//   snagNest      a platform nester that also builds on a big snag's top (Sussex white storks on dead
//                 oaks; sim/bird-nests.js)
//   flocks        a sociable bird, gathering with its own kind (bird-behavior.js)
//   bathes        false: a bird that doesn't bathe in puddles and pools (bird-behavior.js)
//   trunkFeed     a bird that forages on tree trunks, clinging upright, pecking and drumming
//                 (bird-behavior.js, decision 0030)
//   restless      a small bird that never keeps still for long (bird-behavior.js)
//   fearsHunters  a small bird that takes any bird-eater about (scaresSmallBirds) for a threat,
//                 even one outside the map's food web (bird-behavior.js)
//   scaresSmallBirds  small birds take it for a threat (bird-behavior.js)
//   eatsFruit     a bird that flies to fruiting crowns in season for short meals there, and how it
//                 eats: 'toss' plucks a fruit and tosses it back to swallow (toucans, hornbills),
//                 'chew' bites at it with its head low (parrots), 'peck' pecks berries off
//                 (bird-behavior.js; drawn by eating-pose.js fruitHead)
//   fishes        how a bird fishes, a style in js/data/animal-fishing.js: 'dive' plunges from height
//                 into the sea (boobies, gannets), 'dip' snatches from the surface on the wing
//                 (noddies, terns) (fishing.js)
//   restShare     a primate: the share of the daylight hours it spends resting, sitting in a crown
//                 (or on the ground for a ground monkey), most of it through the midday heat, and
//                 asleep at night (primate-behavior.js primateRest, decision 0049)
//   dawnRoar      a howler: sitting on a branch at sunrise it throws its head back and roars, and
//                 with the howler recording whenever it plays (drawing only: render3d/howler-roar.js)
//   crossesGround  a climber that comes down and walks over open ground to the next tree when its
//                 canopy is only a lone tree or a few: primates, tree squirrels (canopy-links.js groundCrossing)
//   crownLeap     a small climber that leaps the gap between two crowns up to this many metres across
//                 (tree squirrels about 3; a flying squirrel glides far further) and climbs down and
//                 runs over the ground for a wider one (canopy-links.js crossingLimits, crossGap);
//                 drawn in an arc, legs stretched and tail streaming (canopy-motion.js, actors-climb.js leapPose)
//   berryMeal     a hunter that also eats berries when they are ripe (pine martens in autumn): a fruit
//                 meal takes this many days off its hunger, not all of it (animal-foraging.js)
//   midHunter     hunts on the mid-size hunters' day, as foxes and bobcats do (animal-activity.js)
//   walksToWater  a tree climber that comes down the trunk and walks to water to drink, before it
//                 hunts when its thirst has built up further than its hunger (pine martens; squirrels
//                 and monkeys get theirs from food and dew: climbers.js climberDrink, decision 0068)
//   raidsNests    a hunter that takes eggs and chicks from birds' tree and hole nests in spring: the
//                 share of its decisions, a few days after a meal with a nest in reach, that go after one (sim/nest-raids.js)
//   groundForage  a tree climber's chance, at a decision, of coming down to forage and cache on the
//                 ground under the trees (tree squirrels 0.2; sim/climbers.js through behavior.climb)
//   hovers        a hunting flier that stops wheeling over its prey and hangs on beating wings,
//                 turned to it, for a moment before it drops: buzzards (animal-life.js circle phase;
//                 drawn beating hard, body raised: actors-fly.js flightPose)
//   billFisher    a river bird that hangs over the water on beating wings, goes in bill first with a splash,
//                 and carries its fish crosswise in its bill (actors-fly.js, actors-common.js drawCatch)
//   jinks         a runner that escapes by cutting hard to one side as its hunter closes in, so the
//                 faster hunter overshoots: hares, gazelles, impala, deer (animal-life.js, decision 0026)
//   freezes      small prey that lives by cover: with a hunter in view but not yet close it freezes,
//                 crouched, where it sits in thick cover, or slips off to the nearest thicket from the
//                 open; when the hunter closes or rushes it dashes for the thickest cover (animal-life.js
//                 watch and fleeUpdate; drawn crouched by actors-ground.js headPose; decision 0006)
//   swallowsWhole  it swallows its catch whole, head first, and leaves no carcass: snakes
//                 (animal-life.js swallow; the bulge drawn by actors-common.js gulpBulge)
//   flightStyle   how a bird flies between places (drawing only: actors-fly.js flightPose): 'soar'
//                 broad wings, wide banks, a few beats then a glide on still wings (raptors,
//                 vultures, owls, hornbills); 'bound' small birds: a burst of beats, then wings
//                 folded in a shallow dip (songbirds, woodpeckers, toucans); 'swoop' swallows and
//                 swifts: steep banks as they weave; 'steady' straight, steady beats and only gentle
//                 banks (ducks, herons, cranes, boobies, parrots, hummingbirds; the default)
//   flightBout    how long it stays on the wing per flight (bird-flight.js, decision 0060): 'perch'
//                 (the default) mostly short hops between perches, now and then a long flight across
//                 the map; 'still' sits and waits and flies only short hops (owls, perch hunters); 'soar' circles on the air and drifts across the map (def.soar implies it);
//                 'waterfowl' flies fast and far between waters, circling before it comes down;
//                 'aerial' feeds or travels on the wing in long sweeping loops (seabirds); 'wade'
//                 flies between shallows (a wader's default)
//   caches        a scatter-hoarder: it carries seeds off and buries them, and the ones it forgets
//                 come up. The number is how far it typically carries one, in tiles (about 8 m):
//                 squirrels tens of metres, jays hundreds (sim/acorns.js: oaks, `cached` plants)
//   eatsMast      how much of its autumn and winter food is acorns (0-1): after a mast autumn the
//                 woods carry more of it and it raises more young, after the lean year fewer
//                 (sim/acorns.js mastFeed; squirrels, chipmunks, jays, deer, wood ducks, woodpigeons).
//                 Managed domestic herds never follow it
//   wades         a bird that stands and feeds in the shallows, legs in the water, stepping
//                 about and striking at its feet: herons, cranes, dippers (animal-terrain.js
//                 shallowsFor, wildlife-water.js wade; drawn legs-deep: animal-model.js wadeDepth)
//   talons        a bird that takes prey in its feet (raptors, owls): with no `carries` list of its own,
//                 it carries off prey up to 0.6 of its weight to a perch and eats heavier prey where it
//                 fell, mantled over it (bird-behavior.js carryCatch, liftable)
//   gulps         a talon bird that swallows light prey whole (owls): up to a quarter of its weight, a
//                 few tosses of the head and a gulp, no plucking (bird-behavior.js gulps; eating-pose.js gulpHead)
//
//   rests         how a grazer takes its rest bouts (sim/lying-rest.js, decision 0066): 'cud' lies down
//                 to chew the cud (ruminants), 'stand' dozes on three legs and lies only briefly
//                 (horses, zebras), 'flat' lies flat on its side (pigs). Drawn by lie-pose.js
//   kneelsToGraze grazing on the spot it goes down on its front knees, its hind legs straight (the
//                 warthog; drawing only: actors-ground.js liePose's fore fold, held while it crops)
// Traits set on a species only (no kind default):
//   wallow        { size, rut }: it wears a wallow in damp ground, `size` how big a dish (1 for an
//                 elk), `rut` only in the rut (the bulls' wallows) (wallows.js, decision 0034)
//   leaps         a canopy walker that leaps the gap between crowns in an arc (canopy-motion.js; tree
//                 squirrels by kind, the leaping monkeys by species)
//   varies        { size, coat, rack }: grown animals differ a little, `size` how far either way (0.05 is 95% to
//                 105%), `coat` lighter or darker, warmer or greyer. Drawing only, from the animal's id; coat
//                 needs a model on the elk's shader (render3d/animals/individual.js, decision 0092); `rack` each male's
//                 antlers a little larger, wider, more swept or uneven (the sculpted elk's: rack-shape.js)
//   ranges        a hunter whose range runs over the neighbouring land too: while none live here,
//                 one crosses the farm now and then, hunts a few days and moves on (wildlife-population.js)
//   travels       a hunter whose home range is bigger than the farm: it keeps no core but goes from one
//                 lying-up place to the next over all its ground, and back to a big kill until it is
//                 eaten (sim/hunter-rounds.js, decision 0013). For a species with no rivals here
//   stalker       a hunter that lives by the long stalk: it notices prey as it walks, goes low, freezes when
//                 the prey looks up, and makes one short rush or gives up (animal-life.js PATIENT, decision
//                 0026). The number scales its distances: 1 for a cougar on deer, less for a smaller cat
//   mouser        listens and springs once on mousePrey (small rodents), runs other prey down openly
//   tumbles       soaring or gliding, now and then it rolls right over and comes up level (a raven;
//                 drawing only: actors-fly.js flightPose)
//   carrionSoar   hungry with no carcass in sight, it goes up and searches from the soar (bird-behavior.js)
//   cleans        keeps a cleaning station: picks parasites off reef fish that come to it (animal-foraging.js)
//   surfaceFish   a fish of the open water near the surface, the kind seabirds come up with (fishing.js)
//   seagrassBite  how much seagrass one meal crops (animal-foraging.js; default 0.01)
//   bottomDweller a river fish that lies on the bed of its pool, not up near the surface (actors.js)
//   fastWater     a wader of fast creeks only (dippers): it wades and lands only in creek water,
//                 never a pond or marsh, and flies low along the creek from rock to rock, never
//                 over land (animal-terrain.js shallowsFor, wildlife-water.js alongCreek)
//   bobs          standing, it bobs its whole body down and up on its legs every second or so
//                 (dippers; drawing only: actors-fly.js birdHeight)
//   breathesAir   a river fish that breathes air: left in a puddle too small for it, it wriggles over a
//                 tile or two of wet ground (never dry land) to bigger water, mostly at night and in
//                 the rain; a stranded fish without it dies as its pool dries (fish-wriggle.js)
//   fishDepth     how much water a river fish keeps to, in height levels (waterline.js fishDepth;
//                 default FISH_DEPTH): at least its drawn body's height, so it never shows its back
//   neckDip       false: a grazer that doesn't lower its neck to the grass (an elephant takes it with its
//                 trunk); it keeps the old nod (render3d/animals/neck-dip.js)
//   drinkPose     how a hunter lowers its muzzle to the water to drink, drawing only (actors-ground.js
//                 headPose, decision 0043): 'crouch' all four legs folded and the head down (cats), 'bend'
//                 the forelegs bent and the front end lowered (dogs, bears); it gets a neck dip used only then
//   turnNeck     how far its neck comes round to lead a turn (render3d/animals/turn-bend.js; default 1): half for one
//                with hardly any neck, 0 for one that turns in one piece
//   turnSpine    how far its trunk bows into a turn: 0 in a shell (default 1)
//   earMood       how far its ears move by mood, laid back, pricked or flat (render3d/animals/ear-mood.js;
//                 default 1, every pinna ear): small round ears move less, a horse's long ones more
//   loner         lives alone: its young leave a full patch for empty ground (wildlife-shared.js
//                 livesAlone); unset, any walker that arrives by ones and twos with no herd or dam
//   tailSlap      the animals (keys) it warns the others of by slapping the water with its tail, then diving
//                 (js/sim/tail-slap.js, decision 0083). Needs the pose in animals/tail-slap-pose.js
//   mobs          the hawks and owls (keys) it gathers with others to call and dive at until they leave
//                 (js/sim/mobbing.js, decision 0089); mobsOnWing: it also trails one in the air
//   backRub       a grown one now and then stands up with its back to a thick tree and scratches, most in
//                 May-July (sim/tree-rub.js); it needs the standing pose (render3d/animals/bear-rub.js)
//   shakesWater   out of the water after a swim or a deep wade it stops and shakes itself dry: the height of its belly,
//                 in body lengths (sim/water-shake.js); it needs a fit in render3d/animals/water-shake.js
//   bankSlide     now and then it slides down a bank on its belly into the water, and others near it may join in
//                 (sim/otter-slide.js, decision 0087); it needs the pose (render3d/animals/otter-slide.js)
//   antlerThrash  in the rut a male in hard antler now and then thrashes a sapling or tall shrub
//                 (sim/antler-thrash.js); it needs the pose (render3d/animals/antler-thrash.js)
//   basks         on a sunny day it climbs onto a log in or beside the water and lies there, slipping off when something
//                 big comes close (sim/turtle-bask.js, decision 0088); it needs the pose (render3d/animals/bask-pose.js)
//   stripsBark    daily odds, in May-July, that it strips the bark off a young broadleaf near it (plants
//                 with `barkStrip`, about 10-40 years old, never in a wire guard): the grey squirrel in
//                 England, not at home in America (sim/bark-stripping.js, decision 0067)
//   antlerYear    [cast, clean, spread]: an antlered male's year, in days of the game year (0 = 1 March,
//                 ten a month): he casts on `cast`, regrows in velvet and is clean and hard on `clean`,
//                 each animal up to `spread` days later (young ones later still). Drawing, and whether
//                 he spars (data/antler-year.js). Must leave every rack hard through the rut.

const cud = { rests: 'cud' }, graze = { idleEat: 'graze' }, nibble = { idleEat: 'nibble' }, firm = { firmSkin: true };
const smallBird = { restless: true, fearsHunters: true };

export const KIND_TRAITS = {
  deer: { ...graze, ...cud, jinks: true, antlerYear: [5, 51, 6], eatsMast: 0.2 }, // (cast early March, clean by late August: elk and most temperate deer)
  rabbit: { ...graze, jinks: true, freezes: true }, rodent: { ...graze, mousePrey: true, earMood: 0.5 }, peccary: { ...graze, rests: 'flat' }, agouti: graze,
  gazelle: { ...graze, ...cud, jinks: true }, impala: { ...graze, ...cud, jinks: true }, antelope: { ...graze, ...cud }, buffalo: { ...graze, ...cud }, warthog: { ...graze, rests: 'flat', kneelsToGraze: true }, // (antelope: topi, hartebeest)
  capybara: { ...graze, floats: true }, tapir: { ...graze, floats: true },
  zebra: { ...graze, floats: true, rests: 'stand', earMood: 1.4 }, wildebeest: { ...graze, ...cud, floats: true }, // (the migrating herds swim the river)
  rhino: { ...graze, ...firm }, elephant: { ...graze, ...firm, neckDip: false }, hippo: { ...graze, ...firm, floats: true, turnNeck: 0.5 },
  turtle: { ...nibble, ...firm, floats: true, turnSpine: 0 }, beaver: { ...nibble, floats: true }, ostrich: nibble,
  otter: { floats: true }, frog: { ...firm, floats: true, turnNeck: 0 }, newt: { ...firm, floats: true },
  caiman: { ...firm, floats: true }, snake: { ...firm, floats: true, scaresSmallBirds: true, swallowsWhole: true },
  monitor: { ...firm, scaresSmallBirds: true },
  feline: { drinkPose: 'crouch' }, canine: { drinkPose: 'bend' }, hyena: { drinkPose: 'bend' }, bear: { drinkPose: 'bend', earMood: 0.4 }, // (cats crouch to lap; dogs and bears bend at the elbows, front end down)
  fish: firm, butterflyfish: firm, idol: firm, shark: firm, dolphin: firm, dugong: firm,
  seacucumber: firm, urchin: firm, beetle: { ...firm, turnNeck: 0 }, pangolin: firm, armadillo: { ...firm, turnSpine: 0 }, person: firm,
  ray: { ...firm, alwaysFlying: true }, bat: { alwaysFlying: true },
  butterfly: { flitsLow: true }, bee: { ...firm, flitsLow: true },
  marten: { crownLeap: 4, leaps: true, crossesGround: true, groundForage: 0.3, berryMeal: 3, midHunter: true, walksToWater: true, raidsNests: 0.6 }, // (a pine marten leaps 2-4 m crown to crown and hunts on the ground as much as in the trees)
  squirrel: { caches: 4, eatsMast: 0.6, crownLeap: 3, leaps: true, crossesGround: true, groundForage: 0.2 }, // (red and grey squirrels leap 1-3 m between crowns: crownLeap; the flying squirrel glides its 45)
  monkey: { climb: 'walk', crownHeight: 0.9, restShare: 0.4, crossesGround: true }, orangutan: { climb: 'clamber', crownHeight: 0.9, restShare: 0.25, crossesGround: true }, sloth: { climb: 'hang' },
  songbird: { ...smallBird, groundFeed: true, flocks: true, hops: true, flightStyle: 'bound', nestType: 'cup' },
  hummer: { ...smallBird, hoverFeeds: true, bathes: false, nestType: 'cup' },
  woodpecker: { ...smallBird, nestHole: true, trunkFeed: true, flightStyle: 'bound' },
  duck: { ...nibble, floats: true, dabbles: true, perches: false, sitsInCrowns: false, flocks: true, flightBout: 'waterfowl', nestType: 'ground', leadsBrood: true },
  booby: { floats: true, perches: false, flocks: true, fishes: 'dive', flightBout: 'aerial', nestType: 'ground' },
  heron: { perches: false, sitsInCrowns: false, wades: true, nestType: 'platform', colonial: true }, crane: { perches: false, sitsInCrowns: false, groundFeed: true, wades: true, nestType: 'ground' },
  secretary: { groundFeed: true, flightStyle: 'soar', flightBout: 'still', nestType: 'platform' }, hornbill: { ...nibble, nestHole: true, eatsFruit: 'toss', flightStyle: 'soar' },
  macaw: { nestHole: true, flocks: true, eatsFruit: 'chew' }, toucan: { nestHole: true, eatsFruit: 'toss', flightStyle: 'bound' },
  owl: { nestHole: true, scaresSmallBirds: true, talons: true, gulps: true, flightStyle: 'soar', flightBout: 'still' }, raptor: { scaresSmallBirds: true, talons: true, flightStyle: 'soar', nestType: 'platform' },
  vulture: { flightStyle: 'soar', flightBout: 'soar', nestType: 'platform' },
};

// The species' own value, else its kind's default (undefined when neither sets it).
export const trait = (def, name) => def[name] ?? KIND_TRAITS[def.sprite?.kind]?.[name];

// flightBout's values (contracts.js checks them; js/sim/bird-flight.js acts on them).
export const FLIGHT_BOUTS = ['perch', 'still', 'soar', 'waterfowl', 'aerial', 'wade'];
// nestType's values (contracts.js checks them; js/sim/bird-nests.js acts on them).
export const NEST_TYPES = ['cup', 'platform', 'hole', 'ground', 'bank'];

export const climbStyle = def => def.sprite?.ape ? 'swing' : trait(def, 'climb');

// The fields above a species may set (contracts.js checks them).
export const TRAIT_BOOLEANS = 'mobsOnWing antlerThrash backRub bankSlide basks hoverFeeds loner floats dabbles alwaysFlying flitsLow sitsInCrowns hops firmSkin groundFeed perches nestHole flocks bathes trunkFeed restless fearsHunters scaresSmallBirds leaps ranges carrionSoar cleans jinks hovers billFisher freezes kneelsToGraze surfaceFish bottomDweller breathesAir wades fastWater bobs crossesGround tumbles talons gulps leadsBrood colonial snagNest dawnRoar walksToWater travels mouser mousePrey';

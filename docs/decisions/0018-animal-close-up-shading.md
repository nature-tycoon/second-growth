# 0018 Animals look better up close

## Rules

- A model's vertex-normal **length** carries baked shading (occlusion 0.3–1 plus 2 × shine). Anything that reads a model's normals must normalize them. `simplifyAnimal` keeps the average length.
- `bakeSurface` (`render3d/animals/animal-surface.js`) runs last in `buildSpecies`. Don't add a vertex attribute for shading (canopy climbers already use every attribute some GPUs allow) and don't darken vertex colours (breaks exact palette checks).
- Eyes: the shared `eyes()` helper tags them; a builder that draws its own eyes passes `Model.add(..., { gloss: 2 })`. Eyes must sit on the head's outer surface (`node tools/animal-eyes-check.mjs`).
- Sculpted models' eyes take no live sun highlight or sky glint (Cole, 2026-12-21: the shine read as glare); the white dot painted in the coat stays. The shader drops their gloss 2 (`animal-material.js`, by the sculpt's motion flag), so keep tagging the eyes for the eyes check, and give a new sculpt `bakedEyes: true`.
- Markings are per pixel: write the painter as `pixelCoat(kind, ...)` (`model-core.js`), add a GLSL function with the same signature to `COAT_GLSL` and name it in `COAT_FN` (`animal-material.js`). Avoid GLSL reserved words (`patch`). Wrapping a `pixelCoat` in another function loses the tag and draws unmarked. Only marked models carry `aCoat`.
- Close-up model: `buildSpecies(def, { close: true })` (1.6× finer segments), drawn above `CLOSE_PIXELS` (64 CSS px, `animal-lod.js`) and built in idle time (`Fauna.closeUp`); a kind's distant model is too (`Fauna.distant`: the usual model stands in until it's built; in node it's built on the spot). Field-guide portraits share a look's game model when it's built (`sharePortraitModels`, same geometry, no second build). Poses, contact and picking come from the usual model. A check that counts drawn animals must add `close.count` and `far.count`.
- Body shape lives in `quadruped()` (`loftBody` `tuck`/`keel`, smooth thigh legs, `headLoft`, `roundHead: true` to opt out, `muscles: false`) and `bird()` in `birds.js`; fix shared faults there, not per species.
- Ears: every mammal ear is `pinna`/`pinnaAt` (`model-core.js`); never build ears from tapered limbs or solid ovals (elephants and primates excepted). Sink the base well inside the head, measured from its own radii, and lean the ear out with the skull, or the root floats.
- Swimming: a wave swimmer's tail turns with the body wave's slope (`animatePart`); its phase runs by distance swum (`SWIM_STRIDE`). Check `node tools/fish-swim-check.mjs`. A snake's length is `sprite.length`.
- Sprawlers (`mo.sprawl`: caiman, monitor; 2026-11-27) stride by turning each leg about the hip's upright, the foot lifted only on the forward stroke, so feet stay on the ground in stance; the usual swing about the side axis raised a caiman's forefoot nearly to its hip and sank it on the back stroke. Swimming, they lay the legs back along the flanks (`sprawlSwim` in actors-ground.js, a positive fly slot). They never pounce (the sprawl branch has no leap pose). Turtles and newts still use the usual swing.
- Walkers stand along the ground's slope (2026-11-22): `slopePose` (actors-ground.js, after `stumblePose`) pitches a ground walker to the ground a third of a body length ahead and behind along its drawn heading, eased, at most 0.5 rad; not swimming or slithering. Drawn level, the uphill hooves sank into hillsides (21–180 per 1000 walker frames by map; now at most 1.2). On ground dipping under its middle (the foot of a bank) the body is lifted onto its hooves, at most a tenth of its height (2026-11-24: an elephant idle below a bank, 23 per 1000). Motion sweep: `sunk`.
- Sky rim (2026-11-26, aesthetics s5): on the side turned from the sun, edges facing the eye and the sky catch the hemisphere light's sky colour (`FAUNA_LIGHT`, one shared uniform `skyRim`, set per frame from `SKY_RIM` in scene.js: full at play zoom, fading as the view closes in, 0.35 at eye level). It reads `geometryNormal` (normalized by three), never the raw normal. Needs a hemisphere light; no new program.
- For rebuilds use the [wildlife workflow](../wildlife-workflow.md) and 0069. The procedural builder notes below describe the existing game. Use its assets for comparisons only.
- The [cougar studio](../../tools/cougar-studio/README.md) holds the approved style reference. The PNW cougar uses its packed mesh and clip palette. Leave the procedural feline available for other cats. Keep `motion.faceMarks` for review tools only.
- The black-tailed deer (2026-11-26, aesthetics s7) was fitted the same way behind `slender: true` on its sprite (the deer builder also draws the elk, sambar and white-tailed deer, unchanged): `deerFace` markings, `deerEye`. New `quadruped()` options, all defaulting to the old look: `earFwd` (ear root along the skull), `noseSize`, `headSeg` (head rings only), `eyeFar` (a plain eye on the usual model, the painted one on the close-up), `flatBack` (a level back), `thighZ` (a narrower thigh top), `thighUp` (the thigh's top raised toward the tail), `thighTaper` (the thigh narrowing into the rump, no shelf); ear shape `deer` (pinched root); `earTurn` now also turns pointed ears. `col()` returns a shared cached colour: clone it before `lerp`.
- The other deer (2026-11-27, flight-cats s6) are on the black-tailed deer's fitted build (`slender`) with per-species sprite fields that default to its values (it stays byte-identical): white-tailed deer, Roosevelt elk, sambar; the mouse-deer (agouti builder, `mousedeer`) was refitted to chevrotain photos with a new `quadruped()` option `hindX`. A field like `depth` that moves the body's outline must move what sits on it (thigh tops, tail), or they show as knobs.
- Face marks and ridges laid on the head (2026-11-27, cougar face): `surfaceStrip(m, [m.headGeo], from, pts, o)` (`model-core.js`) casts from inside the head onto its built surface and lays a strip there whose edges take the surface's own colour and normal, fading out at both ends, so a brow ridge (`lift`), tear mark or mouth line (`strength` toward `color`) reads as fur, never as a piece stuck on; `surfacePatch` does the same for a round swelling (whisker pads). Use it instead of ellipsoids or tubes over the face. `m.headGeo` is the painted head loft. New `quadruped()` options, all defaulting to the old look: `browAt` (where the loft's brow ridge stands), `bridge` (how gently the forehead runs into the muzzle), `pads` (whisker pads swelling the muzzle's lower front; fades to nothing at the tip, which closes to a point), `earWidth` (round ears' width), `cleft`, `muzzleTaper`, `muzzleBlend`; body `haunchBulk`, `arch`, `shoulderTaper`, paws `pawH`, `pawW`, `toes: 4`.
- Crouch (stalking, frozen): `foldLeg` (`animal-material.js`) folds each leg at the knee, halfway down from the hip, the upper leg less than the shin so elbows and knees stay apart and the paws plant wider (Cole: not "almost touching"); the paw turns back level about the ankle, the knee bends over a broad band, and the leg's top inside the body doesn't turn (2026-11-27). See it in the review page with `?pose=stalk`; run the motion sweep (`sunk`) after changing it.
- Head dip (grazing, stalking): the head part's nod fades out behind its pivot (`nod`, animal-material.js), so a neck rooted back in the shoulders doesn't rise through the back (2026-11-27, the cougar).
- Cattle and bison (`cattle()` in quadrupeds.js, weald-fixes s3, 2026-12-05) were refitted to Commons photos without Cole's per-step look (open questions in `docs/ideas/2026-12-05-weald-fixes/s3.md`). Their sprite `len`, `h`, `leg` feed the simulation (grazing, stride, carcass meals), so the drawn build is scaled inside the builder, never in the data. New `quadruped()` options, all defaulting to the old look: `hump` (the topline alone rising in one line to a peak over the forelegs, a bison's withers; replaces a hump ball stuck on the back), `rumpW` (narrower hindquarters), `earRise` (a pointed ear held out sideways, a cow's).
- Fallow antlers and the Exmoor pony (weald-fixes s4, 2026-12-05, without Cole's per-step look; `docs/ideas/2026-12-05-weald-fixes/s4.md`): `palmate` (fallow only; reworked weald-polish s4, 2026-12-06, Cole: "not a solid paddle, branch more naturally like antlers") is a round beam with curved brow and trez tines that carries on above the trez flattening only a little, and branches: five flattened tines off it fan up and back, all laid on one plane facing forward and out (`flat`), short spellers off its back edge. Never a solid blade, and never tines overlapping each other in one plane (they show as stacked petals). The pony is the zebra builder's `plain` branch: one tapering face `tube` fading to the mealy muzzle (no ball nose), a mealy eye ring painted by distance in `headPaint`, a hooded brow laid with `surfaceStrip`, `deerEye`, a shaggy mane (crest tube plus flat tufts hanging straight down each side of the neck, never back past its root, or the grazing bend leaves their tips standing out as wings; none near the poll, where the tuck crumples them; s4 2026-12-06), a heavy forelock split into tufts, a trunk drawn 10% longer and 16% shallower than its sprite `len` and `h` (`bodyLen`, a `quadruped()` option defaulting to `s.len`: the drawn length without touching what the simulation reads; the depth passed as `H`), its chest ending sooner (`front`, the chest's end as a share of the length, default 0.45) under a longer neck, and a full tail whose broad top is the "ice tail" fan (a ball there read as stuck on). No new `quadruped()` option. The fallow's spots are per pixel (`coatDots` with `B.y`, how low the spots reach, and `B.z`/`B.w`, a flank line; both 0 for the cheetah): spots painted on a herd animal's body vertices come out as soft blocks. A per-pixel coat makes the body finer (`fine: coatFine ?? 1`); a herd animal passes `coatFine: false` to keep its triangles.
- Pig snouts and the newt (weald-fixes s5, 2026-12-05, without Cole's per-step look; `docs/ideas/2026-12-05-weald-fixes/s5.md`): `disc` (`quadruped()`/`headLoft`, defaulting off) runs the snout in a straight wedge from the forehead to a flat round disc as wide as its end, `[half-height, half-width]` as shares of the skull; the disc and nostrils are painted and sunk on that end, never a button on a closed muzzle. The peccary builder uses it (Tamworth pig, collared peccary; the bearded pig keeps its own tube snout). The newt's trunk and tail are one loft (no `P.TAIL` part: the swim wave bends both), the tail tall and thin; a tail drawn as a separate round tube fatter than the body's end shows as a step.
- Horse heads (weald-next s5, 2026-12-05, fitted to Commons Exmoor profiles in the overlay, `weald:pony` photos): the zebra builder's equids (Exmoor pony, plains zebra) draw their head with `horse` (`quadruped()` option, defaulting off): `horseHead` lofts one head along the face's own line from poll to muzzle (`horseFrame`: poll `P`, face angle `ang`, length `Lh`; `HORSE_HEAD` table of depth and top/bottom half-widths, a deep round jowl, flat cheeks, the lips and chin reaching past the nostrils, `muzzle` below 1 for a stubbier face, Cole asked for the pony's). Place everything on it with `F.at(t, back, z)`; eyes go through `eyeOut`/`head` derived from the frame so `eyes()` and the carcass skull fit still work. The neck ends inside the head's back between poll and throat latch, or the jowl disappears into it. Grazing is the shared neck in 0043 (the head rides it rigidly, `SKULL_Z`); a mane laid along the neck passes `neck: true`. The blue wildebeest uses the same loft (weald-polish s5, 2026-12-06) with its own table (`WILDEBEEST_HEAD` in quadrupeds.js, passed as `profile` to `horseFrame`): broad at the horn boss, eyes high at t 0.25, a long even boxy face with no jowl, a very broad square muzzle with a flatter end (`horseTip` 0.06, the share of the length the tip rounds over, default 0.1; `horseChin` 0.12), the face's black front painted by surface facing. Its beard is hair (thin flat locks along the throat), never one thick tube: that read as a fleshy dewlap, which a wildebeest doesn't have.
- Topi and Coke's hartebeest (model-touchups s3, 2026-12-06, without Cole's per-step look; `docs/ideas/2026-12-06-model-touchups/s3.md`): the `antelope` builder draws both on the `horse` loft with their own profiles (`ALCELAPHINE_HEAD` in quadrupeds.js: `long` for the topi, `narrow` for the hartebeest, longer and slimmer all the way down), picked by sprite fields, never the species name: `face`, `pedicel` (the forehead itself running on up into a bony horn base, as wide as the forehead where it leaves it, rooted inside the face so no rim shows; a share of the head's length; 0 for none, the topi), `faceLen` (the face from the middle on shorter, `horseFrame`'s `muzzle`; not `muzzle`, a colour on other sprites), a deep jaw in the table (Cole: "have some jaw"), `horns` (`bent`: out, up, then sharply back; `lyre`: up and back, the tips turning up), `hornLen`, `blaze` (a dark face front by surface facing), `patches` (soft dark shoulder and thigh patches painted by model position over tan stockings, `legs`), `slope` (withers over rump). Their legs use the fitted deer's thigh options. The `antelope` kind is a grazer (`idleEat: 'graze'`); before, the two never lowered their heads at all.
- Ocelot markings and the barred owl (model-pass s3, 2026-12-08, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass/s3.md`): face stripes and pattern variants drawn per pixel as flags in existing coat kinds (`coatSpots` B.x 1, `coatRosettes` B.y 1 chains, `coatBarred` A.x 1 upright owl), no new kind; `quadruped()` gains `earSpot`, a `neckColor` painter, and `headSeg`/`neckSeg` as a function of the model; birds take `bill` on owls.
- Birds told apart by shape (model-pass-2 s10, 2026-12-09): a species' build goes through `birdShape(s)` (birds.js; the model and its motion both read it), never `BIRDS[kind]` alone. Sprite fields over the family: `billShape` (`BILL_SHAPE`: cone, needle, thrush, corvid, dagger, pigeon, tiny, stout, spike; `beak`/`beakR`/`billDroop` still win), `legH`, `posture` (body tilt at rest), `wingRest`, `headR`, `headLong`, `bodyR`, `span`, `chord`; crest styles `CREST` (true, peak, tall, nub, shaggy). Shape only, the same parts: a drooped bill is a tube (+0.4k close-up), so give droop only where it shows. Breast marks (`band`, `vee`, `spots`) go through `mark()`, placed for the family build and moved onto the species', so a reshaped body never swallows or floats them. Tawny owl on the barred owl's ring disc (`disc`, `discPale`, `discRings`, `brows`); the old two-lobe disc is gone. Pictures: `docs/ideas/2026-12-08-model-pass-2/shots/s10/`.
- Cats (model-pass-2 s4, 2026-12-09, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass-2/s4.md`): the spotted cats' body coats are back (`dots`, `rosettes`, with `coatFine: false` so the plain loft carries them, except the jaguar's vertex-painted coat); the ocelot's head is `OCELOT_HEAD` (narrower, eyes forward, its per-pixel face marks moved with them through `coatSpots` B.yzw), slim legs, amber eyes, a short tail; spotted tails turn from spots to rings (`coatRings` A.x below 0). `eyeOut`, `noseColor` and the cougar's fitted face stay commented out.
- Bird wings top and bottom (weald-polish s3, 2026-12-06): a wing is one thin two-faced sheet, and a spread wing shows its sheet's lower face (`u.y < 0`) from above while a folded one shows its upper face outward, so a painter can't colour a wing differently above and below (the scarlet macaw's `underwing` has been showing on top in flight). For a real underwing pattern pass `under` to `m.wing` (a third sheet just below the flight feathers in flight, folded inside the body at rest); the buzzard does (`carpal`, `wrist`, `lining`, `buzzardUnder`). `vee` (sprite `wingV`) raises the spread wing in a shallow V. The review page's `view=below` shows a bird overhead. Other species give a sprite `under: { lining, flight, window, tips }` (`underwing` in birds.js: the scarlet macaw, red kite, white stork; model-touchups s2, 2026-12-06, which fixed the macaw), never a `u.y` test in the wing's own painter; `view=above` shows the top of a spread wing. A raven's gloss is `glossy` (the model's `sheen`, shine level 1 on every part but the wings: a spread wing at that shine catches the sun as one grey sheet).
- Tails grow out of the rump (model-pass s1, 2026-12-08; Cole: the coyote's tail should blend into the body, and every tailed mammal with it): a quadruped's tail goes through `rumpTail(m, pts, rad, paint, o)` (`model-core.js`), never a bare `tube`, `limb` or ellipsoid pushed into the rump. Its first point is inside the body, wider than the tail (`root`: add one that far in toward the body's middle), so no end shows as it sways; it sways about where its line leaves the body (`quadruped()` keeps the trunk as `m.bodyGeo` for the cast); and on the close-up model a low `surfacePatch` swelling of the body's own colour, facing and per-pixel coat rings the root (`fillet`, `rise`), so the croup runs into the tail with no crease. A switch or tuft hung on the tail takes the pivot `rumpTail` returns. Usual model: keep the tube's segments so it costs no more than the old tail (`sub: 2`, `capRings: 2`); the patch is close-up only. `surfacePatch` now carries a marked surface's `aCoat`, and works on a surface facing straight up.
- The rump ends over the hind legs (model-pass-2 s1, 2026-12-08; Cole: "I don't like how the rhino or really any animal's butt protrudes past its hind legs"): `quadruped()` draws the trunk in behind the hips (`rumpEnd`, `rumpX`, `warpRump` in `model-core.js`) so the point of the buttock sits `buttock` (0.03 of the length) behind the back of the hock, the lower half the more (`rumpTuck`), the croup rounding down over the end into the buttock (`rumpDrop`; Cole 2026-12-09: "a little too squared off at the top"; pulling the top forward as well folded the mesh, so it only drops), easing in from `rumpFrom` (0.04 L in front of the hips) so no crease shows. It runs last, on everything from the trunk on: BODY parts (extras, crests, rump fillets) are drawn in with it, normals by the warp's inverse transpose (length kept); the hind thighs too, faded out by `legLo` (halfway down a long leg, the belly line on a short one, so no leg leans); TAIL parts move as one, forward only: each keeps its height and slides onto the drawn-in surface at that height, cast from inside the trunk, so the dropped croup never pulls a root down the buttock (Cole 2026-12-09: tails "from the middle of their butts"); a switch or tuft on a `rumpTail`'s pivot and its root fillet (`userData.rumpFillet`, never warped itself) move with it. Legs' feet and pivots, forelegs and the head never move, and triangle counts don't change. `rumpEnd: false` opts a species out (the otter: its trunk runs on into the tail; `animal-polish-check` pins its long torso). Measured: the rump stood 0.10-0.16 L behind the hocks on every `quadruped()` mammal, now 0.03 (African elephant 0.11: capped so the squeeze never folds). Builders of their own (tiger, Asian elephant, bears, hippo, tapir) are not on it. Thighs keep their mass (model-pass-3 s1, 2026-12-09; Cole: thighs "slender from the side on all animals", lion and cougar rumps "narrow and pinched at the top"): the hind thigh is no longer squeezed toward the hips with the trunk; it moves forward as a whole (`thighWarp`: its back as the rump's surface at that height, its front by `thighKeep`; Cole 2026-12-10: moving it forward much tipped the thigh forward and swooped the shin back, so the front moves 0.15 and the back 0.75 of the rump's move, `thighReach`), and the shared hind leg stands straighter: stifle less far forward (`kneeFwd` 0.3 of b, was 0.55) and hock less far back (`hockBack` 0.6, was 1), the foot and pivot unchanged. It keeps most of its width from stifle to buttock, and the upper rump behind the hips spreads to two full haunches (`rumpZ`, `rumpWide` 0.16; normals by the full 3D Jacobian). Equids pass `rumpDrop: 0.3` (a level croup; the zebra is drawn 1.12 of its sprite `len`). The tiger's haunch, thighs and tail root and both bears' rumps were pulled in by hand to end just behind the hocks (0.05-0.06 L). Body line (model-pass-3 s6, 2026-12-10; Cole: the cougar, canids, deer and wildebeest "stubby", the body "ends really sharply rather than swooping to the rear"): the squeeze is by height (`rumpTop`, the share the croup takes, default 0; pillar-legged `straight` animals and the equids 1, the old full squeeze; the equids' `bodyLen` already gives their length): the croup keeps its pre-batch-2 length and slopes down to the tail, and only the buttock below draws in over the hock, so the back of the thigh still runs from the tail to the hock; the croup's rounding is gentler (`rumpDrop` default 0.3, `straight` 0.9). Never shorten the whole rump to meet the hock again: side on, a shared-builder body ends about 0.46 L behind its middle (pre-batch-2 0.47, the tiger 0.46), not 0.35-0.40.
- Pillar legs (model-pass-3 s3, 2026-12-10; Cole: rhinos, elephants and the hippo "still have tube legs", then "too bulbous ... if anything they taper towards the foot"): one `pillarLeg` (`model-core.js`) for `straight` legs on `quadruped()` (both rhinos, African elephant; tuned by `pillar`) and for the Asian elephant's and hippo's own builders. Thick and broad front to back where it leaves the body (a hind thigh reaching back to make the lower rump), the radius falling steadily to a wrist or ankle only a hair narrower, a round foot hardly broader, flat on the ground (a short end cap); never a swollen shank, a knee ball or a bell foot. Its first ring sits up inside the body, narrower across, so no rim shows on the flank. Toes and nails go on the foot's front rim from the returned centre and radius (rhinos three, `animal-polish-check` pins them; the hippo's only close up). `rumpEnd`'s back line for `straight` legs is the pillar's at half height. Then (model-pass-3 s7, Cole 2026-12-10: "way worse and chunky looking. They should slim to the ankle", rhino legs "sweep back"): the taper starts at the hip, not the belly line (the chest and rump curve up in front of and behind the leg, and a leg full width up to the belly showed there as a block stepping in halfway down), the radius falls evenly from there to a clearly slimmer wrist or ankle (`ankle` 0.84 of `legR1` by default) over a foot that spreads again (`foot` 1.12); the shank stands upright over the foot (no `hock` lean by default), only the thigh's top reaching back inside the body. The rings are laid out by `pillarLeg` and drawn with `sub` 1 (`tube` eases radii between rings, so few rings with a big step show as one); tuned per animal by `thigh`, `side`, `taper`, `reach`. Measure a leg by slicing it at heights (width should fall steadily from the hip to the ankle), not by its rings. Bears use it too (thigh's middle forward, `reach` < 0, so it never shows behind their short rump; no thigh ball). Rhino throat: the neck's end lower and deeper, so the underside runs from the chest along the throat into the jaw with no step (black rhino, midline underside 11.0, 10.4, 9.8, 9.1 from throat to jaw; it rose to 12.6 at the throat and dropped 3.5 to the jaw).
- Raccoons and the armadillo (model-pass s2, 2026-12-08, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass/s2.md`): the raccoon builder's own raccoons go through `raccoonBuild` (quadrupeds.js; the badger, civet, opossum and coati keep their builds, byte-identical): the shaped head (`headLoft`) with full `cheeks` for the ruffs, the mask, white brows and muzzle and the bridge stripe painted in `headPaint` round the eye in the head's radii (never ellipsoids), `raccoonEye` painted on the close-up only (`eyeFar`), round pale-rimmed `pinna` ears, a ringed `rumpTail`. Sprite `lean` (crab-eating raccoon): slimmer, longer-legged, no ruffs, the mask ending behind the eye, a thinner tail. The armadillo's carapace is one `sculpt` of the old dome's sphere (skirt hanging over the legs, belly drawn in under it) with its nine bands per pixel (`coatRings`, none on the belly), so it costs no more.
- Brahman cattle and the Exmoor neck (model-pass s4, 2026-12-08, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass/s4.md`): the Brahman is on `cattle()` as horns `zebu`, by sprite fields: `lump` (a zebu hump, `quadruped()`/`loftBody` options `lump`, `lumpAt`: a rounded lump on the topline, narrower than the back; keep it behind the neck's base or it folds down with the neck when grazing, `neck-dip.js`), `dewlap` (the neck itself deeper below and flatter, `dewlapNeck`, plus a deeper `keel`: a separate hanging tube read as a pouch stuck on), `earDrop` (long hanging ears, `pinna` shape `deer`), `cape` (a bull's grey over neck, hump and shoulders; the Brahman now has a `male` variant). `bodyFine` (`quadruped()`, a number or a function of the model) sets the trunk's rings outright: the Brahman's usual model keeps the old coarse trunk (herds run to 48), 5.0k/21.0k triangles against the longhorn's 14.5k/36.5k. The Exmoor's neck radii are thicker mid-neck and set a little low (throat fuller than crest), the mane's crest and tuft roots moved out with it.
- Banded wild boar and warthog (model-pass s5, 2026-12-08, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass/s5.md`): the boar (peccary builder, sprite `beard`) is on the Tamworth's shape (`neckPath` from the top of the shoulders, the `disc` snout with painted, sunk nostrils), kept wild by `hump`, a low hip, narrow `wide`; the pale band is painted on the head (by the face's facing, side on only); males (`tusks`, the boar's new `male` look) show lower tusks. Bristle crests and manes go through `crest(m, targets, x0, x1, n, len, r, paint, o)` (`model-core.js`): spikes found on the topmost surface by casting down, rooted inside it, leaning back; on the neck pass `m.neckGeo` (set after the neck) with the head part and `neck: true`. `quadruped()` gains `eyeUp` (eye height, a share of the skull; default 0.28). A thick neck root's ring tilts forward with the neck and stands up over the head as a hood: root the neck further back and slimmer, and end the chest (`front`) behind the head where the neck should show. A head tucked close to the shoulders can't reach water below the bank (`muzzle-reach-check`'s drinking line): the warthog's sits at `L * 0.54`.
- Rhino heads, elephant and hippo length (model-pass-2 s2, 2026-12-08, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass-2/s2.md`; Cole: the rhino's head "isn't tall enough"): `RHINO_HEAD` is half again as deep (deepest under the eye, the back rows shallower so no jowl hangs behind the jaw), `Lh` 0.94 H, the poll further forward and up; a deeper muzzle made its top the frontmost point and failed `muzzle-reach-check`'s face angle, so the lips reach forward (`horseChin` 0.3). The African elephant (`bodyLen`, L = 1.2 len) and the hand-built hippo (L = 1.25 len, a shallower barrel, belly kept) are drawn longer than the sim's `len`, as the rhino is, so they stop standing taller than they are long.
- Canids and the last tails (model-pass-2 s5, 2026-12-09, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass-2/s5.md`): `canine` (coyote, red and gray fox) is on the newer leg build (`thighBack`, `stifle`, `thighTaper`, `shoulderTaper`, slim ankles over small oval paws) over a narrow, deep, tucked body; sprite fields `depth` (body shallower than `h`, legs and feet unchanged), `legs` (the red fox's dark stockings), `brush` (a fox's long, low tail; `fox` implies it). `legSub` may be a function of the model (`m => m.close ? 5 : undefined`) so finer bends cost the close-up only. The tiger, Sumatran elephant, monkeys (not the siamang), vole and chipmunk tails are on `rumpTail`; a builder outside `quadruped()` sets `m.bodyGeo` to its trunk part first. Nubs (bear, rabbit, hare, badger, mouse-deer, hippo, tapir) and special shapes (beaver, anteater, squirrel, pangolin, armadillo) keep their own.
- Canid bodies (model-pass-3 s2, 2026-12-10; `docs/ideas/2026-12-09-model-pass-3/s2.md`): batch 2's lean build lost the chest and tucked the hips. `canine` now keeps a full-depth chest and haunch whatever `depth` is (`chest: 0.97 / dp`, `haunch: 0.95 / dp`), a brisket in front of the forelegs (`front` 0.47, `keel` 0.2), a mild waist (`tuck` 0.34, `rumpTuck` 0.3), and a neck rooted inside the chest on a `neckPath` (narrow side to side at the root, so it never grazes the chest's side in a jagged seam); `neckSeg` (like `legSub`) may be a function of the model and `neckCaps` sets its end rings, so the usual model's neck costs what the old one did. The gray fox's neck has its own paint (`neckColor`): the flank's rust band wrapped round a neck tube reads as a collar.
- Raccoon kin and the pangolin (model-pass-2 s6, 2026-12-09, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass-2/s6.md`): the badger (`badgerBuild`), coati and opossum (`longSnoutedMammal`) and palm civet (`civet`) are on the raccoon's shaped head, every mark painted round it by the angle from the top (`atan2(|u.z|, u.y)` of headLoft's u) and the place along it, never a snout tube, hand-placed ears or a `mask` ball; they share the raccoon's `eyeGlints`, `whiskers`, `mouthLine`. A painted eye costs ~1.5k triangles each on the close-up: plain dark eyes with the glint for near-black eyes (coati, opossum, civet). The pangolin is one smooth `tube` each for body, tail and head with its overlapping scales per pixel (`coatFish` kind 9; tube `along` sets u.x to scale rows counted back from the nose, so the rows run on across pieces), one coat slot shared through `coatFade`, so it compiles the snakehead's program; `SCALE` is gone.
- Cattle heads (model-pass-2 s7, 2026-12-09, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass-2/s7.md`; the round skull and tapering muzzle read as a dog's): the longhorn, Tauros and Brahman (`cattle()`, not the bison) draw the head on the `horse` loft with `cattleHead(roman)` rows (quadrupeds.js), fitted to a Commons profile in the overlay (`weald:tauros`): the poll the highest point where the old skull's top was, the face hanging about 56 degrees down, broad flat forehead widest at the eyes a third of the way down, a deep jowl and jaw, a deep square muzzle with a painted bare nose pad and sunk nostrils; `roman` bows a zebu's longer face forward. Eyes stand out at the sides, ears root behind and below the horns at eye level (computed on the frame into `earFwd`/`earUp`/`earSide`), horns root at the poll's corners (`F.at`). A back stripe stays off the face. Usual model +0.3k, close-up +0.7k triangles. Model-pass-3 s5 (Cole: "a droid ... scary instead of cute"): head on a soft triangle, a broad poll and forehead widest at the eyes tapering with no waist to a broad, rounded muzzle; rounder cross-section (`CATTLE_SQUARE` 2.15 as `horseSquare`), rounded muzzle end (`horseTip` 0.13), bigger eyes placed on the head's surface (`headSurfZ`). The neck (`cattleNeck`) keeps the usual path and depth, so a neck still shows below the head (Cole), but its last ring is drawn in to the jaw's width and it runs on inside the jowl, so no round cap stands out behind the jaw. A shorter face (`muzzle` 0.88) read gentler but failed `muzzle-reach-check`. Model-pass-3 s8 (Cole: "a full head that sits on a neck, not a head that is shoved into a neck", the neck too short, the back standing over head and neck like a hump): the poll carried forward of the chest (`L * 0.67`) at about the withers' height (`NECK_TOP`), so the back runs level and the neck rises a little to the poll; `cattleNeck` now leaves the shoulders as the trunk's own section (no ridge), its top running on from the withers, and ends at the back of the skull behind the jaw, so the jowl and jaw end clear of it. The Brahman's neck leaves lower (`topAt` 0.1 below), so its hump (`lumpAt` 0.72, over the forelegs) stands above it; its dewlap rides the neck's rings. The Cape buffalo is on the same head (`cowHead`, shared; `buffaloHead` broader, the muzzle widest), carried low on a thick neck sloping down from the withers, a horn boss across the brow, horns out, down past the eyes and up, broad ears drooping below them; its usual model no heavier (`headSeg` on `horseHead`, lighter horns), close-up +10%. `neckSub` may be a function of the model. Model-pass-3 s9, checked with Cole step by step ("super long ... the head just placed on the end"; then "takes over too much of the chest", "bulbous"): the poll back to `L * 0.58` (about 0.1 L ahead of the chest's front; s5 0.04, s8 0.21), the neck short and deep, its rings laid between the top line (withers to poll) and the throat line (from the jowl's lower back corner down and back), the last ring inside the back of the head so the jowl lies over the neck; its rings slimmer than the chest where it leaves the body, so the trunk forms round it; the chest a little further forward (`front` 0.475) and its front below the neck's root leaning back in one straight slope to the brisket (`loftBody`/`quadruped()` option `brisket`, 0.4 on cattle, positions only). Pinned by `tools/cattle-neck-check.mjs`. The buffalo keeps its own carriage on `cattleNeck`.
- Reptiles (model-pass-2 s8, 2026-12-09, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass-2/s8.md`): the crocodilians (`caiman()`: caiman, crocodiles, false gharial) are on the lizards' one-skin loft (`lizardSkin`, `CROC_BODY`; `o.around` for more sides), the tail flattened side to side; osteoderm rows, nuchal scutes and the paired tail crests merging into one are low three-sided keels rooted inside the skin (`keel`), never discs on top; eye turrets and the nostril knob are `surfacePatch` swellings; legs through the lizards' `sprawlLegs` (`hindToes: 4`). Lizard nostrils, eye height (`eyeUp`) and the ear opening (`ear`, the overlay's head mark) are fitted to Commons profiles (`serengeti:monitor`, `chinandega:iguana`). A lizard's tongue (`L.tongue`, monitors) flicks as a snake's (`P.TONGUE`, `uTongue`) and rides the head's nod about the neck (`uTongueNod`, a uniform; a snake's w is 0). Colour-changing lizards (sprite `colorChange`: the anole green or brown, a male's dewlap display) are looks picked per animal per frame in `render3d/lizard-mood.js` after `drawDef`, each its own cached def and pool, never a per-instance colour (`instanceColor` would be a new program); `?mood=brown|display|scared` in the review page.
- Primates (model-pass-2 s9, 2026-12-09, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass-2/s9.md`): every monkey is on `monkeyHead` (the langur's row `langur`: a white ring of fur round a black face, `halo`; a crest grown in the skin, `crest`). Monkey hands and feet on the close-up are `monkeyHand` (palm, three fingers or two toes curled over the grip's outer side, a thumb or big toe down its inner side; sprite `thumb`, 0 for the spider monkey); every point stays above the palm's underside so `supportY` (the grips' height) is unchanged. Howlers roar at dawn (trait `dawnRoar`, `render3d/howler-roar.js`): an animated part with no part of its own rides the tongue slot (P.TONGUE) shrunk to a point at `aExt` and grown by the roar in the canopy walkers' shader; on a branch the head slot's -1 grip flag carries the roar below it as -(1 + r) (`animal-pools.js add`). Review page `pose=roar`.
- Review: `http://localhost:8347/tools/animal-closeup-review.html` (`?bench=1`, `?model=close`, `map:key:male`), `node tools/animal-closeup-capture.mjs`. Cost: `?bench=1` and `play-profile` (`PLAY_VIEWS=closest`).

- Pigs (model-pass-2 s3, 2026-12-08, without Cole's per-step look; `docs/ideas/2026-12-08-model-pass-2/s3.md`): a head carried nose down is `faceDrop` (`quadruped()`, `bendFace` in `model-core.js`): every head-part piece (skull, eyes, ears, face) tipped as one about a point on the skull's top line after `face()` runs, only a little dish toward the tip, normals by the warp (the warthog's). A bend in front of the eyes folded the face off the skull at a kink and creased the jaw (Cole: "majorly fucked up"): tip the whole head, never hinge the face. Pieces laid on the head (`surfacePatch` warts) pass the head's `hd`, or they stay in the air when it dips. A tail that flags up at a run is `tailFlag` (uniform `uTailFlag`, 0 for every other animal, so no new program; by gait over a walk's). A youngster's coat is a look (`sprite.young: { until, ...overrides }`, `drawDef` by `lifeAge`: 'young', then 'fading' halfway to the adult's) with stripes per pixel (`pixelCoat('lines', …, YOUNG_STRIPES)`, `coatFine: false` so a piglet costs what its mother does): boar piglets, tapir calves. Sprite fields `curlTail` (Tamworth, `rumpTail`) and `bristleCrest` (collared peccary, `crest()`).
- Fish colour (`fish()` in aquatic-reptiles.js, model-pass-2 s11) comes from `back`, `flank`, `belly`, `finColor`, `tailColor`, `lowerFin` (pectoral, anal and pelvic), `eye`; `color` and `head` are only the 2D sprite's. A spawning salmon says `coho: true` (any fish with a `head` used to be drawn as one, so the roach and sea trout came out red). `spotsHigh` draws kind 0's spots as round dots, most over the back and upper flank (a sea trout's; never X shapes, Cole 2026-12-10); `noAdipose` for carp-family fish and others without one.

- The long-legged plain feline build opts into `felineWalk` in the material cache key and vertex shader. Shoulder travel and joint flex follow the walk phase above the planted paw. Keep the lowest 14% of hip height fixed relative to the stride and skip the overlay when drinking or leaping. In a stalk (crouch with a nod, not a drinking dip), use a smaller shoulder roll and `stalkLeg` in place of `foldLeg`. Spread the drop from shoulder to ankle so the elbow stays near the chest and the planted paw stays level. Review `?pose=stalk` at rest and `?pose=creep&phase=1.1` in motion. Both must use the nod even on models with a drinking dip. Compare standing views and four sole traces with `tools/animal-pilot.mjs pnw:cougar` (see docs/animal-pilot.md).

- PNW models use sprite flags. Keep each mesh with its matching coat and motion data. The near pool remains drawable while another detail level loads. Check the actual pool meshes with `node tools/pnw-models-check.mjs`, including the far model, and seasonal racks with `node tools/elk-integration-check.mjs`.

## History

The combined PNW pass added cougar, coyote, black bear, beaver and both blacktail looks alongside elk and bobcat. The bear uses the game's existing walk and fishing poses. Cougar clips use positive flight slots for palette rows, gait for blend and the head slot for a bank offset. The game supplies translation and leap height once. Keep the whisker texel separate from the lower lip in muzzle measurements. For the coyote, keep the diagonal ruff weights in dipPoint and dipBend together. A seam near the ear used to compress during a partial bite even with a good full dip. Run the bobcat drinking browser check for both species, including the feeding frames.


2026-10-23. Cole asked for animals to look better zoomed in, without making the game much slower to
draw. The plan has four steps, cheapest first:

1. **Lighting and eyes** (done): fur and feathers soften the light, creases are shaded, eyes catch
   the light.
2. **Shading baked into the models** (done, with step 1): creases measured once per model.
3. **Markings drawn per pixel** (done): spots, stripes and patches worked out in the shader, so
   they stay sharp, and the extra-dense bodies that only existed to carry them are gone.
4. **A close-up model** (done): the same animal in finer segments, so outlines stop showing
   facets, drawn only for animals large on screen and built the first time it is needed.

Bending knees and a fine fur texture would come after that, as their own decision.

### How steps 1 and 2 work

- `bakeSurface` (`render3d/animals/animal-surface.js`) runs last in `buildSpecies`. For each vertex
  it adds up how much of the sky the model's other surfaces nearby hide (out to 9% of the model's
  size): under the belly, inside the legs, where legs and neck meet the body. Folded wings are
  left out, because they spread in flight.
- The result rides in the **length of each vertex normal**: occlusion (0.3–1) plus 2 × shine (0
  for fur and skin, 1 for horns, antlers, tusks, hooves and the generic nose, 2 for eyes). There
  were two other options. A new vertex attribute won't fit, because canopy climbers already use
  every attribute some GPUs allow. Darkening the vertex colours would break the checks that compare
  exact palette colours, and would make colour and shading inseparable. Anything that reads a
  model's normals must normalize them. `simplifyAnimal` keeps the average length, so distant models
  match.
- `Model.add(..., { gloss })` tags a piece. The shared `eyes()` helper tags its eyes. Builders that
  draw their own eyes pass `gloss: 2`. A new builder that draws eyes by hand must do the same.
- The fauna shader (`FAUNA_LIGHT` in `animal-material.js`) replaces three's Lambert lighting. It
  adds:
  - Light that wraps 30% past the lit edge.
  - A rim of sheen toward the silhouette, partly neutral so dark coats still show an outline.
  - Creases that see less of the sky (fully) and of the sun (60%).
  - A sun highlight and a sky glint on eyes, and a faint highlight on shiny parts.
  - `motion.fur` is 1 for fur and feathers and 0.3 for scales, shells, fins and bare skin (`SCALY`
    in `animal-model.js`).

### Cost

- **GPU:** none measurable. `play-profile serengeti,amazon high 2` (play and close views, M5, on
  battery):

  | Map | Before | After |
  | --- | ---: | ---: |
  | Serengeti | 10.6 / 9.3 ms | 10.2 / 8.6 ms |
  | Amazon | 11.1 / 10.8 ms | 9.1 / 9.6 ms |

  60 fps throughout. The extra shader work is a few operations per animal pixel.
- **Building models:** about 60–110 ms more per map in node (Sumatra 144 → 255 ms in total). The
  worst single species went from 21 to 27 ms (jaguar 10 → 24 ms). Models are built the first time a
  species is drawn, so that is a one-time hitch when a new kind first appears. Step 3 should cut it
  back, since the bake scales with vertex count.

### How step 3 works

- `pixelCoat(kind, base, params, dark, mid)` (`model-core.js`) is a painter the shader finishes.
  Its vertices take `base` (the unmarked coat with its countershading), plus an `aCoat` attribute:
  the paint coordinate and which of the model's coats (`Model.coatSlot`, numbered from 1). Only
  marked models carry `aCoat`, so canopy climbers keep their attribute budget. The richest marked
  model uses 13 of 16.
- `COAT_GLSL` in `animal-material.js` holds one function per kind, each a GPU copy of the old JS
  painter:
  - `rosettes`: leopard and ocelot
  - `jaguar`
  - `dots`: cheetah, leopard cat, hyena
  - `spots`: heads and a jaguar's legs
  - `clouds`: clouded leopard
  - `zebra`
  - `giraffe`

  Edges are smoothed over about a pixel (`fwidth`). When a pattern's cells shrink below a couple
  of pixels, the marks fade to the coat's average tone instead of shimmering.
- Rosettes and dots are laid out round the body's axis in model space, like the jaguar's, so they
  run on over the shoulders, neck and haunches. Before, each sphere and tube got its own unrelated
  grid, and that showed as hatching on the neck. Cat heads get small solid spots.
- A body with a per-pixel coat uses the plain fine loft (56 × 36) instead of 84 × 60 or 128 × 88.
- Triangles:

  | Model | Before | After |
  | --- | ---: | ---: |
  | Jaguar | 41.1k | 22.6k |
  | Leopard, ocelot, cheetah, clouded leopard, leopard cat | about 17.6k | about 11.6k |
  | Zebra | 23.3k | 17.3k |
  | Giraffe | 20.9k | 14.9k |

  The distant models shrank too (jaguar 10.7k to 7.8k).
- **Cost:** `?bench=1` on the review page times one animal filling a 1440 × 900 frame at 2×. Every
  species matches step 1 within noise, except the clouded leopard at +0.6 ms: its blotches check
  27 neighbouring cells per pixel. Building models got cheaper too, since the crease bake has fewer
  vertices: Amazon 204 to 118 ms, and the jaguar 40 to 13 ms.
- **Adding a pattern:** write the painter as `pixelCoat(...)`, add a GLSL function with the same
  signature to `COAT_GLSL` and name it in `COAT_FN`. Avoid GLSL reserved words such as `patch`. A
  painter that wraps a `pixelCoat` in another function loses the tag and draws unmarked.
- **More species (2026-10-24).** Every marking that was blurred, aliased or lost on a coarse mesh
  moved to the shader too. New patterns in `COAT_GLSL`:
  - `tiger`, `tigerLegs`, `tigerHead`: the tiger's stripes, leg bars and face, laid out in model
    space as its JS painters were, so they run on across body, shoulders, thighs and neck. The
    countershading stays in the vertex colours.
  - `rings`: rings along a tail or tube (`u.x` along it): tiger, clouded leopard, leopard cat,
    cheetah, raccoon and coati tails, the zebra's mane and face, the armadillo's bands.
  - `lines`: stripes along the back by angle round the spine (chipmunk).
  - `flank`: a band along the flank over a pale belly, in model space (gazelle, impala).
    `pixelCoat(..., { legs: false })` keeps it off the legs, where it would ring each one.
  - `monitor`: bands and spots over monitor lizards, iguanas and anoles, in model space so body,
    neck and tail line up; the legs get the spots only.
  - `snake`: all five snakes, ported from their painter. The vertex colours keep the old painted
    markings, which the shader fades to when the scales get too small to draw.
  - Existing patterns took on more: `spots` on the clouded leopard's and leopard cat's legs and
    heads, the bobcat's head and the poison frog; `dots` on the bobcat's body.
- Triangles:

  | Model | Before | After |
  | --- | ---: | ---: |
  | Tiger (usual / close-up) | 16.9k / 41.8k | 15.1k / 37.4k |
  | Snakes, all five | 9.9k / 11.0k | 6.8k / 11.5k |
  | Monitor, iguana, ctenosaur, anole | 7.0k / 16.9k | 3.5k / 8.0k |

  The snake body was 144 × 32 only to carry its markings; 128 × 24 keeps the garter's stripes on
  vertices (`snake-model-check` reads them) and the skin over 90% of the model. Lizards drop to
  the plain loft. Gazelle and bobcat keep their small plain body (`coatFine: false`), since a
  per-pixel coat otherwise raises a quadruped's body to the fine loft.
- **Cost:** `?bench=1`, on battery, noisy (±1 ms between runs): no species slower beyond the noise.
  Blotches drawn from cells (`clouds`) cost about 0.5 ms more on the clouded leopard's legs and
  head, so those use `spots` instead. `play-profile serengeti high 2` (on battery, capped at
  30 fps): GPU 16.7 / 14.1 / 12.4 / 13.7 ms before, 15.1 / 12.8 / 13.1 / 14.4 ms after (play,
  wide, top speed, close), within noise. The Amazon run timed out on both checkouts that day
  (12% battery, Low Power Mode), so it still wants measuring on mains power.
- **Birds, turtles, fish and crocodilians (2026-10-24, second round).** New patterns in `COAT_GLSL`:
  - `bars`: stripes where a sine of one coordinate rises over a threshold. The barred owl's wings,
    the tail bars of the barred owl and the three hawks with `tailBars` (one coat for all seven
    feathers, so the bars skip the outer feathers' 5% shading), the bluegill's flank bars.
  - `barred`: the barred owl's breast bars and belly streaks.
  - `mottled`: a hen's plumage (wood duck and mallard hens), on the body and the wing coverts
    (`[1]`: only where the old painter mottled the wing). It was a regular grid of dark dots,
    which per pixel read as knitting, so it is now offset rows of feathers, each with a dark centre,
    a pale tip toward the tail and its own tone, fading out at the breast's and tail's points where
    the rows meet.
  - `duck`: a drake's body in blocks with sharp edges: the wood duck's chestnut breast freckled in
    cream, the mallard's brown breast and black stern. The vertex colours keep each block 0.2 inside
    its edge, so the coarse body's interpolated colours don't bleed over the line the shader draws.
  - `scutes`: plates with dark seams. Shells (the leopard tortoise, the three sea turtles, the
    box, pond and yellow-spotted river turtles) lay them out flat over the dome with a
    stereographic projection of the shell's `u` and 9 neighbouring cells (`coatCells2`, one sine per
    cell). The 27-cell 3D version (`coatCells`) cost a tortoise filling a Retina screen 2 ms. The
    sea turtles' streaks radiating across the scutes and the tortoise's dark flecks near the seams
    ride on it. The sea turtles' cream-edged scaly skin uses the 3D cells (head and flippers,
    small on screen). The plain turtles had a random blotch per vertex; they now have plates.
  - `fish`: by `u` round the body. Spots (cutthroat, coho, coral trout, sweetlips, arapaima,
    piranha and the rest), the clownfish's bands, the humphead's face squiggles, the blue tang's
    palette, the bass's ragged band, the snook's line, the cleaner wrasse's stripe, the hawkfish's
    checks, the parrotfish's scales, the blacktip's pale flank band. Spots that were smeared into
    streaks are round now, and the bass's band, which barely showed, reads.
  - `butterfly`, `idol`: the threadfin butterflyfish's and the Moorish idol's colour regions in
    model space, so their edges are sharp. The butterflyfish's chevron lines are thinner, as its
    "fine dark lines" were meant to be.
  - `caiman`: crocodilian scutes over a pale belly, and the false gharial's crossbands, which now
    carry on down the tail (the tail is ringed by model x and the angle round it).
- Triangles:

  | Model | Before | After |
  | --- | ---: | ---: |
  | Barred owl (usual / close-up) | 9.1k / 11.6k | 5.5k / 8.5k |
  | Wood duck hen, drake | 19.9k, 18.4k | 16.3k, 14.8k |
  | Mallard | 17.4k | 13.8k |
  | Leopard tortoise | 5.2k / 7.6k | 2.0k / 5.3k |
  | Sea turtles | 5.4k / 7.6k | 2.2k / 5.4k |
  | Fish built by `fish()` | about 4.6k / 6.6k | about 3.2k / 7.9k |

  The birds' bodies and the shells were on the 56 × 36 sphere only to carry their markings; they
  are now on the bird body (16 × 11) and `SPH_HI`. The fish body was 56 × 28 at both sizes; it is
  40 × 22, finer close up like everything else.
- **Cost:** `?bench=1`, on mains power, two alternating runs each (±0.3 ms noise): birds and fish
  within the noise; the leopard tortoise about +0.2 ms, the green sea turtle about +0.35 ms, the
  box turtle +0.1 ms when one fills a Retina screen. `play-profile reef,pnw high 2`: GPU 9.2 /
  10.5 / 9.9 / 9.4 ms before, 8.9 / 10.2 / 10.0 / 9.3 after on the reef, 8.5 / 9.7 / 9.0 / 8.6 and
  8.4 / 9.9 / 9.0 / 8.8 in the PNW (play, wide, top speed, close), 60 fps throughout.
- `tools/animal-variant-check.mjs` used to count a hen's distinct vertex colours to prove she was
  mottled. It now checks that her body carries the `mottled` coat and the drake's doesn't.
- The review page takes `map:key:male` for a species' male look (`?species=pnw:mallard:male`).
- Still painted per vertex, and why:
  - Butterflies, beetles and bees: never large on screen.
  - The palm civet's faint spot rows and the wildebeest's brindle bands: soft marks that already
    read on their fine bodies.
  - The topi's patches, the tiger's whisker pads and ruff: large or tiny blocks that per-pixel
    drawing would not change.
  - Bird colour blocks (a booby's bib, a toucan's bill, the woodpecker's stripes, songbirds'
    caps and bands): solid pieces or large blocks, sharp already. Frogs other than the poison
    frog: plain.
  - The cutthroat's throat slash, the coho's kype, the arapaima's red rear: soft gradients.
  - Crease shading on the elephants' and rhinos' hides: texture, not markings.

### How step 4 works

- `buildSpecies(def, { close: true })` builds the same model with every segment count 1.6 times
  finer (`Model.seg`, `CLOSE` in `model-core.js`): legs, tubes, the body loft, and spheres swapped
  for finer ones (`FINER`). Pieces painted from their own shape keep theirs. Only the geometry is
  used: poses, contact, head reach and picking still come from the usual model, so the close model
  has the same attributes and parts and stays within 1.4% of its size.
- `Fauna.add` draws it when the body covers more than `CLOSE_PIXELS` (64 CSS pixels, in
  `animal-lod.js`). At the game's closest zoom a zebra is about 96, a fox about 60, so it starts
  from about three times zoomed in, and in watch mode for the animals nearby. The selected animal
  gets it too.
- The close models are built in idle time, one per idle moment (`Fauna.closeUp`), so a herd
  coming into view draws the usual model for a frame or two instead of hitching. The slowest takes
  20–60 ms.
- Triangles: about twice the usual model on average, at most 2.6 times (topi, hartebeest: 14.8k
  to 38.6k).
- **Cost:** with seven zebras drawn close up at the closest zoom, 0.17M more triangles and no
  measurable GPU time (9.4 against 9.2 ms, M5). `PLAY_VIEWS=closest node tools/play-profile.mjs`
  measures the closest zoom, and says how many animals it drew close up.
- **What changed from the plan:** nostrils, eyelids, hooves and claws are not modelled. Finer
  segments everywhere were simpler, fix the faceting that showed most, and need nothing per
  species. Added details could come later, per species, on top of this.
- A check that counts drawn animals must add `close.count`, as well as `far.count`.

### Body shape (after step 4)

Cole said some animals looked fake or blobby. The 51 mammals built by `quadruped()` (deer, dogs,
cats, antelope, pigs, raccoons and the rest) shared three faults: a sausage body, legs hanging under
it like posts, and heads on thin pipe necks. All three are fixed in `quadruped()`, so they carry
to every one of them:

- **Waist and chest:** `loftBody` takes `tuck` (the belly rises toward the hind legs) and `keel`
  (the chest drops between the forelegs), shaping only the underside. Default 0.4 and 0.1 in
  `quadruped()`. Heavy animals set a small `tuck` (buffalo, warthog, peccary, beaver, rhino,
  elephant). Other `loftBody` callers default to 0, so they are unchanged.
- **Thighs and shoulders:** each leg is one smooth tube (`smoothLegs` is now the default). It
  starts wide and oval from front to back inside the body and narrows to the knee. Its top wears
  the flank's coat, never the belly's, shading into the leg colour toward the knee (`legPaint`).
  The hind thigh's top reaches back toward the rump (to 41% of the body length behind its middle),
  so the back of the thigh runs down from the buttock to the hock without a notch under the rump.
  Only long legs get the thigh: its width scales with leg length over body depth (`lk`, 0 at
  half the depth or less, so raccoons, otters and beavers keep slim legs). On long legs the knee
  (stifle) and the elbow sit up at the belly line, as on a deer; lower, the knee jutted forward
  and the leg looked bent backwards.
  Felines use these legs too (their fixed haunch and shoulder balls are gone, since the legs swung
  out from under them); a per-pixel coat is re-made over the blended colour (`legPaint`), so
  markings carry on down the leg. `muscles: false` still opts a species out. Pillar legs are unchanged.
- **Neck:** a tube rooted low in the chest, deep and flattened side to side where it leaves the
  shoulders, narrowing to the head. Before, it was one straight limb.

Cost: the usual models have 3% more triangles over those 51 species (520k to 537k, at most +25%
on the small coyote), the close-up models 1% more. Building them got slightly faster (1.37 to
1.18 s for all of them, usual and close), since a tube costs less than limbs with ball joints.

**Heads.** The head was a ball with a smaller ball stuck on for the muzzle, and up close read as
exactly that. `headLoft` in `quadruped()` makes it one smooth surface instead: the skull's oval
flows into a muzzle that narrows toward the nose (long muzzles only; a cat's stays blunt), the
forehead runs down into the bridge of the nose, the jaw line runs straight from under the ear to
the chin, and a brow over the eyes and cheeks below them stand out a little (`brow`, `cheeks`,
default 0.08). Round the eyes and between the ears the surface is the old oval, so eyes, ears,
antlers, horns and each species' own face pieces sit where they did. Paint still gets `u` as on a
sphere (`u.x` from the back of the skull to the nose). The muzzle's own colour (`muzzle`) blends
in where it leaves the skull; on a per-pixel coat the markings fade out over the muzzle instead
(`coatFade`: the vertex's coat slot set up to 0.45 under its number, which the shader reads as
how far to show them), so spotted cats keep a plain muzzle. `roundHead: true` brings back the
two balls for a species the shape doesn't suit. Cost: 1.4% more triangles over the 48 species
(the usual models, 481k to 487k, at most +4.8% on the raccoon), 1.6% on the close-up models.
Review: Framing → The head (`framing=head`) on the review page.

**Birds.** The 56 birds share `bird()` in `birds.js`, and read as a ball for a body with a second
ball for a head. Now:

- **Body:** a sculpted sphere (`sculpt`, its own 16×11 sphere, 26×17 close up) whose front half
  is the old ellipsoid (so chest bands, bibs and flank patches still sit on it) and whose back
  half narrows and lengthens into the tail, with the belly sweeping up to the vent and the back
  kept straight. Paint still gets the unit sphere's `u`, so every plumage paints as before. The
  tail roots at the new rump (`bodyAt`).
- **Neck:** short-necked birds get a tube rooted broad in the chest, narrowing to the head's own
  width, coloured from back and breast into the head, so breast, nape and head make one outline.
  Their head now bends from that root (the neck's pivot), so the neck stays inside the back when
  the bird pecks. Ducks' necks swell into the breast the same way (the mallard drake's collar
  rides on it), and a vulture's bare neck reaches forward out of a ruff at the front of the body.
- **Folded wings** take the body's radius at each point along them (`Model.wing`'s `R` may be a
  function), so they lie on the shoulder and taper in over the rump instead of standing off it as
  a fin over the back. Coverts are nearer the body colour (4% lighter, not 10%).
- **Hawks and eagles** (`raptor`): a longer, narrower body, a smaller head with a flat crown and
  a bony brow over each eye (`brow`), and a deep bill that arches into a downward hook with a
  waxy cere at its base (`cere`). Every hooked bill (vultures, macaws, the secretarybird) uses the
  hook tube. The red-tailed hawk's bill is dark now, as it is in life.

Cost: 3.7% more triangles over the 56 birds (337k to 350k; at most +9% on the hawks and eagles),
6% on the close-up models. Review: Pose → Flying (`pose=fly`, framed on the spread wings).

### Ears

Every mammal's ear is one shared model, `pinna` in `animals/model-core.js` (`pinnaAt` places it
like an upright oval, the way older hand-placed ears were laid out): a thin leaf of skin rolled
into a funnel at the root and opening toward the tip, its hollow facing forward and a little out,
paler inside, with a rounded rim. Outlines: `point`, `round`, `leaf`; a darker tip, a rim colour
and a spot behind (a tiger's) are options. The quadruped's `ears: 'point' | 'round'` both draw it
(`earShape`, `earInner`, `earTip`, `earTipAt`, `earRim`, `earCup` tune it). Don't build ears from
tapered limbs (they read as cones) or solid ovals. Exceptions: elephants' sculpted flaps and the
primates' small flat ears.

Gotcha: `pinna` starts only 12% of its length inside its base, and a wide round ear's root is as
wide as the ear, so a base set on (or above) a curved skull leaves the root's outer edge, or the
whole ear, floating. Put the base well inside the head, measured from the head's own radii (the
bears' `ear()` in `small-mammals.js` sinks it 10–16% in from the surface), and lean the ear out
with the skull, not in toward the midline.

### Swimming (2026-10-31)

Cole saw coral trout wiggle out of phase. Every swimmer's tail fin swayed on a clock of its own
(`sin(ph * 0.5)`) while the body wave ran at `1.4 * ph`, so the two drifted in and out of step. Now:

- The tail fin of a wave swimmer turns with the body wave's slope at its root, `uTail` times as much
  again (`animatePart` in `animal-material.js`). Fish, sharks, butterflyfish, the idol, dolphins,
  and the caiman, monitor and newt tails, which share the wave.
- A swimmer's phase (`mo.swims`) runs by distance swum, not the simulation clock: one tail beat per
  `SWIM_STRIDE` (0.7) body lengths, as real fish (`actors.js`), so the wave travels back about 1.5
  times as fast as the fish moves, at any size or speed. Hovering, it sculls on `a.phase`.
- `fish()` waves like the shark with a stiffer front: a bit over a body length per wave
  (`waveK = 5.5 / size`), the head nearly still (`waveMin` 0.08, `wavePow` 1.5).
- Check: `node tools/fish-swim-check.mjs`.

Snakes: `sprite.length` sets a snake's body length in sizes (the anaconda 4.4, the reticulated
python 3.6, others 2.4/2.6). The head, the markings and the crawl's bends keep their size, so a
longer snake has more body, more spots and more bends (`snake()` in `aquatic-reptiles.js`).

### Review

`http://localhost:8347/tools/animal-closeup-review.html` draws nine animals large under the
game's lights, camera angle and tone mapping. Framing can also show the game's own closest, usual
and zoomed-out scales, and Model switches to the close-up model (`?model=close`). `?bench=1` times each animal filling a Retina-size frame. `node tools/animal-closeup-capture.mjs [out] [query]`
saves its frames and a contact sheet. `CLOSEUP_ROOT=<checkout>` renders another checkout (copy the
page into it first).

Eyes must sit on the head's outer surface: an eye placed for an older, smaller head is buried
when the head or a face piece grows around it. `node tools/animal-eyes-check.mjs [--print]` builds
every species (usual and close-up models) and fails when an eye is buried or tiny for its head.

Douglas v04 uses the PNW douglasSculpt sprite flag. Keep its authored far mesh because generic simplification loses the plume weights. The usual and close meshes share the same rest-space coat. The animal-model check pins the three triangle caps and verifies the other squirrel coats stay separate.

Douglas neck motion blends along the nape into the shoulders at every distance. Keep the ears and skull together and the head rotation modest. The squirrel's bob is small enough to keep its reaching paws near the trunk.

Townsend's vole (2026-12-21, Cole approved the look; Cole asked Claude Code to build this one as an exception to the Codex-only rule, which still stands for every other animal). It uses the PNW `meadowSculpt` sprite flag, `townsend.js` and one closed skin at all three distances; other maps keep the procedural vole. Motion fades into the trunk by `aExt.x` in the shader. Ears skip that fade and are flagged by the length of `aExtN`, so keep them rigid with the head. The face is drawn per pixel in rest space, so moving the skull means moving the coat's marks. Planted feet need both `mo.stride` and the sprite's `beat`: the clock caps the steps, and without the faster beat the feet slide at a run. Check with `tools/vole-studio/check.mjs`, `tools/ground-stride-browser-check.mjs` and `tools/pnw-models-check.mjs`. Rebuild steps: `tools/vole-studio/README.md`.

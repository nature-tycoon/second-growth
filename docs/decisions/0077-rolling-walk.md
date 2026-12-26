# 0077 The rolling walk: bear, coyote, bobcat and cougar

## Rules

- **One walk, fitted by landmarks.** The movement is `rollingWalk(rig)` in `js/render3d/animals/rolling-walk.js`. The bear's rig is in `bear-gait.js`, the coyote's, bobcat's and cougar's in `prowl.js`. A change to the movement reaches all four: the bear's was approved by Cole (2026-12-26), so film it too.
- Rig numbers are in units where the hip is 173 high, measured from the sculpt. Resculpting an animal means measuring its rig again: paws, joints, belly, flank, neck.
- The body's roll and nod are shared. How a leg steps is each rig's own: the bear's in `bear-gait.js`, the other three on bones in `prowl.js` (`legStep`).
- **Those legs are bones of a fixed length** (`fore`, `hind`: hip, knee or elbow, hock or wrist, paw). Never slide or shear a leg to its paw: it stretches like rubber. A longer reach has to come from the hips sinking (`rise`), the shoulder travelling (`glide`) or a shorter stride.
- The cougar was sculpted mid-stance, so its left and right legs have different joints.
- The skin of the flank and shoulder goes with the thigh and upper arm (`hold`), or they meet the belly in a hard shelf.
- **Stride length has one source, `strideScale`** (`prowl.js`), read by the shader and by the leg clock (`actors-ground.js`, `cougarStep`). `cadence` lets the clock keep up with the shorter step. If these part, paws slide.
- Landing times come from `hindLag` (0076), so a change of pace never moves a planted paw to another beat.
- Only the walk is here. By gait 1.12 the coyote's gallop (`coyote-gait.js`) and the bobcat's trot have the legs. The cougar's Run, Stalk, Leap, Eat and Drink are still clips. Its Walk clip is used only for swimming.
- **Front paws are lifted as high as the bear's**, 11-13% of hip height (`pick`). Calm a high elbow with the shoulder's rise and the wrist's fold, never by lowering the paw: it drags. `leg-length-browser-check` measures both faults.
- Judge a walk over moving ground. On the spot, a dragged paw looks planted.
- **Checks:** `leg-length-browser-check`, `ground-stride-browser-check`, `footfall-order-browser-check`, `motion-sweep-check`; `node tools/animal-pilot.mjs pnw:<key> <tag>` films eight phases.

## History

2026-12-26. Cole: the coyote, bobcat and cougar "walk unnaturally", make them more like the bear. The coyote and bobcat slid straight legs from a rigid trunk, with strides of 1.26 and 1.14 body lengths. The cougar's Walk clip took very short steps, 0.54 of its `len`. Now 0.94, 0.82 and 0.72.

Turning the bear's walk into a shared function left its shader the same, compared as text with comments and number formatting set aside.

First tried with the clock's old limit: a stalking coyote's paws slid 14%. With `cadence`, 0.1%.

Same day, Cole: much better, but the legs "stretch in a really weird way". They were sheared to the paws' places, and ran from 0.68 to 1.25 of their length. On bones they stay between 0.8 and 1.2, about as steady as the bear's. The limits left are skin blending at the elbows and knees.

Same day, Cole: the walks "still drag weirdly". To calm the elbows the front paws had been lowered to 5-7% of hip height, and made 19-49% of their way forward skimming the ground (the bear's: 8% walking, 15% at a slow walk). Lifted again. In a live game at normal speed planted paws slip 1-3% walking and stalking. The large slip a chase shows (bobcat 34%) is nearly all its pounce, in the air: quickening the leg clock for it only made the legs whirr.

# 0077 The rolling walk: bear, coyote, bobcat and cougar

## Rules

- **One walk, fitted by landmarks.** The movement is `rollingWalk(rig)` in `js/render3d/animals/rolling-walk.js`. The bear's rig is in `bear-gait.js`, the coyote's, bobcat's and cougar's in `prowl.js`. A change to the movement reaches all four: the bear's was approved by Cole (2026-12-26), so film it too.
- Rig numbers are in units where the hip is 173 high, measured from the sculpt. Resculpting an animal means measuring its rig again: paws, joints, belly, flank, neck.
- `skew` is for a sculpt posed mid-stance. The cougar's right paws stand further forward than its left (fore 8%, hind 12% of its `len`). Without it the right legs reach the wrong way and thin out.
- `joints` turns each limb about its hip as it reaches. Without it a long thigh thins to a band.
- **Stride length has one source, `strideScale`** (`prowl.js`), read by the shader and by the leg clock (`actors-ground.js`, `cougarStep`). `cadence` lets the clock keep up with the shorter step. If these part, paws slide.
- Landing times come from `hindLag` (0076), so a change of pace never moves a planted paw to another beat.
- Only the walk is here. By gait 1.12 the coyote's gallop (`coyote-gait.js`) and the bobcat's trot have the legs. The cougar's Run, Stalk, Leap, Eat and Drink are still clips. Its Walk clip is used only for swimming.
- **Checks:** `ground-stride-browser-check`, `footfall-order-browser-check`, `motion-sweep-check`; `node tools/animal-pilot.mjs pnw:<key> <tag>` films eight phases.

## History

2026-12-26. Cole: the coyote, bobcat and cougar "walk unnaturally", make them more like the bear. The coyote and bobcat slid straight legs from a rigid trunk, with strides of 1.26 and 1.14 body lengths. The cougar's Walk clip took very short steps, 0.54 of its `len`. Now 1.06, 0.90 and 0.78.

Turning the bear's walk into a shared function left its shader the same, compared as text with comments and number formatting set aside.

First tried with the clock's old limit: a stalking coyote's paws slid 14%. With `cadence`, 0.1%. The bobcat at an easy trot (run 1.33) slides 2.8%, within the check's 4%.

# 0077 The rolling walk: bear, coyote, bobcat and cougar

## Rules

- A seated wait (`hunt.sit`) uses the rear fold channel of `lieSlot`. On a rig with `sits`, `prowl.js` lowers the hips and solves the rear legs even at zero gait. Do not apply the grazing rest fold a second time. Check the seated profile as well as the moving stride.
- **One walk, fitted by landmarks.** The movement is `rollingWalk(rig)` in `js/render3d/animals/rolling-walk.js`. The bear's rig is in `bear-gait.js`, the coyote's, bobcat's and cougar's in `prowl.js`. A change to the movement reaches all four: the bear's was approved by Cole (2026-12-26), so film it too.
- Rig numbers are in units where the hip is 173 high, measured from the sculpt. Resculpting an animal means measuring its rig again: paws, joints, belly, flank, neck.
- The body's roll and nod are shared. How a leg steps is each rig's own: the bear's in `bear-gait.js`, the other three on bones in `prowl.js` (`legStep`).
- **Those legs are bones of a fixed length** (`fore`, `hind`: hip, knee or elbow, hock or wrist, paw). Never slide or shear a leg to its paw: it stretches like rubber. A longer reach has to come from the hips sinking (`rise`), the shoulder travelling (`glide`) or a shorter stride.
- The cougar was sculpted mid-stance, so its left and right legs have different joints.
- The shoulder's skin goes with the upper arm (`hold`), or they meet the belly in a hard shelf.
- **Stride length has one source, `strideScale`** (`prowl.js`), read by the shader and by the leg clock (`actors-ground.js`, `cougarStep`). `cadence` lets the clock keep up with the shorter step. If these part, paws slide.
- Landing times come from `hindLag` (0076), so a change of pace never moves a planted paw to another beat.
- The cougar eases from the walk into the Stalk clip and out through a square stand (`st.low` in `cougarPose`, about 0.4 s); a rush breaks straight out of it.
- Only the walk is here. By gait 1.12 the coyote's gallop (`coyote-gait.js`) and the bobcat's trot have the legs. The cougar's Run, Stalk, Leap, Eat and Drink are still clips. Its Walk clip is used only for swimming.
- **The thigh turns as one piece** (`thigh`, `hind`). Its hold on the skin fades only about the hip and out across the flank, never through the thigh, or the knee is drawn out like a beak. Flank skin ahead of the thigh is towed by its edge (`edge`), not turned about the hip. No check covers this: look at the hindquarters close up.
- **Checks:** `leg-length-browser-check`, `ground-stride-browser-check`, `footfall-order-browser-check`, `motion-sweep-check`; `node tools/animal-pilot.mjs pnw:<key> <tag>` films eight phases.

## History

2026-12-29 · Bobcat and coyote walk attachments. The inner leg should separate at the belly while the outer shoulder and haunch carry the coat higher. The bobcat keeps its seated fold and drinking channels. On the coyote the hock reaches behind the rump, so a cutoff by distance along the body can pull the lower leg into a point. Exclude the tail by part. Review [bobcat](../ideas/2026-12-28-pond-and-wildlife/s10b.html) and [coyote](../ideas/2026-12-28-pond-and-wildlife/s11b.html) at full recovery as well as checking paw contact.

2026-12-26. Cole: the coyote, bobcat and cougar "walk unnaturally", make them more like the bear. The coyote and bobcat slid straight legs from a rigid trunk, with strides of 1.26 and 1.14 body lengths. The cougar's Walk clip took very short steps, 0.54 of its `len`. Now 0.94, 0.82 and 0.72.

Turning the bear's walk into a shared function left its shader the same, compared as text with comments and number formatting set aside.

First tried with the clock's old limit: a stalking coyote's paws slid 14%. With `cadence`, 0.1%.

Same day, Cole: much better, but the legs "stretch in a really weird way". They were sheared to the paws' places, and ran from 0.68 to 1.25 of their length. On bones they stay between 0.8 and 1.2, about as steady as the bear's. The limits left are skin blending at the elbows and knees.

Same day, Cole: the upper leg "dragged the flesh and distorted the thigh". The skin's hold faded from the belly line to the hip, through the middle of the thigh, so the knee swung forward and the top stayed behind. Doing the same to the forelegs creased the belly behind the elbows, so they keep the older blend. (He first said the walks "drag", which was misread as the paws: a higher front paw was tried in 536788ad and reverted.) Still open: a creeping coyote's haunch sags below its knee.

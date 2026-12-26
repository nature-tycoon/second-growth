# Cougar studio

The game uses packed derivatives of the animated Cougar.glb. Rebuild from
the repository root with the studio environment's Python running
`tools/cougar-studio/pack.py`, then `node tools/cougar-studio/clips.mjs`.
Keep the generated assets/cougar files together. Close retains the UV atlas
and whiskers. Usual and Far weld UV splits before reduction and use sampled
vertex colour. The game shader reads one shared half-float palette of skin
matrices. Each positive fly slot selects a fractional row and the gait slot
blends the pose from rest. The game supplies the leap arc, so the packer
subtracts the studio lift. The local study below remains a standalone viewer.
Its original toggle now shows the integrated game renderer.

The four supplied
views disagree on pose. Use the long landscape view for the outline and the
square frontal view for facial features. Inspect the other two for depth,
especially shoulder width, cheek volume and tail clearance.

From the repository root, using Python 3.9 and the original uncropped PNGs
(local copies are in the ignored output folder on this machine) run

```sh
python3 -m venv /tmp/cougar-env
/tmp/cougar-env/bin/pip install -r tools/cougar-studio/requirements.txt
out=tools/release-output/cougar-studio
/tmp/cougar-env/bin/python tools/cougar-studio/build.py "$out/profile-source.png" "$out/portrait-source.png"
nice -n 15 node tools/cougar-studio/review.mjs
```

Open Cougar.html directly in a browser. Drag to orbit, shift-drag to pan,
scroll to zoom and select Clay to inspect geometry. Review.png shows the
profile, quarter, rear and face. Front.png looks along the body axis.

Edit loft stations in torso in profile pixels and head in portrait pixels.
The third coordinate gives depth. Change the silhouette in clay first,
then check the coat in all views. The build samples colour once per vertex.
Hidden areas use mirrored colour and gradients. Some source lighting remains.
The face uses painted eyes over recessed sockets. The head overlaps the neck.
Recheck that join and whisker roots whenever the head changes.

The build reloads the GLB, checks eight closed meshes and verifies four paw
contacts within 1 mm. Sampling density drives memory and build time. Halving
the grid spacing costs roughly eight times the volume memory.

Cougar.glb is the static export under 20,000 triangles, including whiskers.
The builder saves the dense sculpt separately at master/Cougar.glb.
The body and head use 12,400 and 6,800 triangles respectively. Six closed
whiskers use 84 each. The export check counts triangles after reloading.
UV seams duplicate positions, so weld positions for topology checks only.
Keep the dense sculpt for colour transfer when retopologizing for animation. joints.json holds approximate joint chains in GLB coordinates
(metres, Y up, +X forward, +Z animal right). Use the spine and limb guides to
place bones, parent the head and whiskers, weight the body and test the neck,
elbows and hocks in flexion before reducing detail for the game. There is no
skeleton, skinning or motion in this export.

The master embeds a repeating directional grain texture over vertex colour.
reduce_mesh.py samples both into a shared 2048px atlas, with extra space
for the face. The reduced asset uses one coat material and carries normals
sampled from the master. Keep UVs and normals when importing it.
Detail shows the profile at face scale. Clay.png isolates form. When the
master screenshots are saved in master/ beside the viewer, review.mjs
also writes Comparison.png with the master above the current one.

Rebuild normals after the head rotation and Y reflection. Reusing cached
normals from sculpt coordinates leaves parts of the face dark in clay.
The reload check verifies finite normals, texture size and UV count.

## Animated study

After building the static model, run the commands below from the repo root.

```sh
/tmp/cougar-env/bin/python tools/cougar-studio/animate.py
nice -n 15 node tools/cougar-studio/motion-review.mjs
```

Open Cougar-Motion.html locally. Choose a clip, pause or drag the timeline.
Cougar-Motion.glb embeds the same six loops. This export rotates the head
and whiskers together into a forward bind pose. The static sculpt stays
unchanged. Run the rig builder against this particular mesh and joint guide.
Its tail weights depend on the tail separating from the haunch below 38 cm.
It expects tightly packed float positions, normals and uint32 indices.

The camera follows implied travel. To drive a moving character, advance it
along +X at the stance speed (travel divided by duty and clip duration).
The leap needs horizontal travel supplied by the host. Drink and Eat move
the neck and head, with no separate tongue or jaw rig. Bones use local
translation and rotation keys. Keep both when importing. The build checks
loop closure, paw contact, flight and muzzle clearance at baked keys.
Motion.png shows the sampled poses. This tool does not load the game.

## Game-style coat

The animated export calls coat.py after rigging. It paints directly into
the existing UV atlas from forward-facing bind coordinates. The colour
regions move with the skin. No game shader or additional geometry is needed.
The static master and static preview keep the original coat.

Run `nice -n 15 node tools/cougar-studio/style-review.mjs` after animate.py
to capture Style.png and Portrait.png from the animated viewer in Stand.

The animated study adds fullness after painting the coat. Adjust fuller_body
and softer_head in animate.py to tune the silhouette. The original bind pose
still drives weight assignment and UV painting. Recompute the change in
surface normals across welded seams and check the deformed soles and muzzle
when reshaping. Save the previous Style.png in slender/ before rebuilding
to get a two-row Rounder.png from style-review.mjs.

## Lower face fit

jaw.py holds 20 underside samples from the profile in the four-view style
sheet. It intersects the actual triangle edges with vertical planes and
smooths the residuals across the lower jaw. The RMS is an in-sample measure
of this curve only. It does not measure the eyes, lighting or other views.
Keep the lip groove and colour seam together via coat.lip_height. Check
the front and three-quarter projections for compression of the pads and
rerun contact tests after changing the chin.

For the close comparison, keep style-source.png and bridge/Brow.png in the
ignored output directory, then run
`nice -n 15 node tools/cougar-studio/brow-review.mjs`. Brow-review.png
shows the supplied views, previous model and current model from top to bottom.

## Rotary gallop

Cougar-Gallop.html opens the same animated GLB on Run. Use the 1× button
to cycle through half speed, quarter speed and normal speed. Run is in
place. To cancel planted paw travel in a moving host, advance 2.16 metres
per 0.46-second stride at normal speed. The right hind, left hind, left
front, right front sequence follows the rotary pattern reported for pumas
in [Biancardi & Minetti](https://doi.org/10.1242/jeb.073031). Timing and
amplitudes are artist-authored for the study rig.

After animate.py, run check_gallop.py with the same Python environment.
It reconstructs global joint motion from the exported animation and checks
footfall order, two suspensions, planted paw travel, head excursion,
trunk length change and closure. When pre-gallop/Cougar-Motion.glb is
available it also checks every buffer outside Run against the prior file.
Run `nice -n 15 node tools/cougar-studio/gallop-review.mjs` to exercise
the speed controls and capture twelve phases in Gallop.png.

## Walk

In the game this clip is used only for swimming. On land the cougar walks by
`js/render3d/animals/prowl.js` (decision 0077).

Walk uses the same stance speed on all four feet. To lift the rear paws
earlier, shorten both their stance time and travel proportionally. After
animate.py run check_walk.py with the same Python environment. If the
previous export is saved under pre-walk/, it checks the change in rear reach
and verifies the other five clips and geometry are unchanged.
Keep a previous Walk.png in pre-walk/ for comparison, then run
`nice -n 15 node tools/cougar-studio/walk-review.mjs` for matched frames. Without the still it renders only the current walk.

## Galloping tail

The first two tail guides are inside the haunch. Keep them aligned with
the pelvis and start the independent bend at guide 2. Integrate the turns
between guides to avoid compressing the free section into its root.
Run check_tail.py with the studio Python environment after animate.py.
It skins the exported vertices at all Run keys and checks for collapsed
edges and excessive stretch on the free tail. The mixed thigh patch still
stretches as the hind leg comes forward. With pre-tail/Cougar-Motion.glb
present it also verifies all non-tail tracks and all other clips match.
The older walk comparison excludes Run, which now has its own tail baseline.

## Neck join

The body and head overlap. Evaluate collar() on both final surfaces for
the shared normal, coat and neck/skull blend. The rest of the facial
markings stay in sculpt coordinates. Run check_neck.py for the exported
intersection and nice -n 15 node tools/cougar-studio/neck-review.mjs
for the coated and clay close-ups. With pre-neck/ saved, the older gait
checks verify the neck-only change separately before comparing their
historical buffers. The movement checks still run on the current export.

## Local Cascadia preview

From the repository root run `python3 -m http.server 8359 --bind 127.0.0.1`
and visit http://127.0.0.1:8359/tools/cougar-studio/game.html in a browser.
Reserve this origin for the preview. It boots the game with autosave off
and loads a staged restored Cascadia landscape in memory.

Walk and Run assign a trail and pace to a single adult using the game's
walking controller. Wild releases it to the simulation. Choosing a trail
again after Wild restarts the session. Drag to orbit. Show original compares
with the model in the current checkout. Follow restores the eye camera.
The preview swaps the visible animal in this renderer instance only.
Swimming and resting poses use the original mesh. The skinned study has
no paw IK and bypasses the game's instancing and distance detail levels.

The included Cougar.glb is the animated export. To update it after a rebuild,
copy tools/release-output/cougar-studio/Cougar-Motion.glb here as Cougar.glb.
Run `nice -n 15 node tools/cougar-studio/game-review.mjs` for a browser check
and screenshots. Append `--local` to check the running server on 8359.

# PNW coyote studio

The ignored packet at tools/release-output/wildlife/pnw/coyote holds the original four reference images, Blender revisions, game patch and isolated game under sculpt. Keep that packet. This source alone cannot reproduce the exact coat or the lab.

Follow wildlife workflow guide 4. Run master.py in a verified fresh Blender Lab scene, face.py on v04-loft and refine.py on v04-face. Execute each with its absolute __file__ set. The profile sheet uses millimetres with its origin at pixel (800,854). Blender is in metres with +X forward and +Z up. Export Master from v04.blend using wildlife-master.py to a fresh v04.ply. Use the external studio Python environment with numpy, fast-simplification, trimesh, xatlas, Pillow and scipy to run build.py then coat.py. Copy the three JS and PNG pairs into the lab assets/coyote together. The packed coordinate scale is 48 steps per third of a sheet unit in the decoder's design space (one packed step is 3/48 mm).

Run the workflow studio command with SCULPT_PYTHON set. check.mjs tests the renderer's level-water bend and writes bend.json for the live inspection shape key. The coyote bends with planted feet. Using a feline foreleg crouch here gives a misleading muzzle clearance. The original package.py is for the static v03 inspection only. Capture each revised pilot with a unique tag.

The production version uses the v04 mesh with a revised shoulder blend, elbow fold and crest. The lab patches predate these changes. For current motion, run the muzzle reach and bobcat drinking browser checks against the game. The studio check below targets the historical lab only.

## Motion review

The v04 lab uses gait.js as js/render3d/animals/coyote-gait.js. Keep the renderer and actor phase changes from the lab patch together. The brush membership bitset is baked from the connected component below the dock before UV seams are split. The cut must separate the hocks at every detail level.

Copy poses.mjs and motion.mjs into the isolated game's tools directory. From that game root run both scripts in low-priority Node. The latter uses the lab's coyote-motion.html capture page. The former reads back the real vertex shader in WebGL2 and writes the rest data and 108 samples per detail level to the packet. Run distance.py from that same working directory. It checks vertex clearance on the free brush, four staggered landings, two airborne intervals per gallop and ground support at the slower gaits. It cannot rule out every triangle intersection.

Run loops.py for the equal-speed GIFs. With v04.blend active, run animate.py in Blender Lab to save Coyote-v04.blend. Walk frames are 1–36 and gallop frames 37–72. The timelines are sampled shape keys from the renderer. Keep the master hidden and the separate drink study at zero for playback.

## Neck correction after v04

The lab and its full coyote.patch already contain the correction. To replay only this change on a fresh copy of the **v04 sculpt lab**, run `git apply --directory=tools/release-output/wildlife/pnw/coyote/sculpt tools/coyote-studio/neck.patch` from the repository root. The delta needs the v04 rig. Never apply it to the shared renderer by itself.

The old crop camera forced a reach while a feeding hunter used a pivot nod. Exercise headPose across stalk, bite, drink and recovery in check.mjs before trusting the board. The fitted slide moves the nape forward, leaves the lower shoulder in place and keeps tagged skull points rigid. Keep dipPoint, dipBend and muzzle-reach-check together. The studio rejects a fivefold stretch or compression in any sampled level. Inspect the side and quarter views even after a pass.

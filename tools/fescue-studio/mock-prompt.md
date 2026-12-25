# Roemer's fescue mock prompt

For Gemini in Cole's Chrome, sent with the approved cougar (`tools/release-output/cougar-studio/style-source.png` in the main checkout) attached for style only. Kept short, because Gemini fails on long prompts. One view, from a little above, so the ground between the bunches shows.

Form checked against: a densely tufted bunchgrass with blue-grey-green, partly waxy leaves and erect stalks ([UW propagation protocol](https://courses.washington.edu/esrm412/protocols/2003/FEID.pdf), [Puget Prairie Plants](https://wikis.evergreen.edu/pugetprairieplants/index.php/Festuca_roemeri)); stalks 35-100 cm tall ([USDA NRCS](https://webarchive.library.unt.edu/web/20080916010516/http://plants.usda.gov/factsheet/pdf/fs_fero.pdf)). Its real leaves are hair-thin; blades are asked for much broader than life so a bunch is one clear shape at play zoom.

## Three bunches, early summer

Create an image: a polished 3D game model of three separate bunches of Roemer's fescue (Festuca roemeri), a small wild prairie bunchgrass, in early summer. Use the attached cougar only for art style: its soft rounding, simplification, matte finish and gentle colour changes. Do not show the cougar or copy its colour. Each bunch is a small, dense, tidy tuft: about fifteen simple, tapering blades rising from one tight base, upright in the middle and arching outward all round to soft pointed tips, together making one clear rounded fountain outline. Above each tuft stand three or four thin, straight, pale straw stalks, about twice the height of the leaves, each ending in a small, narrow, slightly nodding seed head. The three bunches differ in size and stand apart, with bare ground clearly showing between them. Colour: muted blue-green to grey-green blades, paler at the tips, a little straw at the base. Simple enough for a very economical game model: few, broad blades, readable from the outline at 40 pixels tall. Not photorealistic, not faceted low-poly, no hair-thin blades, no lawn, no glossy plastic. Square image, seen from slightly above, all three bunches whole with comfortable margins, plain neutral grey studio floor, soft light from the upper left, soft contact shadows. No soil, pot, scenery, text or border.

Gives `mock-above.jpg` (Gemini, 2026-12-24, first try, not corrected; the two dark buttons in its corner are Gemini's page, not the picture). Right: separate bunches with bare ground between, one clear fountain outline, broad blades, straw stalks standing well above the leaves, straw at the base, soft matte finish.

To fix in the build: blades narrower, straighter and packed closer (these are wide and floppy, more like a spider plant); greyer, less mint; seed heads slimmer and closed (these look like wheat); stalks finer; the base tighter, without the neat ring of stubs; far fewer pieces at play zoom.

Status: approved by Cole (2026-12-24) and built with those fixes; Cole approved the plant in the game the same day.

## Today's plant, for the build

Measured 2026-12-24 with `performanceFixture('pnw', 'high')`, month 2:

- `G.tuft('grass')`: 52 triangles close, 12 at play zoom, two variants, 0.11-0.14 tall and about 0.25-0.35 across. No seed stalks at all, so stalks must come out of the same budget or be paid for with fewer tufts.
- About 7 tufts on a mature tile: about 360 triangles a tile close, 84 at play zoom. The fixture has 1,270 fescue tiles, 8,890 tufts of the map's 50,317. If all its groundcover were mature fescue: 63,700 tufts.
- Two in three tufts gather within 0.2 of one or two clump centres, the third scatters, so several tufts overlap into one bunch. A model that is a whole bunch could be drawn fewer to a tile, which would pay for stalks and show ground between bunches: hold the per-tile total, not only the per-model one.
- Wildrye shares the `grass` pools; hay stubble squashes the tuft's height (`hy`) and hides seed heads, so stalks need to be a separate piece (as `heads` or `seed`) that `stub` hides.

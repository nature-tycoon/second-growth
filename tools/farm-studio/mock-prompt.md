# Farm set mock prompt

One picture of the house, silo, shed and tractor side by side, to match the approved dairy barn (`tools/barn-studio/mock-barn.jpg`). Made with only that picture attached for style: the approved cougar sits outside the session's folders, so the upload was refused, and the barn picture was itself made from the cougar.

Real forms:
- House: plain wooden farmhouses with a front porch, as on the [Kapus Farm](https://clark.wa.gov/community-planning/kapus-farm) (rural vernacular, full-width front porch, cedar shake roof) and the [Nelson Farmhouse](https://clark.wa.gov/community-planning/nelson-farmhouse) (1891, original wood siding). Ours takes the barn's grey metal roof so the set matches.
- Silo: free-standing silos in the Snoqualmie Valley were built of fir, concrete or tile ([King County survey, 2008](https://dahp.wa.gov/sites/default/files/HistoricAgriculturalResources_of_EnumclawPlateau_KingCounty_2008.pdf)); concrete stave ones are known by their grey colour, metal hoops and round metal caps ([Pennsylvania field guide](https://www.phmc.state.pa.us/portal/communities/agriculture/field-guide/silo.html), general rather than Washington).
- Shed: a one-slope, open-fronted machine shed. Barns' lean-to sides held equipment too ([Hajo Folkerts Farm](https://clark.wa.gov/community-planning/hajo-folkerts-farm)). No survey describes the form in detail, so this is the common type.
- Tractor: a small early-1950s row-crop tractor (narrow hood, open seat, exhaust stack, big rear wheels, rear mudguards), no maker's shape, badge or lettering.

They replace `house` (3x2 tiles), `silo` (2x2), `shed` (2x2) and `tractor` (1x1) in `js/render3d/geometry/buildings.js`. Today's sizes: house body 2.55 x 1.6, walls .95, roof rise .75; silo .65 radius, 3.24 tall; shed 1.7 x 1.6, about .85 tall; tractor about .7 long.

## Prompt

Create one wide landscape image: four separate stylized 3D game models side by side, three-quarter view from slightly above, plain grey studio background. Match the red barn picture's colours, wear and soft, matte, simplified style. Do not show the barn. From left to right: a small plain wooden farmhouse, off-white boards, grey metal gable roof, red brick chimney, front porch; a round grey concrete silo with metal hoops and a grey metal dome; an open-fronted machine shed, faded red boards, one-slope grey metal roof; a small faded red 1950s farm tractor with an open seat. Large clear shapes, softened edges. No text, no logos, no grass.

Gemini, 2026-12-25, first try, no correction used: gives `mock-farm.jpg`.

Right: all four read at once and belong with the barn (faded red, grey metal with a little rust, pale trim); house with porch and brick chimney; silo with a grey dome in place of the orange one; open shed with a one-slope roof; tractor with no badge or lettering.

To change when building: house too short and toylike (stretch it along the ridge to fill 3x2, porch across most of the front); silo too squat (keep today's height, narrower, with more hoops); thin boards, roof seams, ladder rungs, window panes and tyre tread vanish at play zoom (fewer, wider, or left out); tractor engine and grille too detailed for its one tile (plain shapes, which also keeps it clear of any maker's look); colours start paler than the picture, as the barn's `RED`.

Status: picture approved by Cole (2026-12-25) and built with those fixes (`game-views.jpg`: before on the left, after on the right); Cole approved the finished models the same day.

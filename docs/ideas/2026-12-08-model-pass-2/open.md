# Model pass 2: open questions and new ideas

All 13 sessions landed on `claude/ideas-model-pass` (08f1fa32 … c0417364), on top of batch 1. Before/after images in `shots/s1`–`s13`, added to the batch 1 review page. Details per session in `s1.md`–`s13.md`.

## Decisions for Cole (recommended answer first)

### Worth a look in the pictures
- **Warthog head** redone after "majorly fucked up": tipped down whole about 29°, face slightly dished. *Look at `s3/warthog-close-headside-after.jpg`; if still off, say what reads wrong and it gets a photo fit.* (s3)
- **Cattle face carriage** now hangs about 56° down like the photos (main fix for the dog look). *Keep; `ang` -0.85 if too droopy.* (s7)
- **Rhino head depth** at about 0.85 of the photo's; deeper pushes the jaw into the forelegs when grazing. *Keep, judge at play zoom.* (s2)

### Small follow-ups recommended yes
- Bears (worst rump at 0.17 L) and tiger get the rump fix. (s1)
- Brahman's whole muzzle tip dark grey to black, as real. (s7)
- Cheetah tail spots-into-rings with a white tip. (s4)
- Ocelot pale ear fronts (a `pinna` option for it only). (s4)
- Coyote and red fox heads a little smaller (~0.9×), coyote muzzle longer; red fox black ear backs; gray fox's black eye-to-muzzle stripe. (s5)
- Crocodilian heads about a fifth shorter, photo-fitted (now 23% of length; real ~14%). (s8)
- Bluebells as a spike of hanging bells, after a perf-guard measurement (5–15 more draw calls in woodland); leave meadowsweet and ragwort. (s13)
- Recapture field-guide portraits for changed animals after review. (s9)

### Accepted as built unless Cole objects
- Rump at 0.03 L behind the hock for all; pig rump round enough; elephant left at 0.11 L. (s1)
- Sumatran rhino head same size as the black's; elephant drawn 20% and hippo 25% longer than their sim length. (s2)
- Kneeling warthog's hind legs lean back a little; tapir calves plain stripes (not spot rows); piglet stripes stop at the shoulders. (s3)
- Ocelot close-up +10%; leopard tail tip dark; spotted legs on leopard and cheetah. (s4)
- Canids fitted by eye; nubs and special tails left alone. (s5)
- Raccoon kin by eye; plain dark eyes on coati, opossum, civet (painted iris too costly); pangolin outline smooth; badger close-up +10%; coati muzzle band kept. (s6)
- Bison keeps its own head. (s7)
- Crocodilians' low resting body; iguana head 70% toward the big male; anole colour switches at once; displaying anole up to four extra draw calls on Atlanta. (s8)
- Howler's dark open mouth; roars at dawn plus whenever the recording plays; langur ring soft-edged; thumbs on the close-up only. (s9)
- Bird sizes kept compressed (9–17) so small birds stay visible; tawny owl's faint rings; jay's blue on the wing. (s10)
- Sea trout's X spots (a few shader lines in the existing fish marking). (s11)
- Dog rose and guelder rose habits skipped; crack willow crown twice as wide (sim reads crown reach; checks pass); other maps' wildflower leaves now share a seed. (s13)

## New ideas (nature-checked)

### Models
- Hippo onto `quadruped()` with a broad boxy head (about a quarter of its length; now looks small). (s2)
- Rhino legs: thick with a clear wrist and big three-toed feet. (s2)
- Equids' (pony, zebra) hind thigh top shows as a lump on the flank; give them the deer's tapered thigh. (s1)
- Canid neck-to-head ring: the pine marten's `neckPath` cure. (s5)
- Monkey limbs as one `tube` each (no elbow and knee seams, fewer triangles); ape hands (siamang, orangutan) via `monkeyHand`. (s5, s9)
- Chipmunk and vole onto a `loftBody` trunk. (s5)
- Otter onto `headLoft` like the raccoon kin. (s6)
- Pangolin forelegs scaled, big claws folded under. (s6)
- Cattle body longer (now 1.9× as long as deep; real ~2.4×) via `bodyLen`; painted brown cattle eyes on the close-up. (s7)
- Monitor head specks finer, iguana cheek shield set into the skin. (s8)
- Waders: slimmer S-necked egret, heavier heron, straight-necked stork; great spotted woodpecker smaller with red under the tail; chickadee's black bib; woodpigeon neck patch not a ring; harpy chest band and red kite wing bar fixed. (s10)
- Roach deeper-bodied than trout; butterflyfish's dorsal fin attached. (s11)
- Bobcat forelegs barred inside; ocelot's flatter muzzle bridge; leopard cat dots varied and in rows. (s4)

### Poses and small behaviour (drawing only)
- Peccary raises its crest when alarmed; Tamworth tail curls when relaxed. (s3)
- Spotted fawns (white-tailed, red, fallow deer, sambar) and faintly spotted lion cubs through `sprite.young`. (s3)
- Crocodilian high walk on land and gaping while basking. (s8)
- Siamang morning song with the throat sac swelling, like the howler's roar. (s9)
- A camera "moment" on a roaring howler at dawn the first time. (s9)

### Plants
- Coppiced hornbeam and hazel (many stems from one stool) for old Weald woodland; crack willows leaning by water; bent grass's purple seed haze in July. (s13)

### Tools
- A headless check pinning rump end against the hock and tail roots inside the body. (s1)
- Seed `play-profile` so before/after triangle counts compare. (s13)
- Motion sweep coverage for the toad, spring peeper, kingfisher, eagle, hermit and urchin. (s12)
- Review page option to turn off head shadows (horn shadows look like dents). (s7)
- The overlay page on port 8347 was serving a different checkout during s2; check which checkout the server runs from before photo fitting. (s2)

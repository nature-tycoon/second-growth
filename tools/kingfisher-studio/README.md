# Belted kingfisher (PNW), female

`Kingfisher-v04`, built fresh by Claude Code (2026-12-24) with the shared bird method in [robin-studio](../robin-studio/README.md). Cole approved it on 2026-12-24. Only two references were made, side and quarter, in Gemini before its daily limit. The front, rear, top and spread wing were built without one, from field guides and the jay's wing plan (`_tips`, `LEAD`, `COVER`), and Cole approved it without the missing views. The game draws it through `sculpted-bird.js`, `kingfisher.js` (rig and coat) and the generated `kingfisher-data.js`, chosen by `sprite.birdSculpt` in `js/data/animals-pnw.js`. The kingfishers of Sussex, Sumatra and the Amazon keep their own models.

The packet is `tools/release-output/wildlife/pnw/kingfisher` in the main checkout (not in git). `./all.sh PACKET Kingfisher-vNN` builds it and `./look.sh PACKET quick` is a coarse look; their board expects all six reference pictures. The review tools are the robin's, given `pnw:kingfisher`.

This folder holds only what is the kingfisher's own: `form.py` (every number), `face.py`, `coat.py`.

## Rules

- Field marks: a big head with a ragged double-pointed crest, a long thick dagger bill, slate blue-grey above, a full white collar, one slate breast band, a white spot before the eye, a small body on very short legs. It is a female, so a rusty band crosses the belly and runs down the flanks (the game's old model had it too). A male has none.
- It must not read as a jay (blue, long tail, small bill) or a Eurasian kingfisher (turquoise and orange). Keep the slate grey and the rust dull: the game's light saturates both.
- The markings are written twice, in `coat.py` (the Blender board) and `kingfisher.js` (per pixel in the game). Change both.
- The white patch on the outer wing is drawn by feather number (`FEATHER_ID`, robin-studio's README).
- The underwing's colours are lifted in `kingfisher.js` (`shade`). It is white, but it hangs in its own shadow and came out nearly black.
- The rusty flank tapers to a frayed point under the wing. Cut off straight it showed as a box whenever the wing was up.
- The crest lies back as the body levels out to fly (`rig.crest`).
- The wing hinges close to the spine (`ARM_ROOT`, `BEAT`), as on the crow, so nothing stands above the back on the downbeat.
- `SOLE` lifts the ground to 26, which shortens the legs below what the picture drew: a real one's legs hardly show.
- Its fishing is drawn by the `billFisher` trait (record 0030): hover, head-first plunge, splash, fish across the bill.
- `K` is in both `form.py` and `kingfisher.js`: change both. `sprite.size` stays 13: the simulation reads it.

## Open

- At its nest it sits in the water with the burrow's mouth under it: `nestSpot` in `js/sim/bird-nests.js` puts a bank nest 0.3 tiles toward the water, past the drawn edge. It is older than this model and shared by every `nestType: 'bank'` bird.

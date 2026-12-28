# 0079 Animals are ready before they're drawn

## Rules

- Load every painted animal coat through `js/render3d/animals/coat.js` (`wearCoat`, or `loadCoat` for a coat a shader samples itself, as the elk's). Never a `TextureLoader` in an animal's own file.
- Coats are plain RGBA8 (`NoColorSpace`); the shader turns them to light with `COAT_LIGHT`. A new shader that samples a coat must do the same, or the animal comes out pale. Don't mark one `SRGBColorSpace`: Chrome then holds up the page about 40 ms for a 2048 x 2048 coat, however it is sliced.
- Don't shrink a coat with `createImageBitmap`'s resize: that runs on the page and costs the same 40 ms. A worker isn't an option: `index.html`'s security policy has `worker-src 'none'` on purpose.
- A material with a coat sets `mat.userData.coatReady`, a promise of the texture.
- A new distant or close model goes through `Fauna.settle` and isn't drawn until its `ready` is true; the usual model stands in (`Fauna.distant`, `Fauna.closeUp`). A preparation that fails, or takes over 5 seconds, is drawn anyway.
- The usual model waits the same way (`Fauna.shown`), and what is prepared when is in 0081. `Actors.warmAnimals` prepares the usual and distant models only. Close coats take 10-20 MB of graphics memory each, so they load when first wanted.
- Shader-log hitches (`getProgramInfoLog`) happen on localhost only.
- Checks: `node tools/animal-idle-build-check.mjs`; a browser check that draws a sculpted animal, since a broken shader line shows only there.

## History

2026-12-27, from the [performance review](../performance-review-2026-12-27.md): the sculpted animals froze the game when first seen. Nine large species spawned one after another on the Northwest map, M5, 2x High, 5 s into play, two runs each:

| | Before | After |
| --- | ---: | ---: |
| Time lost to late frames | 482-483 ms | 238-246 ms |
| Worst frame: elk | 76-77 | 19 |
| Worst frame: cougar | 84-88 | 24-27 |
| Worst frame: bobcat | 68-75 | 26-27 |
| Worst frame: coyote | 45-52 | 29-30 |

(The live game of 2026-12-17 lost 266 ms, one run.) Close-up pictures of six animals differ by 0.12 of 255 or less.

What remains is mostly building a close model (about 33 ms, once per kind, in idle time) and rebuilding water, neither from the coats.

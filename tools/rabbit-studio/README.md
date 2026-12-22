# Brush rabbit (PNW)

`js/render3d/animals/brush-rabbit.js` and the generated `brush-rabbit-data.js` draw `Brush-v09` (v08 with a slimmer midsection, at Cole's request). Awaiting Cole's approval of the look (2026-12-22).

## Rebuild

The packet is `tools/release-output/wildlife/pnw/rabbit` (not in git): Cole's plates, the packed `.blend` masters and a worktree at `lab/`.

1. Copy the `.py` and `.sh` files here into the packet, beside the plates and `lab/`.
2. `./all.sh Brush-vNN` with a new name builds the master (`build.py`, `face.py`, `coat.py`), reduces three levels into `lab/` and captures the review boards.

## Style

The plates give proportions and where the markings sit. The coat is painted in the house style: a few warm, smooth colour areas with soft edges. A first version projected the plates' brushwork and shading onto the skin with hair strokes; Cole rejected it as too realistic. Run `style.mjs` (the rabbit beside the approved animals) before showing him any new coat.

## Motion and checks

It has its own hop, grazing reach and crouch (`rabbitMove`), so it has no shared neck dip. `tools/brush-rabbit-check.mjs` covers grazing in place of `muzzle-reach-check`, `ground-stride-browser-check` the planted soles, `live.mjs` the real map (`--bench`: draw time).

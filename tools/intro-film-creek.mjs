// The creek beyond PNW's north fence as the intro film was staged on it (tools/intro-film.mjs): it swings
// west at the fence, so the film's stage, the salmonberry opening at x 69 where the buck browses and the
// cougar creeps (intro-film-plan.mjs ANIMALS, x 67-71, rows -6 to -1), is dry ground. The game's own
// creek runs straight on through there (pnwNorthCreek in js/world.js, decision 0054).
import { mapCatalog } from '../js/biome.js';

const COURSE = [69, 68, 67, 66, 65, 64, 63, 63, 63, 63, 64, 64, 65, 65, 66];
// (every corner of the tiles the two animals run, creep and stand on keeps its ground)
const KEEP_FROM = { [-1]: 70, [-2]: 70, [-3]: 69, [-4]: 68, [-5]: 67, [-6]: 67, [-7]: 67 };

/** Lays the film's course in place of the game's: call before making a PNW game. */
export function useFilmCreek() {
  Object.assign(mapCatalog('pnw').definition, {
    northCreek: y => COURSE[Math.min(COURSE.length - 1, Math.max(0, -y))],
    northCreekKeep: (vx, vy) => vy >= -7 && vy <= -1 && vx <= 73 && vx >= KEEP_FROM[vy]
  });
}

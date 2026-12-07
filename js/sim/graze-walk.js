// A grazing herd moves on as cattle do: a few slow steps with heads down, cropping as they go,
// not a trot from one standing spot to the next (Cole, 2026-12-06: longhorns hardly moved, then
// trotted a few steps to their place in the herd). A short hop (GRAZE_HOP tiles or fewer) that a
// herd grazer (trait idleEat 'graze') takes on its own ground is a graze-walk (a.grazeWalk): it is
// walked at GRAZE_PACE of its walking pace, and drawn with the head down (actors-ground.js
// headPose). Anything longer, any errand (water, a trip, a range goal, leaving, a dash for cover)
// and migrating herds (crossing: they graze as they go by their own rule, 0052) walk as before, and so
// does one thirsty enough to drink (a herd drifting off at half pace carried thirsty followers away from
// the bank: animal-positioning-check's crowded-shore elephants never drank).
// Family herds (deer, elk) keep their own following rules (animal-trails.js) and are left out.
// A follower graze-walks only while its leader stands grazing: one catching up with a leader on
// the move, or crowding down to the water where the leader drinks, still trots (a.follow, 1.3).
import { trait } from '../data/animal-kinds.js';
import { drinkEvery } from './home-range.js';

export const GRAZE_HOP = 3;
export const GRAZE_PACE = 0.5;

// After an idle animal picks its next move: is that a graze-walk?
export function markGrazeWalk(wl, a, def) {
  const lead = a.follow ? wl.herdLeader(a) : null;
  a.grazeWalk = (!lead || lead === a || lead.state !== 'walk' && !(lead.drinkT > 0) && !lead.waterTrip) && a.state === 'walk' && def.herd && !def.familyHerd && !def.crossing && trait(def, 'idleEat') === 'graze' &&
    a.path?.length > 0 && a.path.length <= GRAZE_HOP && !a.run && !a.dash && a.trip == null && !a.waterTrip && !a.leaving && a.range?.goal == null &&
    !(wl.drinks(def) && a.thirst > drinkEvery(wl, a, def) * 0.5); // (thirsty enough to drink at a bank: it walks on at its own pace, not grazing, so it reaches the water)
}

// Its walking step right now: still on that short hop, not startled into a dash.
export const grazeWalking = a => a.grazeWalk && a.state === 'walk' && !a.run && !a.dash && a.path?.length > 0 && a.path.length <= GRAZE_HOP;

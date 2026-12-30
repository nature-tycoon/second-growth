# Pond and wildlife review

[Plan and session list](plan.md) · [Local game](http://localhost:8347/)

## Wildlife

- **Cougar** · Cole accepted the [tail close-up](s9f.html). Keep that walk.
- **Bobcat** · [Compare the walks](s10b.html) around frame 11. Does the front of the thigh look natural as the paw comes forward? The chest and flank pull less. The knee still looks pointed at full bend.
- **Coyote** · [Compare the walks](s11b.html) at frames 1 and 12. Does the shoulder carry the step more naturally? I recommend the new attachment. The lower leg stays together throughout recovery.
- [Heron captions](s1.md), [coho jump spacing](s2.md), [day roosts](s3.md) and [stalk escapes](s4.md) passed staged checks. Watch a spotted prey animal leave before the cat stands. A hunter can still withdraw unseen.
- [Small mammals](s5.md) now give large ground hunters room. I recommend keeping the one-step response and checking Atlanta across more seeds before balancing. The five-seed median bat count fell to zero after this change. The rule applies only on foot. A causal link is unresolved.

## Rendering

- [Pond](s6-pond.png) · Keep the subtle ripples across calm stretches and directional highlights. The [reference](pond.png) came from a different save.
- [Night trees](s7-night.jpg) · Keep the darker fog. It leaves sunset and daylight unchanged.
- [Fire before](s8-before.jpg) and [after](s8-after.jpg) · Keep the lighter smoke over small burns so the ground remains readable. [Performance measurements](s8.md) cover desktop. Phone GPU performance remains unverified.

## Other observations

The bobcat's seated waist pinches at rest. The coyote's far foreleg has a sharp colour boundary below the chest. Check both separately at the next model review. Neither comes from the new walk settings.

## Verification and cost

The combined headless run passed all 214 scripts. It started after the cougar hip revision. Subsequent cougar edits have separate focused checks.

Worker readings in fresh / total tokens follow. The full wildlife workflow tracker could not isolate these animation sessions, so these are animal-cost readings. The bobcat crossed the total target during repeated verification. The cougar crossed both targets during the initial diagnosis and repeated visual checks, with additional work for Cole's follow-ups.

| Animal | Baseline | First implementation | First verification |
| --- | --- | --- | --- |
| Cougar | 21,190 / 343,900 | 26,890 / 576,239 | 32,769 / 924,380 |
| Bobcat | 5,025 / 79,001 | 13,568 / 205,667 | 22,303 / 534,352 |
| Coyote | 15,449 / 190,477 | 16,320 / 268,501 | 19,931 / 474,001 |

The cougar worker recorded 91,276 fresh and 4,768,843 total through the tail diagnosis. This excludes the parent finishing the tail and verifying the final curve. No separate parent counter isolates this species.

After the follow-up passes, the bobcat worker reported 88,178 fresh and 1,278,739 total tokens, and the coyote worker reported 52,499 fresh and 999,180 total. Both include the earlier walk reviews and repeated context on resumption. They exclude the parent’s shared verification and coyote hock correction.

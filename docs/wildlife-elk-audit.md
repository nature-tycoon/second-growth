# Roosevelt elk workflow audit

The elk session through local integration at `4e2b4712` illustrates why the
workflow measures one species across approvals. These are local Codex token
counters from the first cost start to the end of integration, split at the
next two tag starts. The later workflow audit is excluded.

| Interval | Calls | Fresh | Including cached input |
|---|---:|---:|---:|
| Cow and gait corrections | 87 | 115,853 | 6,620,954 |
| Bull and seasonal looks | 47 | 64,809 | 6,868,930 |
| Integration and verification | 116 | 207,893 | 13,784,823 |
| Total | 250 | 388,555 | 27,274,707 |

Of 247 tool returns, 71 embedded images were returned and 102 model calls
processed over 100k tokens each. Cached context accounted for 98.6% of the
total. Those counts include necessary evidence. They do not measure how much
work could have been skipped. Reading another long log in the same session
also increases later context cost.

- Use one command per batch, write logs locally and print failures plus totals.
  Keep the command, revision, changes since the last run and next action in
  the handoff. After approval, reuse locked captures and the approved source.
- Inspect one diagnostic sheet first. Two looks, three poses and three views
  took 0.68 s in one Chrome page versus 5.68 s for six runs saving 18 separate
  full-resolution JPGs on this Mac. This is a lower-resolution diagnostic.
  Keep final review images, motion loops and timing benchmarks separate.
- Check grazing and rest with the game shader. A studio-only check missed a
  crease in the neck. Test hoof contact at both speeds and crowd slowdowns.
  Draw a mixed herd through zoom changes while upcoming seasonal looks load.
  Inspect browser errors as well as visible instance counts.
- For the runtime performance comparison, hold seed and camera fixed. Normal
  play measured 59.5 then 59.4 fps, top speed 59.8 then 58.0 in single local
  runs. Repeat noisy comparisons before attributing a change to a model.
  Faster review captures do not imply faster gameplay.

## Example of a measured herd

The original cow packet treated every slot as a cow. The bull study had its
own caps. Preserve both. For a combined packet, take the original per-look
limits and apply the observed mix in each scene. This excerpt covers the hard
antler season. Add the other looks, normal play, Watch and any extra scenes
before checking.

```json
{
  "caps": [2800, 4000, 10600],
  "lookCaps": { "elk:male": [3990, 5300, 14000] },
  "scenes": {
    "dense": {
      "visible": [0, 17, 0],
      "mix": { "elk": [0, 7, 0], "elk:male": [0, 10, 0] },
      "limit": 83144
    }
  }
}
```

The original usual models cost 7 × 4,232 + 10 × 5,352 = 83,144 triangles.
The shipped models cost 7 × 3,970 + 10 × 5,270 = 80,490. All eight recorded
season and camera combinations stayed within their original mixed costs.
A different fixture needs its own observations. Check an additional
worst-case group if the composition can vary. A headless close camera can
still draw the usual model while browser detail builds wait for idle time.

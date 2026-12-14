# Can salmon reach the creek above the road?

Try `?intro=0&creek=1` on localhost in a fresh PNW Free Play opening.
After the opening and any time-lapse, Check fish passage takes the player
to Inspect on the first creek tile above the road. It sits in the tracker
for 30 seconds or until used, then inside the expanded goals once available.

The preview records the original disconnected creek above the road on this map.
It asks the live water model about access. Once a game day it checks for an
adult spawner on the upstream stretch during a run, including during time-lapse.
This can miss a brief visit between samples. A positive observation stays for
this session only. Reloading a save does not restore the experiment.

Run `node tools/creek-question-check.mjs` to check that a run in the river
alone does not qualify. The check supplies suitable habitat to exercise swimming.
The preview leaves habitat, arrival and movement to the game.

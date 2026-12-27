#!/bin/sh
# all.sh PACKET REV : build the three insects, their master (.blend, .ply) and the game's data. Use a new REV each time.
cd "$(dirname "$0")"
nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --offline-mode --python-exit-code 1 -P build.py -- "$1" "$2" "$PWD/../../js/render3d/animals/sculpted-insects-data.js" 2>&1 | grep -E "LOD|rror|line "

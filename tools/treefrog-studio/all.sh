#!/bin/sh
# [FROG=redlegged] all.sh PACKET REV : full build, matching PLY, three game levels, boards. Use a new REV each time.
cd "$(dirname "$0")"; P="$1"; B="nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --offline-mode"
./look.sh "$P" $2 3
$B "$P/$2.blend" --python-exit-code 1 -P ../wildlife-master.py -- Master "$P/$2.ply" 2>&1 | grep rror &
$B "$P/$2.blend" --python-exit-code 1 -P reduce.py -- "$P" "$PWD/../../js/render3d/animals/${FROG:-treefrog}-data.js" 2>&1 | grep -E "LOD|rror|line " &
wait

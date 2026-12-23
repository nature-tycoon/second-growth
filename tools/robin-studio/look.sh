#!/bin/sh
# look.sh PACKET REV [voxel=4] : quick build and a board beside the references
cd "$(dirname "$0")"; export BIRD="${BIRD:-$PWD}"; P="$1"; B="nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --offline-mode"
$B --python-exit-code 1 -P build.py -- "$P" $2 ${3:-4} 2>&1 | grep -E "MASTER|Error|line "
$B "$P/$2.blend" --python-exit-code 1 -P clay.py -- "$P/clay" side,quarter,front,rear,top,open,headside,headquarter,headfront 2>&1 | grep Error &
$B "$P/$2.blend" --python-exit-code 1 -P clay.py -- "$P/coat" side,quarter,front,rear,top,open,openfront,headside,headquarter,headfront coat 2>&1 | grep Error &
wait; I=""; for v in side quarter front rear top; do I="$I $v.png clay-$v.png coat-$v.png"; done
cd "$P"; $B -P "$OLDPWD/sheet.py" -- "$P/Board.png" 3 560 315 $I flight.png coat-open.png coat-openfront.png coat-headside.png coat-headquarter.png coat-headfront.png 2>&1 | grep Error

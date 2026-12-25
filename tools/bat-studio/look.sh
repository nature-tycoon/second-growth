#!/bin/sh
# look.sh PACKET REV [voxel=4] : quick build and pictures of it, clay and coat
cd "$(dirname "$0")"; P="$1"; B="nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --offline-mode"
$B --python-exit-code 1 -P build.py -- "$P" $2 ${3:-4} 2>&1 | grep -E "MASTER|Error|line "
V=side,front,quarter,rear,above,below,headside,headquarter,headfront
$B "$P/$2.blend" --python-exit-code 1 -P clay.py -- "$P/clay" $V 2>&1 | grep Error &
$B "$P/$2.blend" --python-exit-code 1 -P clay.py -- "$P/coat" $V coat 2>&1 | grep Error &
wait; I=""; for v in side front quarter rear above below headside headquarter headfront; do I="$I clay-$v.png coat-$v.png"; done
cd "$P"; $B -P "$OLDPWD/../robin-studio/sheet.py" -- "$P/Look.png" 4 560 315 $I 2>&1 | grep Error

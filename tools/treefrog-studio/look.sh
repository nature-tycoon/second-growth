#!/bin/sh
# [FROG=redlegged] look.sh PACKET REV [voxel=5] : quick build and a board beside the references
cd "$(dirname "$0")"; P="$1"; B="nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --offline-mode"
$B --python-exit-code 1 -P build.py -- "$P" $2 ${3:-5} 2>&1 | grep -E "MASTER|Error|line "
$B "$P/$2.blend" --python-exit-code 1 -P clay.py -- "$P/clay" side,quarter,front,rear,top 2>&1 | grep Error &
$B "$P/$2.blend" --python-exit-code 1 -P clay.py -- "$P/coat" side,quarter,front,rear,top,headside,headquarter,headfront,low coat 2>&1 | grep Error &
wait; I=""; for v in side quarter front rear top; do I="$I $v.png clay-$v.png coat-$v.png"; done
R="$PWD"; cd "$P"; $B -P "$R/../turtle-studio/sheet.py" -- "$P/Board.png" 3 560 315 $I coat-headside.png coat-headquarter.png coat-headfront.png 2>&1 | grep Error
true

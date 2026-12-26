#!/bin/sh
# look.sh PACKET REV : quick build and a board beside the references (about 15 seconds)
cd "$(dirname "$0")"; P="$1"; B="nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --offline-mode"
$B --python-exit-code 1 -P build.py -- "$P" $2 2>&1 | grep -E "MASTER|Error|line "
$B "$P/$2.blend" --python-exit-code 1 -P clay.py -- "$P/clay" headside,headtop,headfront,headquarter,headlow 2>&1 | grep Error &
$B "$P/$2.blend" --python-exit-code 1 -P clay.py -- "$P/coat" side,rear,headside,headtop,headfront,headquarter coat 2>&1 | grep Error &
wait; R="$PWD"; cd "$P"; $B -P "$R/../turtle-studio/sheet.py" -- "$P/Board.png" 3 560 315 head.png clay-headside.png coat-headside.png top.png clay-headtop.png coat-headtop.png front.png clay-headfront.png coat-headfront.png quarter.png clay-headquarter.png coat-headquarter.png side.png coat-side.png coat-rear.png 2>&1 | grep Error
true

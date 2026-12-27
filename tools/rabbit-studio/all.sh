#!/bin/sh
# all.sh REV [boards] : build, export, reduce into lab/, then the review boards
cd "$(dirname "$0")"; P="$PWD"; B="nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --offline-mode --python-exit-code 1"; R=$1; shift
$B --python build.py -- $R 2>&1 | grep -E "MASTER|Error|line "
$B $R.blend --python lab/tools/wildlife-master.py -- Master "$P/$R.ply" 2>&1 | grep "rror" &
$B $R.blend --python clay.py -- "$P/coat" headside,headquarter,headfront 2>&1 | grep "rror" &
$B $R.blend --python reduce.py 2>&1 | grep -E "LOD|Error|line " &
wait; cd lab
for k in ${@:-face compare motion}; do nice -n 15 node tools/rabbit-studio/review.mjs $k 2>&1 | tail -5 & done; wait

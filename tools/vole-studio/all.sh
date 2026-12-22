#!/bin/sh
# all.sh REV : rebuild, export, reduce, then every quick check at once
cd "$(dirname "$0")"; B="nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --offline-mode"; P="$PWD"
$B --python-exit-code 1 --python build.py -- $1 2>&1 | grep -E "MASTER|Error|line "
$B $1.blend --python-exit-code 1 --python lab/tools/wildlife-master.py -- Master "$P/$1.ply" 2>&1 | grep "rror" &
$B $1.blend --python-exit-code 1 --python clay.py -- "$P/coat" headside,headquarter,headfront 2>&1 | grep "rror" &
$B $1.blend --python-exit-code 1 --python reduce.py 2>&1 | grep -E "LOD|Error|line "
wait; cd lab
node tools/wildlife-workflow.mjs measure vole 2>&1 | tail -3 | cut -c1-300 &
node tools/vole-studio/check.mjs &
nice -n 15 node tools/vole-studio/review.mjs 2>&1 | tail -5 &
wait

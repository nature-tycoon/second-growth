#!/bin/sh
# go.sh REV sheet.png : build, clay views, side-by-side sheet
set -e; cd "$(dirname "$0")"; P="$PWD"; B="nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --offline-mode"
$B --python-exit-code 1 --python build.py -- $1 2>&1 | grep -E "MASTER|Error|line " || exit 1
$B $1.blend --python-exit-code 1 --python lab/tools/wildlife-master.py -- Master "$P/$1.ply" 2>&1 | grep -E "Error|rror:" || true
$B $1.blend --python-exit-code 1 --python reduce.py 2>&1 | grep -E "LOD|EYEC|Error|line "
$B $1.blend --python-exit-code 1 --python clay.py -- "$P/coat" side,quarter,front,rear,headside,headquarter,headfront 2>&1 | grep -E "Error|line " || true
$B --python-exit-code 1 -P sheet.py -- "$P/$2" 3 520 347 "$P/side.png" "$P/quarter.png" "$P/front.png" "$P/coat-side.png" "$P/coat-quarter.png" "$P/coat-front.png" "$P/coat-headside.png" "$P/coat-headquarter.png" "$P/coat-headfront.png" "$P/coat-rear.png" 2>&1 | grep Error || true

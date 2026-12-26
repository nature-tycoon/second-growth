#!/bin/sh
# sheet.sh DIR : live.mjs's pictures as one board per view, before on the left, after on the right
cd "$1"; for v in play close eye; do /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P "$OLDPWD/tools/robin-studio/sheet.py" -- "$1/Board-$v.png" 2 800 480 $v-fly-before.jpg $v-fly-after.jpg $v-rest-before.jpg $v-rest-after.jpg 2>&1 | grep Error; done

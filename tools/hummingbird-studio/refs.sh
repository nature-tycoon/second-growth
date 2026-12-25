#!/bin/sh
# refs.sh PACKET VIEW... : puts PACKET/refs/VIEW.jpeg on the working canvas (they already stand at row 668) as PACKET/VIEW.png
P="$1"; shift; cd "$(dirname "$0")"
for v in "$@"; do /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P ../robin-studio/sheet.py -- "$P/$v.png" 1 1344 756 "$P/refs/$v.jpeg" 2>&1 | grep -i error; done

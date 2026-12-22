#!/bin/sh
# b.sh script.py args... | b.sh scene.blend script.py args... : quiet, low-priority, offline Blender
case "$1" in *.blend) scene=$1; shift;; *) scene=;; esac
script=$1; shift
nice -n 15 "${BLENDER_PATH:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup --offline-mode ${scene:+"$scene"} --python-exit-code 1 --python "$script" -- "$@" 2>&1 | grep -vE "^Blender|^$|^Saved|^Time|^Fra:|^Info"

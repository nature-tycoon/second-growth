#!/bin/sh
# Start a dedicated Blender Lab session or replay a saved revision offline.
set -eu
blender=${BLENDER_PATH:-/Applications/Blender.app/Contents/MacOS/Blender}
case "${1:-}" in
  live)
    shift
    if [ "$#" -gt 1 ] || { [ "$#" = 1 ] && [ ! -f "$1" ]; }; then
      echo "Expected an optional existing .blend file" >&2
      exit 2
    fi
    if [ "$#" = 1 ]; then set -- "$(realpath "$1")"; fi
    exec nice -n 15 "$blender" --disable-autoexec --online-mode "$@" --python-exit-code 1 --python-expr '
import bpy
prefs = bpy.context.preferences.addons["bl_ext.user_default.mcp"].preferences
if prefs.host not in ("localhost", "127.0.0.1") or prefs.port != 9876:
    raise RuntimeError("Expected Blender Lab on localhost:9876")
if bpy.ops.blmcp.server_start() != {"FINISHED"}:
    raise RuntimeError("Could not start Blender Lab")
'
    ;;
  batch)
    shift
    if [ "$#" -ge 2 ] && [ -f "$1" ] && [ -f "$2" ]; then
      scene=$1
      script=$2
      shift 2
      exec nice -n 15 "$blender" --background --factory-startup --offline-mode --disable-autoexec "$scene" --python-exit-code 1 --python "$script" -- "$@"
    fi
    ;;
esac
echo "Usage: $0 live [scene.blend] | batch scene.blend script.py [args...]" >&2
exit 2

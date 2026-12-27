#!/bin/sh
# shots.sh SCENE PACKET OUT.png view,view.. [OUT.png views]... : comparison sheets, one Blender per sheet, run together
c=$1; p=$2; shift 2
while [ $# -gt 1 ]; do ./b.sh "$c" look.py "$p" "$1" "$2" | grep -iE "error|line [0-9]" & shift 2; done; wait; exit 0

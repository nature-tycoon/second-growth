#!/bin/sh
# levels.sh MASTER.blend OUTDIR : far, usual and close side by side (caps are far below the old model's 7292/14360/38949)
mkdir -p "$2"; cd "$(dirname "$0")"
./b.sh "$1" lod.py "$2" Far 4000 256 | grep -E "LEVEL|rror|line [0-9]" &
./b.sh "$1" lod.py "$2" Usual 8000 512 | grep -E "LEVEL|rror|line [0-9]" &
./b.sh "$1" lod.py "$2" Close 18000 1024 | grep -E "LEVEL|rror|line [0-9]" &
wait

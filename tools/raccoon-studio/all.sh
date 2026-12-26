#!/bin/sh
# all.sh PACKET REVISION : build a new master, then lock drinking, export and reduce it side by side (about a minute)
set -e; cd "$(dirname "$0")"; p=$1; r=$2; t=$(mktemp -d)
STEP=${STEP:-2.4} ./b.sh build.py "$p" "$r" | grep -E "MASTER|rror|line [0-9]"
cp "$p/$r.blend" "$t/m.blend"                                   # the pose step saves into the master, so the others read a copy
./b.sh "$p/$r.blend" pose.py "$p" "$r" --lock | grep -E "frames|Created|rror" &
./b.sh "$t/m.blend" ../wildlife-master.py Master "$p/$r.ply" | grep -i "rror" &
./levels.sh "$t/m.blend" "$p/levels" & wait
cp "$t/m.blend" "$p/levels/clay.blend"; rm -r "$t"

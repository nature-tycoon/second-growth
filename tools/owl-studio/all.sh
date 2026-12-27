#!/bin/sh
# all.sh PACKET REV : full build, PLY, three game levels, board, with the shared bird scripts
cd "$(dirname "$0")"; BIRD="$PWD" exec ../robin-studio/all.sh "$@"

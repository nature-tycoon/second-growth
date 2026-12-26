#!/bin/sh
# look.sh PACKET REV [voxel] : quick build and board, with the shared bird scripts
cd "$(dirname "$0")"; BIRD="$PWD" exec ../robin-studio/look.sh "$@"

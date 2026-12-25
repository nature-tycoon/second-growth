#!/bin/sh
# look.sh PACKET REV : a coarse look, on this bird
cd "$(dirname "$0")"; BIRD=$PWD exec ../robin-studio/look.sh "$@"

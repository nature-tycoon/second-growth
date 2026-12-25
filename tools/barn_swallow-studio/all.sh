#!/bin/sh
# all.sh PACKET REV : the shared build, on this bird
cd "$(dirname "$0")"; BIRD=$PWD exec ../robin-studio/all.sh "$@"

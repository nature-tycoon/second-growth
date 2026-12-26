#!/bin/sh
# export.sh PACKET : write the three saved levels into assets/raccoon for the game
cd "$(dirname "$0")"; for l in Far Usual Close; do ./b.sh "$1/levels/$l.blend" game.py "$1/levels" "$PWD/../../assets/raccoon" $l 2>&1 | grep -E "GAME|tail|rror" & done; wait

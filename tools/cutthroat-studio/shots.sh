#!/bin/sh
# shots.sh PACKET TAG KEY : review pictures of the game model, tiled into Look.jpg
cd "$(dirname "$0")/../.."; P="$1"; T=$2; K=${3:-cutthroat}
nice -n 15 node tools/animal-shots.mjs pnw:$K "$P" $T --no-bench --models=close,detail,far 2>&1 | grep -E "triangles|rror"
I=""; for v in side quarter rear head headside front walk golden game; do I="$I $K-close-$v-$T.jpg"; done; for v in side quarter game; do I="$I $K-detail-$v-$T.jpg"; done; for v in side quarter game; do I="$I $K-far-$v-$T.jpg"; done
R=$PWD; cd "$P" && node "$R/tools/cutthroat-studio/tile.mjs" Look.jpg 3 560 420 $I

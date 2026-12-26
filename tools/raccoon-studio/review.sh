#!/bin/sh
# review.sh PACKET : redraw Comparison.png, FaceReview.png and Levels.png from the saved levels
cd "$(dirname "$0")"; P=$1; F=$P/shots; R=$P/raccoon-close; mkdir -p "$F"
./shots.sh "$P/levels/Close.blend" "$P" "$F/a.png" side,quarter,front,rear "$F/b.png" headside,headquarter,headfront,pawfront &
./shots.sh "$P/levels/clay.blend" "$P" "$F/clay.png" headside,headquarter,headfront &
./b.sh "$P/levels/Close.blend" look.py "$P" "$F/drink.png" side,quarter --drink | grep -i "rror" &
(./shots.sh "$P/levels/Far.blend" "$P" "$F/far.png" side; ./shots.sh "$P/levels/Usual.blend" "$P" "$F/usual.png" side) & wait
./b.sh board.py "$P/Comparison.png" 620 414 3 "$P/side.png" "$R-side-before.jpg" "$F/a-side.png" "$P/quarter.png" "$R-quarter-before.jpg" "$F/a-quarter.png" "$P/front.png" "$R-front-before.jpg" "$F/a-front.png" "$P/rear.png" "$R-rear-before.jpg" "$F/a-rear.png" &
./b.sh board.py "$P/FaceReview.png" 620 414 3 "$P/front.png@.345,.0195,.3125,.3125" "$F/clay-headfront.png" "$F/b-headfront.png" "$P/quarter.png@.6445,.0977,.2734,.2734" "$F/clay-headquarter.png" "$F/b-headquarter.png" "$P/side.png@.703,.117,.254,.254" "$F/clay-headside.png" "$F/b-headside.png" &
./b.sh board.py "$P/Levels.png" 620 414 3 "$F/far-side.png" "$F/usual-side.png" "$F/a-side.png" "$F/b-pawfront.png" "$F/drink-side.png" "$F/drink-quarter.png" & wait

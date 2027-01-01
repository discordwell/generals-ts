#!/bin/bash
# What the better ground, snow, tracks and our own soldiers take a real graphics card, each with and without. Some eight minutes, without a window; nothing else should use the card meanwhile.
#
#   bash tools/draw/cost.sh FOLDER          FOLDER as for tools/play.ts. CARD= before it draws with the processor: only to see that it runs
set -u
folder=$1 card=${CARD---card}
play() { # NAME ENHANCE MAP STEP...
  local name=$1 enhance=$2 map=$3; shift 3
  node tools/play.ts "$folder" --draw new $card --large --enhance "$enhance" --settings best --size "${SIZE:-2880x1800}" --ratio 2 --pictures 60 --map "$map" "$@" times 2>&1 | grep -E 'on the screen|the card took|rror' | sed "s/^/$name, $enhance: /" | cut -c1-400
}
# The ground: without ours, with ours, and with all
for enhance in 100 300 324; do play 'grass, 300 in a fight' $enhance 'green pastures' 'armies 150' 'wait 200' 'sleep 5'; done
# Snow: without its form, things and air, and with them
for enhance in 800324 324; do play 'snow, 1,000 in a fight' $enhance 'winter wolf' 'armies 500' 'wait 200' 'sleep 5' 'pace 10 fight'; done
# 1,000 tanks that all drive: with our tracks, then the same without drawing them
play 'tracks, 1,000 that drive, and then without the tracks' 324 'tournament desert' 'many block 1000' 'wait 60' 'pace 12' times 'there (player.crate.pressTracks = () => {}, player.crate.drawTracks = () => true, 1)' 'pace 12'
# 2,000 men: the original's, and ours with all
for enhance in 000 324; do play '2,000 men in a fight' $enhance 'tournament desert' 'men 2000' 'wait 60' 'sleep 6' 'men fight' 'wait 120' 'pace 8'; done

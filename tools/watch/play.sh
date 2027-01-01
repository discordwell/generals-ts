# main as people play it: with the engine in Rust and with the one in TypeScript, from the menu on, a game saved and loaded, a room of two
. "$(dirname "$0")/head.sh"
[ -d "$Z" ] || { echo 'ZEROHOUR is no folder'; exit 75; }
if wants build || wants thin: || wants room; then
  # Both: a page for which one is missing waits for the build that is made behind main (tools/rust/built.ts).
  # Not FAST=1, as players get it: then the whole engine is compiled as one again and again, which takes minutes, for the same game.
  { rust/x wasm web && rust/x wasm drawpage; } > "$out/build.txt" 2>&1 || { bad build "$(grep -A6 -m1 '^error' "$out/build.txt" || tail -5 "$out/build.txt")"; echo @done; exit; }
  took build
fi
# thin STEPS: each such list in a game of its own, since what one step leaves behind is in the way of another
thin() {
  local log=$out/thin-${1%%,*}.txt code blind=--blind
  # From the menu with everything that is drawn: is there a picture, and does it go on?
  [ "$1" != menu ] || blind=
  timeout 900 node tools/thin.ts "$Z" $blind --out "$out/shots-${1%%,*}" --only "$1" 2>&1 | while IFS= read -r line; do echo "$(($(date +%s) - began)) $line"; done > "$log"; code=${PIPESTATUS[0]}
  # A line "-- STEP" stands before what each step finds.
  awk '$2 == "--" {step = $3} $2 == "NO" {$1 = $2 = ""; print step $0}' "$log" | while read -r step what; do bad "thin:$step" "$what"; done
  # It has broken off: at which step?
  grep -qE '^[0-9]+ NO ' "$log" && [ $code != 124 ] || [ $code = 0 ] || bad "thin:$(awk '$2 == "--" {step = $3} END {print step ? step : "start"}' "$log")" "breaks off ($code): $(grep -m3 -E 'Error: |panicked|\[page\]' "$log"; tail -2 "$log")"
  echo "thin $1: $(grep -cE '^[0-9]+ yes' "$log") yes, $(awk '$2 == "--" {print $3 " " $1}' "$log" | tr '\n' ' ')and $(tail -1 "$log" | cut -d' ' -f1)"
}
robot() {
  local log=$out/robot.txt
  timeout 900 node tools/robot.ts "$Z" --blind --visit --frames 5000 --minutes 10 > "$log" 2>&1 || bad robot "$(grep -m3 -E 'FAULT|Error' "$log" || tail -3 "$log")"
  took robot
}
# All steps that there are, also those that are newer than this file
all=$(sed -n '/^const steps/,/^const extra/s/^  async \([a-z]*\)().*/\1/p' tools/thin.ts | grep -vxE 'fight|inside|small|win' | tr '\n' ',')
lists=()
for list in menu "${all%,}" fight,inside small win; do
  some=; for step in ${list//,/ }; do wants "thin:$step" && some=$some,$step; done
  [ -z "$some" ] || lists+=("${some#,}")
done
for list in ${lists[@]+"${lists[@]}"}; do thin "$list" & done
if wants robot; then robot & fi
wait; took 'thin and robot'
if wants room; then
  timeout 400 node tools/netrobot.ts "$Z" --lines 50/0,50/0 --in node --rust 1 --seconds 40 > "$out/room.txt" 2>&1 || bad room "$(grep -m2 -E 'Error' "$out/room.txt"; grep DIFFERENT "$out/room.txt" || tail -3 "$out/room.txt")"
  took room
fi
# Somebody who has nothing but the letters of a host, without a page
if wants guest; then
  timeout 500 node judge/guest.ts "$Z" > "$out/guest.txt" 2>&1 || bad guest "$(grep -m3 -E 'Error|error' "$out/guest.txt" || tail -3 "$out/guest.txt")"
  took guest
fi
echo @done

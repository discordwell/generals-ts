# Rooms of both games, once a day: does everybody come to the same, also who has played another match before in the same page, who only watches, and who has little detail? Each day other people on another map.
#   bash tools/watch/rooms.sh
set --
. "$(dirname "$0")/head.sh"
[ -d "$Z/ZH_Generals" ] || { echo 'ZEROHOUR is no folder with both games'; exit 75; }
day=$(($(date +%s) / 86400)) wild=$((day % 1000 * 12))
for game in generals zerohour; do
  [ $game = generals ] && folder="$Z/ZH_Generals" beside= || folder=$Z beside="$Z/ZH_Generals"
  timeout 900 node judge/netplay.ts "$folder" $((day % 16 + 1)) $([ $game = generals ] && echo --generals) --seed $day --last 3000 --out "$out/netplay" > "$out/said.txt" 2>&1 \
    || bad "rooms:$game:typescript" "$(grep -m3 -E 'DIFFERS|FAILED|Error' "$out/said.txt" || tail -3 "$out/said.txt")"
  echo "as before $game, typescript: $(grep -c 'the same in all' "$out/said.txt") of 7 the same, $(grep -m1 '^maker' "$out/said.txt")"
  ZEROHOUR=$folder GENERALS=$beside FAST=1 CARGO_PROFILE_FAST_PANIC=unwind timeout 1800 rust/x run line wild $wild-$((wild + 11)) steps=4000 keep="$out" > "$out/said.txt" 2>&1 \
    || bad "rooms:$game:rust" "$(grep -m3 -E '[0-9]: step|STOPPED|^error' "$out/said.txt" || tail -3 "$out/said.txt")"
  echo "as before $game, rust: of 12 $(grep ' good; not there yet' "$out/said.txt")"
  took $game
done
echo @done

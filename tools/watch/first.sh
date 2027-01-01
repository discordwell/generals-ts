# How long nobody sees anything at the beginning of a game for two, by each engine, until ten seconds into it (docs/loading.md). On a quiet machine half a second is the limit. Here others are at work too, so a second is, and only what is over it twice counts.
. "$(dirname "$0")/head.sh"
[ -d "$Z" ] || { echo 'ZEROHOUR is no folder'; exit 75; }
{ rust/x wasm web && rust/x wasm drawpage; } > "$out/build.txt" 2>&1 || { bad first:build "$(grep -A6 -m1 '^error' "$out/build.txt" || tail -5 "$out/build.txt")"; echo @done; exit; }
for engine in 1:rust 0:typescript; do
  for again in 1 2; do
    timeout 300 node tools/firstpictures.ts "$Z" --rust "${engine%:*}" --again --limit 1000 > "$out/said.txt" 2>&1 && break
    cat "$out/said.txt"
    [ $again = 1 ] || bad "first:${engine#*:}" "$(grep -m1 -E '^NO|Error' "$out/said.txt" || tail -3 "$out/said.txt")"
  done
  grep -A2 ', load' "$out/said.txt"
done
took first
echo @done

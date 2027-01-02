# What a skirmish of two takes of a computer's memory: a guest has 8 GB, and mostly the graphics card shares it. The numbers below are what it took when somebody looked at them last, and whoever makes one of them a tenth larger hears of it.
# Whoever makes one smaller, or has a good reason to make it larger, writes the new one here. When it is the most, and who has it then: node tools/firstminute.ts FOLDER. Who has the memory: node tools/laptop.ts FOLDER --map 'Tournament Desert' --rust 4 --makers --dump --heap worker,picture
. "$(dirname "$0")/head.sh"
[ -d "$Z" ] || { echo 'ZEROHOUR is no folder'; exit 75; }
# Megabytes, a minute into the game: what the page has behind a garbage collection, in all its workers, objects, buffers and WebAssembly; what it has on the card by our count; and all processes of the browser when they had most since it
# began, by what the system says. The last one goes up and down by itself: 27 runs on three machines had 1,120 to 1,308 and 1,220 in the mean, so a single run says little.
# It is the page of a machine with 8 GB (DEVICE_MEMORY): with more of it the page makes larger pictures itself, and had 260 to 500 MB more at its highest moment. tools/watch/laptop.sh says these numbers each day.
declare -A was=([memory:page]=605 [memory:card]=150 [memory:most]=1220) more=([memory:page]=10 [memory:card]=10 [memory:most]=11)
{ rust/x wasm web && rust/x wasm drawpage; } > "$out/build.txt" 2>&1 || { bad memory:build "$(grep -A6 -m1 '^error' "$out/build.txt" || tail -5 "$out/build.txt")"; echo @done; exit; }
DEVICE_MEMORY=8 timeout 900 node tools/laptop.ts "$Z" --map 'Tournament Desert' --rust 4 --size 1440x900 --card 'ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)' --out "$out/all.json" > "$out/said.txt" 2>&1 || bad memory:run "$(grep -m3 -E 'Error' "$out/said.txt" || tail -3 "$out/said.txt")"
numbers=$(node -e '
  const all = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), game = all.findIndex(({ stage }) => stage.includes("after 60 s")), sum = list => Math.round(list.reduce((a, b) => a + b, 0))
  console.log(sum(all[game].settled.map(({ taken, buffers, programs }) => taken + buffers + programs)), sum(Object.values(all[game].held)) / 1e6 | 0, Math.round(Math.max(...all.slice(0, game + 1).map(({ highest }) => highest))), sum(all[game].rested.map(({ megabytes }) => megabytes)))' "$out/all.json") || bad memory:run 'it says no numbers'
echo "@said memory of two: $numbers MB (the page, the card, all processes at most, all processes behind a garbage collection)"
for name in page card most; do
  read -r now numbers <<< "$numbers"
  [ -z "$now" ] || [ $((100 * now)) -le $(((100 + more[memory:$name]) * was[memory:$name])) ] || bad "memory:$name" "two players take $now MB and not ${was[memory:$name]} ($name)"
done
took memory
echo @done

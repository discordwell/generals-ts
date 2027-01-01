# What the page costs on an old laptop, once a day (docs/old-laptop.md): three games for two on one page, on two slow processors, beside what it was the day before.
#   bash tools/watch/laptop.sh [BEFORE] [NOW]   files of tools/laptop.ts: what the last day has left, and where today's goes
# The control groups that make the processors slow need Linux and sudo without a question.
before=$1 now=${2:-$1}
set --
. "$(dirname "$0")/head.sh"
[ -d "$Z" ] || { echo 'ZEROHOUR is no folder'; exit 75; }
{ rust/x wasm web && rust/x wasm drawpage; } > "$out/build.txt" 2>&1 || { bad build "$(grep -A6 -m1 '^error' "$out/build.txt" || tail -5 "$out/build.txt")"; echo @done; exit; }
took build
timeout 2400 node tools/laptop.ts "$Z" --slow --limit 2500 --out "$out/now.json" $([ -s "$before" ] && echo "--before $before") > "$out/laptop.txt" 2>&1; code=$?
grep -E '^(==|yes|NO |as before|WORSE)' "$out/laptop.txt" || tail -20 "$out/laptop.txt"
# The menu is a battle of its own, whose logic is the slower engine's, and nobody plays there. The first seconds of a game are slower on such a machine: they are only held beside the day before.
grep '^NO ' "$out/laptop.txt" | grep -vE '(menu|begins): [0-9.]+ frames' | while read -r _ what; do bad "laptop:${what%%:*}" "${what#*: }"; done
grep '^WORSE ' "$out/laptop.txt" | while read -r _ what; do bad "laptop:${what%%:*}" "since the day before: ${what#*: }"; done
[ -s "$out/now.json" ] && grep -q 'back in the menu' "$out/laptop.txt" || bad laptop:end "breaks off ($code): $(tail -3 "$out/laptop.txt")"
[ -z "$now" ] || [ ! -s "$out/now.json" ] || cp "$out/now.json" "$now"
took laptop
# And what two players take of a guest's 8 GB: a line for each day, and one more when it has grown by a tenth.
bash "$(dirname "$0")/memory.sh" | sed -n 's/^@said /as before /p; /^@bad /p'
took memory
echo @done

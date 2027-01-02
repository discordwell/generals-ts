# What is tried on each state of main, all the time and by itself.  Each part is a program here, run in the root of the repository:
#   bash tools/watch/ts.sh [NAMES]      types and the tests of test/
#   bash tools/watch/rust.sh [NAMES]    lints and tests of rust/, natively
#   bash tools/watch/wasm.sh [NAMES]    the same tests as WebAssembly
#   bash tools/watch/states.sh [NAMES]  whether all ways to run the engine come to the same state. ZEROHOUR: the folder of the game, for a whole game and for macro mode
#   bash tools/watch/play.sh [NAMES]    the page, as people play it, with ZEROHOUR
#   bash tools/watch/first.sh           how long a game's first picture stands, with ZEROHOUR
#   bash tools/watch/rooms.sh           once a day: whether all in a room of each game come to the same, also who has played before, with ZEROHOUR
#   bash tools/watch/memory.sh          how much memory a skirmish of two takes, with ZEROHOUR
# For each thing that is wrong there is a line "@bad NAME | why", and at the end "@done". NAMES are such names, in one word with blanks between them: then only these are tried again.
here=$(dirname "$0") out=$(mktemp -d /tmp/watch.XXXXXX)
trap 'rm -rf "$out"' EXIT
only=" $1 "
wants() { [ "$only" = "  " ] || [[ "$only" == *" $1"* ]]; }
bad() { echo "@bad $1 | $(tr '\n\t' '  ' <<< "$2" | cut -c1-500)"; }
took() { echo "@took $1 $(($(date +%s) - began)) s, load $(cut -d' ' -f1 /proc/loadavg)"; began=$(date +%s); }
began=$(date +%s)
Z=${ZEROHOUR:-}
[ -e node_modules ] || pnpm install --frozen-lockfile > "$out/pnpm.txt" 2>&1 || { tail -5 "$out/pnpm.txt"; exit 75; }

# Does the engine come to the same everywhere: natively, in Node and in a page, on one thread and on several?
. "$(dirname "$0")/head.sh"
if wants same; then
  first=
  for way in 'run 1' 'run 5' 'node 1' 'node 5' 'page 1' 'page 5'; do
    now=$(THREADS=${way#* } rust/x ${way% *} threads 500 20 2> "$out/err.txt" | cut -d' ' -f1)
    [ -n "$now" ] || { bad same "$way says nothing: $(grep -m2 Error "$out/err.txt" || tail -3 "$out/err.txt")"; break; }
    [ "${first:=$now}" = "$now" ] || { bad same "$first at first, and $now with $way"; break; }
  done
  took same
fi
# A whole game of six computers: does it come to the same state natively and as WebAssembly, on one thread and on eight?
if wants states && [ -d "$Z" ]; then
  FAST= timeout 900 node judge/limit.ts "$Z" --ways native,node --threads 1,8 -- computers=6 level=hard,medium map=Meridian minutes=8 > "$out/states.txt" 2>&1 || bad states "$(grep -m3 -E 'panicked|rror' "$out/states.txt"; tail -5 "$out/states.txt")"
  tail -2 "$out/states.txt" | cut -c1-200
  took states
fi
# Macro mode (docs/macro.md), whose long steps nobody sees who writes a rule: two Hard computers for ten minutes, all twelve armies, on eight maps. Do all matches come to their end, and do they fight?
if wants macro && [ -d "$Z" ]; then
  echo "hard: hard" > "$out/plans.txt"
  maps='Tournament Desert,Winter Wolf,Alpine Assault,Bitter Winter,Desert Fury,Dark Mountain,Heartland Shield,Flash Fire'
  for steps in 10 5; do
    FAST= GENERALS=${GENERALS:-$Z} timeout 900 rust/x run door plans plans="$out/plans.txt" against=hard sides=2:8,9:3,4:10,5:11,12:6,7:13 maps="$maps" matches=1 minutes=10 steps=$steps > "$out/macro.txt" 2>&1 \
      || { bad macro "$steps steps: $(grep -m3 -E 'panicked|rror' "$out/macro.txt"; tail -3 "$out/macro.txt")"; break; }
    tail -1 "$out/macro.txt"
    lost=$(sed -n 's/.* \([0-9]*\) units lost .*/\1/p' "$out/macro.txt")
    [ "${lost:-0}" -ge 30 ] || bad macro "$steps steps: nobody fights, ${lost:-0} units lost in ten minutes"
  done
  took macro
fi
echo @done

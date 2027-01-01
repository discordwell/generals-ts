. "$(dirname "$0")/head.sh"
if wants wasm:; then
  some=$(tr ' ' '\n' <<< "$1" | sed -n "s/^wasm:\([^/:]*\).*/\1/p" | sort -u); [[ $some != *'?'* ]] || some=
  LOUD=1 WASM=1 timeout 1500 rust/x test $some > "$out/test.txt" 2>&1 || python3 "$here/cargo.py" wasm: "$out/test.txt"
  echo "$(grep -c '^test .* ok$' "$out/test.txt") passed"
  took wasm
fi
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
echo @done

. "$(dirname "$0")/head.sh"
if wants types; then
  npx tsc --noEmit -p . > "$out/tsc.txt" 2>&1 || bad types "$(grep -m3 error "$out/tsc.txt" || tail -3 "$out/tsc.txt")"
  took types
fi
# The folder that whoever hosts a game downloads. A page that waited for a build of the engine would wait here for minutes (tools/rust/built.ts), and what is in it does not count here.
if wants download; then
  NODE_TEST_CONTEXT=none timeout 300 node tools/host.ts build --unchecked > "$out/host.txt" 2>&1 || bad download "$(cut -c1-300 "$out/host.txt" | grep -m3 -E '^[A-Za-z]*Error|^ *at ' || tail -3 "$out/host.txt" | cut -c1-300)"
  took download
fi
if wants ts:; then
  files=()
  while read -r file; do [ ! -e "$file" ] || files+=("$file"); done < <(tr ' ' '\n' <<< "$1" | sed -n 's/^ts:\([^:]*\):.*/\1/p' | sort -u)
  # Node finds them itself by this pattern, and bash must not.
  [ ${#files[@]} -gt 0 ] || files=('test/**/*.test.ts')
  timeout 480 node --test --test-force-exit --test-timeout=240000 --test-reporter="$here/report.mjs" "${files[@]}" 2> "$out/err.txt" || { [ $? != 124 ] || bad ts:?:time 'the tests of test/ have not ended after 8 minutes'; }
  took ts
fi
echo @done

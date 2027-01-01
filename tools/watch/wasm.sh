. "$(dirname "$0")/head.sh"
if wants wasm:; then
  some=$(tr ' ' '\n' <<< "$1" | sed -n "s/^wasm:\([^/:]*\).*/\1/p" | sort -u); [[ $some != *'?'* ]] || some=
  LOUD=1 WASM=1 timeout 1500 rust/x test $some -- --nocapture > "$out/test.txt" 2>&1 || python3 "$here/cargo.py" wasm: "$out/test.txt"
  echo "$(grep -c '^test .* ok$' "$out/test.txt") passed"
  took wasm
fi
echo @done

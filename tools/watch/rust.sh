. "$(dirname "$0")/head.sh"
# Of names PREFIX CRATE/TARGET::TEST the crates; ? is all of them
crates() { tr ' ' '\n' <<< "$2" | sed -n "s/^$1\([^/:]*\).*/\1/p" | sort -u; }
if wants lint:; then
  some=$(crates lint: "$1"); [[ $some != *'?'* ]] || some=
  rust/x check $some > "$out/check.txt" 2>&1 || python3 "$here/cargo.py" lint: "$out/check.txt"
  took lint
fi
if wants rust:; then
  some=$(crates rust: "$1"); [[ $some != *'?'* ]] || some=
  LOUD=1 timeout 600 rust/x test $some > "$out/test.txt" 2>&1 || { [ $? != 124 ] || echo "TIMED OUT" >> "$out/test.txt"; python3 "$here/cargo.py" rust: "$out/test.txt"; }
  echo "$(grep -c '^test .* ok$' "$out/test.txt") passed"
  took rust
fi
echo @done

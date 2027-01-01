"""What cargo test and cargo clippy said, a line for each thing that is wrong. cargo.py PREFIX FILE
Names: PREFIX CRATE, where it does not compile or its program stops, and PREFIX CRATE/TARGET::TEST"""
import re
import sys
from pathlib import Path
prefix, text = sys.argv[1], re.sub(r"\x1b\[[0-9;]*m", "", open(sys.argv[2], errors="replace").read())
seen = set()


def bad(name, why):
    name = re.sub(r"\s+", "_", name)
    if name not in seen:
        seen.add(name)
        print(f"@bad {prefix}{name} | {' '.join(why.split())[:500]}")


first = re.search(r"^error(?:\[\w+\])?: (?!could not compile|aborting|test failed|\d+ target).*(?:\n.*){0,8}", text, re.M)
for crate in re.findall(r"error: could not compile `([\w-]+)`", text):
    bad(crate, first.group(0) if first else "does not compile")
# Which crate a program of tests belongs to, cargo says at the end alone.
packages = {}
for crate, kind, target in re.findall(r"`-p ([\w-]+) --(lib|bin|test|example|bench)s?\s?([\w-]*)`", text):
    packages[(target or crate).replace("-", "_")] = (crate, target)


def whose(program):
    """Where cargo was ended before its last word, by the file of the test"""
    files = [*Path("rust").glob(f"*/tests/{program}.rs")]
    return packages.get(program) or ((files[0].parts[1], program) if len(files) == 1 else (program, ""))


found, program, last = set(), None, []
for line in text.splitlines():
    if m := re.match(r"\s*Running .*?([\w-]+)-[0-9a-f]{16}(?:\.wasm)?\)", line):
        program, last = m.group(1).replace("-", "_"), []
    elif m := re.match(r"test (.+) \.\.\. FAILED", line):
        crate, target = whose(program)
        why = re.search(r"---- " + re.escape(m.group(1)) + r" stdout ----\n((?:.*\n){1,8})", text)
        bad(f"{crate}{'/' + target if target else ''}::{m.group(1)}", why.group(1) if why else "failed")
        found.add((crate, target))
    elif line.startswith("error: test failed") and (at := packages.get(program)) and at not in found:
        found.add(at)
        said = next((i for i, each in enumerate(last) if "panicked at" in each), None)
        say = last[said:said + 3] if said is not None else [each for each in last if re.search(r"Error|unreachable", each)] or last[-3:]
        bad(f"{at[0]}{'/' + at[1] if at[1] else ''}", " ".join(say[:3]))
    elif line == "TIMED OUT":
        # The harness says by itself whom it has waited for.
        crate, target = whose(program)
        for name in {m.group(1) for each in last if (m := re.match(r"test (.+) has been running for over", each))} or {"?"}:
            bad(f"{crate}{'/' + target if target else ''}::{name}", "stands still: it had minutes and has not ended")
    elif line.strip():
        last = [*last, line][-60:]
if not seen and re.search(r"^error", text, re.M):
    bad("?", first.group(0) if first else text[-400:])

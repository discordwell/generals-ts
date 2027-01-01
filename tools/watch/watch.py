"""Tries each state of main, again and again, in a tree of its own whose builds stay warm, and finds by halving which commit has broken something. It goes on as long as main moves: when nothing
new has come for REST minutes it ends, so that the machine can sleep, and whoever has begun it begins it again with the next commit.

watch.py PART[,PART] MINUTES         PART is one of PARTS, each a program beside this file (head.sh says more). In the folder where it stands known-PART.json may say what is known already
watch.py PART halve GOOD BAD CHECK   which commit between the two made CHECK fail

What it finds goes out as lines "@@ JSON", for whoever writes it down: kind state, a commit and what fails on it, or broken, the commit that did it. ZEROHOUR: the folder of the game.
The checks are those of the newest main, for older commits too, and so is this file: when main has another one it goes on as that."""
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

URL = "https://github.com/discordwell/generals-ts.git"
NAME, HAND = sys.argv[1], sys.argv[3:]
JOB = NAME.split(",")
PART = JOB[0]      # the one that has its turn
END = time.monotonic() + (0 if HAND else 60 * float(sys.argv[2]))
HERE = Path(__file__).resolve()
TREE = Path(f"/tmp/mainwatch-{JOB[0]}-{os.getpid()}")
#       part: (what its checks are called, and the folders on which they depend)
PARTS = {
    "ts": (("types", "download", "ts:"), ("src", "test", "tools", "judge", "maps", "models", "package.json", "pnpm-lock.yaml", "tsconfig.json", "NOTICES.md", "docs", "rust")),
    "rust": (("lint:", "rust:"), ("rust", "src", "tools", "models")),
    "wasm": (("wasm:",), ("rust", "src/rust", "tools", "judge")),
    "states": (("same", "states", "macro"), ("rust", "src/rust", "tools", "judge")),
    "memory": (("memory:",), ("rust", "src", "tools/laptop.ts", "tools/laptop", "tools/play.ts", "tools/page.ts", "tools/watch/memory.sh", "models")),
    "first": (("first:",), ("rust", "src", "tools/firstpictures.ts", "tools/firstpictures", "tools/play.ts", "tools/page.ts", "tools/watch/first.sh")),
    "play": (("build", "thin:", "robot", "room", "guest"), ("rust", "src", "tools", "judge", "maps", "models", "package.json")),
}
REST = 10
# What takes long and seldom breaks has its turn no more often than so, in minutes.
EVERY = {"states": 15, "first": 120, "memory": 300}


def say(kind, **what):
    print("@@", json.dumps({"kind": kind, "part": PART, **what}), flush=True)


def git(*args):
    return subprocess.run(["git", "-C", str(TREE), *args], capture_output=True, text=True, check=True).stdout.strip()


def fetch():
    for pause in (5, 15, 60, 0):
        # With what is built for the page (tools/rust/built.ts): else each page that a test makes would get it by itself, and stand still meanwhile.
        if subprocess.run(["git", "-C", str(TREE), "fetch", "-q", "--no-tags", "origin", *(f"+{name}:refs/remotes/origin/{name}" for name in ("main", "engine-built", "drawpage-built"))], capture_output=True).returncode == 0:
            break
        time.sleep(pause)
    return git("rev-parse", "origin/main")


def attempt(commit, only=()):
    """-> {check: why} of those that failed."""
    git("checkout", "-q", "--force", "-B", f"mainwatch-{JOB[0]}", commit)
    git("clean", "-qfd", "-e", "node_modules", "-e", "ls")
    shutil.rmtree(TREE / "build", ignore_errors=True)
    # The newest checks, for older commits too.
    shutil.rmtree(TREE / "ls", ignore_errors=True)
    (TREE / "ls").mkdir()
    for name in git("ls-tree", "--name-only", "origin/main", "tools/watch/").split():
        (TREE / "ls" / Path(name).name).write_text(git("show", f"origin/main:{name}") + "\n")
    lock, kept = TREE / "pnpm-lock.yaml", TREE / "node_modules/.mainwatch-lock"
    if not kept.exists() or kept.read_bytes() != lock.read_bytes():
        shutil.rmtree(TREE / "node_modules", ignore_errors=True)
    for _ in range(3):
        said = subprocess.run(["bash", f"ls/{PART}.sh", " ".join(only)], cwd=TREE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace", stdin=subprocess.DEVNULL)
        print(said.stdout, flush=True)
        if said.returncode == 75:
            sys.exit(75)
        if (TREE / "node_modules").exists() and not kept.exists():
            kept.write_bytes(lock.read_bytes())
        if re.search(r"^@done$", said.stdout, re.M):
            return dict(re.findall(r"^@bad (\S+) \| (.*)$", said.stdout, re.M))
        time.sleep(20)
    raise RuntimeError(f"{PART} of {commit[:8]} has not come to its end: {said.stdout[-500:]}")


def between(good, bad):
    """The commits of main after `good` up to `bad`, the oldest first, on which this part can depend."""
    return git("rev-list", "--reverse", "--first-parent", f"{good}..{bad}", "--", *PARTS[PART][1]).split()


def halve(good, bad, check, family):
    commits = between(good, bad)
    low, high = 0, len(commits) - 1      # the first bad one is in commits[low .. high]
    if high < 0:
        return None
    while low < high:
        middle = (low + high) // 2
        low, high = (low, middle) if check in attempt(commits[middle], [check, *family]) else (middle + 1, high)
    return commits[low]


def once(tip, last, bad):
    began = time.monotonic()
    print(f"== {tip[:8]}", flush=True)
    found = attempt(tip)
    minutes = (time.monotonic() - began) / 60
    fresh = [check for check in found if check not in bad]
    again = attempt(tip, fresh) if fresh else {}
    # Whatever fails the second time is wrong, also when it bears another name then.
    real = {check: why for check, why in again.items() if check not in bad}
    chance = {check: found[check] for check in fresh} if not real else {}
    mended = [check for check in bad if check not in found]
    commits = between(last, tip) if last else []
    say("state", commit=tip, before=last, commits=len(commits), minutes=round(minutes, 1), bad=[check for check in found if check in bad] + list(real), real=real, chance=chance, mended=mended, load=os.getloadavg()[0])
    for check in mended:
        bad.pop(check)
    bad.update(real)
    # Those that one commit broke together are looked for once.
    left = list(real) if last else []
    while left:
        check = left[0]
        first = halve(last, tip, check, left[1:6])
        together = [each for each in left if each in attempt(first, left)] if first else []
        # Whether it is sure: before it all was well.
        parent = attempt(git("rev-parse", first + "^"), together[:6]) if together else {}
        sure = bool(together) and not any(each in parent for each in together)
        say("broken", first=first, sure=sure, checks=together or [check], why=real[check])
        left = [each for each in left if each not in (together or [check])]


try:
    shutil.rmtree(TREE, ignore_errors=True)
    subprocess.run(["git", "clone", "-q", "--depth", "800" if HAND else "400", "--single-branch", "-b", "main", URL, str(TREE)], check=True)
    fetch()
    if HAND:
        good, bad, check = HAND
        print("at the first:", attempt(good, [check]), "\nTHE ONE:", git("log", "-1", "--format=%h %cd %s", halve(good, bad, check, [])))
        sys.exit()
    files = {PART: HERE.parent / f"known-{PART}.json" for PART in JOB}
    known = {PART: json.loads(file.read_text()) if file.exists() else {"tried": None, "bad": {}} for PART, file in files.items()}
    due = dict.fromkeys(JOB, 0)
    moved, at = time.monotonic(), None
    while time.monotonic() < END:
        idle, tip = True, fetch()
        if tip != at:
            moved, at = time.monotonic(), tip
        newest = git("show", "origin/main:tools/watch/watch.py") + "\n"
        if newest != HERE.read_text():
            HERE.write_text(newest)
            for PART, file in files.items():
                file.write_text(json.dumps(known[PART]))
            shutil.rmtree(TREE, ignore_errors=True)
            os.execv(sys.executable, [sys.executable, "-u", str(HERE), NAME, str((END - time.monotonic()) / 60)])
        for PART in JOB:
            if time.monotonic() < due[PART]:
                continue
            tip, last, bad = fetch(), known[PART]["tried"], known[PART]["bad"]
            try:
                news = tip != last and (not last or between(last, tip))
            except subprocess.CalledProcessError:      # more than 400 commits ago
                last, news = None, True
            if news:
                once(tip, last, bad)
                known[PART]["tried"], idle, due[PART] = tip, False, time.monotonic() + 60 * EVERY.get(PART, 0)
        if idle:
            if time.monotonic() > max(moved + 60 * REST, *due.values()):
                break
            time.sleep(15)
    say("over", at=at)
finally:
    shutil.rmtree(TREE, ignore_errors=True)

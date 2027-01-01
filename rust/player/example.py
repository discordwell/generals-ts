#!/usr/bin/env python3
"""The smallest player that does something: a power plant, a barracks, soldiers from there as long as there is money, and off they go to the places where somebody can begin.

    rust/x run door play map=NAME players='run:python3 rust/player/example.py,easy'

docs/players.md says what the words are."""
import json
import math
import struct
import sys

LOOK, OWNER, PROGRESS, BUILT, HEALTH, X, Y = 17, 18, 21, 16, 9, 0, 1  # places in a row: F in src/seen/row.ts

come, say = sys.stdin.buffer, lambda *words: print(*words)
begin = json.loads(come.readline())
things, me = {it["look"]: it for it in begin["book"]["things"]}, begin["player"]


def words(count):
    return struct.unpack(f"<{count}i", come.read(4 * count))


while head := come.read(4):
    data = words(struct.unpack("<i", head)[0])
    frame, count = data[:2]
    rows = [(data[at], data[at + 2 : at + 25]) for at in range(2, 2 + 25 * count, 25)]
    money = data[2 + 25 * count + 1]
    mine = [(name, row, things[row[LOOK]]) for name, row in rows if row[OWNER] == me and row[LOOK] in things]
    stands = {thing["look"] for _, row, thing in mine if row[BUILT] > 100}
    ready = lambda it: it["cost"] <= money and all(stands & set(some) for some in it["needs"])

    def makes(thing):
        return [it for it in (things[what["thing"]] for what in thing["makes"] if "thing" in what) if ready(it)]

    for name, row, thing in mine:
        if "DOZER" in thing["kinds"] and not any(row[BUILT] < 100 for _, row, _ in mine):
            missing = [kind for kind in ("FS_POWER", "FS_BARRACKS") if not any(kind in it["kinds"] for _, _, it in mine)]
            for it in [it for it in makes(thing) if missing and missing[0] in it["kinds"]][:1]:
                # One place after the other on a ring around him, until one is taken
                angle = frame / 8
                say("choose", name)
                say("build", it["name"], row[X] / 2 + 160 * math.cos(angle), row[Y] / 2 + 160 * math.sin(angle))
        if "STRUCTURE" in thing["kinds"] and row[PROGRESS] == 0 and row[BUILT] > 100:
            for it in [it for it in makes(thing) if it["weapons"] and it["weapons"][0]["hurts"] and it["speed"]][:1]:
                say("choose", name)
                say("train", it["name"])
                money -= it["cost"]
    army = [name for name, _, thing in mine if thing["speed"] and thing["weapons"] and "DOZER" not in thing["kinds"]]
    foes = [name for name, row in rows if row[OWNER] in begin["enemies"] and row[HEALTH] > 0]
    if army and frame % 300 < begin["every"]:
        say("choose", *army)
        starts = begin["ground"]["starts"]
        say("attack", foes[0]) if foes else say("attackTowards", *starts[frame // 1200 % len(starts)])
    print(".", flush=True)

# Macro mode: wars of computers in seconds

For whoever tries plans and not hands: what to build when, where to expand, how much side income, when to attack. It is the engine itself with few long steps, without a picture. It is a tool: nobody plays it, and nothing of it is in the page.

**A result of macro mode is never called stronger, only promising.** Full matches decide: thousands of wars in macro mode, tens in full, a few with a picture.

```
export ZEROHOUR=<folder of Zero Hour> GENERALS=<folder of Generals>
FAST=1 rust/x run door play map=NAME players='plan:center=1 barracks=1 factory=2@3 wave=12@4,medium' sides=2,3 matches=8 steps=10
```

`steps=10` or `steps=5` is all that there is to say: a game that begins with fewer than 30 steps a second is in macro mode (`World::isMacro`). Without it the same line plays full matches. A program of one's own begins one with `start::startNewGame(.., steps: 10, ..)` or `door::Rule { steps: 10, .. }`, and asks its player twice a second (`every=15`).

## A plan

A player behind the door ([players.md](players.md)), or a few words, `plan:` and what is wanted, the first thing first:

| | |
|---|---|
| `center=2` `barracks=1` `factory=2` `airfield=1` `guard=3` `superweapon=1` `power=2` | So many of these buildings |
| `income=4` | So much side income: a drop zone, a black market, or four hackers |
| `factory=3@6` | From minute 6 on |
| `trucks=4` `dozers=2` | For each supply centre, and in all |
| `wave=12@5` | So many go out together, and not before minute 5 |
| `army=mix` | Who is trained: `dear` or `cheap` ones, `men`, `tanks`, or one after the other |

Power, and what something else needs, comes by itself.

## What is different in it

- What lasts, and what is fast, is the same in seconds, rounded to whole steps, one at least.
- **A weapon** that shoots more often than there are steps does so much more with each shot that it is as much in a minute.
- **Nothing flies** that is shot: it is where it was sent in the step in which it was fired. So nobody drives out of its way, and nothing shoots it down or leads it away. Large missiles of superweapons do fly.
- There are no recordings.

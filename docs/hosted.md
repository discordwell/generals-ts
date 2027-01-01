# One machine plays the match for all

In a room with Anti-maphack a program without a window, `rust/host`, works the match out on a machine of its own. It sends each player what his side sees, 15 to 30 times a second, and takes his orders. The pages draw and work out nothing. So nobody can read more out of his page than he may
see, nobody drags the others down, nobody can fall out of step, and whoever loads his page again is back in seconds. What is in a letter, and why nothing hidden is in it, says [seen-only.md](seen-only.md). This page says how the program, its line and its second machine work.

## Start it

It needs the rules and the maps of the game, by Zero Hour and by Generals, and nothing that is only seen or heard: `host files` says which (below, "What lies on the machine").

```
export ZEROHOUR=... GENERALS=...                                 # the folders of the game
FAST=1 rust/x run host play map=Meridian people=2 computers=6    # a match of its own. It says the ticket of each place
host stand port=8100 key=KEY other=B:8100                        # a machine that waits for the relay to say what shall be played
host stand port=8100 key=KEY other=A:8100                        # and the one that stands by for it
node tools/relay.ts 8080 --machines ws://A:8100+ws://B:8100 --key KEY
```

`KEY` is a file with 32 letters or more that nobody can guess, the same on all three. Between machines that are not in one house the lines go through a tunnel or a proxy with TLS: the program itself speaks plain WebSocket.

## Who is who

- **The relay** keeps the room as in any game: who sits where, armies, colours, teams, map, chat. At the start it makes a ticket for everybody, 16 random bytes, and tells a machine what to play: the line of settings as in the head of a recording, and the tickets (`src/net/machines.ts`).
- **The machine** lets in who has a ticket, and nobody else. It knows no account and no address, and its log has neither names nor tickets.
- **The page** comes to the machine through the relay, at `/play/MATCH/...`. The relay leads the line on without looking into it. So a page needs no other address, and does not notice which of two machines answers.

## The line

`src/net/hosted.ts` is the page's end and has every form, `rust/host/src/people.rs` the other one. Three WebSockets side by side, as in every room, and each packet over the next of them.

- **A letter goes once** and is never repeated. Each says what has changed since those that this page has confirmed, so a later one makes good what a lost one had.
- **What must not get lost** is numbered, goes again until it is confirmed, and counts once: orders and chat on the way up, who is who, who is gone, pause, the end and the score on the way down.
- **A line gets no more than it bears** (`flow.rs`). The page says of each letter when it came. When they take longer than over the empty line something waits in front of it, and the next letters are smaller: what is near the middle of his screen goes first. Nothing ever piles up, so an order does not wait behind old news.
  A line that stands still gets a try now and then and nothing else.
- **Each letter has the time of the match** at which it was due, so the page can show an even time however uneven the line is.

## Nobody waits for anybody

| Who | What happens |
|---|---|
| is slow | gets less: smaller letters, fewer of them |
| is gone | the clock goes on. After the time that the room says (20 seconds from 32 on, else 30) a computer plays for him |
| is back, or has loaded his page again | is told everything that he may know anew, and has his army back with the first letter that he confirms |
| more than half at once | that is the line of the machine and not one of them: the clock stands still, for as long as for one |
| has lost | goes on looking with his allies' eyes |

At the beginning the clock waits for all, two minutes at most. All who are there can ask for a pause together.

## Two machines

The second machine follows the first one (`stand.rs`). It gets the orders of each step and works the same match out beside it, which is possible since the engine comes to the same state everywhere. Each minute it writes the whole state on its own disk, and the first one loses no moment for that. Every ten seconds of the match both compare the
sums of their states.

When the first one dies, the pages hear nothing for two seconds and knock at the next address. **They decide who leads:** the second one goes on when it hears nothing of the first one itself and more than half of those who were there have knocked. It has every step but perhaps the last, knows of everybody how many of his orders have counted,
and so none is lost and none counts twice.

- A first machine that lives and has only lost its line stands still without its guests, asks the other one whether it leads, and follows it then. So there are never two matches.
- **A program that has ended in the middle** starts again, finds the match on its disk (the orders of all steps, and the last states), runs it to the last step that was written down and waits for the guests like the second machine.
- Without a second machine the one keeps the state itself, each minute.

## What lies on the machine

`host files OUT` copies out of the player's folders what the rules read, and nothing else: INI files, scripts, maps, and of the models the places of bones and the sizes. No pictures, no sounds, no films, no texts. The program answers three paths, `/health`, its own lines and the lines of guests, and knows nothing that could hand out a file.

## What it costs

See the table that `rust/host/measure.sh` writes.

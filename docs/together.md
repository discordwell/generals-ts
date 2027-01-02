# Campaigns together

Two to four people play a mission with one army. All see and order the same units and buildings, and there is one purse. It works in every mission of both games and in the Generals Challenge: no map and no script is changed for it. In many missions each of two can have an army of his own instead, see [below](#each-his-own-army).

## For players

1. Make a room (MULTIPLAYER, NETWORK or ONLINE) and press **Campaign together** beside the window. Choose the campaign, the mission and how hard it is. Nobody has to have played the missions before it. With "Online" the room stands in the list for everybody.
2. Send the link of the room to the others. Everybody needs his own copy of the game, as always.
3. Write beside each name what he does, if you like: "Army", "Base", "Everything". These are words and no locks: everybody can still order everything. You can change them while you play.
   **Rules** are Original, the game as it was. Optimized has its known faults repaired and answers quicker, but not every mission has been played to its end by it.
4. When all have pressed Accept, start.

**While you play** you see where the others point with their mouse, in their color and with their name. Whom they have chosen has corners in that color, and their groups have their numbers in it. Your own groups on the keys 1 to 0 are yours alone. Enter writes to the others.

**Films and windows.** The film before a mission ends for all when everybody has pressed Escape, or when the host has. So it is with a window that stops the game until somebody has read it. When a script flies the camera or stops the time it does so for all at once.

**When somebody's line breaks off** the others wait two seconds and then lead on. He comes back by the same link, and his page catches up by itself. A friend who comes in the middle of a mission gets a free seat at once.

**Afterwards** you are all in the same room again, and the next mission is chosen already. After a defeat it is the same one once more. The host can choose any other, and he can go on another evening from there: his page remembers the last one.

**Another day.** With "Save this battle" in the Escape menu the host keeps a mission in the middle and goes on with it in any room later. See [multiplayer.md](multiplayer.md#another-day).

One alone cannot give up or begin the mission anew for all. The host ends it with "End match" in the Escape menu, then Players, and starts again.

## Each his own army

Where a mission has room for it there is one more choice beside how hard it is: **Armies: One for all, or One each.** With one each the second person has a base, money and units of his own beside the first one's, in another color. Most of these missions have room for two armies. China 1 to 5 of Zero Hour have room for three.

- **The first is whoever sits highest in the list.** He has the base that the mission gives. The second begins near him with a command center and somebody who builds, and with as much money, and so does the third. In missions that begin without a base the two share the people with whom the one alone would begin.
- **You win together.** The goals count what you have together. You have lost when nobody has anything left: if one is beaten, the others can still win.
- **What comes as reinforcement** goes to one and then to another. Money, points and sciences that the mission gives are for each.
- **The stores hold twice as much,** and for three armies three times, so each can earn what one alone could.
- **The enemy does not grow.** Two armies make it easier: choose the next difficulty.
- **In the Generals Challenge** the second leads a general of his own, whom the host chooses under "Second general".
- **When you are more than there is room for,** the next one leads the first one's army with him, and the one after him the second one's.
- Whoever goes for good while nobody leads his army with him leaves it to the other. A friend who takes his seat afterwards leads that army too.

How it is done, and which missions have it: [own-armies.md](own-armies.md).

## How it works

A mission stays what it is, the game of one player (`GAME_SINGLE_PLAYER`), and its frames come over a line as those of any game in a room. `src/engine/crew.ts` has what is different.

**A seat is not an army.** Each person has a seat in the room. All of them have the same Player, who is the local player on every page, so whatever a script asks of him is the same everywhere. An order says which seat has given it.

| What hangs on the one at the screen | With several |
|---|---|
| `ThePlayerList.getLocalPlayer` | The same on every page, also for those who only watch |
| What is chosen | For each seat its own. An order is carried out with the choice of whoever gave it. Who dies or cannot be chosen any more goes from all |
| Groups 0 to 9 | For each seat its own |
| A gunship that is called, which the original chooses for its player | Chosen for nobody: he would lose whom he has just chosen |
| Money, power, sciences, upgrades, rank, rally points | The army's |
| Units that strike back by themselves, a choice of the options | By the options of the first one who is there |
| Messages, warnings, radar events, captions, sounds of a script | On every page |
| The camera | Each his own. A script that moves it moves it for all |
| The camera has come to its end, a piece of music is over | Each page says it, as an order, and the first one counts for all in the same frame. It says which way of the camera it was, so a slow page does not end the next one. Where a script stops the time for that way it stands until then for all |
| How long a speech is for which a script waits | Each may have another language. The first page that says it counts |
| A unit that a script wants to be chosen | By any of them |
| A window that stops the time | The time stands until all have read it who were there when it opened, or the host. Nobody waits for whoever goes meanwhile. Who comes back or comes later gets the window too |
| The film before a mission | Until all there have pressed Escape, or the host |
| The chances of a mission | Those with which it begins for one alone, each time the same. With others its scripts do what nobody has tried: one game in sixty of one mission was won in its first second |
| Trees and small things that the options switch off | As in any game over a line: they are there |
| The menu with the Escape key | The game goes on behind it. Shift P asks for a pause |
| Giving up | Does nothing: it would be for all |
| Victory and defeat | Scripts say so, in the same frame for all |
| Score, medals, "Save and continue" | On every page. So anybody can go on alone from the next mission |
| The next mission, how hard it is, what the army has earned (the first game has that) | The page of the host |

In the engine in Rust the same things stand in the state of the world (`m_hands` of the Player, `m_isCrew` and what follows it in `ScriptEngine`), so whoever comes in the middle gets them with the state. Above the number of the player in an order stands which of those who lead him it comes from.

**Words and no locks.** Two robots with the same plan have tried it in three missions of the USA in Zero Hour, each way once, for 45,000 frames at most. In the last two columns the one who leads the base goes after 6,000 frames, and the other may order the base too (words), or may not (locks).

| Mission | Each his part | Both order everything | One goes, words | One goes, locks |
|---|---|---|---|---|
| 1 | won at 26,553 | won at 19,646 | won at 25,162 | won at 37,439 |
| 3, without a base | won at 25,459 | not won | won at 25,459 | won at 25,459 |
| 5 | not won | won at 33,000 | not won | lost at 33,642, 36,036 orders refused |

So locks never helped, and where there is a base they did harm as soon as its one was gone. That is why there are none. Whether sharing out is better than that both do everything these robots do not say: both ways won two of three. When both ordered everything, a unit had an order of each within three seconds 4,000 to 8,000 times in a mission, and people may mind that more than robots do.

**In the room** (`src/net`) the mission is a value of the game (`CREW`), and who does what is one of the host's own (`PARTS`), which may change while they play. Where the mouse points is a letter beside the stream of frames (`points`): it comes eight times a second, nobody waits for it, and no recording has it.

## How it is tried

- `node tools/crew.ts <folder of Zero Hour>` plays it in several real pages: the room, the film, the opening, what each sees of the others, somebody who is gone and comes back, the end, and the next mission. `--window` does it with a window that stops the time. `--robot FILE` lets programs lead the parts of the army to the end. `--battle FILE` goes on with one that was saved, in place of a mission from its beginning.
- `node judge/crew.ts <folder of Zero Hour>` plays every mission of both games without a page. People by chance give orders from two seats, and the same frames are played again by the engine in Rust in the last seat, by one that only watches, by one that comes in the middle with the state of another, and by the engine in TypeScript: all have to draw the same random numbers. The later a seat, the slower its machine draws, so nothing may hang on what somebody's own camera does. `--optimized` does it by those rules, with Rust alone.
- `test/crew.test.ts` has the rules of it without a map.

**How far it has been tried** (2 January 2027, rules Original, two seats). Every mission of both games and 63 battles of the Challenge for 4,000 to 6,000 frames, two to three minutes, or until the mission was over: with the engine in Rust all seats came to the same. What comes later in a mission has been seen only where robots have played on:

- without a page: USA 1, 2, 3 and 5, the training, China 3, GLA 1, 2 and 5 of Zero Hour and two battles of the Challenge were won, and seven others were played until the robots had no more time or had lost, all the same in both engines;
- of the first game robots in two seats have led one army to the end, or for 60,000 frames (on Easy): USA 1 and 7, China 1 and 3 and three of the GLA (`mission02`, `mission05` and `mission07` in its files) were won, USA 3 was lost, and USA 6, China 2 and the GLA's `mission01` and `mission08` still went on. In all of them the engine in Rust was the same in every seat;
- in two real pages to the end: USA 1 and 2 of Zero Hour, one after the other in one room, and China 1, where one gave 1,716 orders to the army and the other 166 to the base. Of the Challenge one battle was won there (on Easy) and one lost, each in the same frame for both. USA 1 of the first game was won there too, at 14,417.

By the rules Optimized, with the engine in Rust alone: every mission of both games and 29 battles of the Challenge for 4,000 frames or until it was over, all seats the same. Robots that have learned a mission by Original have won USA 2, USA 5 and GLA 1 by Optimized too, and lost USA 3 and China 3. Two in real pages have won USA 1 and 2, one after the other. Of the first game robots in two seats have won USA 1 and 7, China 1, 2 and 3 and the GLA's `mission05` and `mission07` by Optimized, and lost USA 3, as by Original.

With an army each, and with one who leaves for good after half a minute and a friend who takes his seat (`--leaves`): every mission of both games and a ladder of the Challenge by Optimized, and ten missions of Zero Hour and three battles by Original in both engines, 4,000 to 6,000 frames, all seats the same.

In the first game the engine in TypeScript parts from the one in Rust in some missions, mostly after minutes: with chance orders in three of the GLA (`mission04`, `mission06` and `mission08` in its files), in China 3 and in USA 2, with robots in USA 6 and 7, China 2 and 3 and three of the GLA (`mission02`, `mission07` and `mission08`). Each has its turn in the same order in both, and single units are turned a little differently. Why is not known yet. With the robots it is the same, in the same frame, when one leads the army alone. A room plays with one engine, so nobody in it notices.

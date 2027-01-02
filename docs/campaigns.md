# Campaigns of your own

A campaign is missions in an order: what one reads before each, where it goes on when one has won or lost, and who comes along. It is a [pack](packs.md) with one more file in it, `campaign.json5`. Whoever gets it opens it like any pack, by its address or from his disk, and the first thing that he sees are its missions.

## In the editor

Behind `?edit`, [the editor](editor.md), is a tab "Campaign". "Begin a campaign" makes the map that is open its first mission, and each further map of yours can be added. Whoever wins one comes to the next in the list, also when you move them, until you say otherwise. On the right stands what one reads before it, its picture, its voice, where it goes on, and what comes along. All of it is kept in your browser, as your maps are.

- **Play the campaign** opens it in a page beside the editor, as whoever gets it will see it.
- **Give it to a friend** saves it as one file and shows a link. Send him both. The page behind the link, `?pack=sent`, asks him for the file; he drops it there and plays, and his browser has it the next time too. He can as well drop it onto any start page. You can open the file in the editor again, also on another computer. Nobody but you hands it on: no server has it.
- **For everybody** it gets an address of its own: [pack-brand.md](pack-brand.md), "Where it lies".

**A map of the game that you have changed** can be a mission. What goes into the file is only what you did: this thing 30 to the east, the ground 6 higher here, that sentence in place of the old one, and what is new. Nothing of the map itself is in it, neither its texts nor its scripts. Whoever plays it has his own copy of the game, and out of that the page makes the map whole again. If his copy is another edition, each piece is looked for in it, and the mission begins only if all are there.

**However such a map has come to you**, as a file, in the pack of somebody else, cut, made larger, turned, mirrored, under another name, or as things that you have copied onto a map of your own: the editor knows it by its ground and by what stands where, also when half of it is changed. It compares it with the maps of both games that you have. Either only your changes go out, or "Give it to a friend" says in a sentence why this map stays with you, as when its size is another one. You can still play it yourself with "Play the campaign", and that page has no rooms. A map that you have begun anew is never stopped. A voice before a mission that is a sound out of the game, to the byte, does not go out either.

## The file

```json5
// campaign.json5
first: "gate",
missions: {
  gate: {
    name: "The Gate",
    map: "Gate",                                    // maps/Gate/Gate.map. Without this word it is the name
    briefing: {
      text: ["Two bands want the village.", "", "Hold the gate until the others are here."],
      picture: "gate.jpg",                          // both lie in assets/
      voice: "ines.ogg",
    },
    won: "ford", early: "quarry", lost: "hill",
    carries: { units: "Ines's men", money: true, counters: ["houses"] },
  },
  ford: { name: "The Ford" },
  quarry: { name: "The Quarry", won: "ford" },
  hill: { name: "Over the Hill", won: "ford" },
}
```

| Word | What it says |
|---|---|
| `first` | The mission with which it begins. Without it, the one that stands first |
| `won` | The mission that comes when this one is won. Without it the campaign is over |
| `early` | The one that comes when it was won early. Without it, as `won` |
| `lost` | The one that comes when it was lost. Without it one tries the same again |
| `briefing` | Its text as one piece or as lines, a picture and a voice, each only if you have it |
| `carries` | `units`: a group by its name, or `true` for all soldiers and vehicles, with their rank and what is left of their health. `money: true`. `counters`: those of the scripts that go on counting |
| `people` | For how many it is made, as `2` or `[1, 2]`, up to 4. As soon as one mission is for several the whole campaign can be played together. Without it, for one. The editor writes `[1, 4]` for a new mission |
| `armies` | `"one for all"`: they lead one army together. `"each his own"`: see below |

- **Together:** the host opens the page of the pack and presses "With friends" where its missions stand. That is a room with the campaign in it ([together.md](together.md)); "Campaign together" in any room of that page comes to the same. The others come by the link of the room. If the pack has no address yet, the room gives them the file of the host, up to 8 MB. What comes along goes on for all.
- **Each his own army:** put a way point `Second` on the map. Whatever of the player's stands within 200 around it is the second person's from the beginning, also buildings. In the room the host chooses "Armies: One each". Whoever plays alone has all of it.
- **When is it won early?** When a script of the mission has set the flag `won early` before it says that the mission is won.
- **Who comes along** stands on the next map around the way point `Arrive`, or else where the player is looking at the beginning. If that map has a group of the same name they are in it, so its scripts can speak of them.
- **Money** that comes along is added to what the next mission gives.
- Easy, medium and hard are chosen at the beginning, and each script says for which of them it is there.
- How far somebody has come stays in his browser, and he can play again each mission that he has come to. Saving within a mission works as ever, and whoever opens such a saved game goes on from there through the campaign.
- A campaign has 50 missions at most, and a briefing 4,000 letters.

`node tools/pack.ts check FOLDER` says what is wrong in it, by file and line.

## What "Two Wolves" has taught us

`packs/wolves` is a mission for one or two that was made with the editor from an empty map. Two bands want a village, each stronger than you, and you lure them into each other. What went wrong on the way goes wrong for others too:

- **Play it as somebody who has read nothing.** Our robots had won it 16 times out of 16 by the plan, and we thought it good. Then one sent each group at the camp beside it, and won 4 games of 8 in about a minute: whoever was shot at left for the market and turned his back. Now a band goes for anybody who comes near on foot.
- **A dozen games say something, two do not.** `node judge/storyplay.ts FOLDER packs/wolves --who careful,camps,nothing` plays them without a screen, some seconds each, and says who has won and what was left. It is balanced when the plan wins most of the time, a bad plan never, and nobody wins by looking on.
- **One mistake should cost something and not all.** "Begins hunting" sends everybody at the nearest enemy until he is dead. "Begins guarding an area" sends them there, and leaves time to think.
- **Every mission needs an end, whatever happens.** A clock that one sees, after which they come by themselves, and nobody waits for ever.
- **Who hunts does not touch houses.** A task such as "save the village" has to count people.
- **Without a command center there is no radar.** The sentence "Force enable the radar" gives one; the editor puts it into each new map. Who shall plan needs to see where everybody is: "Reveal the entire map permanently".
- **Drive each way once.** A bank that was too steep closed our ford, and our men took the bridge past the camp. What is red under "Ground" is too steep.

## How it is made

- `src/packs/campaign.ts` reads and writes the file, and says where it goes on.
- `src/browser/page/story.ts`, in the worker of the engine, makes an entry of it in the game's own list of campaigns, so the score, saved games and the way to the next mission are the game's. `Story` in `src/engine/campaignmanager.ts` is all that the engine knows of it. `storypage.ts` is what one sees.
- `src/editor/campaignwork.ts` makes a pack of what the editor has, and the other way round. `src/editor/changes.ts` says what is different on a map of the game, and makes it whole again. What was there has only a sum in the file, by which it is found, and of a text that was changed only the new words stand there. A test looks for texts of the old map in it.
- `src/editor/alike.ts` says out of which map another one was made. Of each map there is a print: sums of small pieces of its ground by their slopes, also in such a way that they stay when somebody turns or mirrors the map, its ground as seen from far off, and where its things stand. `src/browser/page/edit/alikeworker.ts` makes those of the player's own maps in his browser, in some seconds the first time, and keeps them there. None of them is in this repository. Whoever has the first game alone cannot know a map of Zero Hour that way.
- What comes along is put onto the next map before it is loaded, as things and as sentences of its scripts (`src/editor/carry.ts`). So no rule of either engine knows of campaigns.
- `node tools/wolves/make.ts FOLDER` makes "Two Wolves" anew with the mouse and the keys of the editor, and `node tools/wolfpages.ts FOLDER` plays it in the page.
- `node tools/storypages.ts FOLDER` plays one of four small missions in a browser without a window. With `--make` it only makes the pack, and `node tools/crew.ts FOLDER --pack wolves --packs ...` plays it with several pages in a room.

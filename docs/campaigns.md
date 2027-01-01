# Campaigns of your own

A campaign is missions in an order: what one reads before each, where it goes on when one has won or lost, and who comes along. It is a [pack](packs.md) with one more file in it, `campaign.json5`. Whoever gets it opens it like any pack, by its address or from his disk, and the first thing that he sees are its missions.

The maps come from [the editor](editor.md) behind `?edit`, or from the original's World Builder.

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
| `people` | How many can play it, as `2` or `[1, 2]`, up to 4 |
| `armies` | `"one for all"`: they lead one army together. `"each his own"` |

- **When is it won early?** When a script of the mission has set the flag `won early` before it says that the mission is won.
- **Who comes along** stands on the next map around the way point `Arrive`, or else where the player is looking at the beginning. If that map has a group of the same name they are in it, so its scripts can speak of them.
- **Money** that comes along is added to what the next mission gives.
- Easy, medium and hard are chosen at the beginning, and each script says for which of them it is there.
- How far somebody has come stays in his browser, and he can play again each mission that he has come to. Saving within a mission works as ever.
- A campaign has 50 missions at most, and a briefing 4,000 letters.

`node tools/pack.ts check FOLDER` says what is wrong in it, by file and line.

## How it is made

- `src/packs/campaign.ts` reads and writes the file, and says where it goes on.
- `src/browser/page/story.ts`, in the worker of the engine, makes an entry of it in the game's own list of campaigns, so the score, saved games and the way to the next mission are the game's. `Story` in `src/engine/campaignmanager.ts` is all that the engine knows of it. `storypage.ts` is what one sees.
- What comes along is put onto the next map before it is loaded, as things and as sentences of its scripts (`src/editor/carry.ts`). So no rule of either engine knows of campaigns.
- `node tools/storypages.ts FOLDER` plays one of four small missions in a browser without a window.

# Many players: what Beyond All Reason teaches

[Beyond All Reason](https://github.com/beyond-all-reason/Beyond-All-Reason) is a free game of our kind, and has had [games with more than 110 people, and with 10,000 units](https://www.pcgamer.com/games/strategy/over-110-players-and-10-000-units-clash-as-this-free-rts-celebrates-its-growing-multiplayer-scene-with-some-of-the-biggest-multiplayer-battles-ever-fought/).
This page says what of it helps a game of 64 here. Read on 2027-01-01, and not run: the game at `0cf49ab7`, its engine [Recoil](https://github.com/beyond-all-reason/RecoilEngine) (`rts/`) at `d92d5bc7`, its computer player [CircuitAI](https://github.com/rlcevg/CircuitAI/tree/barbarian) (`src/circuit/`) at `e3bebd3`. Files without a folder lie in the game's `luarules/gadgets` or `luaui/Widgets`. Numbers are those in their source, and nothing of theirs was measured.

## What we take

| | There | Here |
|---|---|---|
| **Simple colours** | Each player may choose, also in the middle of a game: I am blue, allies green, all enemies red, or three colours of his own. Only his screen knows it, and who watches sees the true ones (`game_autocolors.lua`) | Done: "Simple player colors" in the settings, blue, turquoise and red. It is also the help for who cannot tell red from green |
| **Hues by team** | With 2 to 8 teams each has a family of hues, two teams cold against warm. One sees the side first and the player second (same file) | For 2 of 32, 4 of 16 and 8 of 8 |
| **An end by the clock** | "Dominion", a choice of the room: the map is a board of squares, who is strongest in one draws it to himself, and squares give points, more from deadline to deadline. Every six minutes whoever has less than 1.25 times what the leader had at the last deadline is out, and after 30 the first one wins (`game_dominion.lua`) | A game for all against all ends when one is left, so never when two sit in their corners. Ours would be a choice too, with rules of our own making |
| **Places for fewer players** | For 30 maps somebody has written down which places are taken when 3, 4 ... 16 play, several ways for each number. One is drawn, and the players are dealt out on it (`luarules/configs/ffa_startpoints`, `game_ffa_start_setup.lua`) | Fewer players take the lowest numbers, and only the first eight are chosen with care ([maps.md](maps.md)). Our plans can work it out for 16, 24, 32 and 48 |
| **Computers attack places, not players** | All enemies that it knows of are put into at most 32 heaps. An army takes one that is near, worth much and weak, whoever it belongs to, and passes over those stronger than itself. A superweapon is not fired at what is worth less than the shot, nor where own troops stand (`unit/enemy/EnemyManager.cpp`, `task/fighter/AttackTask.cpp`, `task/static/SuperTask.cpp`) | The same thought, for more than eight: near, weak, and who strikes one counts more, whom many fight already counts less, and a giant more ([rust.md](rust.md), Computer players). Not taken over: heaps, since here each stands in a base of his own |
| **Changed ground waits in a queue** | A new building only marks blocks of 16 by 16 cells. In each frame each kind of mover works off the 128th part of its queue, 16 blocks at most. It counts blocks and never time, so all machines have the same ground (`rts/Sim/Path/QTPFS/PathManager.cpp`) | No queue: only the blocks that a building changes are made anew, for all kinds of movers on all threads, a millisecond or two where it was 50 to 125 when this was written |
| **Fewer effects, evenly** | The fuller the store of particles, the less comes new: smoke of wrecks ends at 70 of 100, that of flying pieces at 95. The question is asked with some chance in it, so near the limit everybody gets a little, and not the first all and the rest nothing (`rts/Sim/Projectiles/ProjectileHandler.cpp`, `ExplosionGenerator.cpp`). Each sound has a number of how many at once, and the noise of battle sinks when much is hit or the camera is high (`gamedata/sounds.lua`, `snd_battle_volume_controller.lua`) | The least important go first. For 200 superweapons at once the chance is what is missing |
| **The clock goes by the middle machine** | The speed follows the median of all players' load, never the slowest, and aims at 60 of 100 of the time, since frames are uneven. Each step goes half of the way (`rts/Net/GameServer.cpp`, `LagProtection`) | The clock goes at full speed for everybody, and whoever is too slow falls behind until a computer leads his army. Only when more than half cannot keep up it goes as the one in the middle can ([multiplayer.md](multiplayer.md#the-relay-sets-the-pace)) |
| **Small things** | The list of players shrinks to fit, is folded for enemies when there are more than 40, and puts who is worth most first, without numbers for those who play (`gui_advplayerslist.lua`, `game_allyteam_ranking.lua`). Marks for allies go by themselves after a minute (`map_auto_mapmark_eraser.lua`). Allies' pointers come 8 times a second among 8 and 3 times among 64 (`cmd_mouse_pos_broadcast.lua`). A row of units along a line drawn with the mouse (`cmd_customformations2.lua`). Who watches sees through a player's eyes, the next one's when he falls (`camera_player_tv.lua`, `gui_spec_next_alive_player.lua`) | Each an hour or two, when somebody misses it. In a room with Anti-maphack the order of the list would tell too much ([seen-only.md](seen-only.md)) |

## What we do not take

- **Signs for units far away.** A flat sign for each unit, always as large on the screen, takes its place when the camera is high: one picture and one draw call for all, and whoever is a sign has no model and no shadow
  (`rts/Rendering/Units/UnitDrawerData.cpp`, `UnitDrawer.cpp`, `gamedata/icontypes.lua`). Here the camera goes half as high again at most, as the host of a room allows (`src/engine/reach.ts`), to where one still sees the tanks. For the rest of the war there is the radar.
- **Their list of colours.** 30 by hand, two of them the same. When 31 to 59 play, each for himself, all beyond the 30th are one dark grey, from 60 on the list comes again darker and lighter. For 64 a second sign has to help, a number or a name.
- **A limit of units that follows the players.** 32,000 for all, 2,000 for each at most, so 492 among 64. Who dies leaves his share to his allies, else to all (`game_dynamic_maxunits.lua`). Optimized has no limit. If one is ever needed this is its form: a number for the room, divided among those who live.
- **What becomes of who is gone.** Among all against all his base blows up after one or two minutes (`game_ffa.lua`); in teams allies take what he has when he has not moved the mouse for 80 seconds (`cmd_idle_players.lua`). Here a computer plays on, so no neighbour wins by it.
- **Coming back.** They play the whole game again from its first frame, since their saved state is not exact (`doc/site/content/articles/netcode-overview.markdown`). We hand the state over.
- **Parting.** Like us they compare sums and go by what most have (`CheckSync`), but then only say so. Ours heals ([multiplayer.md](multiplayer.md)).
- **Ways.** Units from the same place to the same goal share one search there (QTPFS). Ours need no search: they read their way off.
- **Looking less often.** Much in their units runs every 15th frame (`UNIT_SLOWUPDATE_RATE`). Here nobody looks later than the rules say.
- **Steps of beauty by hand.** They have five, and next to nothing steps down by itself (`luaui/Include/options/presets.lua`). Ours does.
- **Superweapons** have no limit there either: a silo has a store, interceptors shoot back, and a room can forbid them, as in our [pro rules](pro-rules.md).
- **The circle that shrinks** (`game_battle_royale.lua`) was begun in 2021 and is switched off. It makes the middle of the map the only good place.

## Licence

Their code is GPL 2 or later and fits ours, with the author's name in [NOTICES.md](../NOTICES.md), **unless its head says otherwise, and some sixty scripts say "GPL v2" alone**: `game_dominion.lua` is one. CircuitAI has the text of version 2 and no "or later". From these we take the idea and no line. Pictures, models, sounds and the signs themselves are under other licences: none of them comes here. So far nothing has been taken over.

## The four that do most for 64, in this order

Hours are an agent's, guessed from pieces of that size here, which took half an hour to four hours.

1. **Changed ground in a queue: 2.** In `large` and `paths`, as a rule of [the fast order](fast-order.md). Only if the steps are still long when they are no longer worked out for the whole map.
2. **An end by the clock: 4.** The board and its points in Rust, a column in the list, the squares on the radar, and computers that go for squares. A choice of the room.
3. **Hues by team: 1.** Simple colours are there.
4. **The clock by the middle machine, from nine players on: 2.** In `src/net/game.ts`, with its tests. It is for a room of 64 people; the show with computers does not need it.

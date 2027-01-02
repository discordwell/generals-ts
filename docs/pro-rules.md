# Pro rules

What people agree on before they play against each other, as part of the logic: a game carries a set of rules, and an order that they forbid does nothing on any machine. Whoever has tampered with his own machine only leaves the
others. None of this is translated. With no rule in force none of it runs, so the original's rules and those for [large battles](large-battles.md) both stay as they are, and both can have pro rules beside them.

This chapter says exactly what each rule does, so that a second engine plays the same game. `src/engine/prorules.ts` has the list, `src/engine/forbidden.ts` the decisions, and the translated functions ask there at the place where the
original decides.

## How a game says it

As a text: the names of its rules with a comma between them, in the order of the table, and behind the name its number if the rule can have one above 1. `noSuperweapons,silos1,combatChinooks2`. Any order is read. No rule is the empty text.

- **Settings of a game**, as they are kept, sent and written at the head of a recording: `P<text>:` behind the eighth slot, or behind `R1:`. The original reads eight slots and passes over what follows.
- **Saved games:** a block `CHUNK_ProRules` before the map, with the text and the number of the [repairs](repairs.md). The original passes over a block that it does not know.
- **A room:** the value `pro` of the game. When the host changes it everybody has to say again that he is ready. The lock beside the choice fixes it together with `rules`.
  A program that does not know one of the rules says so in its place (`program` is `?`), and the game does not start.
- **A game without any says nothing of them:** its settings and recordings are the same byte for byte as before there were such rules.
- **A name or a number that is not in the table** means another version of the program. Such a game is refused, not played in another way.

The rules come into force when a game starts, before the map loads, and go when the engine is reset. Missions have none.

`--pro <text>` gives them to `judge/orders.ts`, `judge/netplay.ts`, `judge/many.ts`, `tools/play.ts` and `tools/same.ts`.

## What the rules speak of

A thing is what its description makes of it, not what it is called. Only the Humvee and five upgrades have nothing of their own but their name.

| Kind | How it is recognised |
|---|---|
| Particle cannon | A module with a special power of the type `SPECIAL_PARTICLE_UPLINK_CANNON`, `SUPW_...` or `LAZR_...` |
| Nuclear missile silo | The same with `SPECIAL_NEUTRON_MISSILE`, `NUKE_...` or `SUPW_...` |
| Other superweapon | The same with `SPECIAL_SCUD_STORM` or `SUPR_SPECIAL_CRUISE_MISSILE` |
| Aurora | `JetAIUpdate` that attacks with `LOCOMOTORSET_SUPERSONIC` |
| Terrorist | `ConvertToCarBombCrateCollide` |
| Combat Chinook | `ChinookAIUpdate`, `KINDOF_HARVESTER`, and passengers who fire |
| Battle Bus | `UndeadBody`, and passengers who fire |
| Nuke Cannon | `DeployStyleAIUpdate` without `KINDOF_DRONE` |
| Hacker | `HackInternetAIUpdate` |
| Black Market | `AutoDepositUpdate` and `KINDOF_FS_TECHNOLOGY`: neither the fake one nor an oil derrick |
| Supply Drop Zone | `OCLUpdate` and `KINDOF_FS_TECHNOLOGY` |
| Aircraft | `KINDOF_AIRCRAFT` without `KINDOF_HARVESTER`, and the Combat Chinook |
| Humvee | The name ends in `AmericaVehicleHumvee` |
| Upgrades | `Demo_Upgrade_SuicideBomb`, `Upgrade_ChinaTacticalNukeMig`, `Upgrade_ChinaNeutronShells` and `Upgrade_ChinaEMPMines`, `AirF_Upgrade_StealthComanche` |

A general is the side of the player, not of the builder: `AmericaSuperWeaponGeneral`, `China`, `ChinaTankGeneral`. "Every Chinese general" is the base side `China`, in the first game the side.

## The rules

| Rule | What it does | First game |
|---|---|---|
| `noSuperweapons` | Nobody builds a superweapon, and nobody fires one | yes |
| `silos` 1, 2 | With the rule above: who may have one silo all the same. 1: China and its Tank General. 2: every Chinese general. Nobody ever fires it | yes |
| `oneCannon` | With `noSuperweapons`: the Superweapon General may have one particle cannon and fire it | |
| `noAuroras` | Nobody builds an Aurora | yes |
| `noDemoBikes` | No Terrorist gets onto a Combat Cycle | |
| `noDemolitions` | The upgrade cannot be bought | |
| `noNukeMigs` | The same | |
| `noNeutron` | The same for shells and mines | |
| `noStealthComanches` | The same | |
| `combatChinooks`, `humvees`, `battleBuses`, `nukeCannons`, `hackers`, `blackMarkets`, `dropZones` 1 to 99 | A player who has as many builds no more | without the first and the third |
| `carpetBombing` 1 to 8 | The Air Force General cannot choose his carpet bombing below this rank | |
| `noAircraft` | Nobody builds aircraft. Those that a power sends come all the same | yes |
| `truce` 1 to 60 | So many minutes players who are no allies cannot harm each other | yes |
| `units` 1 to 2000 | A player who has as many soldiers, vehicles and aircraft builds no more. Who builds and who gathers does not count and can always be made, nor do drones and the people of a mob. For a host who knows that his machine, or those of his guests, bear no more | yes |
| `placedDefences` | Places of the map say how many defences each player may build there. Only the engine in Rust keeps it: see below | |
| `startingMoney` 1 to 999 | Everybody begins with so many thousands, whatever the game or its rules say. Zero Hour has a choice of its own in its menu, so the page offers this one in the first game only | yes |

**Building.** `Player.canBuild` says no to what is forbidden, before it asks anything else, and `Player.canBuildMoreOfType` to one thing too many. So neither a factory nor a builder takes the order, wherever he has it from: a stolen builder
or a captured factory builds what its new owner may have. `BuildAssistant.buildObjectNow` asks too, for a building that a script puts there. A crate with a unit that its finder may not have, or has enough of, stays where it is.
A plane that would bring nothing else does not come (`DeliverPayloadNugget`), as from a Reinforcement Pad, which waits for its next time then.

**Counting.** Everything of the kind that the player has and that is not dead counts, also what is under construction, sits in a transport, or was captured, and each order in one of his factories counts as one.
A hole counts as the building that rises from it again, until that one has been begun: from then on the building counts and the hole does not. So nobody has one more by building beside his hole. A fake building does not count, but one that is being
made real does, from the order on (`replacementOf`, an upgrade with `ReplaceObjectUpgrade`), and when he has enough that upgrade cannot be ordered (`Object.canProduceUpgrade`).
It is asked when something is ordered and not later. So a capture can make it more than allowed, as with the original's own limits, and a hole gives back what stood there. The one silo and the one cannon are counted in the same way, whichever general's they are.

**Places of the map** (`placedDefences`). An area whose name is `Limit 2 defences: Hilltop` lets each player build two defences there, and one with 0 none. What stands behind the colon is its name for people. In place of `defences` (all that the game's files call a base defence: guns, bunkers, tunnels, towers; `KINDOF_FS_BASE_DEFENSE`) it can say `superweapons` (`KINDOF_FS_SUPERWEAPON`) or `buildings` (`KINDOF_STRUCTURE`).
The number is 0 to 99. Where places lie over each other each of them holds. An area with any other name means nothing here, and [maps.md](maps.md) says how to make one.
Where the middle of a building is, there it stands. It counts for whoever owns it, under construction, captured or as a hole, and not for his allies. A hole gives back what stood there. What a power sends, such as a sneak attack, is not built and comes all the same, but counts once it stands.
`BuildAssistant.isLocationLegalToBuild` says `LBC_PLACE_IS_FULL`, behind its question whether he sees the place and before all others, and `buildObjectNow` builds nothing there, whoever orders it: a person, a script or a computer. A computer leaves such a building out of the list of its base, and for what it builds elsewhere it looks for another place.
Only the engine in Rust has this rule. So a room with it is not open to a page without that engine, and a page that plays in TypeScript does not offer it. On a map without such places the page takes the rule out of the settings, so a game there is the same byte for byte as without it.

**Firing a superweapon** (`isPowerForbidden`). A power of a superweapon that its owner may not fire is never ready: `isReady` is false, `getPercentReady` 0 and `getReadyFrame` 0xffffffff. All else follows from it: orders, scripts and computer
players find it not ready, the silo keeps its door shut. The functions that carry out a power refuse as well. This asks for the owner of the moment, so it is the same for a building that was captured, that the map has put there, or
that was given away. The rockets of a SCUD Storm are a weapon like any other too: an order of its player to attack with them does nothing (`AIUpdateInterface.aiDoCommand`), by the rules Original as well. With `oneCannon` the Superweapon General fires the cannon with the lowest number of all that are his, which after a capture can be more than one. When that one is lost the next one fires, and it is as far as its own clock has come.

**Upgrades.** `Object.canProduceUpgrade` says no, and so does `ProductionUpdate.queueUpgrade`, since the scripts of a map or a computer press a button without asking whether it may be pressed. What a script gives away is not bought.

**Cycles.** `RiderChangeContain.isValidContainerFor` refuses the Terrorist, also on a stolen cycle and in all armies. A cycle that would come with one comes with that one of its other riders who can capture buildings, a Rebel. Jarmen Kell, a
Worker and the others ride as before. With the Demolitions upgrade a cycle explodes when it dies, as everything of that general does.

**The rank for a science.** `ScienceStore.playerHasPrereqsForScience` says no for the sciences that a power of the type `AIRF_SPECIAL_CARPET_BOMB` asks for.

**The truce** holds in each frame below 1800 times its number, between two players of playable sides who are not allied. Who belongs to the map may be fought, and neutral buildings may be taken.
Who would be an enemy is neutral (`Player.getRelationship`, `Team.getRelationship`), so nobody aims at another by himself, hijacks, hacks or sabotages. An attack on something of the other is not possible, also when it is forced
(`WeaponSet.getAbleToAttackSpecificObject`), damage from the other does nothing and pushes nothing (`Object.attemptDamage`), whatever dealt it: a shot, a mine, a fire, or a tank that drives over somebody. His buildings cannot be captured, and an EMP pulse passes over them.
What kills without damage asks as well: a neutron shell (`NeutronBlastBehavior.neutronBlastToObject`) leaves his soldiers and his crews alone, and a grenade or a stream of fire that hits a house he holds (`GarrisonHitKillCount`, in
`DumbProjectileBehavior` and `MissileAIUpdate`) bursts as at any wall. Nobody gets into something of the other (`OpenContain.isValidContainerFor`): soldiers who drop onto a house he holds stand beside it. Nobody sees who is in there either.
What belongs to the map harms everybody as before: a bridge that falls, a barrel that bursts.
Who is on the way to capture a neutral building, or at it, gives up when somebody else has taken it.

## What a player sees

A button for something that is forbidden is not there (`ControlBar.getCommandAvailability`), and its place stays empty. A button for something of which he has enough is grey, as in the original, also the one that makes a fake building real. A superweapon that cannot be fired has no countdown on
anybody's screen, no place among the shortcuts, and is not announced. The voice speaks of an enemy's superweapon as an enemy's during the truce too. The truce has a clock where the timers of a mission stand.

Where the map lets him build no more the building at his pointer is red, and beside it stands why: "No more than 2 defences each here (Hilltop)". A click there says the same. The page works that out by the twins (`fullPlace` in `src/engine/forbidden.ts`), since all that is his has one.

In the menu of a skirmish and in a room the page has a choice of rule sets under "More" beside the game's window, and behind it a dialog with each rule (`src/browser/page/rules.ts`). A set that is chosen stands beside "More". Who is not the host sees the same and cannot change it.
The ready ones are files in `rules/`, as anybody can write one ([balance.md](balance.md)). What they say of pro rules becomes the text above, so recordings know them by the same names as ever.

| Set | Rules |
|---|---|
| Usual | `noSuperweapons,silos1,oneCannon,noAuroras,noDemoBikes,noDemolitions,noNukeMigs` |
| Free for all | Usual, and `noStealthComanches,combatChinooks2,carpetBombing3` |
| Teams | Free for all without `oneCannon` and `noDemolitions` |

`placedDefences` belongs to none of them. It stands in the dialog as "Limits of this map" where the map has any, goes beside each set, and "Tournament" in a room ([hosting.md](hosting.md)) switches it on with every map that has such places.

## Computer players

They keep the rules by the same functions. So that none of them waits for what never comes, they leave it out (`isOutOfReach`, forbidden or enough of it):

- A building is passed over in the list of the base, and the next one is built (`AISkirmishPlayer.processBaseBuilding`).
- A team is chosen without the members that are out of reach, and not at all when nobody is left (`AIPlayer.isPossibleToBuildTeam`).
- An order for a unit that has come out of reach since then counts as done (`AIPlayer.queueUnits`), so the team sets out with those who are there.

600 games of three hard computer players, 16,000 frames each, with one of the sets or with nearly all rules at once, by the original's rules and by those for large battles, some of them of the first game: the two ways around a rule
that they found are closed. With the ready sets they build as much as without, and nobody stands still. With 10,000 to begin with they live on supplies as they do without rules: the Air Force General has a plain Chinook for them, which no rule counts.

## Tried

`node judge/netplay.ts <folder> <map> --pro <text> --cheat 0.3` plays with somebody who tries to get around them (`judge/cheater.ts`). For each slot he sends orders that no client would let him send: for whatever the rules forbid, from anything that has a
button for it, and fires each superweapon in every way there is. The map gives each player a cannon more than he may have, a silo, a SCUD Storm, a Terrorist, a cycle, a Reinforcement Pad, a Black Market and a fake one, and later they change hands, and the market falls and leaves its hole. After each frame a warden looks whether anybody has something
that he may not have. The game is played by an engine for each player and out of a recording, and all have to be the same. `node judge/world.ts <folder> <world> <map> --ruled` makes a world for it, in which the
builders and factories of all sides offer such things for little money.

With `--warden <text>` in place of `--pro` the same people play without the rules, and the warden has to find something. Otherwise nobody has tried.

## In the Rust engine

All of it is there, word for word, and one rule that only this engine has, `placedDefences`: what a thing is, who may have it, what he may fire, and the truce in `rust/object/src/prorules.rs`, and how many he has in `rust/economy/src/countforbidden.rs`. Each rule is asked inside the function that does the deed, so it makes no difference who gives the order or how it comes:
with the mouse, by a shortcut, from a script, from a computer player, or written by hand.

A game begins in `start::startNewGame` with the rules that its settings name (`P<text>:`), the same way on the page, in a room, as a native program, and on a machine that plays the match for all ([hosted.md](hosted.md)). What a page hands over in the middle, a loaded game for instance, has them in the block `CHUNK_ProRules`.
A game that names a rule or a number that this program does not know does not begin.

| Rule | Asked in | Tried without the game's files |
|---|---|---|
| `noSuperweapons`, `silos`, `oneCannon`: to build | `Player::canBuild`, `BuildAssistant::buildObjectNow` | `nobody_builds_what_is_forbidden_or_one_too_many`, `nobody_builds_what_is_forbidden` |
| The same: to fire | `SpecialPowerModule::isReady`, `getPercentReady`, `getReadyFrame`, `isLocked`, and `AIUpdateInterface::aiDoCommand` for rockets that are a weapon like any other | `nobody_fires_a_superweapon_wherever_he_has_it_from`, `one_cannon_fires_and_no_second_one`, `nobody_shoots_with_the_rockets_either` |
| `noAuroras`, `noAircraft` | `Player::canBuild`, `BuildAssistant::buildObjectNow` | `nobody_builds_what_is_forbidden_or_one_too_many` |
| `noDemolitions`, `noNukeMigs`, `noNeutron`, `noStealthComanches` | `canProduceUpgrade` and `ProductionUpdate::queueUpgrade` | `nobody_buys_a_forbidden_upgrade_or_an_early_science` |
| `combatChinooks` to `dropZones`, `units` | `Player::canBuildMoreOfType`, for a fake building `queueUpgrade`, for a crate `UnitCrateCollide`, for a plane with vehicles `DeliverPayloadNugget_create` | `there_are_so_many_and_no_more`, `a_fake_building_becomes_real_only_within_the_limit`, `a_hole_counts`, `nothing_too_many_is_found_or_dropped` |
| `noDemoBikes` | `RiderChangeContain` | `nobody_rides_with_a_bomb` |
| `carpetBombing` | `Player::isCapableOfPurchasingScience` | `nobody_buys_a_forbidden_upgrade_or_an_early_science` |
| `truce` | `PlayerList::getRelationship`, `Team::getRelationship`, `WeaponSet`, `Object::attemptDamage`, `ActionManager`, `SpecialAbilityUpdate`, `OpenContain`, `EMPUpdate`, `NeutronBlastBehavior`, both kinds of projectiles | `nobody_is_harmed_in_a_truce`, `nobody_is_killed_or_visited_in_a_truce`, `a_truce_ends` |
| `placedDefences` | `BuildAssistant::isLocationLegalToBuild`, `BuildAssistant::buildObjectNow`, by `isPlaceFull` in `rust/economy/src/countforbidden.rs` | `a_place_is_full` |
| `startingMoney` | `startNewGame` | `what_a_room_has_agreed_on_holds` |

The tests are in `rust/cheater/tests`, the last one in `rust/start/tests/everybody.rs`. That one also has everything else that the windows of a room agree on, for 2, 8 and 64 who play: money, the limit for superweapons, teams, and places. Most of them give their order by hand, by the original's rules and by Optimized, with 30 and 60 steps a second.

`rust/x run cheater map=NAME slots=HHHHEMMB pro=RULES` plays with the player's own files (`rust/cheater`). H is a person, and E, M and B are computers. After five seconds everybody gets a fake market and the real one, two particle cannons, a silo, a SCUD Storm, a Terrorist, a cycle, a Reinforcement Pad, the factories of his side, and an army
that stands in the next one's base. All builders and factories offer what the rules speak of. The people send forged orders: to build it, buy it, fire it, chosen or named as by a shortcut, and to shoot at the others, enter them, take their buildings. After 40 seconds what was given changes hands, and the market falls and leaves its hole.
A warden looks after each step at what there is. With `warden=RULES` in place of `pro=RULES` the same people play without the rules, and he has to find something. The first word that it prints is the sum of the whole state, which is the same with each number of threads, natively and as WebAssembly.
Of sixty-four, 48 of them computers of every kind, 277 superweapons fired in the first minute without the rules. With them it was 20 in two minutes, each out of the one cannon that the Superweapon General may have, and nobody had anything that he may not have.

In a room `node tools/netrobot.ts FOLDER --rust 1,2 --pro RULES --cheat 1:20+40` has robots play by rules while one of them sends what nobody can send: 2,999 frames by Original and as many by Optimized, with a truce and every limit, and all three machines had the same state in each of them. On the page
`node tools/thin.ts FOLDER --only rules --pro RULES` looks at the buttons, clicks them, and sends the same orders past them.

The places of a map: `node tools/limits.ts FOLDER` has two pages in a room on Ring of Rivers. "Tournament" switches the rule on, a page without the engine in Rust is kept out, one of the two builds his two guns on the hill and tries a third, with the mouse and by an order that no page sends. Both machines have two then, no sums part, and the recordings of both come to the same again. In two games of eight computers, hard and Brutal, with a limit of three over all the ground of that map nobody had a fourth within twelve minutes, where without the rule seven of the sixteen had 12 to 17. Nobody stood still. One of the sixteen fell, and together they earned 1.32 million where it was 1.43 without the rule: two games say no more than that.

Computers do not stand still: eight of them, medium and hard, built 97 to 117 units each in fifteen minutes with each of the ready sets and with nearly all rules at once (ten games, `rust/x run melee ... pro=RULES`), and 72 without rules, where superweapons fell on them.

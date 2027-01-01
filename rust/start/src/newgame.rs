/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Translated to Rust and changed: GameLogic::startNewGame for a game in slots: a skirmish, a room, a recording, and for the missions of a campaign. What only the one who sits there sees of it (the loading screen, the camera, trees and props) is the page's.

use crate::events;
use crate::gameinfo::{Begins, GENERALS, GameInfo, GameSlot, MAX_SLOTS, Mission, Partner, isLocked, lockedSides};
use crate::sideslist::{SidesInfo, SidesList, multiplayerScripts};
use ai::AIUpdateInterfaceMembers;
use computer::{PlayerPlayerAI, newAIPlayer};
use damage::{ActiveBodyMembers, ExperienceTrackerMembers};
use economy::SupplyWarehouseDockUpdate;
use enums::*;
use files::FileSystem;
use ground::{MapObject, TerrainLogic};
use math::basetype::{Coord3D, RTS};
use math::randomvalue::RandomValue;
use math::trig::normalizeAngle;
use object::*;
use players::*;
use scripts::{Begin, Script, ScriptEngine, ScriptList, StandIn};
use std::sync::Arc;
use teams::{TeamFactoryMembers, TeamStates};
use text::AsciiString;
use threads::Threads;
use world::{Idx, Now, Order, World};

/// Why a game cannot begin
pub type Error = String;

/// The rules of the files with what the map of this game changes and then its file of balance, and the folder of the map. They are still to be finished for so many steps a second.
pub fn rulesOnMap(mut rules: Rules, files: &FileSystem, game: &GameInfo) -> std::result::Result<(Rules, Vec<u8>), Error> {
    // before loading the map, load the map.ini file in the same directory.
    let folder = mapFolder(files, &game.m_map).ok_or_else(|| format!("there is no map {}", text::shown(&game.m_map)))?;
    for name in ["map.ini", "solo.ini"] {
        if let Some(text) = files.readFile(&[&folder[..], b"\\", name.as_bytes()].concat()) {
            rules.loadMapText(name.as_bytes(), text).map_err(|error| error.to_string())?
        }
    }
    if !game.m_balance.is_empty() {
        Changes::read(&game.m_balance).and_then(|changes| rules.change(&changes.all)).map_err(|error| error.to_string())?
    }
    Ok((rules, folder))
}

/// A world in its frame 0, with all that the map and the slots bring. `rules` are those of the files, `game` what has been agreed on, `steps` 30 or 60 in a second, or 15, 10, 6 or 5: then it is macro mode (docs/macro.md), which nobody plays. What was left to chance stands in it afterwards. The rules that come back are those with what the map changes.
pub fn startNewGame(
    rules: Rules,
    files: &FileSystem,
    game: &mut GameInfo,
    order: Order,
    steps: u32,
    threads: Arc<Threads>,
) -> std::result::Result<(World, Arc<Rules>), Error> {
    let isOptimized = order != Order::Exact;
    if !isOptimized && game.m_slot.len() > MAX_SLOTS {
        return Err("more than eight play by the rules Optimized alone".into());
    }
    let (rules, folder) = rulesOnMap(rules, files, game)?;
    let proRules = ProRules::read(&text::shown(&game.m_proRules), &rules).ok_or("rules that this program does not know")?;
    let bytes = files.readFile(&[&folder[..], b"\\", folder.rsplit(|c| *c == b'\\').next().unwrap_or(b""), b".map"].concat());
    let bytes = files::decompressData(bytes.ok_or("the map has no file")?).ok_or("the map is broken")?;
    let broken = |_| Error::from("the map is broken");
    let rules = Arc::new(rules.finish(steps));
    let (global, names) = (&rules.TheGlobalData, &rules.TheNameKeyGenerator);
    let mut ground = TerrainLogic::loadMap(&bytes, names.clone(), (global.m_waterExtentX, global.m_waterExtentY), isOptimized).map_err(broken)?;
    ground.addEventPlaces(&rules.TheEvents, isOptimized);

    let mut random = RandomValue::default();
    random.InitRandom(game.m_seed);
    if let Some(words) = game.m_randomWords {
        random.theGameLogicSeed.words = words
    }
    game.checkForDuplicateColors(&rules);
    let locked = files.readFile(GENERALS).map(|file| lockedSides(&file)).unwrap_or_default();
    game.populateRandomSideAndColor(&rules, &locked, &mut random);
    if !game.haveSidesAndColors(&rules) {
        return Err("there is no side or no colour that a player can have".into());
    }
    let places = placesOf(&ground, game.m_slot.len());
    if places.is_empty() && game.m_slot.iter().any(|slot| slot.isOccupied()) {
        return Err("the map has no place where a player begins".into());
    }
    game.populateRandomStartPosition(&places, &mut random);
    let isSkirmish = game.m_slot.iter().any(|slot| slot.isAI());
    let mission = game.m_mission.clone();

    let mut sides = SidesList::ofMap(&ground, &bytes, names).map_err(broken)?;
    let scripts = |name: &str| files.readFile(&[b"Data\\Scripts\\", name.as_bytes()].concat()).and_then(files::decompressData);
    if mission.is_none() {
        sides
            .prepareForMP_or_Skirmish(&ground, isOptimized && game.repairs() >= 4, || scripts("SkirmishScripts.scb"))
            .map_err(|_| "the scripts of skirmishes are broken")?;
    }
    sides.addPlayers(game, &rules, isSkirmish, isOptimized);
    events::addArmy(&mut sides, game, &rules);
    sides.validateSides();

    let mut w = logic::begin(order, game.m_seed, rules.clone(), 0, threads);
    w.frame = 0;
    w.random = random.theGameLogicSeed;
    w.the_mut::<GameLogic>().m_superweaponRestriction = game.m_superweaponRestriction;
    if let Some(mission) = &mission {
        w.the_mut::<ScriptEngine>().m_gameDifficulty = GameDifficulty(mission.m_difficulty);
        w.the_mut::<GameLogic>().m_rankPointsToAddAtGameStart = mission.m_rankPoints
    }
    let standIns = if game.canBeLeft() { standInsOf(&sides, &rules) } else { Vec::new() };
    newPlayers(&mut w, &mut sides, game, &rules, proRules.get(ProRule::startingMoney) as u32 * 1000);
    events::addTeams(&w, &mut sides, game, &rules)?;
    newTeams(&mut w, &sides);
    // if there are no other teams (happens for debugging) don't end the game immediately
    if mission.is_none()
        && playersAgainstEachOther(game)
        && let (Some(bytes), Some(first)) = (scripts("MultiplayerScripts.scb"), sides.m_sides[0].m_scripts.as_mut())
        && let Some(list) = multiplayerScripts(&bytes, names).map_err(|_| "the scripts for several players are broken")?
    {
        // add in the multiplayer victory/defeat scripts, each before the one that was before it
        for script in list.m_firstScript {
            first.m_firstScript.insert(0, script)
        }
    }
    events::addScripts(&w, &mut sides, game, &rules)?;
    newScripts(&mut w, &sides, standIns, mission.as_ref(), &rules);
    enforceProRules(&mut w, proRules);
    if mission.is_none() {
        VictoryConditions::cachePlayerPtrs(&mut w)
    }
    w.the_mut::<VictoryConditions>().m_victoryConditions = events::beaten(&rules);

    let objects = ground.objects.clone();
    logic::newMap(&mut w, ground);
    newBridges(&mut w, &objects);
    // Note that it is important that the pathfinder be called before the map objects are loaded.
    Pathfinder_newMap(&mut w);
    if !isOptimized {
        // A fault of the original: until the first frame is over it does not know how far the map goes, so it finds no better place for the units of whoever sits there himself.
        w.the_mut::<paths::Pathfinder>().m_logicalExtent = Default::default()
    }
    revealForObservers(&mut w, game);
    for object in &objects {
        w.now_nobody(|w| newMapObject(w, object, mission.as_ref()))
    }
    // Prevent from loading the disabled Generals, in case your game peer hacked their GUI. The game will start, but the cheater will be instantly defeated because he has no troops.
    let sideOf = |slot: &GameSlot| rules.ThePlayerTemplateStore.iter().nth(slot.m_playerTemplate as usize).map(|(_, side)| side);
    let begins = |slot: &GameSlot| slot.isOccupied() && !slot.isObserver() && !sideOf(slot).is_some_and(|side| isLocked(&rules, &locked, side));
    for i in (0..game.m_slot.len()).filter(|i| begins(&game.m_slot[*i])) {
        if let Some(player) = playerOf(&w, &sides, i) {
            placeNetworkBuildingsForPlayer(&mut w, game.m_slot[i].m_startPos, player)
        }
    }
    for (i, partner) in mission.iter().flat_map(|mission| mission.m_partners.iter().enumerate()) {
        if let Some(player) = playerOf(&w, &sides, i + 1) {
            placePartner(&mut w, partner, player)
        }
    }
    if let Some(mission) = &mission {
        fillStores(&mut w, &mission.m_partners)
    }
    // We need to do the initial update so that it can be queried during the first frame.  jba.
    PartitionManager_update(&mut w);
    for player in w.the::<PlayerList>().m_players.clone() {
        w.now(player, |w| Player::newMap(w, player))
    }
    if let Some(mission) = &mission {
        let players = w.the::<PlayerList>().m_players.clone();
        if mission.m_isChallengeCampaign {
            challengeRelations(&mut w)
        }
        // reset all the skill points in a single player game
        for player in players.into_iter().filter(|player| w[*player].m_playerType == PlayerType::PLAYER_HUMAN).collect::<Vec<_>>() {
            w.now(player, |w| Player::addSkillPoints(w, player, mission.m_rankPoints));
        }
    } else {
        selectCommandCenters(&mut w)
    }
    // The grounds of a large map take most of a second. The first step would make them, and the picture would stand still.
    Large_beforeWays(&mut w);
    // By the original's order nobody finds the buildings that a computer has from the beginning before the first frame is over: a soldier who is made in it at the door of one of them goes in one frame later.
    if !w.isExact() {
        logic::settle(&mut w)
    }
    let kept = saves::Kept::ofNewGame(&w);
    w.put(kept);
    Ok((w, rules))
}

/// Establish local player relationships with other teams as they're set up for "ThePlayer" in challenge mode map. Some designers have used "ThePlayer" as an empty player for Generals' Challenge maps which they reference in script
/// and by which they set player relationships. If there is no "ThePlayer", we have to assume that all players on the map are the local player's enemy, except neutral and civilian players.
fn challengeRelations(w: &mut World) {
    let it = w.the::<ScriptEngine>();
    let Some(local) = it.m_localPlayer else { return };
    let party = if it.m_party.is_empty() { vec![local] } else { it.m_party.clone() };
    let named = |name: &str| w.the::<PlayerList>().m_players.iter().position(|player| w[*player].m_playerName == *name).map(|at| at as u8);
    let (thePlayer, civilian) = (named("ThePlayer"), named("PlyrCivilian"));
    let list = w.the_mut::<PlayerList>();
    for (that, me) in (0..list.m_players.len() as u8).flat_map(|that| party.iter().map(move |me| (that, *me))) {
        let relation = match thePlayer {
            Some(thePlayer) if list.getRelationship(thePlayer, that) != Relationship::ENEMIES => continue,
            Some(_) => Relationship::ENEMIES,
            None if party.contains(&that) => Relationship::ALLIES,
            None if that == 0 || Some(that) == civilian => Relationship::NEUTRAL,
            None => Relationship::ENEMIES,
        };
        list.setPlayerRelationship(that, me, relation);
        list.setPlayerRelationship(me, that, relation)
    }
}

/// Where the files of this map lie, without the name of one: among the game's own, or the player's
fn mapFolder(files: &FileSystem, map: &AsciiString) -> Option<Vec<u8>> {
    let name = map.rsplit(|c| b"/\\".contains(c)).find(|word| !word.is_empty())?;
    let name = match name.len().checked_sub(4) {
        Some(at) if name[at..].eq_ignore_ascii_case(b".map") => &name[..at],
        _ => name,
    };
    let folder = [b"Maps\\", name].concat();
    files.doesFileExist(&[&folder[..], b"\\", name, b".map"].concat()).then_some(folder)
}
/// Player_1_Start and so on, as far as the map has one after the other
fn placesOf(ground: &TerrainLogic, most: usize) -> Vec<Option<(Real, Real)>> {
    let place = |i: usize| startOf(ground, i as i32).map(|at| Some((at.x, at.y)));
    (0..most).map_while(place).collect()
}
fn waypoint(ground: &TerrainLogic, name: String) -> Option<Coord3D> {
    ground.m_waypoints.getWaypointByName(name.as_bytes()).map(|at| ground.m_waypoints.0[at].m_location)
}
fn startOf(ground: &TerrainLogic, place: i32) -> Option<Coord3D> {
    waypoint(ground, format!("Player_{}_Start", place + 1))
}
/// Two or more who are not all in one team
fn playersAgainstEachOther(game: &GameInfo) -> bool {
    let (mut count, mut last) = (0, -1);
    for slot in game.m_slot.iter().filter(|slot| slot.isOccupied() && !slot.isObserver()) {
        if slot.m_teamNumber == -1 || slot.m_teamNumber != last {
            (count, last) = (count + 1, slot.m_teamNumber)
        }
    }
    count > 1
}

/// PlayerList::newGame, and of each Player::initFromDict. `agreed`: with so much money everybody begins by the pro rules, or 0.
fn newPlayers(w: &mut World, sides: &mut SidesList, game: &GameInfo, rules: &Rules, agreed: u32) {
    // The neutral one is the first. In the map he stands anywhere.
    let all: Vec<usize> = (0..sides.m_sides.len()).filter(|i| !sides.m_sides[*i].playerName.is_empty()).collect();
    let mut list = vec![Side { playerType: PlayerType::PLAYER_COMPUTER, ..Default::default() }];
    for (at, i) in all.iter().enumerate() {
        let isSkirmishAI = sides.isSkirmishAI(*i, rules);
        let name = if sides.m_sides[*i].playerIsSkirmish || sides.m_sides[*i].playerIsHuman {
            sides.giveScripts(*i, at as u8 + 1, rules)
        } else {
            sides.m_sides[*i].playerName.clone()
        };
        let side = &sides.m_sides[*i];
        // declare it nonskirmish... the player won't really work, but it's better than crashing.
        let isHuman = side.playerIsHuman || side.playerIsSkirmish && !isSkirmishAI;
        let template = rules.playerTemplateNamed(&side.playerFaction);
        let own = if template.is_some() { rules.ThePlayerTemplateStore[template].m_money } else { 0 };
        list.push(Side {
            name,
            displayName: side.playerDisplayName.clone(),
            template,
            playerType: if isHuman { PlayerType::PLAYER_HUMAN } else { PlayerType::PLAYER_COMPUTER },
            isSkirmishAI,
            color: side.playerColor.map_or(0, |color| color | 0xff00_0000_u32 as i32),
            nightColor: side.playerNightColor.or(side.playerColor).map_or(0, |color| color | 0xff00_0000_u32 as i32),
            mpStartIndex: side.multiplayerStartIndex,
            money: Some([agreed, own].into_iter().find(|money| *money != 0).unwrap_or(game.m_startingCash) + side.playerStartMoney),
            handicap: Some(side.handicap.clone()),
        })
    }
    newGame(w, &list);
    let count = list.len() as u8;
    let numberOf = |name: &AsciiString| all.iter().position(|i| sides.m_sides[*i].playerName == *name).map(|at| at as u8 + 1);
    let relations = w.the_mut::<PlayerList>();
    for (one, other) in (0..count).flat_map(|one| (0..count).map(move |other| (one, other))) {
        // What nobody has said of two is neutral too.
        for list in [&mut relations.m_allies, &mut relations.m_enemies, &mut relations.m_neutrals] {
            list[one as usize].set(other, false)
        }
        if one == other {
            relations.setPlayerRelationship(one, one, Relationship::ALLIES)
        } else if other == 0 {
            relations.setPlayerRelationship(one, 0, Relationship::NEUTRAL)
        }
    }
    for (at, side) in all.iter().map(|i| &sides.m_sides[*i]).enumerate() {
        let me = at as u8 + 1;
        for (names, r) in [(&side.playerEnemies, Relationship::ENEMIES), (&side.playerAllies, Relationship::ALLIES)] {
            names.iter().filter_map(numberOf).for_each(|that| relations.setPlayerRelationship(me, that, r))
        }
    }
    let lists: Vec<(Vec<BuildListInfo>, Option<GameDifficulty>)> =
        all.iter().map(|i| (sides.m_sides[*i].m_pBuildList.iter().map(buildListOf).collect(), sides.m_sides[*i].skirmishDifficulty)).collect();
    for (at, (buildList, difficulty)) in lists.into_iter().enumerate() {
        let player = w.the::<PlayerList>().getNthPlayer(at as u8 + 1);
        w.now(player, |w| {
            w[player].m_pBuildList = buildList;
            if w[player].m_playerType == PlayerType::PLAYER_COMPUTER {
                let isSkirmish = w[player].m_isSkirmishAI || w.rules::<Rules>().TheAIData.m_forceSkirmishAI;
                let ai = newAIPlayer(w, player, isSkirmish);
                if let Some(difficulty) = difficulty.filter(|_| isSkirmish) {
                    w[ai].m_difficulty = difficulty
                }
            }
        })
    }
}
fn buildListOf(it: &ground::BuildListInfo) -> BuildListInfo {
    BuildListInfo {
        m_buildingName: it.m_buildingName.clone(),
        m_templateName: it.m_templateName.clone(),
        m_location: it.m_location,
        m_angle: it.m_angle,
        m_isInitiallyBuilt: it.m_isInitiallyBuilt,
        m_numRebuilds: it.m_numRebuilds as u32,
        m_script: it.m_script.clone(),
        m_health: it.m_health,
        m_whiner: it.m_whiner,
        m_unsellable: it.m_unsellable,
        m_repairable: it.m_repairable,
        ..Default::default()
    }
}
/// The player of a slot
fn playerOf(w: &World, sides: &SidesList, slot: usize) -> Option<Idx<Player>> {
    let name = AsciiString::from(&format!("player{slot}")[..]);
    let named: Vec<&SidesInfo> = sides.m_sides.iter().filter(|side| !side.playerName.is_empty()).collect();
    named.iter().position(|side| side.playerName == name).map(|at| w.the::<PlayerList>().getNthPlayer(at as u8 + 1))
}

/// TeamFactory::initFromSides, and each player's own team
fn newTeams(w: &mut World, sides: &SidesList) {
    let owners: Vec<AsciiString> = sides.m_sides.iter().filter(|side| !side.playerName.is_empty()).map(|side| side.playerName.clone()).collect();
    w.now_nobody(|w| {
        TeamFactory::clear(w);
        for (i, team) in sides.m_teamrec.iter().enumerate() {
            TeamFactory::addPrototype(
                w,
                TeamPrototype {
                    m_id: i as u32 + 1,
                    m_name: team.teamName.clone(),
                    m_isSingleton: team.teamIsSingleton,
                    m_owningPlayer: owners.iter().position(|owner| *owner == team.teamOwner).map_or(0, |at| at as u8 + 1),
                    m_teamTemplate: team.info.clone(),
                    ..Default::default()
                },
            );
            if team.teamIsSingleton {
                TeamFactory::createInactiveTeam(w, &team.teamName);
            }
        }
        for player in w.the::<PlayerList>().m_players.clone() {
            let name = [b"team", &w[player].m_playerName[..]].concat().into();
            if let Some(team) = TeamFactory::findTeam(w, &name) {
                w[player].m_defaultTeam = Some(team);
                Team::setActive(w, team)
            }
        }
    })
}

/// By the numbers of the players, for each who can go
fn standInsOf(sides: &SidesList, rules: &Rules) -> Vec<Option<StandIn>> {
    let all = (0..sides.m_sides.len()).filter(|i| !sides.m_sides[*i].playerName.is_empty()).enumerate();
    let canGo = |i: usize| sides.m_sides[i].playerIsHuman && sides.m_sides[i].playerFaction != *"FactionObserver";
    std::iter::once(None).chain(all.map(|(at, i)| if canGo(i) { sides.standInOf(i, at as u8 + 1, rules) } else { None })).collect()
}
/// ScriptEngine::newMap
fn newScripts(w: &mut World, sides: &SidesList, standIns: Vec<Option<StandIn>>, mission: Option<&Mission>, rules: &Rules) {
    let mut lists: Vec<Option<ScriptList>> = sides.m_sides.iter().map(|side| side.m_scripts.clone()).collect();
    w.now_nobody(|w| {
        for list in lists.iter_mut().flatten() {
            let groups = list.m_firstGroup.iter_mut().flat_map(|group| &mut group.m_firstScript);
            list.m_firstScript.iter_mut().chain(groups).for_each(|script| checkConditionsForTeamNames(w, script))
        }
    });
    // By the numbers of the players
    let named = sides.m_sides.iter().map(|side| &side.playerName).filter(|name| !name.is_empty());
    let playerNames = std::iter::once(AsciiString::default()).chain(named.cloned()).collect();
    let mut players = sides.m_sides.iter().filter(|side| !side.playerName.is_empty());
    let localPlayer = players.clone().position(|side| side.multiplayerIsLocal).or_else(|| mission.and_then(|_| players.position(|side| side.playerIsHuman)));
    let has = (0..sides.m_sides.len()).filter(|i| !sides.m_sides[*i].playerName.is_empty());
    let computers = std::iter::once(false).chain(has.map(|i| sides.isSkirmishAI(i, rules))).collect();
    let localPlayer = localPlayer.map(|at| at as u8 + 1);
    let partners = mission.map_or(0, |mission| mission.m_partners.len());
    let party = if partners == 0 {
        Vec::new()
    } else {
        localPlayer.into_iter().chain((0..partners).filter_map(|i| sides.numberOf(&format!("player{}", i + 1)))).collect()
    };
    let begin = Begin { lists, standIns, computers, playerNames, localPlayer, party, ..Default::default() };
    let mut engine = ScriptEngine::new(match mission {
        Some(mission) => Begin { isChallengeCampaign: mission.m_isChallengeCampaign, isSinglePlayerGame: true, ..begin },
        None => begin,
    });
    engine.fadeIn();
    engine.m_gameDifficulty = w.the::<ScriptEngine>().m_gameDifficulty;
    w.put(engine)
}
/// Which team a script speaks of, and when it is asked first
fn checkConditionsForTeamNames(w: &mut Now, script: &mut Script) {
    // Offset by a random number of frames
    script.m_frameToEvaluateAt = if script.m_delayEvaluationSeconds > 0 { w.int(0, 2 * LOGICFRAMES_PER_SECOND) as u32 } else { 0 };
    script.m_conditionTeamName = scripts::conditionTeamName(w, script)
}

/// What observers see, and everybody where there is no fog
fn revealForObservers(w: &mut World, game: &GameInfo) {
    let isShroud = w.rules::<Rules>().TheMultiplayerSettings.m_isShroudInMultiplayer;
    let all = w.the::<PlayerList>().m_players.clone();
    w.now_nobody(|w| {
        for player in all {
            let (index, isObserver) = (w[player].m_playerIndex, w[player].m_observer);
            if isObserver {
                PartitionManager_revealMapForPlayerPermanently(w, index)
            } else if !isShroud && game.m_slot.iter().any(|slot| slot.isOccupied() && slot.m_startPos == w[player].m_mpStartIndex) && w[player].m_isPlayableSide
            {
                PartitionManager_revealMapForPlayer(w, index)
            }
        }
    })
}

// ---- what stands on the map

fn templateOf(w: &W, name: &[u8]) -> Option<ThingTemplateRef> {
    // handleNameChange
    let name = match name {
        b"AmericaTankLeopard" => &b"AmericaTankCrusader"[..],
        b"AmericaVehicleHumVee" => b"AmericaVehicleHumvee",
        name => name,
    };
    let key = rules(w).TheNameKeyGenerator.findKey(name)?;
    Some(rules(w).TheThingFactory.find(key)).filter(|it| it.is_some())
}
fn getGroundHeight(w: &W, x: Real, y: Real) -> Real {
    TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND)
}
fn isBridgeLikeObject(w: &W, template: ThingTemplateRef) -> bool {
    let thing = &rules(w).TheThingFactory[template];
    thing.m_isBridge || thing.isKindOf(KindOfType::KINDOF_WALK_ON_TOP_OF_WALL)
}
fn isOfRoads(it: &MapObject) -> bool {
    it.getFlag(FLAG_BRIDGE_FLAGS) || it.getFlag(FLAG_ROAD_FLAGS)
}
/// Special case, load any bridge map objects: first those that are drawn between two points, then those that are things of their own.
fn newBridges(w: &mut World, objects: &[MapObject]) {
    for (bridge, at) in small::newBridges(w) {
        w.now(bridge, |w| updateObjValuesFromMapProperties(w, bridge, &objects[at]))
    }
    for it in objects.iter().filter(|it| !isOfRoads(it)) {
        let obj = w.now_nobody(|w| {
            let template = templateOf(w, &it.m_objectName).filter(|template| isBridgeLikeObject(w, *template))?;
            let team = w[w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
            let obj = TheThingFactory_newObject(w, template, team);
            putOnMap(w, obj, it);
            Some(obj)
        });
        let Some(obj) = obj else { continue };
        if w.now(obj, |w| Object::getTemplate(w, obj).m_isBridge) {
            small::addLandmarkBridgeToLogic(w, obj)
        }
        w.now(obj, |w| {
            if Object::isKindOf(w, obj, KindOfType::KINDOF_WALK_ON_TOP_OF_WALL) {
                Pathfinder_addWallPiece(w, obj)
            }
            updateObjValuesFromMapProperties(w, obj, it)
        })
    }
}
/// It stands where the map has it. The height there is that above the ground.
fn putOnMap(w: &mut Now, obj: Obj, it: &MapObject) -> Coord3D {
    let at = it.m_location;
    let pos = Coord3D { z: at.z + getGroundHeight(w, at.x, at.y), ..at };
    let mut me = w.be(obj);
    setOrientation(&mut me, normalizeAngle(it.m_angle));
    setPosition(&mut me, &pos);
    pos
}
fn newMapObject(w: &mut Now, it: &MapObject, mission: Option<&Mission>) {
    let Some(template) = templateOf(w, &it.m_objectName).filter(|template| !isOfRoads(it) && !isBridgeLikeObject(w, *template)) else { return };
    let thing = &rules(w).TheThingFactory[template];
    // Objects that are cleared by building, but aren't fences, are fluff. jba. [7/14/2003] Trees, props and fluff are only seen, always in a game of several, so that it syncs properly.
    // Whoever plays alone may have chosen otherwise.
    let isFluff = !RTS::GENERALS()
        && thing.isKindOf(KindOfType::KINDOF_CLEARED_BY_BUILD)
        && thing.m_fenceWidth == 0.0
        && mission.is_none_or(|mission| mission.m_forceFluffToProp);
    let isHidden = thing.isKindOf(KindOfType::KINDOF_SHRUBBERY) && mission.is_some_and(|mission| !mission.m_useTrees);
    if thing.isKindOf(KindOfType::KINDOF_OPTIMIZED_TREE) || thing.isKindOf(KindOfType::KINDOF_PROP) || isFluff || isHidden {
        return;
    }
    let d = propertiesOf(w, it);
    let owner = d.text("originalOwner");
    // owner could be a player or team. first, check team names.
    let team = owner.and_then(|owner| TeamFactory::findTeam(w, &owner)).or_else(|| w[w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam);
    let obj = TheThingFactory_newObject(w, template, team);
    let pos = putOnMap(w, obj, it);
    // Do this after positioning the object, because we may place objects in response to keys in the map object properties.
    updateObjValuesFromMapProperties(w, obj, it);
    let layer = TerrainLogic_getLayerForDestination(w, &pos);
    Object_setLayer(&mut w.be(obj), layer);
    isBuilt(w, obj, team)
}
/// Now onCreates were called at the constructor.  This magically created thing needs to be considered as Built for Game specific stuff. Since the team now has members, activate it.
fn isBuilt(w: &mut Now, obj: Obj, team: Option<Idx<Team>>) {
    economy::onBuildComplete(w, obj);
    if let Some(team) = team {
        Team::setActive(w, team)
    }
    Pathfinder_addObjectToPathfindMap(w, obj)
}

/// What a map says of a thing, by the names of its dictionary
struct Properties<'a>(&'a TerrainLogic, &'a MapObject);
fn propertiesOf<'a>(w: &'a W, it: &'a MapObject) -> Properties<'a> {
    Properties(w.the::<TerrainLogic>(), it)
}
impl Properties<'_> {
    fn text(&self, name: &str) -> Option<AsciiString> {
        self.1.m_properties.getAsciiString(self.0.key(name.as_bytes())?).cloned()
    }
    fn bool(&self, name: &str) -> Option<bool> {
        self.1.m_properties.getBool(self.0.key(name.as_bytes())?)
    }
    fn int(&self, name: &str) -> Option<i32> {
        self.1.m_properties.getInt(self.0.key(name.as_bytes())?)
    }
    fn real(&self, name: &str) -> Option<Real> {
        self.1.m_properties.getReal(self.0.key(name.as_bytes())?)
    }
}
/// Object::updateObjValuesFromMapProperties. Sounds are the page's.
fn updateObjValuesFromMapProperties(w: &mut Now, obj: Obj, it: &MapObject) {
    let d = propertiesOf(w, it);
    let (name, most, initial, rank) = (d.text("objectName"), d.int("objectMaxHPs"), d.int("objectInitialHealth"), d.int("objectVeterancy"));
    let (attitude, recruitable, selectable) = (d.int("objectAggressiveness"), d.bool("objectRecruitableAI"), d.bool("objectSelectable"));
    let (stopping, indestructible) = (d.real("objectStoppingDistance"), d.bool("objectIndestructible"));
    let (vision, shroud) = (d.int("objectVisualRange"), d.int("objectShroudClearingDistance"));
    use ObjectScriptStatusBit as Bit;
    let bits = [
        (Bit::OBJECT_STATUS_SCRIPT_DISABLED, d.bool("objectEnabled").map(|it| !it)),
        (Bit::OBJECT_STATUS_SCRIPT_UNPOWERED, d.bool("objectPowered").map(|it| !it)),
        (Bit::OBJECT_STATUS_SCRIPT_UNSELLABLE, d.bool("objectUnsellable")),
        (Bit::OBJECT_STATUS_SCRIPT_TARGETABLE, d.bool("objectTargetable")),
    ];
    let upgrades: Vec<AsciiString> = (0..).map_while(|i| d.text(&format!("objectGrantUpgrade{i}"))).take_while(|name| !name.is_empty()).collect();

    // setTimeAndWeather
    for (key, condition) in [("objectTime", ModelConditionFlagType::MODELCONDITION_NIGHT), ("objectWeather", ModelConditionFlagType::MODELCONDITION_SNOW)] {
        if let Some(value @ 1..=2) = propertiesOf(w, it).int(key) {
            w[obj].m_modelCondition.set(condition, value == 2)
        }
    }
    if let (Some(name), Some(more)) = (name, w[obj].m_more) {
        w[more].m_name = name.clone();
        ScriptEngine_addObjectToCache(w, obj)
    }
    if let Some(body) = Object::getActiveBody(w, obj) {
        if let Some(most) = most.filter(|most| *most >= 0) {
            ActiveBody::setMaxHealth(w, obj, body, most as Real, MaxHealthChangeType::SAME_CURRENTHEALTH)
        }
        if let Some(initial) = initial {
            ActiveBody::setInitialHealth(w, obj, body, initial)
        }
    }
    if let Some(set) = indestructible {
        small::BridgeBehavior::setIndestructible(w, obj, set)
    }
    if let Some(rank) = rank.filter(|_| Object::getTemplate(w, obj).m_isTrainable) {
        ExperienceTracker::setVeterancyLevel(w, obj, VeterancyLevel(rank))
    }
    if let Some(ai) = w[obj].m_ai {
        if let Some(attitude) = attitude {
            w[ai].m_attitude = AttitudeType(attitude)
        }
        if let Some(set) = recruitable {
            w[ai].m_isRecruitable = set
        }
        if let (Some(distance), Some(set), Some(at)) = (stopping.filter(|it| *it >= 0.5), w[ai].m_locomotorSet, w[ai].m_curLocomotor) {
            w[set].m_locomotors[at as usize].m_closeEnoughDist = distance
        }
    }
    if let Some(set) = selectable {
        if set != Object::isSelectable(w, obj) {
            w[obj].m_isSelectable = set
        }
    }
    for (bit, set) in bits {
        if let Some(set) = set {
            scripts::setScriptStatus(w, obj, bit, set)
        }
    }
    if let Some(range) = vision {
        w[obj].m_visionRange = range.max(0) as Real
    }
    if let Some(range) = shroud {
        w[obj].m_shroudClearingRange = range.max(0) as Real
    }
    for name in upgrades {
        if let Some((upgrade, _)) = findUpgrade(w, &name) {
            Object::giveUpgrade(w, obj, upgrade)
        }
    }
}

// ---- what each player begins with

/// `pos` is moved to where the object could be put.
fn placeObjectAtPosition(w: &mut Now, name: &AsciiString, pos: &mut Coord3D, player: Idx<Player>) -> Option<Obj> {
    let (template, team) = (templateOf(w, name)?, w[player].m_defaultTeam);
    let obj = TheThingFactory_newObject(w, template, team);
    let angle = Object::getTemplate(w, obj).m_placementViewAngle;
    let mut me = w.be(obj);
    setOrientation(&mut me, angle);
    setPosition(&mut me, pos);
    isBuilt(w, obj, team);
    if let Some(ai) = w[obj].m_ai.filter(|_| !Object::isKindOf(w, obj, KindOfType::KINDOF_IMMOBILE)) {
        let mut me = w.be(obj);
        let ai = me.mine(ai);
        let set = AIUpdateInterface::getLocomotorSet(&me, ai);
        if Pathfinder_adjustDestination(&mut me, set, pos, None) {
            // Units always start on the ground for now.  jba.
            Pathfinder_updateGoal(&mut me, pos, PathfindLayerEnum::LAYER_GROUND);
            setPosition(&mut me, pos)
        }
    }
    Some(obj)
}
pub(crate) fn placeNetworkBuildingsForPlayer(w: &mut World, place: i32, player: Idx<Player>) {
    let ground = w.the::<TerrainLogic>();
    let (start, rally) = (startOf(ground, place), waypoint(ground, format!("Player_{}_Rally", place + 1)));
    if let Some(start) = start {
        placeBase(w, start, rally, player, true)
    }
}
/// Each of several armies can earn as much as the one for which the map was made: what its stores hold is so many times as much. Where a store lies far from a second base he has one of his own beside it, and then the one beside the first
/// one's base holds no more for him.
fn fillStores(w: &mut World, partners: &[Partner]) {
    let Some(first) = w.the::<ScriptEngine>().m_party.first().map(|first| w.the::<PlayerList>().getNthPlayer(*first)) else { return };
    let players = w.the::<PlayerList>().m_players.clone();
    let stores: Vec<Obj> =
        w.ask(|w| players.into_iter().flat_map(|player| Player::objects(w, player)).filter(|obj| SupplyWarehouseDockUpdate::of(w, *obj).is_some()).collect());
    let nearest = w.ask(|w| {
        let base = Player::objects(w, first)
            .filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_COMMANDCENTER))
            .min_by_key(|it| w.getID(*it))
            .map(|it| *w[it].getPosition())?;
        let far = |it: &Obj| {
            let at = w[*it].getPosition();
            let (x, y) = (at.x - base.x, at.y - base.y);
            (x * x + y * y, w.getID(*it))
        };
        stores.iter().copied().min_by(|a, b| far(a).partial_cmp(&far(b)).unwrap())
    });
    let holds = nearest.and_then(|it| w.ask(|w| SupplyWarehouseDockUpdate::of(w, it).map(|store| w[store].m_boxesStored))).unwrap_or(0);
    let own = if nearest.is_some() { partners.iter().filter(|it| it.m_hasStore).count() as i32 } else { 0 };
    w.now_nobody(|w| {
        for it in &stores {
            let store = SupplyWarehouseDockUpdate::of(w, *it).unwrap();
            w[store].m_boxesStored *= partners.len() as i32 + 1 - if Some(*it) == nearest { own } else { 0 }
        }
    });
    let Some(nearest) = nearest else { return };
    for partner in partners.iter().filter(|it| it.m_hasStore) {
        w.now_nobody(|w| {
            let (name, owner) = (Object::getTemplate(w, nearest).m_nameString.clone(), Object::getControllingPlayer(w, nearest).unwrap());
            let mut pos = Coord3D { x: partner.m_storeX, y: partner.m_storeY, z: getGroundHeight(w, partner.m_storeX, partner.m_storeY) };
            let store = placeObjectAtPosition(w, &name, &mut pos, owner).and_then(|it| SupplyWarehouseDockUpdate::of(w, it));
            if let Some(store) = store {
                w[store].m_boxesStored = holds
            }
        })
    }
}
/// Where the map has no place for him: the point is ours, and what he begins with is what his side has.
fn placePartner(w: &mut World, partner: &Partner, player: Idx<Player>) {
    if partner.m_begins != Begins::WithNothing {
        placeBase(w, Coord3D { x: partner.m_x, y: partner.m_y, z: 0.0 }, None, player, partner.m_begins == Begins::WithBase)
    }
}
fn placeBase(w: &mut World, start: Coord3D, rally: Option<Coord3D>, player: Idx<Player>, hasBuilding: bool) {
    let side = w[player].m_playerTemplate;
    if side.is_none() {
        return;
    }
    let (building, units) = {
        let side = &w.rules::<Rules>().ThePlayerTemplateStore[side];
        (side.m_startingBuilding.clone(), side.m_startingUnits.clone())
    };
    if building.is_empty() {
        return;
    }
    let radius = w.now(player, |w| {
        if !hasBuilding {
            return Some(40.0);
        }
        let mut pos = Coord3D { z: getGroundHeight(w, start.x, start.y), ..start };
        let conYard = placeObjectAtPosition(w, &building, &mut pos, player)?;
        Player::onStructureConstructionComplete(w, player, None, conYard, false);
        Some(w[conYard].m_geometryInfo.m_boundingSphereRadius)
    });
    let Some(radius) = radius else { return };
    for name in units.iter().filter(|name| !name.is_empty()) {
        PartitionManager_update(w);
        w.now(player, |w| {
            let pos = rally.unwrap_or(Coord3D { y: start.y - radius / 2.0, ..start });
            let pos = Coord3D { z: getGroundHeight(w, pos.x, pos.y), ..pos };
            let options = FindPositionOptions { minRadius: radius * 0.7, maxRadius: radius * 1.3, ..Default::default() };
            if let Some(mut found) = PartitionManager_findPositionAround(w, &pos, &options)
                && let Some(unit) = placeObjectAtPosition(w, name, &mut found, player)
            {
                Player::onUnitCreated(w, player, None, unit)
            }
        })
    }
}
/// If we are now starting a multiplayer or skirmish game, let us set the local players selectionto be the command center
fn selectCommandCenters(w: &mut World) {
    let players = w.the::<PlayerList>().m_players.clone();
    w.now_nobody(|w| {
        for player in players.into_iter().filter(|player| w[*player].m_isPlayableSide).collect::<Vec<_>>() {
            let center = Player::objects(w, player).find(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_COMMANDCENTER));
            if let Some(center) = center {
                let id = w.getID(center);
                w[player].m_currentSelection = vec![id]
            }
        }
    })
}

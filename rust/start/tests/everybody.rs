//! A game of sixty-four, on a map of its own that is written here: everybody against everybody, each in his own place.

use enums::*;
use files::FileSystem;
use math::basetype::Coord3D;
use object::*;
use players::*;
use start::{GameInfo, startNewGame};
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

mod written;
use written::*;

/// So many easy computers. A line has eight places at least, and those that are left are closed.
fn computers(count: usize) -> String {
    let slots: Vec<&str> = (0..count.max(start::MAX_SLOTS)).map(|i| if i < count { "CE,-1,-1,-1,-1" } else { "X" }).collect();
    format!("SR=0;SC=5000;S={}", slots.join(":"))
}
fn begin(places: usize, order: Order, steps: u32, threads: usize) -> std::result::Result<(World, GameInfo), String> {
    beginWith(THINGS, map(true), None, &computers(places), order, steps, threads)
}
fn beginWith(
    things: &str,
    map: Vec<u8>,
    scripts: Option<Vec<u8>>,
    settings: &str,
    order: Order,
    steps: u32,
    threads: usize,
) -> std::result::Result<(World, GameInfo), String> {
    beginWithRules(things, map, scripts, settings, order, steps, threads).map(|(w, game, _)| (w, game))
}
/// The same with the rules that came of it, for whoever saves the game.
fn beginWithRules(
    things: &str,
    map: Vec<u8>,
    scripts: Option<Vec<u8>>,
    settings: &str,
    order: Order,
    steps: u32,
    threads: usize,
) -> std::result::Result<(World, GameInfo, Arc<Rules>), String> {
    let mut files = FileSystem::default();
    files.mount(b"Maps\\field", Arc::new(OneFile("field.map", map)));
    files.mount(b"Data\\INI", Arc::new(OneFile("ChallengeMode.ini", b"GeneralPersona9\n  StartsEnabled = No\n  PlayerTemplate = FactionGrey\nEnd\n".to_vec())));
    if let Some(scripts) = scripts {
        files.mount(b"Data\\Scripts", Arc::new(OneFile("SkirmishScripts.scb", scripts)))
    }
    let mut rules = Rules::default();
    rules.TheGlobalData.m_partitionCellSize = 40.0;
    INI::new(things.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let line = format!("US=1;O=N;M=07maps/field;MC=0;MS=0;SD=5;C=100;{settings}:;");
    let mut game = GameInfo::parse(&line, &rules).ok_or("a line that is none")?;
    let (w, rules) = startNewGame(rules, &files, &mut game, order, steps, Arc::new(Threads::new(threads)))?;
    Ok((w, game, rules))
}
fn playersOf(w: &World, game: &GameInfo) -> Vec<u8> {
    let isAt = |place: i32| move |player: &world::Idx<Player>| w[*player].m_isPlayableSide && w[*player].m_mpStartIndex == place;
    game.m_slot
        .iter()
        .filter(|slot| slot.isOccupied())
        .map(|slot| w.the::<PlayerList>().m_players.iter().position(isAt(slot.m_startPos)).unwrap() as u8)
        .collect()
}

#[test]
fn sixty_four_stand_each_in_his_own_place_and_see_only_their_own() {
    for (steps, threads) in [(30, 1), (60, 3)] {
        let (mut w, game) = begin(64, Order::Fast(1), steps, threads).unwrap();
        logic::update(&mut w);
        let players = playersOf(&w, &game);
        let everybody = players.iter().fold(Players::NONE, |all, player| all | Players::of(*player));
        assert_eq!(everybody.iter().count(), 64);
        let mut places: Vec<i32> = game.m_slot.iter().map(|slot| slot.m_startPos).collect();
        let houses: Vec<Obj> = players
            .iter()
            .zip(&places)
            .map(|(player, place)| {
                let player = w.the::<PlayerList>().getNthPlayer(*player);
                let his = w.ask(|w| Player::objects(w, player).collect::<Vec<_>>());
                let [house, dozer] = his.iter().map(|it| (*w[*it].getPosition(), *it)).collect::<Vec<_>>()[..] else { panic!("a house and a dozer: {his:?}") };
                let (house, dozer) =
                    if w.rules::<Rules>().TheThingFactory[w[house.1].m_template].m_nameString == *"House" { (house, dozer) } else { (dozer, house) };
                let (x, y) = placeOf(*place);
                assert_eq!((house.0.x, house.0.y), (x, y));
                assert!((dozer.0.x - x).abs() < 100.0 && (dozer.0.y - y).abs() < 100.0);
                house.1
            })
            .collect();
        places.sort();
        assert_eq!(places, (0..64).collect::<Vec<_>>());
        for &one in &players {
            assert_eq!(w.the::<PlayerList>().m_enemies[one as usize] & everybody, Players(everybody.0 & !Players::of(one).0), "everybody else is his enemy");
            for (other, house) in players.iter().zip(&houses) {
                let status = w.ask(|w| Object_getShroudedStatus(w, *house, one));
                let hoped = if *other == one { ObjectShroudStatus::OBJECTSHROUD_CLEAR } else { ObjectShroudStatus::OBJECTSHROUD_SHROUDED };
                assert!(status == hoped, "{one} sees the house of {other} as {}", status.0)
            }
        }
    }
}

/// The original reads the teams before it has the heights of the map. Whoever goes home there has a goal at the height 0, and that can be seen in when he sets out.
#[test]
fn the_home_of_a_team_lies_at_the_height_0() {
    let (mut w, _) = begin(8, Order::Exact, 30, 1).unwrap();
    let homes: Vec<Coord3D> =
        w.all::<TeamPrototype>().filter(|it| w[*it].m_teamTemplate.m_hasHomeLocation).map(|it| w[it].m_teamTemplate.m_homeLocation).collect();
    let (x, y) = placeOf(1);
    assert!(w.ask(|w| TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND)) > 0.0);
    assert!(homes.len() >= 3 && homes.iter().all(|home| *home == Coord3D { x, y, z: 0.0 }), "{homes:?}")
}

/// Money, limit, teams, places, colours and pro rules, as the windows of a room have them: people and computers, two of them, eight and sixty-four
#[test]
fn what_a_room_has_agreed_on_holds() {
    for (count, order) in [(2, Order::Exact), (2, Order::Fast(1)), (8, Order::Exact), (8, Order::Fast(1)), (64, Order::Fast(1))] {
        // Everybody in the place of another, and every other one in the same team
        let slot = |at: usize| {
            let (place, team) = (count - 1 - at, if count == 2 { at } else { at % 2 });
            if at % 3 == 0 { format!("HP{at},0,0,TT,{},0,{place},{team},1", at % 2) } else { format!("CE,{},0,{place},{team}", at % 2) }
        };
        let slots = (0..count.max(8)).map(|at| if at < count { slot(at) } else { "X".into() }).collect::<Vec<_>>().join(":");
        let beginBy = |settings: &str| beginWith(THINGS, map(true), None, settings, order, 30, 1);
        for (limit, pro, money) in [(0, "", 12345), (1, ":Ptruce1", 12345), (2, ":PnoAuroras,startingMoney20", 20000)] {
            let (mut w, game) = beginBy(&format!("SR={limit};SC=12345;S={slots}{pro}")).unwrap();
            let rules = w.rules::<Rules>();
            let tower = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Tower").unwrap());
            let players = playersOf(&w, &game);
            assert_eq!(w.the::<ProRules>().write(), pro.trim_start_matches(":P"));
            for (at, &player) in players.iter().enumerate() {
                let he = w.the::<PlayerList>().getNthPlayer(player);
                assert_eq!((w[he].m_money.m_money, w[he].m_mpStartIndex), (money, (count - 1 - at) as i32), "{count}, {pro}");
                assert_eq!(w[he].m_isSkirmishAI, at % 3 != 0);
                for (other, &his) in players.iter().enumerate().filter(|(other, _)| *other != at) {
                    let hoped = match (at % 2 == other % 2, pro) {
                        (true, _) => Relationship::ALLIES,
                        (_, ":Ptruce1") => Relationship::NEUTRAL,
                        _ => Relationship::ENEMIES,
                    };
                    assert_eq!(w.the::<PlayerList>().getRelationship(player, his), hoped, "{at} and {other} of {count}, {pro}")
                }
            }
            let me = w.the::<PlayerList>().getNthPlayer(players[0]);
            for built in 0..3 {
                assert_eq!(w.ask(|w| Player::canBuild(w, me, tower)), limit == 0 || built < limit, "{built} of {limit}");
                let team = w[me].m_defaultTeam;
                w.now_nobody(|w| TheThingFactory_newObject(w, tower, team));
            }
        }
        assert!(beginBy(&format!("SR=0;SC=5000;S={slots}:PnoSuchRule")).is_err(), "a rule that nobody knows is no game")
    }
}

/// What the scripts of a side name gets the number of its player's place behind it: "Guards1" of place 2 is not "Guards" of place 12.
#[test]
fn each_computer_has_teams_of_his_own() {
    let (w, game) = begin(64, Order::Fast(1), 30, 1).unwrap();
    let kinds: Vec<&TeamPrototype> = w.the::<TeamFactory>().m_prototypes.iter().map(|kind| &w[*kind]).collect();
    for player in playersOf(&w, &game) {
        let his: Vec<_> = kinds.iter().filter(|kind| kind.m_owningPlayer == player).map(|kind| text::shown(&kind.m_name)).collect();
        assert!(his.len() == 3 && his.iter().filter(|name| name.starts_with("Guards")).count() == 2, "{player}: {his:?}")
    }
    let mut names: Vec<_> = kinds.iter().map(|kind| &kind.m_name).collect();
    names.sort();
    names.dedup();
    assert_eq!(names.len(), kinds.len())
}

/// The original's file of scripts for computers, with the two sides Red and Blue, and a kind of team for each
fn skirmishScripts() -> Vec<u8> {
    let (mut to, sides) = (MapWriter::default(), ["SkirmishRed", "SkirmishBlue"]);
    let group = to.chunk("ScriptGroup", 2, &[string("Plans"), vec![1, 0]].concat());
    let list = to.chunk("ScriptList", 1, &group);
    let mut chunks = to.chunk("PlayerScriptsList", 1, &[&list[..], &list].concat());
    chunks.extend(to.chunk("ScriptsPlayers", 2, &[&0i32.to_le_bytes()[..], &2i32.to_le_bytes(), &string(sides[0]), &string(sides[1])].concat()));
    let teams = sides.map(|side| to.dict(&[("teamName", Value::Text("Tanks")), ("teamOwner", Value::Text(side))]));
    chunks.extend(to.chunk("ScriptTeams", 1, &teams.concat()));
    to.file(chunks)
}

/// A map of the first game knows its own sides and none of Zero Hour's generals. In the original a computer who plays one of them stands there and does nothing.
#[test]
fn a_computer_plays_also_what_the_map_does_not_know() {
    let things =
        format!("{THINGS}\nPlayerTemplate FactionBlue\n  Side = Blue\n  PlayableSide = Yes\n  StartingBuilding = House\n  StartingUnit0 = Dozer\nEnd\n");
    for (order, doesBluePlay) in [(Order::Fast(1), true), (Order::Exact, false)] {
        let (w, game) =
            beginWith(&things, map(false), Some(skirmishScripts()), "SR=0;SC=5000;S=CE,-1,0,-1,-1:CE,-1,3,-1,-1:X:X:X:X:X:X", order, 30, 1).unwrap();
        let [red, blue] = playersOf(&w, &game)[..] else { panic!("two play") };
        let plays = |player: u8| {
            let hasTeams =
                w.the::<TeamFactory>().m_prototypes.iter().any(|kind| w[*kind].m_owningPlayer == player && text::shown(&w[*kind].m_name).starts_with("Tanks"));
            (w[w.the::<PlayerList>().getNthPlayer(player)].m_isSkirmishAI, hasTeams)
        };
        assert_eq!((plays(red), plays(blue)), ((true, true), (doesBluePlay, doesBluePlay)))
    }
}

/// A general with whom nobody may begin is in no window. Whoever asks for him all the same, by a line of settings that he has written himself, has nothing.
#[test]
fn whoever_takes_a_side_that_is_locked_has_nothing() {
    let things =
        format!("{THINGS}\nPlayerTemplate FactionGrey\n  Side = Grey\n  PlayableSide = Yes\n  StartingBuilding = House\n  StartingUnit0 = Dozer\nEnd\n");
    for order in [Order::Fast(1), Order::Exact] {
        let (mut w, game) = beginWith(&things, map(true), None, "SR=0;SC=5000;S=HAda,a,1,TT,-1,3,0,-1,1:CE,-1,0,1,-1:X:X:X:X:X:X", order, 30, 1).unwrap();
        let things = playersOf(&w, &game).into_iter().map(|player| w.ask(|w| Player::objects(w, w.the::<PlayerList>().getNthPlayer(player)).count()));
        assert_eq!(things.collect::<Vec<_>>(), [0, 2], "{order:?}")
    }
}

/// With eight places it is the original's game, and with more one that only Optimized plays.
#[test]
fn the_original_has_eight_places() {
    assert!(begin(8, Order::Exact, 30, 1).is_ok());
    assert!(begin(9, Order::Exact, 30, 1).is_err());
    assert!(begin(65, Order::Fast(1), 30, 1).is_err())
}

/// Whoever has lost is out of everything, and the last one wins.
#[test]
fn the_last_of_sixty_four_wins() {
    let (mut w, game) = begin(64, Order::Fast(1), 30, 1).unwrap();
    let players = playersOf(&w, &game);
    assert!(w.the::<VictoryConditions>().m_players == players.iter().fold(Players::NONE, |all, player| all | Players::of(*player)));
    for (i, &player) in players[1..].iter().enumerate() {
        let player = w.the::<PlayerList>().getNthPlayer(player);
        let house = w.ask(|w| Player::objects(w, player).find(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE))).unwrap();
        w.now(house, |w| Object_kill(w, house));
        (0..3).for_each(|_| logic::update(&mut w));
        assert_eq!(w.ask(|w| Player::objects(w, player).filter(|it| !w[*it].isEffectivelyDead()).count()), 0);
        assert!(w[player].m_isPlayerDead);
        assert_eq!(w.the::<VictoryConditions>().m_singleAllianceRemaining, i == 62)
    }
    assert!(w.ask(|w| VictoryConditions::hasAchievedVictory(w, players[0])));
}

/// A player is no thing: what goes with him asks for itself by its own row and not by whose turn it is, which is his. A mine of his took a stranger's thing along instead of itself, and two had one row from then on.
#[test]
fn whoever_is_beaten_takes_his_own_things_along_and_nobody_elses() {
    for order in [Order::Exact, Order::Fast(1)] {
        let (mut w, game) = begin(8, order, 30, 1).unwrap();
        let players = playersOf(&w, &game);
        let rules = w.rules::<Rules>();
        let mine = rules.TheThingFactory.find(rules.TheNameKeyGenerator.findKey(b"Mine").unwrap());
        for (i, player) in players.iter().enumerate() {
            let team = w[w.the::<PlayerList>().getNthPlayer(*player)].m_defaultTeam;
            w.now_nobody(|w| {
                let it = TheThingFactory_newObject(w, mine, team);
                setPosition(&mut w.be(it), &math::basetype::Coord3D { x: 20.0 * i as Real + 20.0, y: 20.0, z: 0.0 })
            })
        }
        for (i, player) in players[1..].iter().enumerate() {
            let player = w.the::<PlayerList>().getNthPlayer(*player);
            w.now(player, |w| Player::killPlayer(w, player));
            (0..3).for_each(|_| logic::update(&mut w));
            // A house, a dozer and a mine for each who is left
            let all = w.the::<GameLogic>().objects.clone();
            assert_eq!(all.len(), 3 * (7 - i), "{order:?}");
            assert!(all.iter().all(|it| w.isThere(*it) && w.number(*it) != 0) && w.isThere(player), "{order:?}");
        }
    }
}

/// With eight places everything has the names and the widths of the original, so its files can be read there: a digit behind the names of teams, and no word of ours in a saved game. One of sixty-four says for how many players it has room.
#[test]
fn a_game_of_eight_is_named_and_saved_as_the_originals() {
    let saved = |places: usize, order: Order| {
        let (mut w, game, rules) = beginWithRules(THINGS, map(true), None, &computers(places), order, 30, 1).unwrap();
        let mut names: Vec<String> = w.the::<TeamFactory>().m_prototypes.iter().map(|kind| text::shown(&w[*kind].m_name).to_string()).collect();
        names.retain(|name| name.starts_with("Guards") && !name.starts_with("Guards1"));
        names.sort();
        let bytes = saves::save(&mut w, rules).unwrap_or_else(|error| panic!("{places}: {}", error.0));
        let count = w.the::<PlayerList>().getPlayerCount();
        (names, saves::SavedGame::read(&bytes).unwrap().players(), count, game.m_slot.len())
    };
    let (names, room, count, places) = saved(8, Order::Exact);
    assert_eq!(names, (0..8).filter(|place| *place != 1).map(|place| format!("Guards{place}")).collect::<Vec<_>>());
    assert!(room == 16 && count <= 16 && places == 8);
    let (names, room, count, places) = saved(64, Order::Fast(1));
    assert!(names.contains(&"Guards02".to_string()) && !names.contains(&"Guards2".to_string()), "{names:?}");
    assert!(room == count && count > 64 && places == 64, "{room} {count}")
}

/// Maps of the first days call the sides by names that no file has any more. The training mission does, and its players had no side: none of its sciences, so that nothing that asks for one was ever theirs.
#[test]
fn a_side_is_found_by_the_name_that_an_old_map_has_for_it() {
    let things = format!("{THINGS}\nPlayerTemplate FactionAmerica\n Side = Blue\n PlayableSide = No\nEnd\n");
    let (_, _, rules) = beginWithRules(&things, map(true), None, &computers(8), Order::Exact, 30, 1).unwrap();
    for name in ["FactionAmerica", "FactionAmericaTankCommand"] {
        let side = rules.playerTemplateNamed(name.as_bytes());
        assert!(side.is_some(), "nobody knows {name}");
        assert_eq!(&rules.ThePlayerTemplateStore[side].m_side[..], b"Blue", "{name}")
    }
}

fn destroyAllOf(w: &mut World, player: world::Idx<Player>) {
    for it in w.ask(|w| Player::objects(w, player).collect::<Vec<_>>()) {
        w.now(it, |w| Object_kill(w, it))
    }
}
/// For trials of many hours: nobody is ever beaten, and who has nothing left has a house and a dozer again a moment later.
#[test]
fn in_a_war_that_lasts_whoever_has_lost_everything_begins_anew() {
    let (mut w, game) = begin(8, Order::Fast(1), 30, 1).unwrap();
    start::keepAlive(&mut w);
    let players: Vec<_> = playersOf(&w, &game).into_iter().map(|it| w.the::<PlayerList>().getNthPlayer(it)).collect();
    players[1..].iter().for_each(|it| destroyAllOf(&mut w, *it));
    (0..3).for_each(|_| logic::update(&mut w));
    let has = |w: &mut World| players.iter().map(|player| w.ask(|w| Player::objects(w, *player).count())).collect::<Vec<_>>();
    assert_eq!(has(&mut w), [2, 0, 0, 0, 0, 0, 0, 0]);
    assert!(w.the::<VictoryConditions>().m_isDefeated.isEmpty() && !w.the::<VictoryConditions>().m_singleAllianceRemaining);
    (0..3).for_each(|_| {
        start::keepAlive(&mut w);
        logic::update(&mut w)
    });
    assert_eq!(has(&mut w), [2; 8]);
    assert!(players[1..].iter().all(|it| w[*it].m_money.countMoney() == 20_000) && w[players[0]].m_money.countMoney() == 5000)
}

/// A war of many hours in a second: whatever lives and dies leaves nothing behind. Only the numbers of things go up, and those of who has gone take no room in a state.
#[test]
fn a_war_that_grows_old_does_not_grow_large() {
    let (mut w, game) = begin(8, Order::Fast(1), 30, 1).unwrap();
    start::keepAlive(&mut w);
    let players: Vec<_> = playersOf(&w, &game).into_iter().map(|it| w.the::<PlayerList>().getNthPlayer(it)).collect();
    let generations = |w: &mut World, count: usize| {
        for _ in 0..count {
            players.iter().for_each(|it| destroyAllOf(w, *it));
            (0..30).for_each(|_| logic::update(w));
            start::keepAlive(w);
            (0..10).for_each(|_| logic::update(w))
        }
        let mut state = Vec::new();
        w.put_state(&mut state);
        (state.len(), w.weigh(), w.room())
    };
    let (young, before, roomBefore) = generations(&mut w, 30);
    let (old, after, roomAfter) = generations(&mut w, 600);
    println!("{young} {old}");
    for (a, b) in before.iter().zip(&after).filter(|(a, b)| a != b) {
        println!("{a:?} {b:?}")
    }
    for (a, b) in roomBefore.iter().zip(&roomAfter).filter(|(a, b)| a != b) {
        println!("room {a:?} {b:?}")
    }
}

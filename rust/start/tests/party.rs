//! Two people play a mission, each with an army of his own (docs/own-armies.md): who stands where and how to whom, and what the sentences of its scripts mean for the two.

use enums::{Condition_ConditionType as C, Parameter_ParameterType as P, ScriptAction_ScriptActionType as A, *};
use files::FileSystem;
use math::basetype::Coord3D;
use object::*;
use scripts::{Condition, EACH_SECOND, Parameter, Script, ScriptAction, ScriptEngine, ScriptList};
use start::{Begins, GameInfo, Mission, Partner, startNewGame};
use std::sync::Arc;
use threads::Threads;
use world::{Idx, Order, World};

mod written;
use written::*;

const SPOT: (f32, f32) = (1000.0, 1400.0);
/// The person of this map is "Hero", at war with "Rival", who has him in his list of enemies; "Crowd" is nobody's enemy.
fn begin(partners: usize, order: Order) -> World {
    let second = Partner { m_begins: Begins::WithBase, m_x: SPOT.0, m_y: SPOT.1, ..Default::default() };
    beginWith(vec![second; partners], &[], order)
}
fn beginWith(partners: Vec<Partner>, people: &[(&str, &str, (f32, f32))], order: Order) -> World {
    let mut files = FileSystem::default();
    files.mount(b"Maps\\field", Arc::new(OneFile("field.map", mission(people))));
    let mut rules = Rules::default();
    rules.TheGlobalData.m_partitionCellSize = 40.0;
    INI::new(THINGS.as_bytes(), b"test", INILoadType::INI_LOAD_OVERWRITE, None).load(&mut rules, theTypeTable).unwrap();
    rules.resolveAllNames();
    let mut game = GameInfo {
        m_map: "Maps\\field\\field.map".into(),
        m_startingCash: 1000,
        m_mission: Some(Mission { m_difficulty: 1, m_partners: partners, ..Default::default() }),
        ..Default::default()
    };
    startNewGame(rules, &files, &mut game, order, 30, Arc::new(Threads::new(1))).unwrap().0
}
fn player(w: &World, name: &str) -> Idx<Player> {
    let all = &w.the::<PlayerList>().m_players;
    *all.iter().find(|it| w[**it].m_playerName == *name).unwrap_or_else(|| panic!("nobody is called {name}"))
}
fn has(w: &mut World, who: Idx<Player>) -> Vec<(String, i32, i32)> {
    let all = w.ask(|w| {
        Player::objects(w, who).map(|it| (text::shown(&rules(w).TheThingFactory[w[it].m_template].m_nameString), *w[it].getPosition())).collect::<Vec<_>>()
    });
    all.into_iter().map(|(name, at): (String, Coord3D)| (name, at.x as i32, at.y as i32)).collect()
}

fn of(kind: P, text: &str) -> Parameter {
    Parameter { m_string: text.into(), ..Parameter::new(kind, 0) }
}
fn number(kind: P, int: i32) -> Parameter {
    Parameter::new(kind, int)
}
fn hero() -> Parameter {
    of(P::SIDE, "Hero")
}
/// Does this hold? And what then is done, if it does.
fn script(w: &mut World, asks: C, asked: Vec<Parameter>, actions: Vec<(A, Vec<Parameter>)>) -> bool {
    let said = (A::SET_FLAG, vec![of(P::FLAG, "said"), number(P::BOOLEAN, 1)]);
    let script = Script {
        m_scriptName: "asks".into(),
        m_condition: vec![vec![Condition { m_conditionType: asks, m_parms: asked, ..Default::default() }]],
        m_action: actions.into_iter().chain([said]).map(|(kind, parms)| ScriptAction { m_actionType: kind, m_parms: parms }).collect(),
        ..Default::default()
    };
    let it = w.the::<ScriptEngine>();
    let (gifts, isToShare, begin) = (
        it.m_gifts,
        it.m_isToShare,
        scripts::Begin {
            lists: vec![None, Some(ScriptList { m_firstScript: vec![script], ..Default::default() })],
            playerNames: it.m_playerNames.clone(),
            party: it.m_party.clone(),
            localPlayer: it.m_localPlayer,
            isSinglePlayerGame: true,
            ..Default::default()
        },
    );
    w.put(ScriptEngine::new(begin));
    let it = w.the_mut::<ScriptEngine>();
    (it.m_gifts, it.m_isToShare) = (gifts, isToShare);
    logic::update(w);
    w.the::<ScriptEngine>().isFlagSet(b"said")
}
fn does(w: &mut World, action: A, parms: Vec<Parameter>) {
    assert!(script(w, C::CONDITION_TRUE, vec![], vec![(action, parms)]))
}
/// A thing for one of Hero's side, at the gate
fn comes(w: &mut World, thing: &str) {
    does(w, A::CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT, vec![of(P::OBJECT_TYPE, thing), of(P::TEAM, "teamHero"), of(P::WAYPOINT, "Gate")])
}
fn counts(w: &mut World, who: &[Idx<Player>]) -> Vec<usize> {
    who.iter().map(|who| has(w, *who).len()).collect()
}
/// He goes for good, and nobody leads his army with him.
fn leaves(w: &mut World, who: Idx<Player>) {
    let player = w[who].m_playerIndex;
    orders::dispatch(w, &orders::Message { kind: GameMessage_Type::MSG_SELF_DESTRUCT, player, arguments: vec![orders::Argument([1, 0, 0, 0])] })
}
const ORDERS: [Order; 2] = [Order::Exact, Order::Fast(1)];

#[test]
fn the_second_one_stands_at_his_point_allied_with_the_first_and_at_war_with_his_enemies() {
    for order in ORDERS {
        let mut w = begin(1, order);
        let [hero, rival, crowd, second] = ["Hero", "Rival", "Crowd", "player1"].map(|name| player(&w, name));
        let relation = |one: Idx<Player>, other: Idx<Player>| w.the::<PlayerList>().getRelationship(w[one].m_playerIndex, w[other].m_playerIndex);
        for (one, other, is) in [
            (hero, second, Relationship::ALLIES),
            (rival, second, Relationship::ENEMIES),
            (crowd, second, Relationship::NEUTRAL),
            (rival, hero, Relationship::ENEMIES),
        ] {
            assert_eq!([relation(one, other), relation(other, one)], [is; 2], "{order:?}")
        }
        assert_eq!(w[second].m_money.countMoney(), w[hero].m_money.countMoney());
        let his = has(&mut w, second);
        assert!(his.contains(&("House".into(), SPOT.0 as i32, SPOT.1 as i32)), "{his:?}");
        assert_eq!(his.len(), 2, "a house and somebody who builds: {his:?}");
        assert_eq!(has(&mut w, hero), vec![], "the first has what the map gives him")
    }
}

#[test]
fn a_mission_for_one_has_no_second() {
    let w = begin(0, Order::Exact);
    assert!(w.the::<PlayerList>().m_players.iter().all(|it| w[*it].m_playerName != *"player1"));
    assert!(w.the::<ScriptEngine>().m_party.is_empty())
}

#[test]
fn in_a_map_full_of_players_the_second_takes_the_place_of_one_who_does_nothing() {
    let names = |w: &World| w.the::<PlayerList>().m_players.iter().map(|it| w[*it].m_playerName.to_string()).collect::<Vec<_>>();
    let (beside, instead) = (names(&begin(1, Order::Exact)), beginWith(vec![Partner { m_instead: 3, ..Default::default() }], &[], Order::Exact));
    let crowd = beside.iter().position(|it| it == "Crowd").unwrap();
    let mut expected = beside;
    expected.retain(|it| it != "player1");
    expected[crowd] = "player1".into();
    assert_eq!(names(&instead), expected);
    let (hero, second) = (player(&instead, "Hero"), player(&instead, "player1"));
    assert_eq!(instead.the::<ScriptEngine>().m_party, [hero, second].map(|it| instead[it].m_playerIndex))
}
#[test]
fn where_the_map_gives_people_and_no_base_the_second_has_a_part_of_them() {
    let scout = |team, x, y| ("Scout", team, (x, y));
    let [inHelpers, outside] = [scout("Helpers", 1000.0, 1200.0), scout("teamHero", 800.0, -300.0)];
    let people = [
        scout("teamHero", 400.0, 400.0),
        scout("teamHero", 500.0, 400.0),
        ("Chief", "teamHero", (700.0, 400.0)),
        scout("teamHero", 600.0, 400.0),
        inHelpers,
        scout("Helpers", 1000.0, 1900.0),
        outside,
    ];
    let parts = |w: &mut World| {
        ["Hero", "player1"].map(|name| {
            let who = player(w, name);
            let mut his: Vec<_> = has(w, who).into_iter().map(|(what, x, _)| (what, x)).collect();
            his.sort();
            his.into_iter().map(|(what, x)| format!("{what} {x}")).collect::<Vec<_>>().join(", ")
        })
    };
    for order in ORDERS {
        let begin = |shares| beginWith(vec![Partner { m_shares: shares, m_x: SPOT.0, m_y: SPOT.1, ..Default::default() }], &people, order);
        // Who stands near the second one's point is his, and the rest of his team with him.
        assert_eq!(parts(&mut begin(300.0)), ["Chief 700, Scout 400, Scout 500, Scout 600, Scout 800", "Scout 1000, Scout 1000"], "{order:?}");
        // Or every second scout who is on the map when the opening is over, once. The only chief stays.
        let mut w = begin(EACH_SECOND);
        assert_eq!(parts(&mut w)[1], "", "{order:?}");
        for _ in 0..2 {
            does(&mut w, A::ENABLE_INPUT, vec![]);
            assert_eq!(parts(&mut w), ["Chief 700, Scout 400, Scout 600, Scout 800, Scout 1000", "Scout 500, Scout 1000"], "{order:?}")
        }
    }
}
/// In the first game's first mission the supply center in the middle of the first one's base had gone to the second.
#[test]
fn a_building_that_changes_hands_goes_to_whoever_has_a_building_near_it() {
    let people = [
        ("House", "teamHero", (400.0, 400.0)),
        ("Tower:Mine", "teamCrowd", (500.0, 500.0)),
        ("Tower:His", "teamCrowd", (900.0, 1300.0)),
        ("Tower:Too", "teamCrowd", (450.0, 300.0)),
    ];
    for order in ORDERS {
        let mut w = beginWith(vec![Partner { m_begins: Begins::WithBase, m_x: SPOT.0, m_y: SPOT.1, ..Default::default() }], &people, order);
        for name in ["Mine", "His", "Too"] {
            does(&mut w, A::NAMED_TRANSFER_OWNERSHIP_PLAYER, vec![of(P::UNIT, name), hero()])
        }
        let towers = ["Hero", "player1"].map(|name| {
            let who = player(&w, name);
            let mut his: Vec<_> = has(&mut w, who).into_iter().filter(|(what, ..)| what == "Tower").map(|(_, x, _)| x).collect();
            his.sort();
            his
        });
        assert_eq!(towers, [vec![450, 500], vec![900]], "{order:?}")
    }
}
#[test]
fn each_of_two_can_earn_what_the_one_alone_could() {
    let holds = |w: &mut World| {
        let crowd = player(w, "Crowd");
        w.ask(|w| Player::objects(w, crowd).filter_map(|it| economy::SupplyWarehouseDockUpdate::of(w, it)).map(|it| w[it].m_boxesStored).collect::<Vec<_>>())
    };
    assert_eq!([0, 1, 2].map(|partners| holds(&mut begin(partners, Order::Exact))), [vec![40], vec![80], vec![120]])
}

/// One has captured the plants and the other the weapon that needs them: without this nobody could ever fire it.
#[test]
fn whoever_has_too_little_power_gets_what_the_other_has_to_spare() {
    let isOn = |w: &mut World, who: Idx<Player>| {
        w.ask(|w| {
            let mut its = Player::objects(w, who).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_POWERED));
            its.by_ref().next().map(|it| !w[it].isDisabledByType(DisabledType::DISABLED_UNDERPOWERED))
        })
    };
    for order in ORDERS {
        let near = (SPOT.0, SPOT.1 - 200.0);
        let people = [("Beam", "teamHero", (400.0, 400.0)), ("Plant", "teamHero", near)];
        let partner = Partner { m_shares: 300.0, m_x: SPOT.0, m_y: SPOT.1, ..Default::default() };
        let mut w = beginWith(vec![partner], &people, order);
        let [first, second] = ["Hero", "player1"].map(|name| player(&w, name));
        assert_eq!([has(&mut w, first).len(), has(&mut w, second).len()], [1, 1], "{order:?}");
        assert_eq!(isOn(&mut w, first), Some(true), "{order:?}: the second one's plant makes 10, and the weapon takes 6");
        assert!(script(&mut w, C::PLAYER_HAS_POWER, vec![hero()], vec![]), "{order:?}");
        // A second weapon is more than both together can feed. Whoever has enough by himself keeps what he has.
        does(&mut w, A::CREATE_UNNAMED_ON_TEAM_AT_WAYPOINT, vec![of(P::OBJECT_TYPE, "Beam"), of(P::TEAM, "teamHero"), of(P::WAYPOINT, "Gate")]);
        assert_eq!([isOn(&mut w, first), isOn(&mut w, second)], [Some(false), Some(true)], "{order:?}");
        // And when the plant falls both stand without.
        let plant = w.ask(|w| Player::objects(w, second).find(|it| !Object::isKindOf(w, *it, KindOfType::KINDOF_POWERED))).unwrap();
        w.now(plant, |w| Object_kill(w, plant));
        (0..3).for_each(|_| logic::update(&mut w));
        assert_eq!([isOn(&mut w, first), isOn(&mut w, second)], [Some(false), Some(false)], "{order:?}");
        // Of whoever has left for good nobody asks whether he has power enough, who needs none any more.
        assert!(script(&mut w, C::PLAYER_HAS_NO_POWER, vec![hero()], vec![]), "{order:?}");
        leaves(&mut w, second);
        assert!(script(&mut w, C::PLAYER_HAS_NO_POWER, vec![hero()], vec![]), "{order:?}");
        // Whoever plays alone has what he has.
        let mut alone = beginWith(vec![], &people[..1], order);
        assert_eq!(isOn(&mut alone, first), Some(false), "{order:?}")
    }
}

#[test]
fn what_a_script_gives_and_asks_goes_for_the_two() {
    let more = |count: i32| vec![hero(), number(P::COMPARISON, Parameter_GREATER_EQUAL), number(P::INT, count), of(P::OBJECT_TYPE, "House")];
    for order in ORDERS {
        let mut w = begin(1, order);
        let two = ["Hero", "player1"].map(|name| player(&w, name));
        // The first has nothing yet, and the second a house and a dozer.
        assert!(!script(&mut w, C::PLAYER_ALL_DESTROYED, vec![hero()], vec![]), "{order:?}: lost is who has nothing, and one of them has");
        assert!(!script(&mut w, C::PLAYER_ALL_DESTROYED, vec![of(P::SIDE, "<Local Player>")], vec![]), "{order:?}: so he is called too");
        assert!(script(&mut w, C::BUILT_BY_PLAYER, vec![of(P::OBJECT_TYPE, "House"), hero()], vec![]), "{order:?}: one of them has built it");
        assert!(!script(&mut w, C::PLAYER_HAS_OBJECT_COMPARISON, more(2), vec![]));
        // What comes goes to whoever has fewer of it, and by turns where they have as many: to the first, the first, the second.
        for turn in [[1, 2], [2, 2], [2, 3]] {
            comes(&mut w, "House");
            assert_eq!(counts(&mut w, &two), turn, "{order:?}")
        }
        assert!(script(&mut w, C::PLAYER_HAS_OBJECT_COMPARISON, more(4), vec![]), "{order:?}: two and two are four");
        assert!(!script(&mut w, C::PLAYER_HAS_OBJECT_COMPARISON, more(5), vec![]));
        // Money each, and both purses together.
        does(&mut w, A::PLAYER_SET_MONEY, vec![hero(), number(P::INT, 700)]);
        assert_eq!(two.map(|it| w[it].m_money.countMoney()), [700, 700]);
        let atLeast = |count: i32| vec![number(P::INT, count), number(P::COMPARISON, Parameter_LESS_EQUAL), hero()];
        assert!(script(&mut w, C::PLAYER_HAS_CREDITS, atLeast(1400), vec![]) && !script(&mut w, C::PLAYER_HAS_CREDITS, atLeast(1401), vec![]));
        // Peace with somebody is peace for both.
        does(&mut w, A::PLAYER_RELATES_PLAYER, vec![of(P::SIDE, "Rival"), hero(), number(P::RELATION, Relationship::NEUTRAL.0)]);
        let rival = player(&w, "Rival");
        assert_eq!(two.map(|it| w.the::<PlayerList>().getRelationship(w[rival].m_playerIndex, w[it].m_playerIndex)), [Relationship::NEUTRAL; 2]);
        // And when both have nothing it is over.
        for it in two.iter().flat_map(|it| w.ask(|w| Player::objects(w, *it).collect::<Vec<_>>())).collect::<Vec<_>>() {
            w.now(it, |w| Object_kill(w, it))
        }
        (0..60).for_each(|_| logic::update(&mut w));
        assert!(script(&mut w, C::PLAYER_ALL_DESTROYED, vec![hero()], vec![]), "{order:?}")
    }
}

/// One had a whole base and the builder of another side, and got those who build too; the other had soldiers and money that he could not spend.
#[test]
fn somebody_who_builds_goes_to_the_one_who_has_nobody_who_builds() {
    for order in ORDERS {
        let people = [
            ("Crane", "teamHero", (1000.0, 1200.0)),
            ("Chief", "teamHero", (400.0, 400.0)),
            ("Scout", "teamHero", (500.0, 400.0)),
            ("Scout", "teamHero", (600.0, 400.0)),
        ];
        let mut w = beginWith(vec![Partner { m_shares: 300.0, m_x: SPOT.0, m_y: SPOT.1, ..Default::default() }], &people, order);
        let two = ["Hero", "player1"].map(|name| player(&w, name));
        assert_eq!(counts(&mut w, &two), [3, 1], "{order:?}");
        for turn in [[4, 1], [4, 2], [5, 2]] {
            comes(&mut w, "Worker");
            assert_eq!(counts(&mut w, &two), turn, "{order:?}")
        }
    }
}

/// In one mission the map sends somebody who builds for each that is lost, always by a team of one name. As soon as two were on their way at once all that came later went to one of the three: he had thirteen, and another one nobody, and money for nothing.
#[test]
fn somebody_who_builds_goes_to_the_one_who_needs_him_by_whosever_team_he_comes() {
    for (order, hasOwn) in ORDERS.into_iter().flat_map(|order| [(order, false), (order, true)]) {
        let near = [("Worker", "Helpers", (1000.0, 1200.0)), ("Worker", "teamHero", (1100.0, 1300.0))];
        let people = [near[0], near[1], ("Chief", "teamHero", (400.0, 400.0)), ("Worker", "teamHero", (500.0, 400.0))];
        let second = Partner { m_begins: Begins::WithBase, m_shares: 300.0, m_x: SPOT.0, m_y: SPOT.1, ..Default::default() };
        let mut w = beginWith(vec![second], &people[..if hasOwn { 4 } else { 3 }], order);
        let two = ["Hero", "player1"].map(|name| player(&w, name));
        let own = 1 + hasOwn as usize;
        assert_eq!(counts(&mut w, &two), [own, 4], "{order:?}");
        for _ in 0..2 {
            does(&mut w, A::TEAM_TRANSFER_TO_PLAYER, vec![of(P::TEAM, "Helpers"), hero()]);
            assert_eq!(counts(&mut w, &two), if hasOwn { [2, 4] } else { [2, 3] }, "{order:?}")
        }
    }
}

/// Small things that came before, and were counted as gifts, had sent a whole base to the one who had an army already.
#[test]
fn what_neither_has_goes_to_the_one_who_has_less() {
    for (order, people) in ORDERS.into_iter().flat_map(|order| [(order, 0), (order, 3)]) {
        let scouts: Vec<_> = (0..people).map(|at| ("Scout", "teamHero", (400.0 + 100.0 * at as f32, 400.0))).collect();
        let mut w = beginWith(vec![Partner { m_x: SPOT.0, m_y: SPOT.1, ..Default::default() }], &scouts, order);
        let two = ["Hero", "player1"].map(|name| player(&w, name));
        if people == 0 {
            // Two that come go one to each.
            comes(&mut w, "Scout");
            comes(&mut w, "Scout");
            assert_eq!(counts(&mut w, &two), [1, 1], "{order:?}");
            comes(&mut w, "Scout");
            assert_eq!(counts(&mut w, &two), [1, 2], "{order:?}")
        }
        let before = counts(&mut w, &two);
        does(&mut w, A::CREATE_REINFORCEMENT_TEAM, vec![of(P::TEAM, "Captives"), of(P::WAYPOINT, "Gate")]);
        comes(&mut w, "Chief");
        let poorer = if people == 0 { 0 } else { 1 };
        let mut after = before.clone();
        after[poorer] += 1;
        assert_eq!(counts(&mut w, &two), after, "{order:?}")
    }
}

#[test]
fn a_team_that_comes_goes_whole_to_one_and_the_next_to_the_other() {
    for order in ORDERS {
        let mut w = begin(1, order);
        let two = ["Hero", "player1"].map(|name| player(&w, name));
        let ownerOf = |w: &mut World, team: &str| {
            let kind = w.ask(|w| TeamFactory::findTeamPrototype(w, team.as_bytes())).unwrap();
            w.the::<PlayerList>().getNthPlayer(w[kind].m_owningPlayer)
        };
        does(&mut w, A::CREATE_REINFORCEMENT_TEAM, vec![of(P::TEAM, "Helpers"), of(P::WAYPOINT, "Gate")]);
        assert_eq!(ownerOf(&mut w, "Helpers"), two[1], "{order:?}");
        // Whoever has it keeps it, however often a script gives it away.
        for _ in 0..3 {
            does(&mut w, A::TEAM_TRANSFER_TO_PLAYER, vec![of(P::TEAM, "teamRival"), hero()]);
            assert_eq!(ownerOf(&mut w, "teamRival"), two[0], "{order:?}")
        }
    }
}

/// Who had left for good was the one who had least: all that came from then on went to him, and so to nobody. Of three who leave one after the other the last had got nothing of the second's.
#[test]
fn what_one_has_who_leaves_for_good_goes_to_one_who_is_there_and_nothing_more_comes_for_him() {
    for order in ORDERS {
        let partner = |y: f32| Partner { m_begins: Begins::WithBase, m_shares: 300.0, m_x: SPOT.0, m_y: y, ..Default::default() };
        let mut w = beginWith(vec![partner(SPOT.1), partner(2600.0)], &[("Scout", "Helpers", (1000.0, 1200.0)), ("Chief", "teamHero", (400.0, 400.0))], order);
        let all = ["Hero", "player1", "player2"].map(|name| player(&w, name));
        assert_eq!(counts(&mut w, &all), [1, 3, 2], "{order:?}");
        leaves(&mut w, all[1]);
        assert_eq!(counts(&mut w, &all), [4, 0, 2], "{order:?}");
        // A script that asks for his team by its name still finds it.
        assert!(!script(&mut w, C::TEAM_DESTROYED, vec![of(P::TEAM, "Helpers")], vec![]), "{order:?}");
        for turn in [[4, 0, 3], [4, 0, 4], [5, 0, 4]] {
            comes(&mut w, "Chief");
            assert_eq!(counts(&mut w, &all), turn, "{order:?}")
        }
        leaves(&mut w, all[0]);
        assert_eq!(counts(&mut w, &all), [0, 0, 9], "{order:?}");
        comes(&mut w, "Scout");
        assert_eq!(counts(&mut w, &all), [0, 0, 10], "{order:?}");
        // Nobody is there who could have it: it stands for whoever comes back.
        leaves(&mut w, all[2]);
        assert_eq!(counts(&mut w, &all), [0, 0, 10], "{order:?}")
    }
}

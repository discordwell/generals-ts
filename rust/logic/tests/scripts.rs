//! Scripts in both orders, and at 30 and at 60 steps a second.

use enums::*;
use ground::{PolygonTrigger, TerrainLogic};
use math::basetype::{Coord3D, ICoord2D, Region3D};
use object::*;
use partition::PartitionManager;
use players::VictoryConditions;
use scripts::*;
use std::sync::Arc;
use threads::Threads;
use world::{Order, World};

fn parameter(kind: Parameter_ParameterType, int: i32, real: f32, string: &str) -> Parameter {
    Parameter { m_int: int, m_real: real, m_string: string.into(), ..Parameter::new(kind, int) }
}
fn action(kind: ScriptAction_ScriptActionType, parms: Vec<Parameter>) -> ScriptAction {
    ScriptAction { m_actionType: kind, m_parms: parms }
}
fn condition(kind: Condition_ConditionType, parms: Vec<Parameter>) -> Condition {
    Condition { m_conditionType: kind, m_parms: parms, ..Default::default() }
}
fn script(name: &str, conditions: Vec<Condition>, actions: Vec<ScriptAction>) -> Script {
    Script { m_scriptName: name.into(), m_condition: vec![conditions], m_action: actions, ..Default::default() }
}
fn with(order: Order, steps: u32, scripts: Vec<Script>, groups: Vec<ScriptGroup>) -> World {
    let mut rules = Rules::default();
    rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(b"Thing"), Default::default(), false);
    let mut w = logic::begin(order, 1, Arc::new(rules.finish(steps)), 2, Arc::new(Threads::new(1)));
    let list = ScriptList { m_firstScript: scripts, m_firstGroup: groups };
    w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
    w
}
fn flag(w: &World, name: &str) -> bool {
    w.the::<ScriptEngine>().m_flags.iter().any(|it| it.name == *name && it.value)
}
fn setFlag(name: &str) -> ScriptAction {
    action(
        ScriptAction_ScriptActionType::SET_FLAG,
        vec![parameter(Parameter_ParameterType::FLAG, 0, 0.0, name), parameter(Parameter_ParameterType::BOOLEAN, 1, 0.0, "")],
    )
}
fn always() -> Vec<Condition> {
    vec![condition(Condition_ConditionType::CONDITION_TRUE, vec![])]
}
const GAMES: [(Order, u32); 3] = [(Order::Exact, 30), (Order::Fast(1), 30), (Order::Fast(1), 60)];

/// What a map can ask and do is there: whoever adds a line to the table without a function is told so here.
#[test]
fn every_condition_and_every_action_has_its_function() {
    let conditions = CONDITIONS.iter().filter(|it| !it.m_internalName.is_empty());
    let actions = ACTIONS.iter().filter(|it| !it.m_internalName.is_empty());
    let without =
        conditions.filter(|it| it.asks.is_none()).map(|it| it.m_internalName).chain(actions.filter(|it| it.does.is_none()).map(|it| it.m_internalName));
    assert_eq!(without.collect::<Vec<_>>(), Vec::<&str>::new())
}

#[test]
fn a_timer_of_two_seconds_runs_out_after_two_seconds_at_30_and_at_60_steps() {
    use Parameter_ParameterType as P;
    for (order, steps) in GAMES {
        let start = action(ScriptAction_ScriptActionType::SET_MILLISECOND_TIMER, vec![parameter(P::COUNTER, 0, 0.0, "timer"), parameter(P::REAL, 0, 2.0, "")]);
        let isOver = vec![condition(Condition_ConditionType::TIMER_EXPIRED, vec![parameter(P::COUNTER, 0, 0.0, "timer")])];
        let mut w = with(order, steps, vec![script("start", always(), vec![start]), script("end", isOver, vec![setFlag("over")])], vec![]);
        let begin = w.frame;
        while !flag(&w, "over") && w.frame < begin + 1000 {
            logic::update(&mut w)
        }
        let seconds = (w.frame - begin) as f32 / steps as f32;
        // The engine of the original too looks a turn or two later.
        assert!((seconds - 2.0).abs() <= 2.5 / 30.0, "{order:?} at {steps}: {seconds} s")
    }
}

#[test]
fn a_script_that_looks_each_second_looks_as_often_at_60_steps() {
    use Parameter_ParameterType as P;
    for (order, steps) in GAMES {
        let count = action(ScriptAction_ScriptActionType::INCREMENT_COUNTER, vec![parameter(P::INT, 1, 0.0, ""), parameter(P::COUNTER, 0, 0.0, "count")]);
        let each = Script { m_isOneShot: false, m_delayEvaluationSeconds: 1, ..script("each", always(), vec![count]) };
        let mut w = with(order, steps, vec![each], vec![]);
        for _ in 0..10 * steps {
            logic::update(&mut w)
        }
        let count = w.the::<ScriptEngine>().getCounter(b"count").map(|it| it.value);
        assert_eq!(count, Some(10), "{order:?} at {steps}")
    }
}

/// A group that is a subroutine runs when somebody calls it, and not by itself; one that is not active does not run at all.
#[test]
fn groups_run_by_themselves_or_when_they_are_called() {
    use Parameter_ParameterType as P;
    for (order, steps) in GAMES {
        let group = |name: &str, isActive, isSubroutine, does: &str| ScriptGroup {
            m_groupName: name.into(),
            m_isGroupActive: isActive,
            m_isGroupSubroutine: isSubroutine,
            m_firstScript: vec![script(does, always(), vec![setFlag(does)])],
        };
        let groups = || {
            vec![
                group("plain", true, false, "plain"),
                group("off", false, false, "off"),
                group("called", true, true, "called"),
                group("not called", true, true, "not called"),
            ]
        };
        let call = action(ScriptAction_ScriptActionType::CALL_SUBROUTINE, vec![parameter(P::SCRIPT_SUBROUTINE, 0, 0.0, "called")]);
        let mut w = with(order, steps, vec![script("call", always(), vec![call])], groups());
        for _ in 0..steps {
            logic::update(&mut w)
        }
        assert_eq!(["plain", "off", "called", "not called"].map(|name| flag(&w, name)), [true, false, true, false], "{order:?} at {steps}")
    }
}

/// The scripts of a side become those of each player who plays it: with his number behind the names, and the side's own name is his.
#[test]
fn the_scripts_of_a_side_are_made_for_each_of_its_players() {
    use Parameter_ParameterType as P;
    let asks = vec![
        condition(Condition_ConditionType::FLAG, vec![parameter(P::FLAG, 0, 0.0, "ready"), parameter(P::BOOLEAN, 1, 0.0, "")]),
        condition(Condition_ConditionType::PLAYER_HAS_POWER, vec![parameter(P::SIDE, 0, 0.0, "Side")]),
        condition(Condition_ConditionType::PLAYER_HAS_POWER, vec![parameter(P::SIDE, 0, 0.0, "Other")]),
        condition(Condition_ConditionType::TEAM_HAS_UNITS, vec![parameter(P::TEAM, 0, 0.0, THIS_TEAM)]),
    ];
    let list = ScriptList { m_firstScript: vec![script("attack", asks, vec![setFlag("ready")])], ..Default::default() };
    let his = list.duplicateAndQualify(&Qualify { qualifier: "3".into(), playerTemplateName: "Side3".into(), newPlayerName: "player2".into() });
    let it = &his.m_firstScript[0];
    let names: Vec<&str> = it.m_condition[0].iter().map(|it| std::str::from_utf8(&it.m_parms[0].m_string).unwrap()).collect();
    assert_eq!((&it.m_scriptName, names), (&"attack3".into(), vec!["ready3", "player2", "Other", THIS_TEAM]));
    assert_eq!(it.m_action[0].m_parms[0].m_string, "ready3")
}

/// A mission that creates somebody with a name speaks of him later, and the page has to know who that is: the camera follows him.
#[test]
fn the_page_hears_who_has_which_name_and_whom_a_script_means() {
    use Parameter_ParameterType as P;
    for (order, steps) in GAMES {
        let show = action(ScriptAction_ScriptActionType::CAMERA_FOLLOW_NAMED, vec![parameter(P::UNIT, 0, 0.0, "hero"), parameter(P::BOOLEAN, 0, 0.0, "")]);
        let mut w = with(order, steps, vec![script("show", always(), vec![show])], vec![]);
        let thing = w.rules::<Rules>().TheThingFactory.iter().next().unwrap().0;
        let [hero, other] = [(); 2].map(|_| w.now(Obj::default(), |w| logic::construct(w, thing, None, Default::default())));
        for it in [hero, other] {
            let more = w[it].m_more.unwrap();
            w[more].m_name = "hero".into();
            w.now(it, |w| ScriptEngine_addObjectToCache(w, it))
        }
        (0..steps / 30).for_each(|_| logic::update(&mut w));
        let id = w.ask(|w| w.getID(hero));
        let all: Vec<&Seen> = w.the::<Shown>().0.iter().map(|(_, seen)| seen).collect();
        let named: Vec<ObjectID> = all.iter().filter_map(|seen| if let Seen::Named { who, .. } = seen { Some(*who) } else { None }).collect();
        assert_eq!(named, [id], "the first one keeps the name");
        let players: Vec<i32> = all.iter().filter_map(|seen| if let Seen::Script { whom, .. } = seen { Some(whom.player) } else { None }).collect();
        assert_eq!(players, [1], "the script of player 1 was shown once")
    }
}

/// A script of a cut scene stops time and then turns the camera, in this order or the other. Time stands still until the page says that the camera is there.
#[test]
fn time_stands_still_while_the_camera_turns_whichever_a_script_says_first() {
    use ScriptAction_ScriptActionType as T;
    let frameOf = |w: &mut World| w.ask(|w| w.getFrame());
    let begin = |kinds: [T; 2]| {
        let actions = kinds.map(|kind| action(kind, (0..4).map(|_| parameter(Parameter_ParameterType::REAL, 0, 0.0, "")).collect())).to_vec();
        let once = Script { m_isOneShot: true, ..script("turn", always(), actions) };
        let mut w = with(Order::Exact, 30, vec![once], vec![]);
        w.the_mut::<ScriptEngine>().m_hasPage = true;
        logic::update(&mut w);
        w
    };
    let isThere = |w: &mut World, isTimeFrozen| w.now(Obj::default(), |w| ScriptEngine::hear(w, Answer::CameraMovementFinished { isTimeFrozen, number: None }));
    for kinds in [[T::CAMERA_MOD_FREEZE_TIME, T::ROTATE_CAMERA], [T::ROTATE_CAMERA, T::CAMERA_MOD_FREEZE_TIME]] {
        let mut w = begin(kinds);
        let frame = frameOf(&mut w);
        (0..3).for_each(|_| logic::update(&mut w));
        assert_eq!(frameOf(&mut w), frame, "{kinds:?}: the camera is on its way");
        isThere(&mut w, false);
        logic::update(&mut w);
        assert_eq!(frameOf(&mut w), frame + 1, "{kinds:?}: the camera is there");
    }
    // A zoom does not let go of the time: it runs while the camera rests, and stops for its next way.
    let mut w = begin([T::CAMERA_MOD_FREEZE_TIME, T::ZOOM_CAMERA]);
    isThere(&mut w, true);
    let frame = frameOf(&mut w);
    logic::update(&mut w);
    assert_eq!(frameOf(&mut w), frame + 1);
    w.the_mut::<ScriptEngine>().m_cameraMoves = true;
    logic::update(&mut w);
    assert_eq!(frameOf(&mut w), frame + 1);
}

/// Where several lead one army each page says when its camera is there. The first one counts, and a late one does not end the next way. A window that stops the time stands until its number is said.
#[test]
fn of_several_pages_the_first_word_counts_and_a_late_one_ends_nothing_else() {
    use ScriptAction_ScriptActionType as T;
    let turn = || action(T::ROTATE_CAMERA, (0..4).map(|_| parameter(Parameter_ParameterType::REAL, 0, 0.0, "")).collect());
    let window = action(T::INGAME_POPUP_MESSAGE, (0..5).map(|at| parameter(Parameter_ParameterType::INT, (at == 4) as i32, 0.0, "")).collect());
    let once = Script { m_isOneShot: true, ..script("turn", always(), vec![turn(), turn(), window]) };
    for isCrew in [false, true] {
        let mut w = with(Order::Exact, 30, vec![once.clone()], vec![]);
        let scripts = w.the_mut::<ScriptEngine>();
        (scripts.m_hasPage, scripts.m_isCrew) = (true, isCrew);
        scripts.m_audioLengths.insert("Speech".as_bytes().into(), -1.0);
        logic::update(&mut w);
        let hear = |w: &mut World, answer| w.now(Obj::default(), |w| ScriptEngine::hear(w, answer));
        let isThere = |number| Answer::CameraMovementFinished { isTimeFrozen: false, number: Some(number) };
        hear(&mut w, isThere(1));
        assert!(w.the::<ScriptEngine>().m_cameraMoves, "that was the way before");
        hear(&mut w, isThere(2));
        assert!(!w.the::<ScriptEngine>().m_cameraMoves);
        // One who plays alone has a page that stands still.
        assert_eq!(w.the::<ScriptEngine>().isTimeFrozen(), isCrew);
        hear(&mut w, Answer::PopupRead(7));
        assert_eq!(w.the::<ScriptEngine>().isTimeFrozen(), isCrew);
        hear(&mut w, Answer::PopupRead(1));
        assert!(!w.the::<ScriptEngine>().isTimeFrozen());
        hear(&mut w, Answer::SoundLengths(vec![1500]));
        hear(&mut w, Answer::SoundLengths(vec![9000]));
        assert_eq!(w.the::<ScriptEngine>().m_audioLengths.values().copied().collect::<Vec<_>>(), [1500.0], "whoever says it first")
    }
}

/// A cut scene shows a player the whole map, and when it is over the mission goes on upon another part of it. Where that has fewer rows the map is dark again for him, as in the original; he saw all of the enemy's base there.
#[test]
fn what_a_cut_scene_has_shown_is_dark_again_on_a_smaller_map() {
    for (order, steps) in GAMES {
        for (rows, isSeen) in [(50, false), (150, true)] {
            let mut w = with(order, steps, vec![], vec![]);
            let mut map = ground::WorldHeightMap::flat(200, 200, 0);
            map.m_boundaries = vec![ICoord2D { x: 100, y: 100 }, ICoord2D { x: 100, y: rows }];
            logic::newMap(&mut w, ground::TerrainLogic::new(map));
            let seen = |w: &mut World| {
                w.ask(|w| PartitionManager_getShroudStatusForPlayer(w, 1, &Coord3D { x: 300.0, y: 300.0, z: 0.0 })) == CellShroudStatus::CELLSHROUD_CLEAR
            };
            w.now_nobody(|w| PartitionManager_revealMapForPlayerPermanently(w, 1));
            assert!(seen(&mut w));
            w.now_nobody(|w| TerrainLogic_setActiveBoundary(w, 1));
            assert_eq!(seen(&mut w), isSeen, "{order:?} with {rows} rows")
        }
    }
}

/// The last battle of the challenge: behind the opening a script makes the whole map dark and gives it a border in the same frame. What lies beyond it is still in the picture, and the page has to hear that it is dark.
#[test]
fn what_lies_beyond_a_new_border_is_told_as_it_was_seen_last() {
    let mut w = with(GAMES[0].0, GAMES[0].1, vec![], vec![]);
    let mut map = ground::WorldHeightMap::flat(200, 200, 0);
    map.m_boundaries = vec![ICoord2D { x: 100, y: 100 }, ICoord2D { x: 50, y: 100 }];
    logic::newMap(&mut w, ground::TerrainLogic::new(map));
    let beyond = |w: &mut World| std::mem::take(&mut w.the_mut::<PartitionManager>().sight.beyond);
    w.now_nobody(|w| PartitionManager_revealMapForPlayerPermanently(w, 1));
    w.now_nobody(|w| {
        PartitionManager_undoRevealMapForPlayerPermanently(w, 1);
        PartitionManager_revealMapForPlayer(w, 2);
        PartitionManager_shroudMapForPlayer(w, 1);
        TerrainLogic_setActiveBoundary(w, 1)
    });
    let (cells, all) = (w.the::<PartitionManager>().cells.clone(), beyond(&mut w));
    assert!(!all.is_empty() && all.iter().all(|(x, ..)| *x as i32 >= cells.m_cellCountX));
    assert!(all.iter().all(|(_, _, clear, explored)| !clear.has(1) && !explored.has(1) && explored.has(2)));
    // A larger one leaves nothing out.
    w.now_nobody(|w| TerrainLogic_setActiveBoundary(w, 0));
    assert!(beyond(&mut w).is_empty())
}

/// A page that comes back in the middle of a mission has the map as it was at its beginning, and takes the state of a machine on which a script has given it another border since.
#[test]
fn a_state_from_behind_another_border_is_taken_whole() {
    for (order, steps) in GAMES {
        let begin = || {
            let mut w = with(order, steps, vec![], vec![]);
            let mut map = ground::WorldHeightMap::flat(200, 200, 0);
            map.m_boundaries = vec![ICoord2D { x: 180, y: 190 }, ICoord2D { x: 100, y: 120 }];
            logic::newMap(&mut w, ground::TerrainLogic::new(map));
            w
        };
        let (mut there, mut here) = (begin(), begin());
        there.now_nobody(|w| {
            TerrainLogic_setActiveBoundary(w, 1);
            PartitionManager_revealMapForPlayerPermanently(w, 1)
        });
        let state = |w: &World| {
            let mut state = Vec::new();
            w.put_state(&mut state);
            state
        };
        here.take_state(&mut &state(&there)[..]).unwrap();
        assert!(state(&here) == state(&there), "{order:?}");
        let cells = |w: &World| (w.the::<partition::PartitionManager>().cells.count(), w.the::<partition::PartitionManager>().sight.clear.len());
        assert_eq!(cells(&here), cells(&there));
        (0..5).for_each(|_| [&mut here, &mut there].into_iter().for_each(logic::update));
        assert!(state(&here) == state(&there), "{order:?}: and they go on alike")
    }
}

/// When a script gives the map another border, whatever somebody sees at that moment his player sees for good, also behind his death: a fault of the original. Who begins to build there afterwards may.
#[test]
fn what_somebody_sees_when_the_border_changes_his_player_sees_for_good() {
    for (order, steps) in GAMES {
        for changes in [false, true] {
            let mut w = with(order, steps, vec![], vec![]);
            let mut map = ground::WorldHeightMap::flat(200, 200, 0);
            map.m_boundaries = vec![ICoord2D { x: 100, y: 100 }, ICoord2D { x: 100, y: 150 }];
            logic::newMap(&mut w, ground::TerrainLogic::new(map));
            w.the_mut::<PlayerList>().setPlayerRelationship(1, 1, Relationship::ALLIES);
            let seen = |w: &mut World| {
                w.ask(|w| PartitionManager_getShroudStatusForPlayer(w, 1, &Coord3D { x: 300.0, y: 300.0, z: 0.0 })) == CellShroudStatus::CELLSHROUD_CLEAR
            };
            let kind = w.rules::<Rules>().TheThingFactory.iter().next().unwrap().0;
            let team = w[w.the::<PlayerList>().getNthPlayer(1)].m_defaultTeam;
            let scout = w.now_nobody(|w| {
                let it = TheThingFactory_newObject(w, kind, team);
                w[it].m_shroudClearingRange = 200.0;
                setPosition(&mut w.be(it), &Coord3D { x: 300.0, y: 300.0, z: 0.0 });
                it
            });
            (0..3).for_each(|_| logic::update(&mut w));
            assert!(seen(&mut w), "{order:?}");
            if changes {
                w.now_nobody(|w| TerrainLogic_setActiveBoundary(w, 1))
            }
            w.now(scout, |w| TheGameLogic_destroyObject(w, scout));
            // A look goes on for a while behind whoever had it.
            (0..10 * steps).for_each(|_| logic::update(&mut w));
            assert_eq!(seen(&mut w), changes, "{order:?}")
        }
    }
}

/// The first script of a mission gives the map another border, and by Optimized that is in the frame in which a train looks for the cars that stand behind it. It found nobody, made cars of its own, and those for which the
/// mission waits never came. By Original the border comes a frame before.
#[test]
fn whoever_looks_around_in_the_frame_in_which_the_border_changes_finds_the_others() {
    for (order, steps) in GAMES.into_iter().filter(|(order, _)| *order != Order::Exact) {
        let mut w = with(order, steps, vec![], vec![]);
        let mut map = ground::WorldHeightMap::flat(200, 200, 0);
        map.m_boundaries = vec![ICoord2D { x: 100, y: 100 }, ICoord2D { x: 100, y: 150 }];
        logic::newMap(&mut w, ground::TerrainLogic::new(map));
        let kind = w.rules::<Rules>().TheThingFactory.iter().next().unwrap().0;
        let [me, other] = [300.0, 320.0].map(|x| {
            w.now_nobody(|w| {
                let it = TheThingFactory_newObject(w, kind, None);
                setPosition(&mut w.be(it), &Coord3D { x, y: 300.0, z: 0.0 });
                it
            })
        });
        let finds = |w: &mut World| w.ask(|w| getClosestObject(w, Around::Thing(me), 50.0, DistanceCalculationType::FROM_CENTER_2D, |_| true)).map(|it| it.0);
        logic::update(&mut w);
        assert_eq!(finds(&mut w), Some(other), "{order:?}");
        for border in [1, 0] {
            w.now_nobody(|w| TerrainLogic_setActiveBoundary(w, border));
            assert_eq!(finds(&mut w), Some(other), "{order:?}: in the frame of border {border}");
            logic::update(&mut w);
            assert_eq!(finds(&mut w), Some(other), "{order:?}: behind it")
        }
    }
}

/// By the rules Original nobody knows what is hidden from him between a new border of the map and the next round of all. Whoever is on his way into a house in the dark goes on in that frame.
#[test]
fn nothing_is_hidden_in_the_frame_in_which_the_border_changes() {
    for (order, steps) in GAMES {
        let mut w = with(order, steps, vec![], vec![]);
        let mut map = ground::WorldHeightMap::flat(200, 200, 0);
        map.m_boundaries = vec![ICoord2D { x: 100, y: 100 }, ICoord2D { x: 100, y: 150 }];
        logic::newMap(&mut w, ground::TerrainLogic::new(map));
        let kind = w.rules::<Rules>().TheThingFactory.iter().next().unwrap().0;
        let thing = w.now_nobody(|w| {
            let it = TheThingFactory_newObject(w, kind, None);
            setPosition(&mut w.be(it), &Coord3D { x: 300.0, y: 300.0, z: 0.0 });
            it
        });
        let isHidden = |w: &mut World| w.ask(|w| Object_getShroudedStatus(w, thing, 1)).0 >= ObjectShroudStatus::OBJECTSHROUD_FOGGED.0;
        (0..3).for_each(|_| logic::update(&mut w));
        assert!(isHidden(&mut w), "{order:?}: nobody looks there");
        w.now_nobody(|w| TerrainLogic_setActiveBoundary(w, 1));
        assert_eq!(isHidden(&mut w), order != Order::Exact, "{order:?}: the border is new");
        logic::update(&mut w);
        assert!(isHidden(&mut w), "{order:?}: all have had their round")
    }
}

/// In a room nobody sits at a screen here, and what the scripts of a page count for its player sleeps with them. Which parameter is the counter depends on the action.
#[test]
fn what_a_page_counts_for_its_player_sleeps_in_a_room() {
    use Parameter_ParameterType as P;
    for (order, steps) in GAMES {
        let count = |name| action(ScriptAction_ScriptActionType::INCREMENT_COUNTER, vec![parameter(P::INT, 1, 0.0, ""), parameter(P::COUNTER, 0, 0.0, name)]);
        let won = vec![condition(Condition_ConditionType::MULTIPLAYER_ALLIED_VICTORY, vec![])];
        let notYet = vec![condition(
            Condition_ConditionType::COUNTER,
            vec![parameter(P::COUNTER, 0, 0.0, "his"), parameter(P::COMPARISON, 0, 0.0, ""), parameter(P::INT, 5, 0.0, "")],
        )];
        let scripts = vec![script("won", won, vec![count("his")]), script("asks", notYet, vec![setFlag("asked")]), script("all", always(), vec![count("all")])];
        let mut w = with(order, steps, scripts, vec![]);
        w.the_mut::<ScriptEngine>().leaveToPages();
        (0..steps).for_each(|_| logic::update(&mut w));
        let engine = w.the::<ScriptEngine>();
        assert_eq!([b"his", b"all"].map(|name| engine.getCounter(name).map(|it| it.value)), [None, Some(1)], "{order:?}");
        assert!(!flag(&w, "asked"), "{order:?}")
    }
}

/// Whoever only watches has not lost, and yet the battle is over for him when one side is left: its scripts ask for a defeat.
#[test]
fn a_battle_ends_for_whoever_watches_it() {
    for (order, steps) in GAMES {
        let lost = vec![condition(Condition_ConditionType::MULTIPLAYER_ALLIED_DEFEAT, vec![])];
        let mut w = with(order, steps, vec![Script { m_isOneShot: false, ..script("over", lost, vec![setFlag("over")]) }], vec![]);
        let watcher = w.the::<PlayerList>().getNthPlayer(1);
        w[watcher].m_observer = true;
        w.the_mut::<ScriptEngine>().m_localPlayer = Some(1);
        logic::update(&mut w);
        assert!(!flag(&w, "over"), "{order:?}");
        w.the_mut::<VictoryConditions>().m_singleAllianceRemaining = true;
        logic::update(&mut w);
        assert!(flag(&w, "over"), "{order:?}")
    }
}

/// A map for many has a place where armies meet for each start, and each player's scripts mean his own. The original's maps have one for all.
#[test]
fn armies_meet_where_the_map_says_so_for_their_start() {
    let meets = |order: Order, zones: &[&str]| {
        let mut w = with(order, 30, vec![], vec![]);
        let player = *w.the::<PlayerList>().m_players.last().unwrap();
        w[player].m_mpStartIndex = 11;
        w.the_mut::<ScriptEngine>().m_currentPlayer = Some(player);
        let areas = zones.iter().map(|name| PolygonTrigger { m_triggerName: (*name).into(), ..Default::default() }).collect();
        w.the_mut::<TerrainLogic>().setTriggers(areas);
        w.now(Obj::default(), |w| ScriptEngine::qualifiedAreaName(w, &"CombatZone".into())).unwrap()
    };
    assert_eq!(meets(Order::Fast(1), &["CombatZone"]), "CombatZone");
    assert_eq!(meets(Order::Fast(1), &["CombatZone1", "CombatZone12"]), "CombatZone12");
    assert_eq!(meets(Order::Fast(1), &["CombatZone1", "CombatZone"]), "CombatZone");
    assert_eq!(meets(Order::Exact, &["CombatZone1", "CombatZone12"]), "CombatZone", "the original does not know of it")
}

/// Player 1 can go, and a computer has a clock of its own then, a flag and a kind of team.
fn withStandIn(order: Order, steps: u32) -> World {
    use Parameter_ParameterType as P;
    let count = |name: &str| action(ScriptAction_ScriptActionType::INCREMENT_COUNTER, vec![parameter(P::INT, 1, 0.0, ""), parameter(P::COUNTER, 0, 0.0, name)]);
    let each = |name: &str| Script { m_isOneShot: false, m_delayEvaluationSeconds: 1, ..script(name, always(), vec![count(name)]) };
    let asks = vec![condition(
        Condition_ConditionType::COUNTER,
        vec![parameter(P::COUNTER, 0, 0.0, "clock"), parameter(P::COMPARISON, Parameter_GREATER, 0.0, ""), parameter(P::INT, 25, 0.0, "")],
    )];
    let gives = action(ScriptAction_ScriptActionType::PLAYER_GIVE_MONEY, vec![parameter(P::SIDE, 0, 0.0, "one"), parameter(P::INT, 1000, 0.0, "")]);
    let list = ScriptList { m_firstScript: vec![each("clock"), script("late", asks, vec![gives, setFlag("late")])], ..Default::default() };
    let team = TeamPrototype { m_name: "Tanks1".into(), m_owningPlayer: 1, ..Default::default() };
    let standIn = StandIn::new(list, vec![team], &"Side1".into(), &"one".into());

    let mut w = with(order, steps, vec![], vec![]);
    let own = ScriptList { m_firstScript: vec![each("own")], ..Default::default() };
    w.put(ScriptEngine::new(Begin {
        lists: vec![None, Some(own)],
        standIns: vec![None, Some(standIn)],
        playerNames: vec!["".into(), "one".into()],
        ..Default::default()
    }));
    let him = him(&w);
    w.now_nobody(|w| w[him].m_playerType = PlayerType::PLAYER_HUMAN);
    w
}
fn him(w: &World) -> world::Idx<Player> {
    w.the::<PlayerList>().getNthPlayer(1)
}
fn run(w: &mut World, seconds: u32) {
    (0..seconds * w.steps()).for_each(|_| logic::update(w))
}
fn counter(w: &World, name: &str) -> i32 {
    w.the::<ScriptEngine>().getCounter(name.as_bytes()).map_or(0, |it| it.value)
}
fn hasTanks(w: &mut World) -> bool {
    w.now_nobody(|w| TeamFactory::findTeamPrototype(w, b"Tanks1").is_some())
}

/// Somebody goes in the middle of a game: the scripts of his side begin anew, and their clock stands at the time of the game. When he is back nothing of it is left, and the next computer finds no flag of the one before.
#[test]
fn a_computer_takes_somebodys_place_and_gives_it_back_and_takes_it_again() {
    for (order, steps) in GAMES {
        let mut w = withStandIn(order, steps);
        let (him, money) = (him(&w), |w: &World| w[w.the::<PlayerList>().getNthPlayer(1)].m_money.countMoney());
        run(&mut w, 20);
        assert_eq!((counter(&w, "clock"), hasTanks(&mut w), w[him].m_ai.is_some()), (0, false, false), "{order:?} at {steps}");

        for times in 0..2 {
            // Whoever is back after some seconds finds all as he has left it.
            let before = (counter(&w, "clock"), flag(&w, "late"), false);
            w.now(him, |w| takeOver(w, him, 1));
            assert!(w.ask(|w| isOrderOfAbsent(w, 1, GameMessage_Type::MSG_DO_MOVETO) && !isOrderOfAbsent(w, 1, GameMessage_Type::MSG_SELF_DESTRUCT)));
            run(&mut w, 14);
            assert_eq!((counter(&w, "clock"), flag(&w, "late"), hasTanks(&mut w)), before, "{order:?} at {steps}, {times}");
            w.now(him, |w| handBack(w, him));

            w.now(him, |w| takeOver(w, him, 1));
            run(&mut w, 15);
            logic::update(&mut w);
            assert!(hasTanks(&mut w) && !flag(&w, "late"), "{order:?} at {steps}, {times}: he has begun, and anew");
            run(&mut w, 10);
            let now = (w.frame / steps) as i32;
            assert!((counter(&w, "clock") - now).abs() <= 2, "{order:?} at {steps}: {} s by the scripts after {now} s", counter(&w, "clock"));
            assert!(flag(&w, "late"));
            assert_eq!(money(&w), 0, "what the scripts give a computer he does not get");

            let clock = counter(&w, "clock");
            w.now(him, |w| handBack(w, him));
            run(&mut w, 5);
            assert_eq!((counter(&w, "clock"), hasTanks(&mut w), w[him].m_ai.is_some()), (clock, false, false));
            assert!(w[him].m_playerType == PlayerType::PLAYER_HUMAN && !w.ask(|w| isOrderOfAbsent(w, 1, GameMessage_Type::MSG_DO_MOVETO)))
        }
        assert!((counter(&w, "own") - 108).abs() <= 3, "his own scripts go on all the time: {}", counter(&w, "own"))
    }
}

/// A computer has an army from the beginning on, and somebody who comes late takes it: its scripts stand still from then on, and his orders count. When he goes the next computer has the same scripts, and they begin anew.
#[test]
fn who_comes_late_takes_the_army_of_a_computer_and_leaves_it_to_one() {
    for (order, steps) in GAMES {
        let mut w = withStandIn(order, steps);
        let him = him(&w);
        let list = {
            let Scripts { scripts, standIns, .. } = &*w.the::<ScriptEngine>().m_scripts;
            ScriptList { m_firstScript: scripts[standIns[1].as_ref().unwrap().scripts.start as usize..].to_vec(), ..Default::default() }
        };
        w.put(ScriptEngine::new(Begin {
            lists: vec![None, Some(list)],
            standIns: vec![None, None],
            computers: vec![false, true],
            playerNames: vec!["".into(), "one".into()],
            ..Default::default()
        }));
        w.now(him, |w| computer::newAIPlayer(w, him, true));
        w.now_nobody(|w| w[him].m_playerType = PlayerType::PLAYER_COMPUTER);
        run(&mut w, 30);
        assert!(counter(&w, "clock") >= 28 && flag(&w, "late"), "{order:?} at {steps}: a computer plays, {}", counter(&w, "clock"));

        for times in 0..2 {
            w.now(him, |w| handBack(w, him));
            let clock = counter(&w, "clock");
            run(&mut w, 5);
            assert_eq!((counter(&w, "clock"), w[him].m_ai.is_some()), (clock, false), "{order:?} at {steps}, {times}");
            assert!(w[him].m_playerType == PlayerType::PLAYER_HUMAN && !w[him].m_isSkirmishAI);
            assert!(!w.ask(|w| isOrderOfAbsent(w, 1, GameMessage_Type::MSG_DO_MOVETO)));

            w.now(him, |w| takeOver(w, him, 1));
            run(&mut w, 15);
            logic::update(&mut w);
            assert!(!flag(&w, "late"), "{order:?} at {steps}, {times}: they begin anew");
            run(&mut w, 12);
            let now = (w.frame / steps) as i32;
            assert!(
                (counter(&w, "clock") - now).abs() <= 2 && flag(&w, "late"),
                "{order:?} at {steps}: {} s by the scripts after {now} s",
                counter(&w, "clock")
            )
        }
    }
}

/// A game with one person only has no scripts for a computer in his place, and it ended when he was back.
#[test]
fn a_computer_without_scripts_gives_the_place_back_too() {
    for (order, steps) in GAMES {
        let mut w = with(order, steps, vec![], vec![]);
        let him = him(&w);
        w.now_nobody(|w| w[him].m_playerType = PlayerType::PLAYER_HUMAN);
        w.now(him, |w| takeOver(w, him, 1));
        run(&mut w, 16);
        assert!(w[him].m_playerType == PlayerType::PLAYER_COMPUTER);
        w.now(him, |w| handBack(w, him));
        run(&mut w, 1);
        assert!(w[him].m_playerType == PlayerType::PLAYER_HUMAN && w[him].m_ai.is_none())
    }
}

/// What two machines of a room have otherwise
fn differences(here: &World, there: &World) -> String {
    let mut state = Vec::new();
    there.put_state(&mut state);
    let all = here.differences(&state, 3).unwrap();
    all.iter().map(|it| format!("{} {}: {}: {} | {}\n", it.part, it.whose, it.field, it.mine, it.its)).collect()
}

/// Whoever comes late knows who is away, and with which scripts and teams.
#[test]
fn who_takes_the_state_while_somebody_is_away_goes_on_as_the_others() {
    for (order, steps) in GAMES {
        let (mut here, mut there) = (withStandIn(order, steps), withStandIn(order, steps));
        let him = him(&here);
        run(&mut here, 3);
        here.now(him, |w| takeOver(w, him, 2));
        run(&mut here, 17);
        let give = |here: &World, there: &mut World| {
            let mut state = Vec::new();
            here.put_state(&mut state);
            there.take_state(&mut &state[..]).unwrap()
        };
        give(&here, &mut there);
        for w in [&mut here, &mut there] {
            run(w, 15);
            w.now(him, |w| handBack(w, him));
            run(w, 2)
        }
        assert_eq!(differences(&here, &there), "", "{order:?} at {steps}");
        // And somebody who has seen him away takes the state of one where he is there.
        let mut before = withStandIn(order, steps);
        give(&before, &mut there);
        [&mut before, &mut there].into_iter().for_each(|w| run(w, 5));
        assert_eq!(differences(&before, &there), "", "{order:?} at {steps}")
    }
}

/// Whom a script makes others run from frightens them for two seconds, like somebody who was hurt. It was for ever. Who has nothing in him that ends it stays so, as in the original.
#[test]
fn others_run_for_two_seconds_from_whom_a_script_names() {
    use Parameter_ParameterType as P;
    for (order, steps) in GAMES {
        let frighten =
            |name: &str| action(ScriptAction_ScriptActionType::NAMED_SET_REPULSOR, vec![parameter(P::UNIT, 0, 0.0, name), parameter(P::BOOLEAN, 1, 0.0, "")]);
        let mut rules = Rules::default();
        rules.TheAIData.m_enableRepulsors = true;
        let civilian = ThingTemplate { m_kindof: bitflags::KindOfMaskType::of([KindOfType::KINDOF_CAN_BE_REPULSED]), ..Default::default() };
        let kinds = [(&b"Civilian"[..], civilian), (b"Tank", Default::default())]
            .map(|(name, it)| rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(name), it, false));
        let mut w = logic::begin(order, 1, Arc::new(rules.finish(steps)), 2, Arc::new(Threads::new(1)));
        let list = ScriptList { m_firstScript: vec![script("frighten", always(), vec![frighten("civilian"), frighten("tank")])], ..Default::default() };
        w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
        let [civilian, tank] = [(kinds[0], "civilian"), (kinds[1], "tank")].map(|(kind, name)| {
            let it = w.now(Obj::default(), |w| TheThingFactory_newObject(w, kind, None));
            let more = w[it].m_more.unwrap();
            w[more].m_name = name.into();
            it
        });
        let frightens = |w: &World, it: Obj| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_REPULSOR);
        (0..steps).for_each(|_| logic::update(&mut w));
        assert!(frightens(&w, civilian) && frightens(&w, tank), "{order:?} at {steps}: after a second");
        (0..3 * steps / 2).for_each(|_| logic::update(&mut w));
        assert!(!frightens(&w, civilian) && frightens(&w, tank), "{order:?} at {steps}: after two and a half")
    }
}

/// A unit notes in which step it has come into an area, and forgets it when it goes on. Scripts that look only in every second step have to hear of it all the same, whichever step it was.
#[test]
fn who_goes_into_an_area_is_seen_in_whichever_step_he_does() {
    use Parameter_ParameterType as P;
    for (order, steps) in GAMES {
        for late in 0..4 {
            let mut rules = Rules::default();
            let kind = rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(b"Tank"), Default::default(), false);
            let mut w = logic::begin(order, 1, Arc::new(rules.finish(steps)), 2, Arc::new(Threads::new(1)));
            let asks = |kind, name: &str| {
                script(name, vec![condition(kind, vec![parameter(P::UNIT, 0, 0.0, "tank"), parameter(P::TRIGGER_AREA, 0, 0.0, "area")])], vec![setFlag(name)])
            };
            let list = vec![asks(Condition_ConditionType::NAMED_ENTERED_AREA, "in"), asks(Condition_ConditionType::NAMED_EXITED_AREA, "out")];
            let list = ScriptList { m_firstScript: list, ..Default::default() };
            w.put(ScriptEngine::new(Begin { lists: vec![None, Some(list)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
            let map = Region3D { lo: Coord3D { x: -1000.0, y: -1000.0, z: 0.0 }, hi: Coord3D { x: 1000.0, y: 1000.0, z: 0.0 } };
            let area = PolygonTrigger::square("area".into(), (125.0, 0.0), 25.0, &map, order != Order::Exact);
            w.the_mut::<TerrainLogic>().setTriggers(vec![area]);
            let tank = w.now(Obj::default(), |w| TheThingFactory_newObject(w, kind, None));
            let more = w[tank].m_more.unwrap();
            w[more].m_name = "tank".into();
            for step in 0..60 {
                w.now(tank, |w| setPosition(w, &Coord3D { x: 5.0 * (step + late) as f32, y: 0.0, z: 0.0 }));
                logic::update(&mut w)
            }
            assert!(flag(&w, "in"), "{order:?} at {steps}, {late} steps later: nobody has seen it come");
            assert!(flag(&w, "out"), "{order:?} at {steps}, {late} steps later: nobody has seen it go")
        }
    }
}
/// A saved game takes the wind from here. It had a period of 0, by which the page divides, and behind a game that was loaded no palm was there any more.
#[test]
fn the_wind_blows_from_the_beginning_as_in_the_original() {
    for (order, steps) in GAMES {
        let w = with(order, steps, vec![], vec![]);
        let it = &w.the::<ScriptEngine>().m_breezeInfo;
        assert_eq!((it.m_breezePeriod, it.m_breezeVersion, it.m_randomness), (150, 0, 0.2));
        let near = |a: f32, b: f32| (a - b).abs() < 1e-6;
        assert!(near(it.m_directionVec[0], 0.866_025_4) && near(it.m_directionVec[1], 0.5), "{:?}", it.m_directionVec);
        assert!(near(it.m_intensity, 0.054_977_87) && near(it.m_lean, it.m_intensity))
    }
}

/// All that many computers think in one step is a long step. So each has his own among those of a turn, and with very many of them a turn only half as often. Eight are the original's: all in one step.
#[test]
fn many_computers_think_one_after_the_other() {
    use Parameter_ParameterType as P;
    for (order, steps) in GAMES {
        for (computers, isMany, aSecond) in [(8, false, 30), (20, true, 30), (40, true, 15)] {
            let mut w = logic::begin(order, 1, Arc::new(Rules::default().finish(steps)), computers + 1, Arc::new(Threads::new(1)));
            let name = |i: usize| format!("turns of {i}");
            let list = |i: usize| {
                let count =
                    action(ScriptAction_ScriptActionType::INCREMENT_COUNTER, vec![parameter(P::INT, 1, 0.0, ""), parameter(P::COUNTER, 0, 0.0, &name(i))]);
                Some(ScriptList { m_firstScript: vec![Script { m_isOneShot: false, ..script("each", always(), vec![count]) }], ..Default::default() })
            };
            let lists = (0..=computers).map(|i| if i == 0 { None } else { list(i) }).collect();
            let playerNames = (0..=computers).map(|i| format!("player {i}").as_str().into()).collect();
            w.put(ScriptEngine::new(Begin { lists, playerNames, ..Default::default() }));
            for player in w.the::<PlayerList>().m_players.clone().into_iter().skip(1) {
                (w[player].m_isSkirmishAI, w[player].m_isPlayableSide) = (true, true)
            }
            let turns =
                |w: &World| -> Vec<i32> { (1..=computers).map(|i| w.the::<ScriptEngine>().getCounter(name(i).as_bytes()).map_or(0, |it| it.value)).collect() };
            (0..steps).for_each(|_| logic::update(&mut w));
            let (before, mut most) = (turns(&w), 0);
            for _ in 0..steps {
                let last: i32 = turns(&w).iter().sum();
                logic::update(&mut w);
                most = most.max(turns(&w).iter().sum::<i32>() - last)
            }
            // By the rules Original there are never more than eight.
            let isMany = isMany && order != Order::Exact;
            let each: Vec<i32> = turns(&w).iter().zip(before).map(|(now, before)| now - before).collect();
            assert_eq!(each, vec![if isMany { aSecond } else { 30 }; computers], "{order:?} at {steps}, {computers} computers");
            let atOnce = if isMany { computers * aSecond as usize / steps as usize } else { computers };
            assert_eq!(most, atOnce as i32, "{order:?} at {steps}, {computers} computers: in one step")
        }
    }
}

/// Among many Brutal takes up the plans of its side after three minutes, as Hard has them from the start. But it has no money from nowhere and no sight through the fog: what these scripts give of that it does not take, and what those of the map give it does.
#[test]
fn brutal_goes_by_the_plans_of_its_side_and_refuses_their_gifts() {
    use Parameter_ParameterType as P;
    let gives = |much: i32| action(ScriptAction_ScriptActionType::PLAYER_GIVE_MONEY, vec![parameter(P::SIDE, 0, 0.0, "one"), parameter(P::INT, much, 0.0, "")]);
    let shows = || action(ScriptAction_ScriptActionType::MAP_REVEAL_ALL, vec![parameter(P::SIDE, 0, 0.0, "one")]);
    // How many players, which level, whether the plans run after one minute and after four, and whether their gifts are taken
    let games = [
        (12, GameDifficulty::DIFFICULTY_HARD, [true, true], true),
        (12, GameDifficulty::DIFFICULTY_BRUTAL, [false, true], false),
        (2, GameDifficulty::DIFFICULTY_BRUTAL, [false, false], false),
    ];
    for steps in [30, 60] {
        for (players, level, plans, takes) in games {
            let mut rules = Rules::default();
            rules.TheThingFactory.put(rules.TheNameKeyGenerator.nameToKey(b"Thing"), Default::default(), false);
            let mut w = logic::begin(Order::Fast(1), 1, Arc::new(rules.finish(steps)), players, Arc::new(Threads::new(1)));
            for player in w.the::<PlayerList>().m_players.clone() {
                w[player].m_isPlayableSide = true
            }
            let side = Script { m_isOneShot: false, ..script("plans", always(), vec![gives(1000), shows(), setFlag("plans")]) };
            let map = script("gift of the map", always(), vec![gives(7)]);
            let list = |it| Some(ScriptList { m_firstScript: vec![it], ..Default::default() });
            w.put(ScriptEngine::new(Begin { lists: vec![list(map), list(side)], playerNames: vec!["".into(), "one".into()], ..Default::default() }));
            let me = w.the::<PlayerList>().getNthPlayer(1);
            w[me].m_playerType = PlayerType::PLAYER_COMPUTER;
            let ai = w.now(me, |w| computer::newAIPlayer(w, me, true));
            w[ai].m_difficulty = level;
            for (i, minute) in [1, 4].into_iter().enumerate() {
                while w.frame < minute * 60 * steps {
                    logic::update(&mut w)
                }
                assert_eq!(flag(&w, "plans"), plans[i], "{players} players, {level:?} at {steps} steps, minute {minute}")
            }
            let has = w[me].m_money.countMoney();
            assert_eq!(has > 1000, takes, "{players} players, {level:?}: {has}");
            assert!(takes || has == 7, "{players} players, {level:?}: the map gives to everybody, and it has {has}")
        }
    }
}

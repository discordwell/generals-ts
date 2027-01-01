//! Scripts in both orders, and at 30 and at 60 steps a second.

use enums::*;
use ground::{PolygonTrigger, TerrainLogic};
use math::basetype::{Coord3D, ICoord2D};
use object::*;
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

/// A map for many has a place where armies meet for each start, and each player's scripts mean his own. The original's maps have one for all.
#[test]
fn armies_meet_where_the_map_says_so_for_their_start() {
    let mut w = with(Order::Exact, 30, vec![], vec![]);
    let player = *w.the::<PlayerList>().m_players.last().unwrap();
    w[player].m_mpStartIndex = 11;
    w.the_mut::<ScriptEngine>().m_currentPlayer = Some(player);
    let mut meets = |zones: &[&str]| {
        let areas = zones.iter().map(|name| PolygonTrigger { m_triggerName: (*name).into(), ..Default::default() }).collect();
        w.the_mut::<TerrainLogic>().setTriggers(areas);
        w.now(Obj::default(), |w| ScriptEngine::qualifiedAreaName(w, &"CombatZone".into())).unwrap()
    };
    assert_eq!(meets(&["CombatZone"]), "CombatZone");
    assert_eq!(meets(&["CombatZone1", "CombatZone12"]), "CombatZone12");
    assert_eq!(meets(&["CombatZone1", "CombatZone"]), "CombatZone")
}

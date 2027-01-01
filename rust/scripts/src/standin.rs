//! Ours and not the original's: how a computer player comes in the middle of a game in the place of somebody who has gone, with the scripts and teams of his side, and how he goes again. What he does meanwhile: computer/src/standin.rs. Two
//! orders that no player can give say when (`MSG_TAKE_OVER`, `MSG_HAND_BACK`), so it is the same in the same frame for all. docs/multiplayer.md, "A computer in somebody's place". The same in TypeScript: src/engine/takeover.ts.

use crate::engine::*;
use crate::page::ActionRef;
use crate::scripts::*;
use ai::AIUpdateInterfaceMembers as _;
use computer::StandInPlayer;
use enums::*;
use ground::{PolygonTrigger, TerrainLogic};
use math::basetype::Coord3D;
use object::*;
use powers::CommandButtonHuntUpdate;
use small::PilotFindVehicleUpdate;
use std::collections::BTreeSet;
use teams::*;
use text::AsciiString;
use world::{Idx, Now, W};

/// Two orders that no player can give: the relay's frames bring them. One integer: the GameDifficulty.
pub const MSG_TAKE_OVER: GameMessage_Type = GameMessage_Type(1800);
pub const MSG_HAND_BACK: GameMessage_Type = GameMessage_Type(1801);

/// What the scripts look for on a map, where a map lacks it: it was made for people only. Around each place where a player begins lie two squares as large as they are on the game's own maps, and any other area is the whole map.
const SQUARES: [(&str, Real); 2] = [("InnerPerimeter", 500.0), ("OuterPerimeter", 700.0)];

/// Whether this order comes from somebody whose place a computer has. Only what the relay says of him counts then.
pub fn isOrderOfAbsent(w: &W, player: u8, kind: GameMessage_Type) -> bool {
    engine(w).m_isAway.has(player) && ![MSG_TAKE_OVER, MSG_HAND_BACK, GameMessage_Type::MSG_SELF_DESTRUCT].contains(&kind)
}
/// A computer has his place now.
pub fn isAway(w: &W, player: u8) -> bool {
    engine(w).m_isAway.has(player)
}
/// Which team a script speaks of, whenever it says "this team"
pub fn conditionTeamName(w: &W, script: &Script) -> AsciiString {
    let (mut single, mut multiple) = (None, None);
    for parameter in script.m_condition.iter().flatten().flat_map(|condition| &condition.m_parms) {
        if parameter.m_paramType != Parameter_ParameterType::TEAM {
            continue;
        }
        let Some(kind) = TeamFactory::findTeamPrototype(w, &parameter.m_string) else { continue };
        if w[kind].m_isSingleton || w[kind].m_teamTemplate.m_maxInstances < 2 {
            single = Some(&parameter.m_string) // use if it is the only one, but can have multiple of these.
        } else {
            multiple = multiple.or(Some(&parameter.m_string)) // Use one multiply defined team.  Good.
        }
    }
    multiple.or(single).cloned().unwrap_or_default()
}

impl ScriptEngine {
    /// What a stand-in of this player has. Where a computer has played from the beginning on those are its own.
    fn listOfStandIn(&self, player: usize) -> Option<&ListOf> {
        let all = if self.isFromComputer(player) { &self.m_scripts.lists } else { &self.m_scripts.standIns };
        all.get(player)?.as_ref()
    }
    pub(crate) fn isFromComputer(&self, player: usize) -> bool {
        self.m_computers.get(player).is_some_and(|it| *it)
    }
    /// Its scripts, those in groups too
    fn scriptsOfStandIn(&self, player: usize) -> Vec<ScriptRef> {
        self.listOfStandIn(player).map_or(Vec::new(), |list| self.m_scripts.of(list))
    }
    /// They are as if they had never run.
    pub(crate) fn letStandInSleep(&mut self, player: usize) {
        let all = self.m_scripts.clone();
        for script in self.scriptsOfStandIn(player) {
            let at = script as usize;
            (self.m_isActive[at], self.m_frameToEvaluateAt[at], self.m_conditionTeamName[at]) = (false, 0, AsciiString::new());
            all.scripts[at].m_condition.iter().flatten().for_each(|it| self.m_custom[it.number as usize] = (0, 0))
        }
        let groups = self.listOfStandIn(player).map_or(0..0, |list| list.groups.clone());
        groups.for_each(|group| self.m_isGroupActive[group as usize] = false)
    }
}

/// A computer has the place of this player, from this frame on. It begins to play after some seconds (computer/src/standin.rs).
pub fn takeOver(w: &mut Now, player: Idx<Player>, level: i32) {
    if w[player].m_playerType != PlayerType::PLAYER_HUMAN || !w[player].isPlayerActive() {
        return;
    }
    let isLevel = (GameDifficulty::DIFFICULTY_EASY.0..=GameDifficulty::DIFFICULTY_HARD.0).contains(&level);
    StandInPlayer::install(w, player, if isLevel { GameDifficulty(level) } else { GameDifficulty::DIFFICULTY_NORMAL });
    let index = w[player].m_playerIndex;
    w.the_mut::<ScriptEngine>().m_isAway.set(index, true)
}
/// From now on he plays.
pub(crate) fn beginStandIn(w: &mut Now, player: Idx<Player>) {
    let Some(this) = StandInPlayer::of(w, player) else { return };
    wakeScripts(w, player);
    let start = waypoint(w, &format!("Player_{}_Start", w[player].m_mpStartIndex + 1));
    StandInPlayer::begin(w, this, start);
    learnUnits(w, player)
}
fn waypoint(w: &W, name: &str) -> Option<Coord3D> {
    let all = &w.the::<TerrainLogic>().m_waypoints;
    all.getWaypointByName(name.as_bytes()).map(|at| all.0[at].m_location)
}
/// His kinds of teams are there, and his scripts begin anew, with their flags, counters and timers: a computer that had this place before has left its own behind.
fn wakeScripts(w: &mut Now, player: Idx<Player>) {
    let index = w[player].m_playerIndex;
    for kind in engine(w).m_standInTeams.clone().get(index as usize).into_iter().flatten() {
        if TeamFactory::findTeamPrototype(w, &kind.m_name).is_none() {
            let m_id = w.the::<TeamFactory>().m_uniqueTeamPrototypeID + 1;
            TeamFactory::addPrototype(w, TeamPrototype { m_id, ..kind.clone() });
        }
    }
    let (all, now, second) = (engine(w).m_scripts.clone(), w.getFrame(), w.steps() as i32);
    let mine = engine(w).scriptsOfStandIn(index as usize);
    for &script in &mine {
        let it = &all.scripts[script as usize];
        // Offset by a random number of frames
        let wait = if it.m_delayEvaluationSeconds > 0 { now + w.int(0, 2 * second) as u32 } else { 0 };
        let team = conditionTeamName(w, it);
        let (engine, at) = (w.the_mut::<ScriptEngine>(), script as usize);
        (engine.m_isActive[at], engine.m_frameToEvaluateAt[at], engine.m_conditionTeamName[at]) = (it.m_isActive, wait, team)
    }
    addAreas(w, &all, &mine);
    let isVariable = |it: &&Parameter| [Parameter_ParameterType::FLAG, Parameter_ParameterType::COUNTER].contains(&it.m_paramType);
    let names: BTreeSet<&AsciiString> =
        mine.iter().flat_map(|it| all.scripts[*it as usize].allParameters()).filter(isVariable).map(|it| &it.m_string).collect();
    let groups = engine(w).listOfStandIn(index as usize).map_or(0..0, |list| list.groups.clone());
    let engine = w.the_mut::<ScriptEngine>();
    engine.m_flags.iter_mut().filter(|it| names.contains(&it.name)).for_each(|it| it.value = false);
    engine.m_counters.iter_mut().filter(|it| names.contains(&it.name)).for_each(|it| (it.value, it.isCountdownTimer) = (0, false));
    for group in groups {
        engine.m_isGroupActive[group as usize] = all.groups[group as usize].m_isGroupActive
    }
    engine.leaveToPages()
}
fn addAreas(w: &mut Now, all: &Scripts, scripts: &[ScriptRef]) {
    let map = TerrainLogic_getExtent(w);
    let places = (1..).map_while(|place| waypoint(w, &format!("Player_{place}_Start"))).count();
    let mut names: Vec<AsciiString> = (1..=places).flat_map(|place| SQUARES.map(|(kind, _)| format!("{kind}{place}").as_str().into())).collect();
    let asked = scripts.iter().flat_map(|it| all.scripts[*it as usize].allParameters()).filter(|it| it.m_paramType == Parameter_ParameterType::TRIGGER_AREA);
    names.extend(asked.filter(|it| !it.m_string.starts_with(b"[")).map(|it| it.m_string.clone()));
    let mut areas: Vec<PolygonTrigger> = Vec::new();
    for name in names {
        if w.the::<TerrainLogic>().getTriggerAreaByName(&name).is_some() || areas.iter().any(|it| it.m_triggerName == name) {
            continue;
        }
        let placeOf = |kind: &str| std::str::from_utf8(name.strip_prefix(kind.as_bytes())?).ok()?.parse::<u32>().ok();
        let square = SQUARES.iter().find_map(|(kind, half)| Some((placeOf(kind)?, *half)));
        let (middle, half) = match square {
            Some((place, half)) => match waypoint(w, &format!("Player_{place}_Start")) {
                Some(at) => ((at.x, at.y), half),
                None => continue,
            },
            None => ((0.0, 0.0), Real::INFINITY),
        };
        areas.push(PolygonTrigger::square(name.clone(), middle, half, &map, w.isOptimized()))
    }
    w.the_mut::<TerrainLogic>().addAreas(areas)
}
fn learnUnits(w: &mut Now, player: Idx<Player>) {
    let mut hasCalled = false;
    for obj in StandInPlayer::standing(w, player) {
        if let Some(pilot) = Object::findModule::<PilotFindVehicleUpdate>(w, obj) {
            // It sleeps for ever when its owner is no computer.
            let mut w = w.be(obj);
            let pilot = w.mine(pilot);
            setWakeFrame(&mut w, pilot, UPDATE_SLEEP_NONE)
        }
        let tunnel = w[obj].m_contain.filter(|it| ContainModuleInterface::isTunnelContain(w, *it) && ContainModuleInterface::getContainCount(w, *it) > 0);
        if let Some(tunnel) = tunnel.filter(|_| !hasCalled) {
            // Nobody would ever fetch them. All tunnels have the same ones.
            ContainModuleInterface::orderAllPassengersToExit(w, tunnel, CommandSourceType::CMD_FROM_SCRIPT, false);
            hasCalled = true
        }
    }
}

/// What counts the time in the scripts, one step in each so many seconds, gets the steps of the game so far. The rest follows from it: which wave of attacks, which buildings.
pub(crate) fn windClock(w: &mut Now, player: Idx<Player>) {
    let (all, level) = (engine(w).m_scripts.clone(), Player_getPlayerDifficulty(w, player));
    for number in engine(w).scriptsOfStandIn(w[player].m_playerIndex as usize) {
        let script = &all.scripts[number as usize];
        let isForLevel = match level {
            GameDifficulty::DIFFICULTY_EASY => script.m_easy,
            GameDifficulty::DIFFICULTY_NORMAL => script.m_normal,
            _ => script.m_hard,
        };
        let isAlways = matches!(&script.m_condition[..], [only] if matches!(&only[..], [it] if it.m_conditionType == Condition_ConditionType::CONDITION_TRUE));
        let [action] = &script.m_action[..] else { continue };
        let isClock = isForLevel && isAlways && action.m_actionType == ScriptAction_ScriptActionType::INCREMENT_COUNTER;
        if !isClock || script.m_delayEvaluationSeconds <= 0 || script.m_isOneShot || script.m_isSubroutine || !engine(w).m_isActive[number as usize] {
            continue;
        }
        for _ in 0..w.getFrame() / (script.m_delayEvaluationSeconds as u32 * w.steps()) {
            ScriptEngine::executeAction(w, action, ActionRef { script: number, isFalse: false, place: 0 })
        }
    }
}

/// The player is his own master again. His units keep the order that they have. The same when a computer has played for nobody, from the beginning on, and somebody who has come late takes its army.
pub fn handBack(w: &mut Now, player: Idx<Player>) {
    if let Some(this) = StandInPlayer::of(w, player) {
        StandInPlayer::leave(w, this)
    } else {
        let Some(this) = w[player].m_ai.and_then(|ai| w.down::<_, AISkirmishPlayer>(ai)) else { return };
        StandInPlayer::leaveForGood(w, this)
    }
    let index = w[player].m_playerIndex as usize;
    if let Some(own) = w[player].m_defaultTeam {
        ScriptEngine_removeAllSequentialScripts_Team(w, own);
        Team::setTeamTargetObject(w, own, None);
        w[own].m_currentWaypoint = WaypointID(0)
    }
    for kind in engine(w).m_standInTeams.clone().get(index).into_iter().flatten() {
        if let Some(kind) = TeamFactory::findTeamPrototype(w, &kind.m_name).filter(|it| w[*it].m_owningPlayer as usize == index) {
            TeamPrototype::deletePrototype(w, kind)
        }
    }
    if engine(w).isFromComputer(index) {
        // Its kinds of teams were there from the beginning, and stay for the next computer. Nobody is in them any more.
        for team in Player::teams(w, player).collect::<Vec<_>>() {
            ScriptEngine_removeAllSequentialScripts_Team(w, team);
            if let Some(own) = w[player].m_defaultTeam {
                Team::transferUnitsTo(w, team, own)
            }
        }
    }
    for obj in StandInPlayer::standing(w, player) {
        ScriptEngine::removeAllSequentialScripts(w, obj);
        let Some(ai) = w[obj].m_ai else { continue };
        (w[ai].m_attackInfo, w[ai].m_isRecruitable) = (AttackPriorityInfoRef::NONE, true);
        stopHunting(w, obj, ai)
    }
    let engine = w.the_mut::<ScriptEngine>();
    engine.letStandInSleep(index);
    engine.m_isAway.set(index as u8, false)
}
/// Whoever hunts would look for one victim after the other for the rest of the game, and no player can order that. He only ends the attack that he is at.
fn stopHunting(w: &mut Now, obj: Obj, ai: Idx<AIUpdateInterface>) {
    if let Some(hunt) = Object::findModule::<CommandButtonHuntUpdate>(w, obj) {
        CommandButtonHuntUpdate::stop(w, hunt)
    }
    if !w[ai].isInState(AIStateType::AI_HUNT) {
        return;
    }
    let victim = w.findObjectByID(w[ai].m_currentVictimID);
    let mut w = w.be(obj);
    let ai = w.mine(ai);
    match victim {
        Some(victim) => AIUpdateInterface::aiAttackObject(&mut w, ai, victim, 0x7fffffff, CommandSourceType::CMD_FROM_SCRIPT),
        None => AIUpdateInterface::aiIdle(&mut w, ai, CommandSourceType::CMD_FROM_SCRIPT),
    }
}

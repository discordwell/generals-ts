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

//! Translated to Rust and changed: ScriptActions.cpp: what a script can do. Which action has which function stands in templates.rs; `p` are its parameters. What a script orders units to do are the orders that a player can give, and
//! they come from CMD_FROM_SCRIPT.
//!
//! Camera, films, sounds, texts and windows are the page's: such an action goes there as it stands (`Does::Page`).

use crate::buttons::*;
use crate::conditions::*;
use crate::engine::*;
use crate::scripts::*;
use bitflags::KindOfMaskType;
use computer::{AISkirmishPlayerWar, PlayerPlayerAI};
use damage::ActiveBodyMembers;
use economy::{BuildAssistant, SupplyWarehouseDockUpdate};
use enums::*;
use ground::TerrainLogic;
use math::basetype::{Coord3D, REAL_TO_INT_CEIL, RTS};
use math::real::toInt;
use math::trig::Sqrt;
use math::vector3::Vector3;
use object::*;
use players::*;
use std::cell::Cell;
use teams::*;
use text::AsciiString;
use weapons::{ObjectWeapons, WeaponMembers};
use world::{Idx, Now, W};

pub(crate) const SCRIPT: CommandSourceType = CommandSourceType::CMD_FROM_SCRIPT;
const REALLY_FAR: Real = 1_000_000.0;

// ---- Orders ----

pub(crate) fn command(cmd: AICommandType) -> AICommandParms {
    AICommandParms::new(cmd, SCRIPT)
}
fn to(cmd: AICommandType, obj: Obj) -> AICommandParms {
    AICommandParms { m_obj: Some(obj), ..command(cmd) }
}
fn at(cmd: AICommandType, pos: Coord3D) -> AICommandParms {
    AICommandParms { m_pos: pos, ..command(cmd) }
}
fn guard(pos: Coord3D) -> AICommandParms {
    AICommandParms { m_intValue: GuardMode::GUARDMODE_NORMAL.0, ..at(AICommandType::AICMD_GUARD_POSITION, pos) }
}
/// To whoever has an AI
pub(crate) fn order(w: &mut Now, obj: Obj, parms: AICommandParms) {
    if let Some(ai) = w[obj].m_ai {
        let mut him = w.be(obj);
        let ai = him.mine(ai);
        AIInterface::aiDoCommand(&mut him, ai, &parms)
    }
}
/// The same when he leaves his usual pace aside for it, or goes back to it
fn orderAt(w: &mut Now, obj: Obj, pace: LocomotorSetType, parms: AICommandParms) {
    if let Some(ai) = w[obj].m_ai {
        let mut him = w.be(obj);
        let ai = him.mine(ai);
        AIInterface::chooseLocomotorSet(&mut him, ai, pace);
        AIInterface::aiDoCommand(&mut him, ai, &parms)
    }
}
fn orderNormal(w: &mut Now, obj: Obj, parms: AICommandParms) {
    orderAt(w, obj, LocomotorSetType::LOCOMOTORSET_NORMAL, parms)
}
/// A new errand: what he had before him is forgotten.
fn orderAnew(w: &mut Now, obj: Obj, parms: AICommandParms) {
    if let Some(ai) = w[obj].m_ai {
        w[ai].m_waypointCount = 0;
        w[ai].m_waypointIndex = 0;
        w[ai].m_executingWaypointQueue = false;
        orderNormal(w, obj, parms)
    }
}
/// Team::getTeamAsAIGroup: who can be given orders, and buildings
pub(crate) fn groupOf(w: &W, team: Idx<Team>) -> Vec<Obj> {
    let others = KindOfMaskType::of([KindOfType::KINDOF_STRUCTURE, KindOfType::KINDOF_ALWAYS_SELECTABLE]);
    Team::members(w, team).filter(|obj| w[*obj].m_ai.is_some() || Object::isAnyKindOf(w, *obj, others)).collect()
}
fn all(w: &W, team: Idx<Team>) -> Vec<Obj> {
    Team::members(w, team).collect()
}
fn orderTeam(w: &mut Now, team: &Parameter, parms: impl Fn(&W, Obj) -> Option<AICommandParms>) {
    let Some(team) = teamOf(w, team) else { return };
    for obj in all(w, team) {
        if let Some(parms) = parms(w, obj) {
            order(w, obj, parms)
        }
    }
}
fn waypointNamed(w: &W, name: &[u8]) -> Option<(WaypointID, Coord3D)> {
    let ways = &w.the::<TerrainLogic>().m_waypoints;
    ways.getWaypointByName(name).map(|way| (WaypointID(ways.0[way].m_id), ways.0[way].m_location))
}
fn placeOf(w: &W, p: &Parameter) -> Option<Coord3D> {
    waypointNamed(w, p.getString()).map(|(_, pos)| pos)
}
fn wayFrom(w: &W, pos: &Coord3D, path: &[u8]) -> Option<WaypointID> {
    let ways = &w.the::<TerrainLogic>().m_waypoints;
    ways.getClosestWaypointOnPath(pos, path).map(|way| WaypointID(ways.0[way].m_id))
}
fn follow(cmd: AICommandType, way: WaypointID) -> AICommandParms {
    AICommandParms { m_waypoint: way, ..command(cmd) }
}
/// The middle of all who are in the team: nobody for an empty one
fn middleOf(w: &W, team: Idx<Team>) -> Option<Coord3D> {
    let (mut pos, mut count) = (Coord3D::default(), 0);
    for obj in Team::members(w, team) {
        let its = w[obj].getPosition();
        (pos.x, pos.y, pos.z) = (pos.x + its.x, pos.y + its.y, pos.z + its.z);
        count += 1
    }
    let count = (count != 0).then_some(count as Real)?;
    Some(Coord3D { x: pos.x / count, y: pos.y / count, z: pos.z / count })
}
/// AIGroup::getCenter: of those who can move, or else of all, without who is held
fn centerOf(w: &W, group: &[Obj]) -> Option<Coord3D> {
    let isFree = |obj: &&Obj| !w[**obj].isDisabledByType(DisabledType::DISABLED_HELD);
    let sum = |all: &mut dyn Iterator<Item = &Obj>| {
        all.fold((Coord3D::default(), 0), |(mut pos, count), obj| {
            let its = w[*obj].getPosition();
            (pos.x, pos.y, pos.z) = (pos.x + its.x, pos.y + its.y, pos.z + its.z);
            (pos, count + 1)
        })
    };
    let (mut pos, mut count) = sum(&mut group.iter().filter(isFree).filter(|obj| w[**obj].m_ai.is_some()));
    if count == 0 {
        (pos, count) = sum(&mut group.iter().filter(isFree))
    }
    let count = (count != 0).then_some(count as Real)?;
    Some(Coord3D { x: pos.x / count, y: pos.y / count, z: pos.z / count })
}

// ---- Counters, flags, timers: ScriptEngine.cpp has these ----

pub(crate) fn setCounter(w: &mut Now, p: &[Parameter]) {
    w.the_mut::<ScriptEngine>().counter(&p[0]).value = p[1].getInt()
}
pub(crate) fn addCounter(w: &mut Now, p: &[Parameter]) {
    let counter = w.the_mut::<ScriptEngine>().counter(&p[1]);
    counter.value = counter.value.wrapping_add(p[0].getInt())
}
pub(crate) fn subCounter(w: &mut Now, p: &[Parameter]) {
    let counter = w.the_mut::<ScriptEngine>().counter(&p[1]);
    counter.value = counter.value.wrapping_sub(p[0].getInt())
}
/// By this flag the scripts of a side say that it is time to attack: by the clock. Among more than eight it is a matter of its armies.
const LAUNCH_ATTACK: &[u8] = b"_LAUNCH_ATTACK";
pub(crate) fn setFlag(w: &mut Now, p: &[Parameter]) {
    if p[1].getBool()
        && w.the_mut::<ScriptEngine>().flag(&p[0]).name.strip_prefix(LAUNCH_ATTACK).is_some_and(|number| number.iter().all(u8::is_ascii_digit))
        && isManyPlayers(w)
        && let Some(player) = engine(w).m_currentPlayer
        && !computer::mayLaunch(w, player)
    {
        return;
    }
    w.the_mut::<ScriptEngine>().flag(&p[0]).value = p[1].getBool()
}
pub(crate) fn pauseTimer(w: &mut Now, p: &[Parameter]) {
    w.the_mut::<ScriptEngine>().counter(&p[0]).isCountdownTimer = false
}
pub(crate) fn restartTimer(w: &mut Now, p: &[Parameter]) {
    let counter = w.the_mut::<ScriptEngine>().counter(&p[0]);
    counter.isCountdownTimer |= counter.value > 0
}
fn startTimer(w: &mut Now, timer: &Parameter, value: i32) {
    let counter = w.the_mut::<ScriptEngine>().counter(timer);
    (counter.value, counter.isCountdownTimer) = (value, true)
}
/// A timer counts turns of the engine: thirty a second.
fn turnsOf(seconds: Real) -> i32 {
    math::basetype::REAL_TO_INT_CEIL(seconds * 1000.0 * (30.0 / 1000.0))
}
pub(crate) fn setTimer(w: &mut Now, p: &[Parameter]) {
    startTimer(w, &p[0], p[1].getInt())
}
pub(crate) fn setRandomTimer(w: &mut Now, p: &[Parameter]) {
    let value = w.int(p[1].getInt(), p[2].getInt());
    startTimer(w, &p[0], value)
}
pub(crate) fn setMillisecondTimer(w: &mut Now, p: &[Parameter]) {
    startTimer(w, &p[0], turnsOf(p[1].getReal()))
}
pub(crate) fn setRandomMsecTimer(w: &mut Now, p: &[Parameter]) {
    // The integer generator, also here: the fractions of both seconds are cut off.
    let seconds = w.int(toInt(p[1].getReal()), toInt(p[2].getReal()));
    startTimer(w, &p[0], turnsOf(seconds as Real))
}
fn adjustTimer(w: &mut Now, timer: &Parameter, seconds: Real) {
    let counter = w.the_mut::<ScriptEngine>().counter(timer);
    counter.value = counter.value.wrapping_add(turnsOf(seconds))
}
pub(crate) fn addToMsecTimer(w: &mut Now, p: &[Parameter]) {
    adjustTimer(w, &p[1], p[0].getReal())
}
pub(crate) fn subFromMsecTimer(w: &mut Now, p: &[Parameter]) {
    adjustTimer(w, &p[1], -p[0].getReal())
}
fn activate(w: &mut Now, name: &AsciiString, active: bool) {
    let it = w.the_mut::<ScriptEngine>();
    if let Some(group) = it.m_scripts.findGroup(name) {
        it.m_isGroupActive[group as usize] = active
    }
    if let Some(script) = it.m_scripts.findScript(name) {
        it.m_isActive[script as usize] = active
    }
}
pub(crate) fn enableScript(w: &mut Now, p: &[Parameter]) {
    activate(w, p[0].getString(), true)
}
pub(crate) fn disableScript(w: &mut Now, p: &[Parameter]) {
    activate(w, p[0].getString(), false)
}
pub(crate) fn callSubroutine(w: &mut Now, p: &[Parameter]) {
    ScriptEngine::callSubroutine(w, p[0].getString())
}
pub(crate) fn setSway(w: &mut Now, p: &[Parameter]) {
    let it = &mut w.the_mut::<ScriptEngine>().m_breezeInfo;
    it.m_breezeVersion = it.m_breezeVersion.wrapping_add(1);
    it.m_direction = p[0].getReal();
    it.m_directionVec = [math::trig::Sin(it.m_direction), math::trig::Cos(it.m_direction)];
    it.m_intensity = p[1].getReal();
    it.m_lean = p[2].getReal();
    it.m_breezePeriod = (p[3].getInt() as i16).max(1);
    it.m_randomness = p[4].getReal()
}
fn setFade(w: &mut Now, p: &[Parameter], fade: ScriptEngine_TFade) {
    let it = w.the_mut::<ScriptEngine>();
    it.m_fade = fade;
    it.m_curFadeFrame = 0;
    (it.m_minFade, it.m_maxFade) = (p[0].getReal(), p[1].getReal());
    (it.m_fadeFramesIncrease, it.m_fadeFramesHold, it.m_fadeFramesDecrease) = (p[2].getInt(), p[3].getInt(), p[4].getInt());
    it.m_curFadeValue = it.m_minFade;
    if it.m_fadeFramesIncrease == 0 {
        it.updateFades()
    }
}
pub(crate) fn setFadeAdd(w: &mut Now, p: &[Parameter]) {
    setFade(w, p, ScriptEngine_TFade::FADE_ADD)
}
pub(crate) fn setFadeSubtract(w: &mut Now, p: &[Parameter]) {
    setFade(w, p, ScriptEngine_TFade::FADE_SUBTRACT)
}
pub(crate) fn setFadeSaturate(w: &mut Now, p: &[Parameter]) {
    setFade(w, p, ScriptEngine_TFade::FADE_SATURATE)
}
pub(crate) fn setFadeMultiply(w: &mut Now, p: &[Parameter]) {
    setFade(w, p, ScriptEngine_TFade::FADE_MULTIPLY)
}
pub(crate) fn noOp(_: &mut Now, _: &[Parameter]) {}
pub(crate) fn doFreezeTime(w: &mut Now, _: &[Parameter]) {
    w.the_mut::<ScriptEngine>().m_freezeByScript = true
}
pub(crate) fn doUnfreezeTime(w: &mut Now, _: &[Parameter]) {
    w.the_mut::<ScriptEngine>().m_freezeByScript = false
}
pub(crate) fn setCurrentTrackName(w: &mut Now, p: &[Parameter]) {
    w.the_mut::<ScriptEngine>().m_currentTrackName = p[0].getString().clone()
}

// ---- Lists of kinds of things, and whom one likes to shoot at ----

pub(crate) fn addObjectType(w: &mut Now, p: &[Parameter]) {
    w.the_mut::<ScriptEngine>().m_listsChanged += 1;
    let (list, name) = (p[0].getString(), p[1].getString());
    let lists = &mut w.the_mut::<ScriptEngine>().m_allObjectTypeLists;
    let at = lists.iter().position(|it| it.m_listName == *list).unwrap_or_else(|| {
        lists.push(ObjectTypes { m_listName: list.clone(), ..Default::default() });
        lists.len() - 1
    });
    if !lists[at].isInSet(name) {
        lists[at].m_objectTypes.push(name.clone())
    }
}
pub(crate) fn removeObjectType(w: &mut Now, p: &[Parameter]) {
    w.the_mut::<ScriptEngine>().m_listsChanged += 1;
    let (list, name) = (p[0].getString(), p[1].getString());
    let lists = &mut w.the_mut::<ScriptEngine>().m_allObjectTypeLists;
    if let Some(at) = lists.iter().position(|it| it.m_listName == *list) {
        lists[at].m_objectTypes.retain(|it| it != name);
        // Remove it. Its dead Jim.
        if lists[at].m_objectTypes.is_empty() {
            lists.remove(at);
        }
    }
}
/// Sets an Attack Priority Set value for a thing, or for all of a list
pub(crate) fn setPriorityThing(w: &mut Now, p: &[Parameter]) {
    // The first that there is not ends it.
    let things: Vec<ThingTemplateRef> = typesNamed(w, p[1].getString()).iter().map_while(|name| findTemplate(w, name)).collect();
    if !things.is_empty() {
        setPriorities(w, p[0].getString(), &things, p[2].getInt())
    }
}
/// Sixty-four computers have hundreds of such lists, so each is looked for once.
fn setPriorities(w: &mut Now, list: &AsciiString, things: &[ThingTemplateRef], priority: i32) {
    let all = &rules(w).TheThingFactory;
    let things = things.iter().map(|thing| (all.getFinalOverride(*thing).index() as u32, priority));
    w.the_mut::<ScriptEngine>().findAttackInfo(list).m_priorityMap.extend(things)
}
pub(crate) fn setPriorityKind(w: &mut Now, p: &[Parameter]) {
    setPriorities(w, p[0].getString(), rules(w).thingsOfKind(KindOfType(p[1].getInt())), p[2].getInt())
}
pub(crate) fn setPriorityDefault(w: &mut Now, p: &[Parameter]) {
    w.the_mut::<ScriptEngine>().findAttackInfo(p[0].getString()).m_defaultPriority = p[1].getInt()
}
fn setAttackInfo(w: &mut Now, obj: Obj, info: AttackPriorityInfoRef) {
    if let Some(ai) = w[obj].m_ai {
        w[ai].m_attackInfo = info
    }
}
pub(crate) fn updateNamedAttackPrioritySet(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        let info = engine(w).getAttackInfo(p[1].getString());
        setAttackInfo(w, unit, info)
    }
}
pub(crate) fn updateTeamAttackPrioritySet(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    let info = engine(w).getAttackInfo(p[1].getString());
    if info.index() != 0 {
        Team::setAttackPriorityName(w, team, p[1].getString())
    }
    for obj in all(w, team) {
        setAttackInfo(w, obj, info)
    }
}

// ---- What teams do ----

pub(crate) fn doDamageTeamMembers(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        Team::damageTeamMembers(w, team, p[1].getReal())
    }
}
pub(crate) fn doSetTeamState(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        Team::setState(w, team, p[1].getString())
    }
}
pub(crate) fn doMoveToWaypoint(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(pos)) = (teamOf(w, &p[0]), placeOf(w, &p[1])) {
        let group = groupOf(w, team);
        AIGroup_groupMoveToPosition(w, &group, &pos, false, SCRIPT)
    }
}
fn followPath(w: &mut Now, p: &[Parameter], asTeam: AICommandType, each: AICommandType) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    let Some(way) = middleOf(w, team).and_then(|pos| wayFrom(w, &pos, p[1].getString())) else { return };
    let (cmd, group) = (if p[2].getBool() { asTeam } else { each }, groupOf(w, team));
    ai::teamDo(w, &group, &follow(cmd, way))
}
pub(crate) fn doTeamFollowWaypoints(w: &mut Now, p: &[Parameter]) {
    followPath(w, p, AICommandType::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM, AICommandType::AICMD_FOLLOW_WAYPOINT_PATH)
}
pub(crate) fn doTeamFollowWaypointsExact(w: &mut Now, p: &[Parameter]) {
    followPath(w, p, AICommandType::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT, AICommandType::AICMD_FOLLOW_WAYPOINT_PATH_EXACT)
}
/// The way that the map has for a skirmish to the base of the enemy: where it begins for this team
fn approachPath(w: &mut Now, team: Idx<Team>, label: &AsciiString) -> Option<WaypointID> {
    let pos = middleOf(w, team)?;
    let enemy = ScriptEngine::getSkirmishEnemyPlayer(w)?;
    let path = [&label[..], (w[enemy].m_mpStartIndex + 1).to_string().as_bytes()].concat();
    wayFrom(w, &pos, &path)
}
pub(crate) fn doTeamFollowSkirmishApproachPath(w: &mut Now, p: &[Parameter]) {
    if waitsForArmy(w, &p[0]) {
        return;
    }
    let Some(team) = teamOf(w, &p[0]) else { return };
    let Some(way) = approachPath(w, team, p[1].getString()) else { return };
    if let (Some(player), Some(first)) = (engine(w).m_currentPlayer, all(w, team).first()) {
        let ways = behind(w, way);
        Player::checkBridges(w, player, *first, &ways);
    }
    let cmd = if p[2].getBool() { AICommandType::AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM } else { AICommandType::AICMD_FOLLOW_WAYPOINT_PATH };
    let group = groupOf(w, team);
    ai::teamDo(w, &group, &follow(cmd, way))
}
/// This team is at home, and its player has armies that go together: see war.rs.
fn waitsForArmy(w: &Now, team: &Parameter) -> bool {
    let (team, player) = (teamOf(w, team), engine(w).m_currentPlayer);
    team.zip(player).is_some_and(|(team, player)| computer::waitsForArmy(w, player, team))
}
/// This waypoint and all behind it in the map's list. A fault of the original, which means the way: it goes by getNext and not by the links.
fn behind(w: &W, way: WaypointID) -> Vec<Coord3D> {
    let ways = &w.the::<TerrainLogic>().m_waypoints;
    ways.0.iter().skip_while(|it| it.m_id != way.0).map(|it| it.m_location).collect()
}
pub(crate) fn doTeamMoveToSkirmishApproachPath(w: &mut Now, p: &[Parameter]) {
    if waitsForArmy(w, &p[0]) {
        return;
    }
    let Some(team) = teamOf(w, &p[0]) else { return };
    let Some(way) = approachPath(w, team, p[1].getString()) else { return };
    let ways = &w.the::<TerrainLogic>().m_waypoints;
    let pos = ways.0[ways.getWaypointByID(way.0).unwrap()].m_location;
    let group = groupOf(w, team);
    AIGroup_groupMoveToPosition(w, &group, &pos, false, SCRIPT)
}
pub(crate) fn doAttack(w: &mut Now, p: &[Parameter]) {
    let (Some(team), Some(victim)) = (teamOf(w, &p[0]), teamOf(w, &p[1])) else { return };
    let parms = || AICommandParms { m_team: Some(victim), m_intValue: NO_MAX_SHOTS_LIMIT, ..command(AICommandType::AICMD_ATTACK_TEAM) };
    groupOf(w, team).into_iter().for_each(|obj| order(w, obj, parms()))
}
fn inArea(cmd: AICommandType, area: PolygonTriggerRef) -> AICommandParms {
    AICommandParms { m_polygon: area, m_intValue: GuardMode::GUARDMODE_NORMAL.0, ..command(cmd) }
}
pub(crate) fn doTeamAttackArea(w: &mut Now, p: &[Parameter]) {
    if waitsForArmy(w, &p[0]) {
        return;
    }
    if let Some(area) = areaOf(w, &p[1]) {
        orderTeam(w, &p[0], |_, _| Some(inArea(AICommandType::AICMD_ATTACK_AREA, area)))
    }
}
pub(crate) fn doTeamGuardArea(w: &mut Now, p: &[Parameter]) {
    if let Some(area) = areaOf(w, &p[1]) {
        orderTeam(w, &p[0], |_, _| Some(inArea(AICommandType::AICMD_GUARD_AREA, area)))
    }
}
pub(crate) fn doTeamAttackNamed(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(victim)) = (teamOf(w, &p[0]), unitOf(w, &p[1])) {
        let group = groupOf(w, team);
        AIGroup_groupAttackObject(w, &group, victim, NO_MAX_SHOTS_LIMIT, SCRIPT)
    }
}
pub(crate) fn doTeamEnterNamed(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(transport)) = (teamOf(w, &p[0]), unitOf(w, &p[1])) {
        let group = groupOf(w, team);
        AIGroup_groupEnter(w, &group, transport, SCRIPT)
    }
}
pub(crate) fn doTeamExitAll(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        let group = groupOf(w, team);
        AIGroup_groupEvacuate(w, &group, SCRIPT)
    }
}
pub(crate) fn doTeamHunt(w: &mut Now, p: &[Parameter]) {
    if waitsForArmy(w, &p[0]) {
        return;
    }
    orderTeam(w, &p[0], |_, _| Some(command(AICommandType::AICMD_HUNT)))
}
pub(crate) fn doTeamHuntWithCommandButton(w: &mut Now, p: &[Parameter]) {
    use GUICommandType as T;
    let (Some(team), Some(button)) = (teamOf(w, &p[0]), findCommandButton(w, p[1].getString())) else { return };
    let can = match button.m_command {
        // OK, we can hunt with a power that targets an object.
        T::GUI_COMMAND_SPECIAL_POWER => button.m_specialPower.is_some() && button.m_options & NEED_OBJECT_TARGET != 0,
        T::GUI_COMMAND_SWITCH_WEAPON | T::GUI_COMMAND_FIRE_WEAPON => true,
        //Various enter type hunts.
        T::GUICOMMANDMODE_HIJACK_VEHICLE | T::GUICOMMANDMODE_CONVERT_TO_CARBOMB | T::GUICOMMANDMODE_SABOTAGE_BUILDING => !RTS::GENERALS(),
        _ => false,
    };
    if can {
        all(w, team).into_iter().for_each(|obj| huntWithCommandButton(w, obj, button))
    }
}
/// Have all the members of the team guard at their current pos.
pub(crate) fn doTeamGuard(w: &mut Now, p: &[Parameter]) {
    orderTeam(w, &p[0], |w, obj| Some(guard(*w[obj].getPosition())))
}
pub(crate) fn doTeamGuardPosition(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(pos)) = (teamOf(w, &p[0]), placeOf(w, &p[1])) {
        let group = groupOf(w, team);
        AIGroup_groupGuardPosition(w, &group, &pos, GuardMode::GUARDMODE_NORMAL, SCRIPT)
    }
}
pub(crate) fn doTeamGuardObject(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(unit)) = (teamOf(w, &p[0]), unitOf(w, &p[1])) {
        let group = groupOf(w, team);
        AIGroup_groupGuardObject(w, &group, unit, GuardMode::GUARDMODE_NORMAL, SCRIPT)
    }
}
pub(crate) fn doTeamGuardInTunnelNetwork(w: &mut Now, p: &[Parameter]) {
    orderTeam(w, &p[0], |_, _| Some(AICommandParms { m_intValue: GuardMode::GUARDMODE_NORMAL.0, ..command(AICommandType::AICMD_GUARD_TUNNEL_NETWORK) }))
}
pub(crate) fn doGuardSupplyCenter(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        let player = Team::getControllingPlayer(w, team);
        Player::guardSupplyCenter(w, player, team, p[1].getInt())
    }
}
fn wander(w: &mut Now, p: &[Parameter], pace: LocomotorSetType, cmd: AICommandType) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    for obj in all(w, team) {
        if w[obj].m_ai.is_some() {
            let Some(way) = wayFrom(w, w[obj].getPosition(), p[1].getString()) else { return };
            orderAt(w, obj, pace, follow(cmd, way))
        }
    }
}
pub(crate) fn doTeamWander(w: &mut Now, p: &[Parameter]) {
    wander(w, p, LocomotorSetType::LOCOMOTORSET_WANDER, AICommandType::AICMD_WANDER)
}
pub(crate) fn doTeamPanic(w: &mut Now, p: &[Parameter]) {
    wander(w, p, LocomotorSetType::LOCOMOTORSET_PANIC, AICommandType::AICMD_PANIC)
}
pub(crate) fn doTeamWanderInPlace(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    all(w, team).into_iter().for_each(|obj| orderAt(w, obj, LocomotorSetType::LOCOMOTORSET_WANDER, command(AICommandType::AICMD_WANDER_IN_PLACE)))
}
pub(crate) fn doTeamDelete(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        Team::deleteTeam(w, team, false)
    }
}
pub(crate) fn doTeamDeleteLiving(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        Team::deleteTeam(w, team, true)
    }
}
pub(crate) fn doTeamKill(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        Team::killTeam(w, team)
    }
}
pub(crate) fn doTeamIncreasePriority(w: &mut Now, p: &[Parameter]) {
    if let Some(proto) = teamOf(w, &p[0]).map(|team| w[team].m_proto) {
        TeamPrototype::increaseAIPriorityForSuccess(w, proto)
    }
}
pub(crate) fn doTeamDecreasePriority(w: &mut Now, p: &[Parameter]) {
    if let Some(proto) = teamOf(w, &p[0]).map(|team| w[team].m_proto) {
        TeamPrototype::decreaseAIPriorityForFailure(w, proto)
    }
}
pub(crate) fn updateTeamSetAttitude(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    all(w, team).into_iter().for_each(|obj| setAttitude(w, obj, p[1].getInt()))
}
fn setAttitude(w: &mut Now, obj: Obj, attitude: i32) {
    if let Some(ai) = w[obj].m_ai {
        w[ai].m_attitude = AttitudeType(attitude)
    }
}
pub(crate) fn doTeamSetRepulsor(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    all(w, team).into_iter().for_each(|obj| Object::setRepulsor(w, obj, p[1].getBool()))
}
pub(crate) fn doTeamAvailableForRecruitment(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        Team::setRecruitable(w, team, p[1].getBool())
    }
}
pub(crate) fn doMergeTeamIntoTeam(w: &mut Now, p: &[Parameter]) {
    mergeTeams(w, p[0].getString(), p[1].getString())
}
fn mergeTeams(w: &mut Now, from: &AsciiString, into: &AsciiString) {
    let source = ScriptEngine::getTeamNamed(w, from);
    let dest = ScriptEngine::getTeamNamed(w, into).or_else(|| TeamFactory::findTeam(w, into));
    let (Some(source), Some(dest)) = (source, dest) else { return };
    for obj in all(w, source) {
        changeTeam(w, obj, dest)
    }
    Team::deleteTeam(w, source, false);
    Team::setActive(w, dest) // in case we just created him.
}
/// With the upgrades that belong to the new player
fn changeTeam(w: &mut Now, obj: Obj, team: Idx<Team>) {
    Object_setTeam(w, obj, Some(team));
    Object::updateUpgradeModules(w, obj)
}
pub(crate) fn doTeamStop(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        let group = groupOf(w, team);
        AIGroup_groupIdle(w, &group, SCRIPT)
    }
}
pub(crate) fn doTeamStopAndDisband(w: &mut Now, p: &[Parameter]) {
    doTeamStop(w, p);
    let Some(team) = teamOf(w, &p[0]) else { return };
    for obj in all(w, team) {
        if let Some(ai) = w[obj].m_ai {
            w[ai].m_isRecruitable = true
        }
    }
    let player = Team::getControllingPlayer(w, team);
    if let Some(own) = w[player].m_defaultTeam {
        let name = Team::getName(w, own).clone();
        mergeTeams(w, p[0].getString(), &name)
    }
}
pub(crate) fn doTransferTeamToPlayer(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(player)) = (teamOf(w, &p[0]), playerOf(w, &p[1])) {
        Team::setControllingPlayer(w, team, player);
        all(w, team).into_iter().for_each(|obj| Object::updateUpgradeModules(w, obj))
    }
}
pub(crate) fn doTeamSetOverrideRelationToTeam(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(other)) = (teamOf(w, &p[0]), teamOf(w, &p[1])) {
        let id = w[other].m_id;
        Team::setOverrideTeamRelationship(w, team, id, Relationship(p[2].getInt()))
    }
}
pub(crate) fn doTeamRemoveOverrideRelationToTeam(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(other)) = (teamOf(w, &p[0]), teamOf(w, &p[1])) {
        let id = w[other].m_id;
        Team::removeOverrideTeamRelationship(w, team, Some(id));
    }
}
pub(crate) fn doTeamSetOverrideRelationToPlayer(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(player)) = (teamOf(w, &p[0]), playerOf(w, &p[1])) {
        let index = w[player].m_playerIndex;
        Team::setOverridePlayerRelationship(w, team, index, Relationship(p[2].getInt()))
    }
}
pub(crate) fn doTeamRemoveOverrideRelationToPlayer(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(player)) = (teamOf(w, &p[0]), playerOf(w, &p[1])) {
        let index = w[player].m_playerIndex;
        Team::removeOverridePlayerRelationship(w, team, Some(index));
    }
}
pub(crate) fn doTeamRemoveAllOverrideRelations(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        Team::removeOverrideTeamRelationship(w, team, None);
        // A fault of the original: 0 is the first player and not the invalid index, -1. So only the relationship to him goes.
        Team::removeOverridePlayerRelationship(w, team, Some(0));
    }
}
pub(crate) fn doPlayerSetOverrideRelationToTeam(w: &mut Now, p: &[Parameter]) {
    if let (Some(player), Some(team)) = (playerOf(w, &p[0]), teamOf(w, &p[1])) {
        Player::setTeamRelationship(w, player, team, Relationship(p[2].getInt()))
    }
}
pub(crate) fn doPlayerRemoveOverrideRelationToTeam(w: &mut Now, p: &[Parameter]) {
    if let (Some(player), Some(team)) = (playerOf(w, &p[0]), teamOf(w, &p[1])) {
        Player::removeTeamRelationship(w, player, Some(team));
    }
}
pub(crate) fn doSetStoppingDistance(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    for obj in all(w, team) {
        // The first one without a locomotor ends it for those behind him too.
        if !setStoppingDistance(w, obj, p[1].getReal()) {
            return;
        }
    }
}
fn setStoppingDistance(w: &mut Now, obj: Obj, distance: Real) -> bool {
    let Some(ai) = w[obj].m_ai else { return false };
    let (Some(set), Some(at)) = (w[ai].m_locomotorSet, w[ai].m_curLocomotor) else { return false };
    if distance >= 0.5 {
        w[set].m_locomotors[at as usize].m_closeEnoughDist = distance
    }
    true
}
/// Object::setScriptStatus: who is switched off or has no power by a script is disabled, and sees another stretch of ground.
pub fn setScriptStatus(w: &mut Now, obj: Obj, bit: ObjectScriptStatusBit, set: bool) {
    let old = w[obj].m_scriptStatus;
    let bits = bit.0 as u8;
    w[obj].m_scriptStatus = if set { old | bits } else { old & !bits };
    if w[obj].m_scriptStatus == old {
        return;
    }
    let kind = match bit {
        ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_DISABLED => DisabledType::DISABLED_SCRIPT_DISABLED,
        ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_UNPOWERED => DisabledType::DISABLED_SCRIPT_UNDERPOWERED,
        _ => return,
    };
    if set {
        Object_setDisabledUntil(w, obj, kind, object::FOREVER)
    } else {
        Object_clearDisabled(w, obj, kind);
    }
    PartitionManager_makeDirty(w, obj)
}
fn setPanelFlag(w: &mut Now, obj: Obj, flag: &AsciiString, enable: bool) {
    use ObjectScriptStatusBit as B;
    match TheObjectFlagsNames.iter().position(|name| *flag == **name) {
        Some(0) => setScriptStatus(w, obj, B::OBJECT_STATUS_SCRIPT_DISABLED, !enable),
        Some(1) => setScriptStatus(w, obj, B::OBJECT_STATUS_SCRIPT_UNPOWERED, !enable),
        Some(2) => small::BridgeBehavior::setIndestructible(w, obj, enable),
        Some(3) => setScriptStatus(w, obj, B::OBJECT_STATUS_SCRIPT_UNSELLABLE, enable),
        Some(4) => {
            if Object::isSelectable(w, obj) != enable {
                w[obj].m_isSelectable = enable
            }
        }
        Some(5) => {
            if let Some(ai) = w[obj].m_ai {
                w[ai].m_isRecruitable = enable
            }
        }
        Some(6) => setScriptStatus(w, obj, B::OBJECT_STATUS_SCRIPT_TARGETABLE, enable),
        _ => {}
    }
}
pub(crate) fn doAffectObjectPanelFlagsUnit(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        setPanelFlag(w, unit, p[1].getString(), p[2].getBool())
    }
}
pub(crate) fn doAffectObjectPanelFlagsTeam(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    all(w, team).into_iter().for_each(|obj| setPanelFlag(w, obj, p[1].getString(), p[2].getBool()))
}
pub(crate) fn doTeamFaceNamed(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(it)) = (teamOf(w, &p[0]), unitOf(w, &p[1])) {
        all(w, team).into_iter().for_each(|obj| orderAnew(w, obj, to(AICommandType::AICMD_FACE_OBJECT, it)))
    }
}
pub(crate) fn doTeamFaceWaypoint(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(pos)) = (teamOf(w, &p[0]), placeOf(w, &p[1])) {
        all(w, team).into_iter().for_each(|obj| orderAnew(w, obj, at(AICommandType::AICMD_FACE_POSITION, pos)))
    }
}
pub(crate) fn doTeamEnableStealth(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    all(w, team).into_iter().for_each(|obj| enableStealth(w, obj, p[1].getBool()))
}
fn enableStealth(w: &mut Now, obj: Obj, enabled: bool) {
    let bit = ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_UNSTEALTHED.0 as u8;
    if enabled { w[obj].m_scriptStatus &= !bit } else { w[obj].m_scriptStatus |= bit }
}
/// Its driver is dead: nobody's, until somebody else gets in.
fn setUnmanned(w: &mut Now, obj: Obj) {
    Object_setDisabledUntil(w, obj, DisabledType::DISABLED_UNMANNED, object::FOREVER);
    GameLogic_deselectObject(w, obj);
    let neutral = w[w.the::<PlayerList>().getNthPlayer(0)].m_defaultTeam;
    Object_setTeam(w, obj, neutral)
}
pub(crate) fn doTeamSetUnmanned(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    all(w, team).into_iter().for_each(|obj| setUnmanned(w, obj))
}
fn setBoobytrapped(w: &mut Now, thing: &Parameter, obj: Obj) {
    if let Some(thing) = findTemplate(w, thing.getString()) {
        let team = w[obj].m_team;
        let trap = TheThingFactory_newObject(w, thing, team);
        if let Some(update) = Object::findModule::<powers::StickyBombUpdate>(w, trap) {
            // The charge gets positioned randomly on the outside of the perimeter of the victim.
            let shape = w[obj].m_geometryInfo.clone();
            let at = randomOffsetOnPerimeter(&mut w.be(obj), &shape);
            let v = w[obj].m_transform * Vector3 { X: at.x, Y: at.y, Z: at.z };
            powers::StickyBombUpdate::initStickyBomb(w, update, Some(obj), None, Some(&Coord3D { x: v.X, y: v.Y, z: v.Z }))
        }
    }
}
/// GeometryInfo::makeRandomOffsetOnPerimeter: of whatever is round its middle
fn randomOffsetOnPerimeter(w: &mut W, shape: &GeometryInfo) -> Coord3D {
    if shape.m_type != GeometryType::GEOMETRY_BOX {
        return Coord3D::default();
    }
    let (major, minor) = (shape.m_majorRadius, shape.m_minorRadius);
    if w.real(0.0, 1.0) < 0.5 {
        let x = w.real(-major, major);
        Coord3D { x, y: if w.real(0.0, 1.0) < 0.5 { -minor } else { minor }, z: 0.0 }
    } else {
        let y = w.real(-minor, minor);
        Coord3D { x: if w.real(0.0, 1.0) < 0.5 { -major } else { major }, y, z: 0.0 }
    }
}
pub(crate) fn doTeamSetBoobytrapped(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[1]) else { return };
    all(w, team).into_iter().for_each(|obj| setBoobytrapped(w, &p[0], obj))
}

// ---- Transports and houses ----

/// PartitionSolver: the largest first, each into the largest that has room for it. Who finds none is left out.
fn solve(mut units: Vec<(Obj, u32)>, mut spaces: Vec<(Obj, u32)>) -> Vec<(Obj, Obj)> {
    units.sort_by_key(|it| std::cmp::Reverse(it.1));
    spaces.sort_by_key(|it| std::cmp::Reverse(it.1));
    let mut solution = Vec::new();
    for (unit, size) in units {
        if let Some(space) = spaces.iter_mut().find(|space| size <= space.1) {
            space.1 -= size;
            solution.push((unit, space.0))
        }
    }
    solution
}
fn transportSlots(w: &W, obj: Obj) -> u32 {
    rules(w).TheThingFactory[w[obj].m_template].m_transportSlotCount as u32
}
/// Who goes into which transport of the team
fn loading(w: &W, team: Idx<Team>, without: Option<Obj>, isLots: bool) -> Vec<(Obj, Obj)> {
    let (mut units, mut transports) = (Vec::new(), Vec::new());
    for obj in Team::members(w, team).filter(|obj| Some(*obj) != without) {
        if Object::isKindOf(w, obj, KindOfType::KINDOF_TRANSPORT) {
            if let Some(contain) = w[obj].m_contain {
                transports.push((obj, ContainModuleInterface::getContainMax(w, contain) as u32))
            }
        } else {
            let slots = transportSlots(w, obj);
            units.push((obj, if slots == 0 && isLots { 0x7fffff } else { slots })) // 0 means lots.
        }
    }
    solve(units, transports)
}
pub(crate) fn doLoadAllTransports(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    for (unit, transport) in loading(w, team, None, false) {
        orderNormal(w, unit, to(AICommandType::AICMD_ENTER, transport))
    }
}
/// Nobody is in it, or his own people
fn isOpenTo(w: &W, building: Obj, player: Idx<Player>, hasToBeStructure: bool) -> bool {
    let Some(contain) = w[building].m_contain else { return false };
    let entered = w[contain].m_playerEnteredMask;
    let isEmpty = entered.isEmpty() && (!hasToBeStructure || Object::isKindOf(w, building, KindOfType::KINDOF_STRUCTURE));
    isEmpty || entered == Players::of(w[player].m_playerIndex)
}
pub(crate) fn doTeamGarrisonSpecificBuilding(w: &mut Now, p: &[Parameter]) {
    let (Some(team), Some(building)) = (teamOf(w, &p[0]), unitOf(w, &p[1])) else { return };
    if isOpenTo(w, building, Team::getControllingPlayer(w, team), true) {
        let group = groupOf(w, team);
        AIGroup_groupEnter(w, &group, building, SCRIPT)
    }
}
pub(crate) fn doUnitGarrisonSpecificBuilding(w: &mut Now, p: &[Parameter]) {
    let (Some(unit), Some(building)) = (unitOf(w, &p[0]), unitOf(w, &p[1])) else { return };
    if Object::getControllingPlayer(w, unit).is_some_and(|player| isOpenTo(w, building, player, true)) {
        orderNormal(w, unit, to(AICommandType::AICMD_ENTER, building))
    }
}
/// ActionManager::canPlayerGarrison: what this player's people could go into: his own, or what is nobody's and empty
fn canPlayerGarrison(w: &W, player: Idx<Player>, target: Obj) -> bool {
    let isStructure = !w[target].isEffectivelyDead() && Object::isKindOf(w, target, KindOfType::KINDOF_STRUCTURE);
    let Some(contain) = w[target].m_contain.filter(|contain| isStructure && ContainModuleInterface::isGarrisonable(w, *contain)) else { return false };
    Object::getControllingPlayer(w, target) == Some(player)
        || relationTo(w, player, target) == Relationship::NEUTRAL && ContainModuleInterface::getContainCount(w, contain) == 0
}
/// Is there one for him anywhere, among what is his or nobody's? Yes too where scripts have said what single teams think of each other.
fn hasHouse(w: &W, player: Idx<Player>, may: impl Fn(Obj) -> bool) -> bool {
    let list = w.the::<PlayerList>();
    let isOpen = |other: &Idx<Player>| *other == player || list.getRelationship(w[player].m_playerIndex, w[*other].m_playerIndex) == Relationship::NEUTRAL;
    list.m_hasTeamRelations || list.m_players.iter().copied().filter(isOpen).any(|other| Player::structures(w, other).any(&may))
}
/// Each house gets as many as it has room for, the nearest first.
pub(crate) fn doTeamGarrisonNearestBuilding(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    let player = Team::getControllingPlayer(w, team);
    let members = all(w, team);
    let Some(&leader) = members.first() else { return };
    // If the leader is a hacker, then look for an internet center instead of a normal building!
    let isHacker = Object::isKindOf(w, leader, KindOfType::KINDOF_MONEY_HACKER);
    let may = |w: &W, it: Obj| {
        let is = if isHacker { Object::isKindOf(w, it, KindOfType::KINDOF_FS_INTERNET_CENTER) } else { canPlayerGarrison(w, player, it) };
        is && isOffMap(w, it) == isOffMap(w, leader)
    };
    let canGo = |w: &W, obj: Obj| {
        w[obj].m_ai.is_some() && Object::isKindOf(w, obj, KindOfType::KINDOF_INFANTRY) && !Object::isKindOf(w, obj, KindOfType::KINDOF_NO_GARRISON)
    };
    // A team in the making is told so in each step as long as one of it stands idle, and when all houses are full that was to look at the whole map, to no end.
    if !members.iter().any(|it| canGo(w, *it)) || !isHacker && !hasHouse(w, player, |it| may(w, it)) {
        return;
    }
    let mut waiting = members.into_iter();
    for ring in Ring::all(w, REALLY_FAR) {
        for (house, _) in ring.nearToFar(w, ANYBODY, Around::Thing(leader), DistanceCalculationType::FROM_CENTER_3D, |it| may(w, it)) {
            let Some(contain) = w[house].m_contain else { continue };
            let mut room = ContainModuleInterface::getContainMax(w, contain) - ContainModuleInterface::getContainCount(w, contain) as i32;
            while room > 0 {
                let Some(obj) = waiting.next() else { return };
                if canGo(w, obj) {
                    order(w, obj, to(AICommandType::AICMD_ENTER, house));
                    room -= 1
                }
            }
        }
    }
}
pub(crate) fn doUnitGarrisonNearestBuilding(w: &mut Now, p: &[Parameter]) {
    let Some(unit) = unitOf(w, &p[0]) else { return };
    let Some(player) = Object::getControllingPlayer(w, unit) else { return };
    // If the unit is a hacker, then look for an internet center instead of a normal building!
    let isHacker = Object::isKindOf(w, unit, KindOfType::KINDOF_MONEY_HACKER);
    let may = |it: Obj| {
        let isCenter = Object::isKindOf(w, it, KindOfType::KINDOF_FS_INTERNET_CENTER);
        Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) && isCenter == isHacker && isOffMap(w, it) == isOffMap(w, unit) && isOpenTo(w, it, player, false)
    };
    if let Some((house, _)) = getClosestObject(w, Around::Thing(unit), REALLY_FAR, DistanceCalculationType::FROM_CENTER_3D, may) {
        orderNormal(w, unit, to(AICommandType::AICMD_ENTER, house))
    }
}
pub(crate) fn doTeamExitAllBuildings(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    all(w, team).into_iter().for_each(|obj| orderNormal(w, obj, command(AICommandType::AICMD_EXIT)))
}
pub(crate) fn doUnitExitBuilding(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        orderNormal(w, unit, command(AICommandType::AICMD_EXIT))
    }
}
pub(crate) fn doExitSpecificBuilding(w: &mut Now, p: &[Parameter]) {
    let Some(building) = unitOf(w, &p[0]).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_STRUCTURE)) else { return };
    if w[building].m_ai.is_some() {
        orderNormal(w, building, command(AICommandType::AICMD_EVACUATE))
    } else if let Some(contain) = w[building].m_contain {
        ContainModuleInterface::removeAllContained(w, contain, false)
    }
}
pub(crate) fn doNamedEnterNamed(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(transport)) = (unitOf(w, &p[0]), unitOf(w, &p[1])) {
        orderNormal(w, unit, to(AICommandType::AICMD_ENTER, transport))
    }
}
pub(crate) fn doNamedExitAll(w: &mut Now, p: &[Parameter]) {
    if let Some(transport) = unitOf(w, &p[0]) {
        orderNormal(w, transport, command(AICommandType::AICMD_EVACUATE))
    }
}
pub(crate) fn doDestroyAllContained(w: &mut Now, p: &[Parameter]) {
    let Some(contain) = unitOf(w, &p[0]).and_then(|unit| w[unit].m_contain) else { return };
    for rider in ContainModuleInterface::getContainedItemsList(w, contain) {
        Object_kill(w, rider)
    }
}

// ---- Somebody with a name ----

pub(crate) fn doNamedMoveToWaypoint(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(pos)) = (unitOf(w, &p[0]), placeOf(w, &p[1])) {
        orderAnew(w, unit, at(AICommandType::AICMD_MOVE_TO_POSITION, pos))
    }
}
pub(crate) fn doNamedFollowWaypoints(w: &mut Now, p: &[Parameter]) {
    followNamed(w, p, AICommandType::AICMD_FOLLOW_WAYPOINT_PATH)
}
pub(crate) fn doNamedFollowWaypointsExact(w: &mut Now, p: &[Parameter]) {
    followNamed(w, p, AICommandType::AICMD_FOLLOW_WAYPOINT_PATH_EXACT)
}
fn followNamed(w: &mut Now, p: &[Parameter], cmd: AICommandType) {
    let Some(unit) = unitOf(w, &p[0]) else { return };
    if let Some(way) = wayFrom(w, w[unit].getPosition(), p[1].getString()) {
        orderNormal(w, unit, follow(cmd, way))
    }
}
pub(crate) fn doNamedAttack(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(victim)) = (unitOf(w, &p[0]), unitOf(w, &p[1])) {
        orderNormal(w, unit, AICommandParms { m_intValue: NO_MAX_SHOTS_LIMIT, ..to(AICommandType::AICMD_FORCE_ATTACK_OBJECT, victim) })
    }
}
pub(crate) fn doNamedAttackArea(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(area)) = (unitOf(w, &p[0]), areaOf(w, &p[1])) {
        orderNormal(w, unit, inArea(AICommandType::AICMD_ATTACK_AREA, area))
    }
}
pub(crate) fn doNamedAttackTeam(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(team)) = (unitOf(w, &p[0]), teamOf(w, &p[1])) {
        orderNormal(w, unit, AICommandParms { m_team: Some(team), m_intValue: NO_MAX_SHOTS_LIMIT, ..command(AICommandType::AICMD_ATTACK_TEAM) })
    }
}
pub(crate) fn doNamedGuard(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        let pos = *w[unit].getPosition();
        orderNormal(w, unit, guard(pos))
    }
}
pub(crate) fn doNamedHunt(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        orderNormal(w, unit, command(AICommandType::AICMD_HUNT))
    }
}
pub(crate) fn doNamedStop(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        order(w, unit, command(AICommandType::AICMD_IDLE))
    }
}
pub(crate) fn doNamedFaceNamed(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(it)) = (unitOf(w, &p[0]), unitOf(w, &p[1])) {
        orderAnew(w, unit, to(AICommandType::AICMD_FACE_OBJECT, it))
    }
}
pub(crate) fn doNamedFaceWaypoint(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(pos)) = (unitOf(w, &p[0]), placeOf(w, &p[1])) {
        orderAnew(w, unit, at(AICommandType::AICMD_FACE_POSITION, pos))
    }
}
pub(crate) fn doNamedDelete(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        TheGameLogic_destroyObject(w, unit)
    }
}
pub(crate) fn doNamedKill(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        Object_kill(w, unit)
    }
}
pub(crate) fn doNamedDamage(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        let mut damage = DamageInfo::default();
        damage.in_.m_damageType = DamageType::DAMAGE_UNRESISTABLE;
        damage.in_.m_deathType = DeathType::DEATH_NORMAL;
        damage.in_.m_amount = p[1].getInt() as Real;
        Object_attemptDamage(w, unit, &mut damage)
    }
}
pub(crate) fn updateNamedSetAttitude(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        setAttitude(w, unit, p[1].getInt())
    }
}
pub(crate) fn doNamedSetRepulsor(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        Object::setRepulsor(w, unit, p[1].getBool())
    }
}
pub(crate) fn doNamedSetHeld(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        Object_setDisabledUntil(w, unit, DisabledType::DISABLED_HELD, if p[1].getBool() { object::FOREVER } else { 0 })
    }
}
pub(crate) fn doNamedSetStoppingDistance(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        setStoppingDistance(w, unit, p[1].getReal());
    }
}
pub(crate) fn doNamedEnableStealth(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        enableStealth(w, unit, p[1].getBool())
    }
}
pub(crate) fn doNamedSetUnmanned(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        setUnmanned(w, unit)
    }
}
pub(crate) fn doNamedSetBoobytrapped(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[1]) {
        setBoobytrapped(w, &p[0], unit)
    }
}
pub(crate) fn doNamedTransferAssetsToPlayer(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(player)) = (unitOf(w, &p[0]), playerOf(w, &p[1]))
        && let Some(team) = w[player].m_defaultTeam
    {
        changeTeam(w, unit, team)
    }
}
pub(crate) fn doNamedCustomColor(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        w[unit].m_indicatorColor = p[1].getInt()
    }
}
pub(crate) fn doSetToppleDirection(w: &mut Now, p: &[Parameter]) {
    let name = p[0].getString();
    let all = &mut w.the_mut::<ScriptEngine>().m_toppleDirections;
    match all.iter_mut().find(|it| it.0 == *name) {
        Some(it) => it.1 = p[1].getCoord3D(),
        None if name.is_empty() => {}
        None => all.insert(0, (name.clone(), p[1].getCoord3D())),
    }
}
pub(crate) fn doSetWarehouseValue(w: &mut Now, p: &[Parameter]) {
    if let Some(warehouse) = unitOf(w, &p[0]).and_then(|unit| SupplyWarehouseDockUpdate::of(w, unit)) {
        // Of a party each can take as much as the one alone could.
        let armies = engine(w).m_party.len().max(1) as i32;
        SupplyWarehouseDockUpdate::setCashValue(w, warehouse, p[1].getInt().wrapping_mul(armies))
    }
}

// ---- New things ----

/// Who is made gets this name, or takes it over from who had it.
fn giveName(w: &mut Now, obj: Obj, name: &AsciiString) {
    if name.is_empty() {
        return;
    }
    if engine(w).getUnitNamed(name).is_some() || engine(w).didUnitExist(name) {
        return ScriptEngine::transferObjectName(w, name, obj);
    }
    let more = w[obj].m_more.unwrap();
    w[more].m_name = name.clone();
    ScriptEngine::addObjectToCache(w, obj)
}
fn createObject(w: &mut Now, name: &AsciiString, thing: &Parameter, team: &Parameter, place: impl FnOnce(&mut Now, Obj)) {
    // Unit by that name already exists
    if !name.is_empty() && engine(w).getUnitNamed(name).is_some_and(|old| !w[old].isEffectivelyDead()) {
        return;
    }
    // We may need to create the team.
    let Some(team) = teamOf(w, team).or_else(|| TeamFactory::createTeam(w, team.getString())) else { return };
    let Some(thing) = findTemplate(w, thing.getString()) else { return };
    let obj = TheThingFactory_newObject(w, thing, Some(team));
    giveName(w, obj, name);
    place(w, obj)
}
fn stand(w: &mut Now, obj: Obj, pos: &Coord3D) {
    setPosition(&mut w.be(obj), pos)
}
fn turnTo(w: &mut Now, obj: Obj, angle: Real) {
    w[obj].keepOrientation(angle, None);
    let mx = w[obj].m_transform;
    setTransformMatrix(&mut w.be(obj), &mx)
}
fn createAt(w: &mut Now, name: &AsciiString, thing: &Parameter, team: &Parameter, pos: Coord3D, angle: Real) {
    createObject(w, name, thing, team, |w, obj| {
        turnTo(w, obj, angle);
        stand(w, obj, &pos);
        // since these footprints are permanent
        if Object::isKindOf(w, obj, KindOfType::KINDOF_BLAST_CRATER) {
            let geometry = w[obj].m_geometryInfo.clone();
            w.the_mut::<TerrainLogic>().createCraterInTerrain(&pos, &geometry)
        }
    })
}
pub(crate) fn doCreateObject(w: &mut Now, p: &[Parameter]) {
    createAt(w, &AsciiString::new(), &p[0], &p[1], p[2].getCoord3D(), p[3].getReal())
}
pub(crate) fn doSpawnNamed(w: &mut Now, p: &[Parameter]) {
    createAt(w, p[0].getString(), &p[1], &p[2], p[3].getCoord3D(), p[4].getReal())
}
fn createAtWaypoint(w: &mut Now, name: &AsciiString, thing: &Parameter, team: &Parameter, waypoint: &Parameter) {
    createObject(w, name, thing, team, |w, obj| {
        if let Some(pos) = placeOf(w, waypoint) {
            stand(w, obj, &pos)
        }
    })
}
pub(crate) fn createNamedOnTeamAt(w: &mut Now, p: &[Parameter]) {
    createAtWaypoint(w, p[0].getString(), &p[1], &p[2], &p[3])
}
pub(crate) fn createUnnamedOnTeamAt(w: &mut Now, p: &[Parameter]) {
    createAtWaypoint(w, &AsciiString::new(), &p[0], &p[1], &p[2])
}
pub(crate) fn doCreateReinforcements(w: &mut Now, p: &[Parameter]) {
    //Validate the waypoint
    let (Some(destination), Some(proto)) = (placeOf(w, &p[1]), TeamFactory::findTeamPrototype(w, p[0].getString())) else { return };
    let info = w[proto].m_teamTemplate.clone();
    let mut origin = waypointNamed(w, &info.m_startReinforceWaypoint).map_or(destination, |(_, pos)| pos);
    let needToMoveToDestination = origin.x != destination.x || origin.y != destination.y;
    //Create the team (not the units inside team).
    let Some(team) = TeamFactory::createInactiveTeam(w, p[0].getString()) else { return };

    //Create the transport first (if applicable)
    let transportTemplate = findTemplate(w, &info.m_transportUnitType);
    let make = |w: &mut Now, template: ThingTemplateRef, pos: &Coord3D| {
        let obj = TheThingFactory_newObject(w, template, Some(team));
        stand(w, obj, pos);
        turnTo(w, obj, 0.0);
        obj
    };
    let ground = |w: &W, pos: &mut Coord3D| pos.z = w.the::<TerrainLogic>().getGroundHeight(pos.x, pos.y);
    let mut transport = transportTemplate.map(|template| make(w, template, &origin));
    let first = transport;
    //Our tranport has a deliverPayload update module. This means it'll do airborned drops.
    let drops = transport.and_then(|transport| Object::findModule::<air::DeliverPayloadAIUpdate>(w, transport));
    //Check to see if we are packaging our units
    let package = drops.and_then(|plane| findTemplate(w, &data::<DeliverPayloadAIUpdateModuleData>(w, plane).m_putInContainerName));

    //Now create the units that make up the team.
    for kind in &info.m_unitsInfo {
        let mut pos = origin;
        if let Some(template) = findTemplate(w, &kind.unitThingName) {
            let mut last = None;
            for j in 0..kind.maxUnits {
                let obj = TheThingFactory_newObject(w, template, Some(team));
                pos.x = (origin.x as f64 + 2.25 * j as f64 * w[obj].m_geometryInfo.getMajorRadius() as f64) as Real;
                ground(w, &mut pos);
                stand(w, obj, &pos);
                turnTo(w, obj, 0.0);
                last = Some(obj)
            }
            if let Some(last) = last {
                pos.y += 2.0 * w[last].m_geometryInfo.getMajorRadius()
            }
        }
        origin.y = pos.y
    }
    origin = destination;
    if info.m_teamStartsFull {
        // Have them load into transports in the team. Skip the one we created.
        for (unit, transport) in loading(w, team, transport, true) {
            if let Some(contain) = w[transport].m_contain {
                ContainModuleInterface::addToContain(w, contain, unit)
            }
        }
    }
    let isTransport = |w: &W, obj: Obj| first.is_some_and(|first| w[first].m_template == w[obj].m_template);
    if let Some(mut contain) = transport.and_then(|transport| w[transport].m_contain) {
        let mut transportCount = 1;
        for mut obj in all(w, team) {
            if isTransport(w, obj) || w[obj].m_containedBy.is_some() || !ContainModuleInterface::isValidContainerFor(w, contain, obj, false) {
                continue;
            }
            let mut pos = origin;
            pos.x += transportCount as Real * w[transport.unwrap()].m_geometryInfo.getMajorRadius();
            ground(w, &mut pos);
            //Now that we know it fits in the transport, check to see if it's full. If it is, then we'll create a new transport.
            if !ContainModuleInterface::isValidContainerFor(w, contain, obj, true) {
                let another = make(w, transportTemplate.unwrap(), &pos);
                transport = Some(another);
                transportCount += 1;
                let Some(its) = w[another].m_contain else { return };
                contain = its
            }
            //If our unit is going to be put in another container (such as infantry being contained by a parachute) do so now.
            if let Some(package) = package {
                let container = TheThingFactory_newObject(w, package, Some(team));
                stand(w, container, &pos);
                if let Some(inside) = w[container].m_contain.filter(|it| ContainModuleInterface::isValidContainerFor(w, *it, obj, true)) {
                    ContainModuleInterface::addToContain(w, inside, obj);
                    obj = container
                }
            }
            ContainModuleInterface::addToContain(w, contain, obj)
        }
    }
    if transport.is_none() {
        Team::setActive(w, team);
        if needToMoveToDestination {
            let group = groupOf(w, team);
            AIGroup_groupMoveToPosition(w, &group, &destination, false, SCRIPT)
        }
        return;
    }
    for obj in all(w, team) {
        if isTransport(w, obj) {
            // The original sends off the first one for each of them.
            if let Some(plane) = drops {
                let mut w = w.be(first.unwrap_or(obj));
                let plane = w.mine(plane);
                air::DeliverPayloadAIUpdate::deliverPayloadViaModuleData(&mut w, plane, &destination);
                continue;
            }
            let cmd = if info.m_transportsExit {
                AICommandType::AICMD_MOVE_TO_POSITION_AND_EVACUATE_AND_EXIT
            } else {
                AICommandType::AICMD_MOVE_TO_POSITION_AND_EVACUATE
            };
            orderNormal(w, obj, at(cmd, destination))
        } else if !w[obj].isDisabledByType(DisabledType::DISABLED_HELD) {
            // If there are any units that aren't transportable, move them to the goal.
            orderNormal(w, obj, at(AICommandType::AICMD_MOVE_TO_POSITION, destination))
        }
    }
}

// ---- Computer players ----

fn currentPlayer(w: &W) -> Option<Idx<Player>> {
    engine(w).m_currentPlayer
}
pub(crate) fn doBuildBuilding(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = currentPlayer(w) {
        Player::buildSpecificBuilding(w, player, p[0].getString())
    }
}
pub(crate) fn doBuildSupplyCenter(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        Player::buildBySupplies(w, player, p[2].getInt(), p[1].getString())
    }
}
pub(crate) fn doBuildObjectNearestTeam(w: &mut Now, p: &[Parameter]) {
    if let (Some(player), Some(team)) = (playerOf(w, &p[0]), teamOf(w, &p[2])) {
        Player::buildSpecificBuildingNearestTeam(w, player, p[1].getString(), team)
    }
}
pub(crate) fn doBuildUpgrade(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        Player::buildUpgrade(w, player, p[1].getString())
    }
}
pub(crate) fn doBuildBaseDefenseFront(w: &mut Now, _: &[Parameter]) {
    if let Some(player) = currentPlayer(w) {
        Player::buildBaseDefense(w, player, false)
    }
}
pub(crate) fn doBuildBaseDefenseFlank(w: &mut Now, _: &[Parameter]) {
    if let Some(player) = currentPlayer(w) {
        Player::buildBaseDefense(w, player, true)
    }
}
pub(crate) fn doBuildBaseStructureFront(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = currentPlayer(w) {
        Player::buildBaseDefenseStructure(w, player, p[0].getString(), false)
    }
}
pub(crate) fn doBuildBaseStructureFlank(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = currentPlayer(w) {
        Player::buildBaseDefenseStructure(w, player, p[0].getString(), true)
    }
}
fn protoAndPlayer(w: &W, p: &Parameter) -> Option<(Idx<TeamPrototype>, Idx<Player>)> {
    let proto = TeamFactory::findTeamPrototype(w, p.getString())?;
    Some((proto, w.the::<PlayerList>().getNthPlayer(w[proto].m_owningPlayer)))
}
pub(crate) fn doBuildTeam(w: &mut Now, p: &[Parameter]) {
    if let Some((proto, player)) = protoAndPlayer(w, &p[0]) {
        Player::buildSpecificTeam(w, player, proto)
    }
}
pub(crate) fn doRecruitTeam(w: &mut Now, p: &[Parameter]) {
    if let Some((proto, player)) = protoAndPlayer(w, &p[0]) {
        Player::recruitSpecificTeam(w, player, proto, p[1].getReal())
    }
}
pub(crate) fn updateBaseConstructionSpeed(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        Player::setTeamDelaySeconds(w, player, p[1].getInt())
    }
}
pub(crate) fn doPlayerRepairStructure(w: &mut Now, p: &[Parameter]) {
    if let (Some(player), Some(it)) = (playerOf(w, &p[0]), unitOf(w, &p[1])) {
        let id = w.getID(it);
        Player::repairStructure(w, player, id)
    }
}
pub(crate) fn doAffectPlayerSkillset(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        Player::friend_setSkillset(w, player, p[1].getInt() - 1)
    }
}
/// Each of his who has the power fires it where it costs the enemy most.
pub(crate) fn doSkirmishFireSpecialPowerAtMostCost(w: &mut Now, p: &[Parameter]) {
    let Some(enemy) = ScriptEngine::getSkirmishEnemyPlayer(w) else { return };
    let (Some(power), Some(player)) = (findSpecialPowerTemplate(w, p[1].getString()), playerOf(w, &p[0])) else { return };
    let radius = rules(w).specialPower(power).m_radiusCursorRadius;
    let radius = if radius > 50.0 { radius } else { 50.0 };
    if RTS::GENERALS() {
        let pos = Player::computeSuperweaponTarget(w, player, power, enemy, radius).unwrap_or_default();
        for team in Player::teams(w, player).collect::<Vec<_>>() {
            let source = Team::members(w, team).find(|obj| getSpecialPowerModule(w, *obj, power).is_some());
            if let Some(obj) = source {
                SpecialPowerModule_doSpecialPowerAtLocation(w, obj, power, &pos, INVALID_ANGLE, CommandOption::COMMAND_FIRED_BY_SCRIPT.0 as u32)
            }
        }
        return;
    }
    for team in Player::teams(w, player).collect::<Vec<_>>() {
        // One of each team
        let Some(obj) = Team::members(w, team).find(|obj| getSpecialPowerModule(w, *obj, power).is_some_and(|module| SpecialPowerModule::isReady(w, module)))
        else {
            continue;
        };
        // Among many it may be another one: see whomToStrike.
        let striker =
            if isManyPlayers(w) && Object::isKindOf(w, obj, KindOfType::KINDOF_FS_SUPERWEAPON) { w[player].m_ai.and_then(|ai| w.down(ai)) } else { None };
        let enemy = striker.and_then(|ai| AISkirmishPlayer::whomToStrike(w, ai)).unwrap_or(enemy);
        let mut location = Player::computeSuperweaponTarget(w, player, power, enemy, radius);
        if let Some(pos) = location.filter(|_| rules(w).specialPower(power).m_type == SpecialPowerType::SPECIAL_SNEAK_ATTACK) {
            // We need to modify the location. We're already calculated the sweet spot, but we need to modify that position if we can't place it in the current location.
            if let Some(thing) = referenceThing(w, obj, power) {
                location = Player::calcClosestConstructionZoneLocation(w, player, thing, &pos)
            }
        }
        if let Some(pos) = location.filter(|pos| pos.x * pos.x + pos.y * pos.y + pos.z * pos.z > 0.0) {
            SpecialPowerModule_doSpecialPowerAtLocation(w, obj, power, &pos, INVALID_ANGLE, CommandOption::COMMAND_FIRED_BY_SCRIPT.0 as u32);
            if let Some(ai) = striker {
                AISkirmishPlayer::hasStruck(w, ai, enemy, &pos)
            }
        }
    }
}
/// SpecialPowerModuleInterface::getReferenceThingTemplate: what this power makes, for the one who asks whether it fits there. A command center has a module for each of its powers.
pub fn referenceThing(w: &W, obj: Obj, power: SpecialPowerTemplateRef) -> Option<ThingTemplateRef> {
    let module = getSpecialPowerModule(w, obj, power).filter(|module| w.down::<SpecialPowerModule, powers::OCLSpecialPower>(*module).is_some())?;
    findTemplate(w, &data::<OCLSpecialPowerModuleData>(w, module).m_referenceThingName)
}

// ---- Players ----

pub(crate) fn doPlayerHunt(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        w[player].m_unitsShouldHunt = true;
        let stays = KindOfMaskType::of([KindOfType::KINDOF_DOZER, KindOfType::KINDOF_HARVESTER, KindOfType::KINDOF_IGNORES_SELECT_ALL]);
        for obj in Player::objects(w, player).filter(|obj| !Object::isAnyKindOf(w, *obj, stays)).collect::<Vec<_>>() {
            order(w, obj, command(AICommandType::AICMD_HUNT))
        }
    }
}
pub(crate) fn doPlayerSellEverything(w: &mut Now, p: &[Parameter]) {
    let Some(player) = playerOf(w, &p[0]) else { return };
    let others = KindOfMaskType::of([KindOfType::KINDOF_COMMANDCENTER, KindOfType::KINDOF_FS_POWER]);
    for obj in Player::objects(w, player).collect::<Vec<_>>() {
        if RTS::GENERALS() || Object::isFactionStructure(w, obj) || Object::isAnyKindOf(w, obj, others) {
            BuildAssistant::sellObject(w, obj)
        }
    }
}
pub(crate) fn doPlayerDisableBaseConstruction(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        w[player].m_canBuildBase = false
    }
}
pub(crate) fn doPlayerEnableBaseConstruction(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        w[player].m_canBuildBase = true
    }
}
pub(crate) fn doPlayerDisableUnitConstruction(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        w[player].m_canBuildUnits = false
    }
}
pub(crate) fn doPlayerEnableUnitConstruction(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        w[player].m_canBuildUnits = true
    }
}
fn setObjectsEnabled(w: &mut Now, p: &[Parameter], enable: bool) {
    let (Some(player), Some(thing)) = (playerOf(w, &p[0]), findTemplate(w, p[1].getString())) else { return };
    for obj in Player::objects(w, player).filter(|obj| w[*obj].m_template == thing).collect::<Vec<_>>() {
        setScriptStatus(w, obj, ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_DISABLED, !enable)
    }
}
pub(crate) fn doPlayerDisableFactories(w: &mut Now, p: &[Parameter]) {
    setObjectsEnabled(w, p, false)
}
pub(crate) fn doPlayerEnableFactories(w: &mut Now, p: &[Parameter]) {
    setObjectsEnabled(w, p, true)
}
pub(crate) fn doPlayerKill(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        Player::killPlayer(w, player)
    }
}
pub(crate) fn doPlayerTransferAssetsToPlayer(w: &mut Now, p: &[Parameter]) {
    if let (Some(from), Some(to)) = (playerOf(w, &p[0]), playerOf(w, &p[1])) {
        let (from, to) = (w[from].m_playerIndex, w[to].m_playerIndex);
        Player_transferAssetsFromThat(w, to, from)
    }
}
pub(crate) fn excludePlayerFromScoreScreen(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        w[player].m_listInScoreScreen = false
    }
}
pub(crate) fn updatePlayerRelationTowardPlayer(w: &mut Now, p: &[Parameter]) {
    if let (Some(this), Some(that)) = (playerOf(w, &p[0]), playerOf(w, &p[1])) {
        let (this, that) = (w[this].m_playerIndex, w[that].m_playerIndex);
        w.the_mut::<PlayerList>().setPlayerRelationship(this, that, Relationship(p[2].getInt()))
    }
}
pub(crate) fn doSetMoney(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        let has = w[player].m_money.countMoney();
        Money::withdraw(w, player, has);
        Money::deposit(w, player, p[1].getInt() as u32)
    }
}
/// Not in the C++, and for trials alone: a computer that does without what the scripts of its own side hand it
fn isPoor(w: &W, player: Idx<Player>) -> bool {
    let ai = w[player].m_ai.and_then(|ai| w.down::<AIPlayer, AISkirmishPlayer>(ai));
    engine(w).m_currentPlayer == Some(player) && ai.is_some_and(|ai| w[ai].m_isPoor)
}
pub(crate) fn doGiveMoney(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        let money = p[1].getInt();
        if money > 0 && isPoor(w, player) {
            return;
        }
        if money < 0 {
            Money::withdraw(w, player, money.unsigned_abs());
        } else {
            Money::deposit(w, player, money as u32)
        }
    }
}
pub(crate) fn doPlayerAddSkillPoints(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        Player::addSkillPoints(w, player, p[1].getInt());
    }
}
pub(crate) fn doPlayerAddRankLevels(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        let level = w[player].m_rankLevel.wrapping_add(p[1].getInt());
        Player::setRankLevel(w, player, level);
    }
}
pub(crate) fn doPlayerSetRankLevel(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        Player::setRankLevel(w, player, p[1].getInt());
    }
}
pub(crate) fn doPlayerGrantScience(w: &mut Now, p: &[Parameter]) {
    if let (Some(player), Some(science)) = (playerOf(w, &p[0]), scienceOf(w, &p[1])) {
        Player::grantScience(w, player, science);
    }
}
/// Not in the original
pub(crate) fn doPlayerReceiveUpgrade(w: &mut Now, p: &[Parameter]) {
    let center = &rules(w).TheUpgradeCenter;
    let upgrade = rules(w).TheNameKeyGenerator.findKey(p[1].getString()).map(|key| center.find(key)).filter(|it| it.is_some());
    let isPlayers = |it: &UpgradeTemplateRef| center[*it].m_type == UpgradeType::UPGRADE_TYPE_PLAYER;
    if let (Some(player), Some(upgrade)) = (playerOf(w, &p[0]), upgrade.filter(isPlayers)) {
        Player::addUpgrade(w, player, upgrade, UpgradeStatusType::UPGRADE_STATUS_COMPLETE)
    }
}
pub(crate) fn doPlayerPurchaseScience(w: &mut Now, p: &[Parameter]) {
    if let (Some(player), Some(science)) = (playerOf(w, &p[0]), scienceOf(w, &p[1])) {
        Player::attemptToPurchaseScience(w, player, science);
    }
}
pub(crate) fn doPlayerSetScienceAvailability(w: &mut Now, p: &[Parameter]) {
    let (Some(player), Some(science)) = (playerOf(w, &p[0]), scienceOf(w, &p[1])) else { return };
    let Some(how) = ["Available", "Disabled", "Hidden"].iter().position(|name| *p[2].getString() == **name) else { return };
    let row = &mut w[player];
    row.m_sciencesDisabled.retain(|it| *it != science);
    row.m_sciencesHidden.retain(|it| *it != science);
    match how {
        1 => row.m_sciencesDisabled.push(science),
        2 => row.m_sciencesHidden.push(science),
        _ => {}
    }
}
pub(crate) fn doAffectSkillPointsModifier(w: &mut Now, p: &[Parameter]) {
    if let Some(player) = playerOf(w, &p[0]) {
        w[player].m_skillPointsModifier = p[1].getReal()
    }
}
pub(crate) fn doMapSetRankLevelLimit(w: &mut Now, p: &[Parameter]) {
    w.the_mut::<GameLogic>().m_rankLevelLimit = p[0].getInt().max(1)
}
/// Whoever is idle of his trucks goes for supplies again.
pub(crate) fn resumeSupplyTrucking(w: &mut Now, _: &[Parameter]) {
    for player in w.the::<PlayerList>().m_players.clone() {
        if w[player].m_playerType == PlayerType::PLAYER_HUMAN {
            for obj in Player::objects(w, player).collect::<Vec<_>>() {
                if let Some(ai) = w[obj].m_ai.filter(|ai| AIInterface::isIdle(w, *ai) && moduleClass(w, ai.up()).truck.is_some()) {
                    SupplyTruckInterface::setForceWantingState(w, ai, true)
                }
            }
        }
    }
}
/// A computer's units are stronger or weaker by its difficulty. In a game for one only
pub fn setReceivingDifficultyBonus(w: &mut Now, obj: Obj, receive: bool) {
    if w[obj].m_isReceivingDifficultyBonus == receive {
        return;
    }
    w[obj].m_isReceivingDifficultyBonus = receive;
    let Some(player) = Object::getControllingPlayer(w, obj).filter(|_| engine(w).m_isSinglePlayerGame) else { return };
    let (kind, difficulty) = (w[player].m_playerType.0 as usize, Player::getPlayerDifficulty(w, player).0 as usize);
    let healthFactor = rules(w).TheGlobalData.m_soloPlayerHealthBonusForDifficulty[kind][difficulty];
    if let Some(body) = Object::getActiveBody(w, obj).filter(|_| healthFactor != 1.0) {
        let most = w[body].m_maxHealth;
        let most = if receive { most * healthFactor } else { most / healthFactor };
        ActiveBody::setMaxHealth(w, obj, body, most, MaxHealthChangeType::PRESERVE_RATIO)
    }
    use WeaponBonusConditionType as B;
    let bonus = [
        [B::WEAPONBONUSCONDITION_SOLO_HUMAN_EASY, B::WEAPONBONUSCONDITION_SOLO_HUMAN_NORMAL, B::WEAPONBONUSCONDITION_SOLO_HUMAN_HARD],
        [B::WEAPONBONUSCONDITION_SOLO_AI_EASY, B::WEAPONBONUSCONDITION_SOLO_AI_NORMAL, B::WEAPONBONUSCONDITION_SOLO_AI_HARD],
    ];
    Object_setWeaponBonusCondition(w, obj, bonus[kind][difficulty], receive)
}
pub(crate) fn doEnableOrDisableObjectDifficultyBonuses(w: &mut Now, p: &[Parameter]) {
    for obj in allObjects(w).collect::<Vec<_>>() {
        setReceivingDifficultyBonus(w, obj, p[0].getBool())
    }
    w.the_mut::<ScriptEngine>().m_objectsShouldReceiveDifficultyBonus = p[0].getBool()
}
pub(crate) fn enableScoring(w: &mut Now, _: &[Parameter]) {
    w.the_mut::<GameLogic>().m_isScoringEnabled = true
}
pub(crate) fn disableScoring(w: &mut Now, _: &[Parameter]) {
    w.the_mut::<GameLogic>().m_isScoringEnabled = false
}
pub(crate) fn doModifyBuildableStatus(w: &mut Now, p: &[Parameter]) {
    if findTemplate(w, p[0].getString()).is_some() {
        w.the_mut::<GameLogic>().m_thingTemplateBuildableOverrides.insert(p[0].getString().clone(), BuildableStatus(p[1].getInt()));
    }
}
pub(crate) fn doOverrideHulkLifetime(w: &mut Now, p: &[Parameter]) {
    let (seconds, steps) = (p[0].getReal(), w.steps());
    // -1 turns it off.
    w.the_mut::<GameLogic>().m_scriptHulkMaxLifetimeOverride = if seconds < 0.0 { -1 } else { toInt(seconds * steps as Real) }
}
/// `controlBarOverrideName`: the number of the button as a letter from '0' on, before the name of the set
fn setControlBarOverride(w: &mut Now, set: &AsciiString, slot: usize, button: AsciiString) {
    let key = [&[b'0' + slot as u8][..], &set[..]].concat();
    w.the_mut::<GameLogic>().m_controlBarOverrides.insert(key.into(), button);
}
pub(crate) fn doRemoveCommandBarButton(w: &mut Now, p: &[Parameter]) {
    let Some(thing) = findTemplate(w, p[1].getString()) else { return };
    let rules = rules(w);
    let set = &rules.thing(thing).m_commandSetString;
    if let Some(slot) = commandsOf(w, set).iter().position(|it| it.is_some() && rules.commandButton(*it).m_name == *p[0].getString()) {
        setControlBarOverride(w, set, slot, AsciiString::new())
    }
}
pub(crate) fn doAddCommandBarButton(w: &mut Now, p: &[Parameter]) {
    // We present it as 1-12 for the designers.
    let slot = p[2].getInt() - 1;
    if let (Some(thing), Some(_)) = (findTemplate(w, p[1].getString()), findCommandButton(w, p[0].getString()))
        && (0..MAX_COMMANDS_PER_SET).contains(&slot)
    {
        setControlBarOverride(w, &rules(w).thing(thing).m_commandSetString, slot as usize, p[0].getString().clone())
    }
}
pub(crate) fn doNamedSetTrainHeld(w: &mut Now, p: &[Parameter]) {
    if let Some(train) = unitOf(w, &p[0]).and_then(|unit| Object::findModule::<small::RailroadBehavior>(w, unit)) {
        w[train].m_held = p[1].getBool()
    }
}
pub(crate) fn doNamedSetGarrisonEvacDisposition(w: &mut Now, p: &[Parameter]) {
    if let Some(house) = unitOf(w, &p[0]).and_then(|unit| w[unit].m_contain).and_then(|contain| contain.down::<contain::GarrisonContain>()) {
        w[house].m_evacDisposition = EvacDisposition(p[1].getInt())
    }
}
/// He walks with the shot that he has fired: a missile that follows a way.
pub(crate) fn doNamedFireWeaponFollowingWaypointPath(w: &mut Now, p: &[Parameter]) {
    let Some(unit) = unitOf(w, &p[0]) else { return };
    let pos = *w[unit].getPosition();
    let Some(way) = wayFrom(w, &pos, p[1].getString()) else { return };
    // We have to do special checking to make sure our unit even has a waypoint following capable weapon.
    let Some(weapon) = Object::findWaypointFollowingCapableWeapon(w, unit) else { return };
    let before = allObjects(w).next();
    let mut w = w.be(unit);
    let weapon = w.mine(weapon);
    Weapon::forceFireWeapon(&mut w, weapon, pos);
    // Behind rank::MAKE: his shot is the newest of all things by then.
    w.then(rank::MONEY, unit, move |w| {
        let shot = allObjects(w).next().filter(|it| Some(*it) != before && w[*it].m_producerID == w.getID(unit));
        if let Some(shot) = shot {
            orderAnew(w, shot, follow(AICommandType::AICMD_FOLLOW_WAYPOINT_PATH, way))
        }
    })
}
pub(crate) fn doSetCaveIndex(w: &mut Now, p: &[Parameter]) {
    if let Some(cave) = unitOf(w, &p[0]).and_then(|unit| w[unit].m_contain).and_then(|contain| contain.down::<contain::CaveContain>()) {
        contain::CaveContain::tryToSetCaveIndex(w, cave, p[1].getInt())
    }
}
/// Where so much money of the enemy's stands together, the nearest place from here: by the value that the partition manager has for each cell
pub(crate) fn doSkirmishAttackNearestGroupWithValue(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    let group = groupOf(w, team);
    let Some(from) = centerOf(w, &group) else { return };
    let player = w[Team::getControllingPlayer(w, team)].m_playerIndex;
    let isMore = matches!(p[1].getInt(), Parameter_GREATER_EQUAL | Parameter_GREATER);
    // A fault of the original: without such a group they go to the corner of the map.
    let found = if isMore { PartitionManager_getNearestGroupWithValue(w, player, &from, p[2].getInt()) } else { None };
    if let Some(pos) = found.or((!w.isOptimized()).then(Coord3D::default)) {
        AIGroup_groupAttackMoveToPosition(w, &group, &pos, NO_MAX_SHOTS_LIMIT, SCRIPT)
    }
}
/// Into the houses go who can, one house after the other.
pub(crate) fn doPlayerGarrisonAllBuildings(w: &mut Now, p: &[Parameter]) {
    let Some(player) = playerOf(w, &p[0]) else { return };
    let from = Around::Pos(Coord3D { x: 50.0, y: 50.0, z: 50.0 });
    let houses = iterateObjectsNearToFar(w, from, 1e9, DistanceCalculationType::FROM_CENTER_3D, |it| Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE));
    let mut houses = houses.into_iter().map(|(house, _)| house);
    // The original goes over the houses once for all: who comes first is sent to each of them in turn, and the last order holds.
    for obj in Player::objects(w, player).filter(|obj| w[*obj].m_ai.is_some()).collect::<Vec<_>>() {
        for house in houses.by_ref() {
            let isFree = w[house].m_contain.is_none() || isOpenTo(w, house, player, false);
            if isFree && ActionManager_canEnterObject(w, obj, house, SCRIPT, CanEnterType::CHECK_CAPACITY) {
                order(w, obj, to(AICommandType::AICMD_ENTER, house))
            }
        }
    }
}
pub(crate) fn doChooseVictimAlwaysUsesNormal(w: &mut Now, p: &[Parameter]) {
    w.the_mut::<ScriptEngine>().m_ChooseVictimAlwaysUsesNormal = p[0].getBool()
}

// ---- Steps, one after the other ----

fn startSequentialScript(w: &mut Now, name: &Parameter, unit: Option<Obj>, team: Option<Idx<Team>>, loops: i32) {
    let Some(script) = engine(w).m_scripts.findScript(name.getString()) else { return };
    if let Some(team) = team {
        // Idle the team so the seq script will start executing. jba.
        let group = groupOf(w, team);
        AIGroup_groupIdle(w, &group, SCRIPT)
    }
    let m_objectID = unit.map_or(ObjectID::INVALID_ID, |unit| w.getID(unit));
    let new = SequentialScript { m_teamToExecOn: team, m_objectID, m_scriptToExecuteSequentially: Some(script), m_timesToLoop: loops, ..Default::default() };
    ScriptEngine::appendSequentialScript(w, &new)
}
pub(crate) fn doUnitStartSequentialScript(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        startSequentialScript(w, &p[1], Some(unit), None, p.get(2).map_or(0, |loops| loops.getInt().wrapping_sub(1)))
    }
}
pub(crate) fn doTeamStartSequentialScript(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        startSequentialScript(w, &p[1], None, Some(team), p.get(2).map_or(0, |loops| loops.getInt().wrapping_sub(1)))
    }
}
pub(crate) fn doUnitStopSequentialScript(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]) {
        ScriptEngine::removeAllSequentialScripts(w, unit)
    }
}
pub(crate) fn doTeamStopSequentialScript(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        ScriptEngine::notifyOfTeamDestruction(w, team)
    }
}
pub(crate) fn doUnitGuardForFramecount(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]).filter(|unit| w[*unit].m_ai.is_some()) {
        doNamedGuard(w, p);
        ScriptEngine::setSequentialTimer(w, Some(unit), None, p[1].getInt())
    }
}
pub(crate) fn doUnitIdleForFramecount(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0]).filter(|unit| w[*unit].m_ai.is_some()) {
        doNamedStop(w, p);
        ScriptEngine::setSequentialTimer(w, Some(unit), None, p[1].getInt())
    }
}
/// TEAM_GUARD_FOR_FRAMECOUNT does the same: it idles and does not guard, as in the original.
pub(crate) fn doTeamIdleForFramecount(w: &mut Now, p: &[Parameter]) {
    doTeamStop(w, p);
    doTeamSpinForFramecount(w, p)
}
pub(crate) fn doTeamSpinForFramecount(w: &mut Now, p: &[Parameter]) {
    if let Some(team) = teamOf(w, &p[0]) {
        ScriptEngine::setSequentialTimer(w, None, Some(team), p[1].getInt())
    }
}

// ---- To the nearest of something ----

/// Around the middle of a team, on the same side of the edge of the map as `like`
fn nearestOfType(w: &W, pos: Coord3D, like: Obj, types: &AsciiString, area: PolygonTriggerRef) -> Option<Obj> {
    let ground = w.the::<TerrainLogic>();
    let may = |it: Obj| isOffMap(w, it) == isOffMap(w, like) && ground.pointInTrigger(area, w[it].getPosition());
    nearestOfTypes(w, pos, &templatesNamed(w, types), may)
}
/// The players who have something of these types, for a search over the whole map: nobody else's things need be looked at.
fn whoHas(w: &W, types: &[ThingTemplateRef]) -> u128 {
    // Nobody keeps a list of what flies to hit, and the exact order goes over the original's list of all.
    if w.isExact() || types.iter().any(|it| rules(w).TheThingFactory[*it].isKindOf(KindOfType::KINDOF_PROJECTILE)) {
        return ANYBODY;
    }
    let like = rules(w).likeAnyOf(types);
    let isOne = |it: ThingTemplateRef| like[it.index() >> 6] >> (it.index() & 63) & 1 != 0;
    let has = |player: &Idx<Player>| belongings(w, *player).is_none_or(|his| his.kinds.iter().any(|kind| isOne(kind.template)));
    w.the::<PlayerList>().m_players.iter().filter(|player| has(player)).fold(0, |all, player| all | Players::of(w[*player].m_playerIndex).0)
}
/// The original looks for the nearest of each type, and takes the nearest of those. Its search ends with the ring of cells in which it has found somebody, though somebody nearer can stand in the next one: for all types at once it
/// would find another one.
fn nearestOfTypes(w: &W, pos: Coord3D, types: &[ThingTemplateRef], may: impl Fn(Obj) -> bool) -> Option<Obj> {
    let atOnce = if w.isExact() { 1 } else { types.len().max(1) };
    let whose = whoHas(w, types);
    let mut best: Option<(Obj, Real)> = None;
    for types in types.chunks(atOnce) {
        let found = getClosestObjectOf(w, whose, Around::Pos(pos), REALLY_FAR, DistanceCalculationType::FROM_CENTER_2D, |it| isOneOf(w, it, types) && may(it));
        let found = found.map(|(it, distSqr)| (it, Sqrt(distSqr)));
        best = found.filter(|(_, dist)| best.is_none_or(|(_, least)| *dist < least)).or(best)
    }
    best.map(|(it, _)| it)
}
/// Whom they go to, or None for nowhere. Where there is none of a whole list of types the original sends them all the same, to nobody: they walk to 0, 0, the corner of the map. Repair 5: they stay, and do what the script says next. The
/// first game has no lists.
fn nearestToGoTo(w: &W, pos: Coord3D, like: Obj, types: &AsciiString, area: PolygonTriggerRef) -> Option<Option<Obj>> {
    let found = nearestOfType(w, pos, like, types, area);
    let isList = !RTS::GENERALS() && w.repairs() < 5 && findTemplate(w, types).is_none();
    (found.is_some() || isList).then_some(found)
}
pub(crate) fn doMoveUnitTowardsNearest(w: &mut Now, p: &[Parameter]) {
    let (Some(unit), Some(area)) = (unitOf(w, &p[0]), areaOf(w, &p[2])) else { return };
    let pos = *w[unit].getPosition();
    if let Some(m_obj) = nearestToGoTo(w, pos, unit, p[1].getString(), area) {
        orderNormal(w, unit, AICommandParms { m_obj, ..command(AICommandType::AICMD_MOVE_TO_OBJECT) })
    }
}
pub(crate) fn doMoveTeamTowardsNearest(w: &mut Now, p: &[Parameter]) {
    let (Some(team), Some(area)) = (teamOf(w, &p[0]), areaOf(w, &p[2])) else { return };
    let (members, types) = (all(w, team), p[1].getString());
    if RTS::GENERALS() {
        // Each one to who is nearest to himself
        for obj in members.into_iter().filter(|obj| w[*obj].m_ai.is_some()).collect::<Vec<_>>() {
            let Some(it) = nearestOfType(w, *w[obj].getPosition(), obj, types, area) else { return };
            orderNormal(w, obj, to(AICommandType::AICMD_MOVE_TO_OBJECT, it))
        }
        return;
    }
    let Some(like) = members.iter().copied().find(|obj| w[*obj].m_ai.is_some()).or(members.last().copied()) else { return };
    let Some(pos) = Team::getEstimateTeamPosition(w, team) else { return };
    let Some(m_obj) = nearestToGoTo(w, pos, like, types, area) else { return };
    for obj in members {
        // the first member without an AI ends it for those behind it too
        if w[obj].m_ai.is_none() {
            return;
        }
        orderNormal(w, obj, AICommandParms { m_obj, ..command(AICommandType::AICMD_MOVE_TO_OBJECT) })
    }
}
pub(crate) fn doTeamCaptureNearestUnownedFactionUnit(w: &mut Now, p: &[Parameter]) {
    let Some(team) = teamOf(w, &p[0]) else { return };
    let group = groupOf(w, team);
    let Some(pos) = centerOf(w, &group) else { return };
    let player = Team::getControllingPlayer(w, team);
    let notAllied = [Relationship::ENEMIES, Relationship::NEUTRAL];
    let may = |it: Obj| w[it].isDisabledByType(DisabledType::DISABLED_UNMANNED) && isOfThese(w, player, it, &notAllied) && !isOffMap(w, it);
    if let Some((it, _)) = getClosestObject(w, Around::Pos(pos), REALLY_FAR, DistanceCalculationType::FROM_CENTER_2D, may) {
        AIGroup_groupEnter(w, &group, it, SCRIPT)
    }
}

// ---- Buttons ----

pub(crate) fn doNamedUseCommandButtonAbility(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0])
        && let Some(button) = hisButton(w, unit, p[1].getString())
    {
        doCommandButton(w, unit, button)
    }
}
pub(crate) fn doNamedUseCommandButtonAbilityOnNamed(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(target)) = (unitOf(w, &p[0]), unitOf(w, &p[2]))
        && let Some(button) = hisButton(w, unit, p[1].getString())
    {
        doCommandButtonAtObject(w, unit, button, target)
    }
}
pub(crate) fn doNamedUseCommandButtonAbilityAtWaypoint(w: &mut Now, p: &[Parameter]) {
    if let (Some(unit), Some(pos)) = (unitOf(w, &p[0]), placeOf(w, &p[2]))
        && let Some(button) = hisButton(w, unit, p[1].getString())
    {
        doCommandButtonAtPosition(w, unit, button, &pos)
    }
}
pub(crate) fn doNamedUseCommandButtonAbilityUsingWaypointPath(w: &mut Now, p: &[Parameter]) {
    if let Some(unit) = unitOf(w, &p[0])
        && let Some(way) = wayFrom(w, w[unit].getPosition(), p[2].getString())
        && let Some(button) = hisButton(w, unit, p[1].getString())
    {
        doCommandButtonUsingWaypoints(w, unit, button, way)
    }
}
pub(crate) fn doTeamUseCommandButtonAbility(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(button)) = (teamOf(w, &p[0]), findCommandButton(w, p[1].getString())) {
        groupOf(w, team).into_iter().for_each(|obj| doCommandButton(w, obj, button))
    }
}
pub(crate) fn doTeamUseCommandButtonAbilityOnNamed(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(button), Some(target)) = (teamOf(w, &p[0]), findCommandButton(w, p[1].getString()), unitOf(w, &p[2])) {
        groupOf(w, team).into_iter().for_each(|obj| doCommandButtonAtObject(w, obj, button, target))
    }
}
pub(crate) fn doTeamUseCommandButtonAbilityAtWaypoint(w: &mut Now, p: &[Parameter]) {
    if let (Some(team), Some(button), Some(pos)) = (teamOf(w, &p[0]), findCommandButton(w, p[1].getString()), placeOf(w, &p[2])) {
        groupOf(w, team).into_iter().for_each(|obj| doCommandButtonAtPosition(w, obj, button, &pos))
    }
}
/// Of his enemies, or also of who is nobody's, and of his own the nearest on whom the team can use it
fn useOnNearest(w: &mut Now, p: &[Parameter], alsoNeutral: bool, is: impl Fn(&W, Obj) -> bool) {
    useOnNearestOf(w, p, alsoNeutral, None, is)
}
/// `types`: the types of things of which it has to be one
fn useOnNearestOf(w: &mut Now, p: &[Parameter], alsoNeutral: bool, types: Option<&[ThingTemplateRef]>, is: impl Fn(&W, Obj) -> bool) {
    let (Some(team), Some(button)) = (teamOf(w, &p[0]), findCommandButton(w, p[1].getString())) else { return };
    let group = groupOf(w, team);
    let (Some(source), Some(pos)) = (sourceOf(w, &group, button), centerOf(w, &group)) else { return };
    let player = Team::getControllingPlayer(w, team);
    let these = [Relationship::ENEMIES, if alsoNeutral { Relationship::NEUTRAL } else { Relationship::ENEMIES }];
    // First what nearly none of them is: all things of the map are asked.
    let may = |w: &W, it: Obj| is(w, it) && isOffMap(w, it) == isOffMap(w, source) && isOfThese(w, player, it, &these);
    let target = if w.isExact() {
        let near = iterateObjectsNearToFar(w, Around::Pos(pos), REALLY_FAR, DistanceCalculationType::FROM_CENTER_2D, |it| may(w, it));
        // Not always the nearest: nearestOfTypes
        let valid: Vec<Obj> = near.into_iter().map(|(it, _)| it).filter(|it| isValidToUseOn(w, button, source, Some(*it))).collect();
        match types {
            Some(types) => nearestOfTypes(w, pos, types, |it| valid.contains(&it)),
            None => getClosestObject(w, Around::Pos(pos), REALLY_FAR, DistanceCalculationType::FROM_CENTER_2D, |it| valid.contains(&it)).map(|(it, _)| it),
        }
    } else {
        // From the nearest on: whether he can use it there is a long question.
        let whose = types.map_or(ANYBODY, |types| whoHas(w, types));
        Ring::all(w, REALLY_FAR).find_map(|ring| {
            let near = ring.nearToFar(w, whose, Around::Pos(pos), DistanceCalculationType::FROM_CENTER_2D, |it| may(w, it));
            near.into_iter().map(|(it, _)| it).find(|it| isValidToUseOn(w, button, source, Some(*it)))
        })
    };
    if let Some(target) = target {
        group.into_iter().for_each(|obj| doCommandButtonAtObject(w, obj, button, target))
    }
}
pub(crate) fn doTeamUseCommandButtonOnNearestEnemy(w: &mut Now, p: &[Parameter]) {
    useOnNearest(w, p, false, |_, _| true)
}
pub(crate) fn doTeamUseCommandButtonOnNearestGarrisonedBuilding(w: &mut Now, p: &[Parameter]) {
    useOnNearest(w, p, false, |w, it| {
        Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) && w[it].m_contain.is_some_and(|contain| ContainModuleInterface::isGarrisonable(w, contain))
    })
}
pub(crate) fn doTeamUseCommandButtonOnNearestKindof(w: &mut Now, p: &[Parameter]) {
    useOnNearest(w, p, false, |w, it| Object::isKindOf(w, it, KindOfType(p[2].getInt())))
}
pub(crate) fn doTeamUseCommandButtonOnNearestBuilding(w: &mut Now, p: &[Parameter]) {
    useOnNearest(w, p, false, |w, it| Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE))
}
pub(crate) fn doTeamUseCommandButtonOnNearestBuildingClass(w: &mut Now, p: &[Parameter]) {
    useOnNearest(w, p, false, |w, it| Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE) && Object::isKindOf(w, it, KindOfType(p[2].getInt())))
}
pub(crate) fn doTeamUseCommandButtonOnNearestObjectType(w: &mut Now, p: &[Parameter]) {
    let types = templatesNamed(w, p[2].getString());
    // In a war of sixty-four each computer asks this every second of ten thousand things, and mostly nobody has one.
    if !Player::isAnywhere(w, &types) {
        return;
    }
    // Of each template it is asked once.
    let known = vec![Cell::new(None); rules(w).TheThingFactory.room()];
    useOnNearestOf(w, p, true, Some(&types), |w, it| {
        let known = &known[w[it].m_template.index()];
        let is = known.get().unwrap_or_else(|| isOneOf(w, it, &types));
        known.set(Some(is));
        is
    })
}
/// The dearest enemy within this distance
pub(crate) fn doSkirmishCommandButtonOnMostValuable(w: &mut Now, p: &[Parameter]) {
    let (Some(team), Some(button)) = (teamOf(w, &p[0]), findCommandButton(w, p[1].getString())) else { return };
    let group = groupOf(w, team);
    let (Some(source), Some(pos)) = (sourceOf(w, &group, button), centerOf(w, &group)) else { return };
    let player = Team::getControllingPlayer(w, team);
    let may = |it: Obj| isOfThese(w, player, it, &[Relationship::ENEMIES]) && isOffMap(w, it) == isOffMap(w, source);
    let mut near = iterateObjectsInRange(w, Around::Pos(pos), p[2].getReal(), DistanceCalculationType::FROM_CENTER_2D, may);
    // Of equally dear ones the original does not care who is nearer.
    if !w.isExact() {
        near.sort_by(|a, b| a.1.total_cmp(&b.1))
    }
    near.sort_by_key(|(it, _)| std::cmp::Reverse(Object::getTemplate(w, *it).m_buildCost));
    if let Some((target, _)) = near.into_iter().find(|(it, _)| isValidToUseOn(w, button, source, Some(*it))) {
        group.into_iter().for_each(|obj| doCommandButtonAtObject(w, obj, button, target))
    }
}
/// So many of a hundred of those who can
pub(crate) fn doTeamPartialUseCommandButton(w: &mut Now, p: &[Parameter]) {
    let (Some(team), Some(button)) = (teamOf(w, &p[1]), findCommandButton(w, p[2].getString())) else { return };
    let can: Vec<Obj> = all(w, team).into_iter().filter(|obj| isValidToUseOn(w, button, *obj, None)).collect();
    let wanted = p[0].getReal() / 100.0 * can.len() as Real;
    let count = if RTS::GENERALS() { REAL_TO_INT_CEIL(wanted) } else { toInt(wanted) };
    can.into_iter().take(count.max(0) as usize).for_each(|obj| doCommandButton(w, obj, button))
}

// ---- Special powers ----

fn moduleOf(w: &W, p: &[Parameter]) -> Option<Idx<SpecialPowerModule>> {
    getSpecialPowerModule(w, unitOf(w, &p[0])?, findSpecialPowerTemplate(w, p[1].getString())?)
}
fn unitAndPower(w: &W, p: &[Parameter]) -> Option<(Obj, SpecialPowerTemplateRef)> {
    moduleOf(w, p).and_then(|_| Some((unitOf(w, &p[0])?, findSpecialPowerTemplate(w, p[1].getString())?)))
}
const FIRED_BY_SCRIPT: u32 = CommandOption::COMMAND_FIRED_BY_SCRIPT.0 as u32;
pub(crate) fn doNamedStopSpecialPowerCountdown(w: &mut Now, p: &[Parameter]) {
    if let Some(module) = moduleOf(w, p) {
        SpecialPowerModule::pauseCountdown(w, module, true)
    }
}
pub(crate) fn doNamedStartSpecialPowerCountdown(w: &mut Now, p: &[Parameter]) {
    if let Some(module) = moduleOf(w, p) {
        SpecialPowerModule::pauseCountdown(w, module, false)
    }
}
pub(crate) fn doNamedSetSpecialPowerCountdown(w: &mut Now, p: &[Parameter]) {
    if let Some(module) = moduleOf(w, p) {
        let frame = w.getFrame().wrapping_add((p[2].getInt() * w.steps() as i32) as u32);
        SpecialPowerModule::setReadyFrame(w, module, frame)
    }
}
pub(crate) fn doNamedAddSpecialPowerCountdown(w: &mut Now, p: &[Parameter]) {
    if let Some(module) = moduleOf(w, p) {
        let frame = SpecialPowerModule::getReadyFrame(w, module).wrapping_add((p[2].getInt() * w.steps() as i32) as u32);
        SpecialPowerModule::setReadyFrame(w, module, frame)
    }
}
pub(crate) fn doNamedFireSpecialPowerAtWaypoint(w: &mut Now, p: &[Parameter]) {
    if let (Some((unit, power)), Some(pos)) = (unitAndPower(w, p), placeOf(w, &p[2])) {
        SpecialPowerModule_doSpecialPowerAtLocation(w, unit, power, &pos, INVALID_ANGLE, FIRED_BY_SCRIPT)
    }
}
pub(crate) fn doNamedFireSpecialPowerAtNamed(w: &mut Now, p: &[Parameter]) {
    if let (Some((unit, power)), Some(target)) = (unitAndPower(w, p), unitOf(w, &p[2])) {
        SpecialPowerModule_doSpecialPowerAtObject(w, unit, power, target, FIRED_BY_SCRIPT)
    }
}

// ---- The map, and what one sees of it ----

/// The player, or all people when he has no name
fn eachOf(w: &mut Now, p: &Parameter) -> Vec<u8> {
    match playerOf(w, p).filter(|_| !p.getString().is_empty()) {
        Some(player) => vec![w[player].m_playerIndex],
        None => w
            .the::<PlayerList>()
            .m_players
            .iter()
            .filter(|player| w[**player].m_playerType == PlayerType::PLAYER_HUMAN)
            .map(|player| w[*player].m_playerIndex)
            .collect(),
    }
}
/// A fault of the original: without a name nobody is meant, and not all people.
fn maskOf(w: &mut Now, p: &Parameter) -> u128 {
    playerOf(w, p).filter(|_| !p.getString().is_empty()).map_or(0, |player| Players::of(w[player].m_playerIndex).0)
}
pub(crate) fn doRevealMapAtWaypoint(w: &mut Now, p: &[Parameter]) {
    if let Some(pos) = placeOf(w, &p[0]) {
        let players = maskOf(w, &p[2]);
        // A reveal script is a quick look.  That way a Radar Jammer will still function correctly.
        PartitionManager_doShroudReveal(w, &pos, p[1].getReal(), players);
        PartitionManager_undoShroudReveal(w, &pos, p[1].getReal(), players)
    }
}
pub(crate) fn doShroudMapAtWaypoint(w: &mut Now, p: &[Parameter]) {
    if let Some(pos) = placeOf(w, &p[0]) {
        let players = maskOf(w, &p[2]);
        // Likewise, this script does a dollop of shroud.  Not permanent active shroud
        PartitionManager_doShroudCover(w, &pos, p[1].getReal(), players);
        PartitionManager_undoShroudCover(w, &pos, p[1].getReal(), players)
    }
}
pub(crate) fn doRevealMapEntire(w: &mut Now, p: &[Parameter]) {
    eachOf(w, &p[0]).into_iter().for_each(|player| PartitionManager_revealMapForPlayer(w, player))
}
pub(crate) fn doRevealMapEntirePermanently(w: &mut Now, p: &[Parameter]) {
    eachOf(w, &p[0]).into_iter().for_each(|player| PartitionManager_revealMapForPlayerPermanently(w, player))
}
pub(crate) fn undoRevealMapEntirePermanently(w: &mut Now, p: &[Parameter]) {
    eachOf(w, &p[0]).into_iter().for_each(|player| PartitionManager_undoRevealMapForPlayerPermanently(w, player))
}
pub(crate) fn doShroudMapEntire(w: &mut Now, p: &[Parameter]) {
    eachOf(w, &p[0]).into_iter().for_each(|player| PartitionManager_shroudMapForPlayer(w, player))
}
/// Where a look with a name goes to, how far, and for whom
fn placeOfReveal(w: &mut Now, look: &AsciiString) -> Option<(Coord3D, Real, u128)> {
    let reveal = engine(w).m_namedReveals.iter().find(|it| it.m_revealName == *look)?.clone();
    let (_, pos) = waypointNamed(w, &reveal.m_waypointName)?;
    let player = ScriptEngine::getPlayerFromAsciiString(w, &reveal.m_playerName)?;
    // A look at the map that has a name is for all of a party.
    let players = crate::party::together(w, player).iter().flatten().fold(0, |all, player| all | Players::of(w[*player].m_playerIndex).0);
    Some((pos, reveal.m_radiusToReveal, players))
}
pub(crate) fn doRevealMapAtWaypointPermanent(w: &mut Now, p: &[Parameter]) {
    let look = p[3].getString();
    // Will fail if there's already one in existence of the same name.
    if !engine(w).m_namedReveals.iter().any(|it| it.m_revealName == *look) {
        let reveal = NamedReveal {
            m_revealName: look.clone(),
            m_waypointName: p[0].getString().clone(),
            m_radiusToReveal: p[1].getReal(),
            m_playerName: p[2].getString().clone(),
        };
        w.the_mut::<ScriptEngine>().m_namedReveals.push(reveal)
    }
    if let Some((pos, radius, players)) = placeOfReveal(w, look) {
        PartitionManager_doShroudReveal(w, &pos, radius, players)
    }
}
pub(crate) fn doUndoRevealMapAtWaypointPermanent(w: &mut Now, p: &[Parameter]) {
    let look = p[0].getString();
    if let Some((pos, radius, players)) = placeOfReveal(w, look) {
        PartitionManager_undoShroudReveal(w, &pos, radius, players)
    }
    let all = &mut w.the_mut::<ScriptEngine>().m_namedReveals;
    if let Some(at) = all.iter().position(|it| it.m_revealName == *look) {
        all.remove(at);
    }
}
pub(crate) fn doBorderSwitch(w: &mut Now, p: &[Parameter]) {
    TerrainLogic_setActiveBoundary(w, p[0].getInt())
}
pub(crate) fn doWaterChangeHeight(w: &mut Now, p: &[Parameter]) {
    if let Some(water) = w.the::<TerrainLogic>().getWaterHandleByName(p[0].getString()) {
        ground::setWaterHeight(w, water, p[1].getReal(), 999_999.9, true)
    }
}
pub(crate) fn doWaterChangeHeightOverTime(w: &mut Now, p: &[Parameter]) {
    if let Some(water) = w.the::<TerrainLogic>().getWaterHandleByName(p[0].getString()) {
        ground::changeWaterHeightOverTime(w, water, p[1].getReal(), p[2].getReal(), p[3].getReal())
    }
}
pub(crate) fn deleteAllUnmanned(w: &mut Now, _: &[Parameter]) {
    for obj in allObjects(w).collect::<Vec<_>>() {
        if w[obj].isDisabledByType(DisabledType::DISABLED_UNMANNED) {
            TheGameLogic_destroyObject(w, obj)
        }
    }
}

// ---- The end ----

pub(crate) fn doVictory(w: &mut Now, _: &[Parameter]) {
    w.the_mut::<ScriptEngine>().startEndGameTimer()
}
pub(crate) fn doDefeat(w: &mut Now, _: &[Parameter]) {
    let it = w.the_mut::<ScriptEngine>();
    it.m_isLost = true;
    it.startEndGameTimer()
}
pub(crate) fn doQuickVictory(w: &mut Now, _: &[Parameter]) {
    w.the_mut::<ScriptEngine>().m_endGameTimer = 1
}
pub(crate) fn doLocalDefeat(w: &mut Now, _: &[Parameter]) {
    let it = w.the_mut::<ScriptEngine>();
    it.m_shownMPLocalDefeatWindow = true;
    it.startCloseWindowTimer()
}

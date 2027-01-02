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

//! Translated to Rust and changed: class Team of Team.cpp: what scripts and computer players ask of a team and do with it. Who is in it and how one team sees another stands in `object` (team.rs), how it ends in `players`.
//!
//! A team has no turn. All of this is done by others: by scripts in HEAD, by players in PLAYERS, one after the other.

use crate::TeamPrototypeMembers;
use bitflags::KindOfMaskType;
use damage::ObjectDamage;
use enums::*;
use math::basetype::Coord3D;
use object::*;
use players::{TeamMembers, isStanding};
use text::AsciiString;
use world::{Idx, Now, W};

#[members::members(States)]
impl Team {
    // ---- its states

    /// A team is considered created when set active.
    pub fn setActive(w: &mut Now, this: Idx<Team>) {
        if !w[this].m_active {
            (w[this].m_created, w[this].m_active) = (true, true)
        }
    }
    pub fn setState(w: &mut Now, this: Idx<Team>, state: &AsciiString) {
        w[this].m_state = state.clone()
    }
    pub fn setRecruitable(w: &mut Now, this: Idx<Team>, recruitable: bool) {
        (w[this].m_isRecruitablitySet, w[this].m_isRecruitable) = (true, recruitable)
    }
    /// The Team doesn't change, it just starts to return a different answer when you ask for the controlling player. So all teams of its kind go with it.
    pub fn setControllingPlayer(w: &mut Now, this: Idx<Team>, newController: Idx<Player>) {
        TeamPrototype::setControllingPlayer(w, w[this].m_proto, newController);
        // Tell all members to redo their looking status, as their Player has changed, but they don't know.
        for obj in all(w, this) {
            Object_handlePartitionCellMaintenance(w, obj)
        }
    }
    pub fn setAttackPriorityName(w: &mut Now, this: Idx<Team>, name: &AsciiString) {
        let proto = w[this].m_proto;
        w[proto].m_attackPriorityName = name.clone()
    }

    // ---- whom it attacks, and what it thinks of others

    /// Only ai players do common attack, and not an easy one.
    pub fn setTeamTargetObject(w: &mut Now, this: Idx<Team>, target: Option<Obj>) {
        let Some(target) = target else {
            w[this].m_commonAttackTarget = ObjectID::INVALID_ID;
            return;
        };
        let player = Team::getControllingPlayer(w, this);
        if w[player].m_playerType == PlayerType::PLAYER_COMPUTER && Player_getPlayerDifficulty(w, player) != GameDifficulty::DIFFICULTY_EASY {
            w[this].m_commonAttackTarget = w.getID(target)
        }
    }
    /// The original forgets a target that it must not attack any more when somebody asks. Here it is only not given: whoever asks has his own turn.
    pub fn getTeamTargetObject(w: &W, this: Idx<Team>) -> Option<Obj> {
        use ObjectStatusTypes as S;
        let target = w.findObjectByID(w[this].m_commonAttackTarget)?;
        let him = &w[target];
        // If the enemy unit is stealthed and not detected, then we can't attack it!
        let isHidden = him.testStatus(S::OBJECT_STATUS_STEALTHED) && !him.testStatus(S::OBJECT_STATUS_DETECTED) && !him.testStatus(S::OBJECT_STATUS_DISGUISED);
        // It is just generally bad to have an aircraft as the team target. Let team members acquire aircraft individually.  jba. [8/27/2003]
        let flies = !math::basetype::RTS::GENERALS() && Object::isKindOf(w, target, KindOfType::KINDOF_AIRCRAFT);
        // A target that has entered a building or vehicle: stop targeting.
        (!isHidden && !flies && !him.isEffectivelyDead() && him.m_containedBy.is_none()).then_some(target)
    }
    pub fn setOverrideTeamRelationship(w: &mut Now, this: Idx<Team>, teamID: u32, r: Relationship) {
        if teamID != 0 {
            w[this].m_teamRelations.insert(teamID, r);
            w.the_mut::<PlayerList>().m_hasTeamRelations = true
        }
    }
    /// Without a team all of them.
    pub fn removeOverrideTeamRelationship(w: &mut Now, this: Idx<Team>, teamID: Option<u32>) -> bool {
        let all = &mut w[this].m_teamRelations;
        match teamID {
            Some(id) => all.remove(&id).is_some(),
            None => !std::mem::take(all).is_empty(),
        }
    }
    pub fn setOverridePlayerRelationship(w: &mut Now, this: Idx<Team>, playerIndex: u8, r: Relationship) {
        w[this].m_playerRelations.insert(playerIndex, r);
        w.the_mut::<PlayerList>().m_hasTeamRelations = true
    }
    pub fn removeOverridePlayerRelationship(w: &mut Now, this: Idx<Team>, playerIndex: Option<u8>) -> bool {
        let all = &mut w[this].m_playerRelations;
        match playerIndex {
            Some(player) => all.remove(&player).is_some(),
            None => !std::mem::take(all).is_empty(),
        }
    }

    // ---- who is in it

    /// Adds to `counts` how many of its objects are like each of `things`. One that is like several of them counts for the first.
    pub fn countObjectsByThingTemplate(
        w: &W,
        this: Idx<Team>,
        things: &[ThingTemplateRef],
        ignoreDead: bool,
        ignoreUnderConstruction: bool,
        counts: &mut [i32],
    ) {
        for obj in Team::members(w, this) {
            let row = &w[obj];
            if ignoreDead && row.isEffectivelyDead() || ignoreUnderConstruction && row.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
                continue;
            }
            if let Some(at) = things.iter().position(|thing| rules(w).isEquivalentTo(row.m_template, *thing)) {
                counts[at] += 1
            }
        }
    }
    pub fn countBuildings(w: &W, this: Idx<Team>) -> i32 {
        Team::members(w, this).filter(|obj| Object::isKindOf(w, *obj, KindOfType::KINDOF_STRUCTURE)).count() as i32
    }
    pub fn countObjects(w: &W, this: Idx<Team>, setMask: KindOfMaskType, clearMask: KindOfMaskType) -> i32 {
        Team::members(w, this).filter(|obj| Object::getTemplate(w, *obj).m_kindof.testSetAndClear(setMask, clearMask)).count() as i32
    }
    pub fn hasAnyBuildings(w: &W, this: Idx<Team>, kindOf: KindOfMaskType) -> bool {
        Team::members(w, this).any(|obj| {
            let kinds = Object::getTemplate(w, obj).m_kindof;
            isStanding(w, obj) && kinds.test(KindOfType::KINDOF_STRUCTURE) && kinds.testForAll(kindOf)
        })
    }
    pub fn hasAnyUnits(w: &W, this: Idx<Team>) -> bool {
        Team::members(w, this).any(|obj| Team::isUnit(w, obj))
    }
    pub fn hasAnyObjects(w: &W, this: Idx<Team>) -> bool {
        Team::members(w, this).any(|obj| Team::countsAsObject(w, obj))
    }
    pub fn hasAnyBuildFacility(w: &W, this: Idx<Team>) -> bool {
        Team::members(w, this).any(|obj| Object::getTemplate(w, obj).m_isBuildFacility)
    }
    /// Non-ai things are idle, and so are the dead.
    pub fn isIdle(w: &W, this: Idx<Team>) -> bool {
        Team::members(w, this).all(|obj| w[obj].isEffectivelyDead() || w[obj].m_ai.is_none_or(|ai| AIInterface::isIdle(w, ai)))
    }
    /// this doesn't actually calculate the team position, but rather estimates it by returning the position of the first member of the team
    pub fn getEstimateTeamPosition(w: &W, this: Idx<Team>) -> Option<Coord3D> {
        Team::members(w, this).next().map(|obj| *w[obj].getPosition())
    }

    // ---- what happens to all of them

    pub fn healAllObjects(w: &mut Now, this: Idx<Team>) {
        for obj in all(w, this) {
            Object::healCompletely(w, obj)
        }
    }
    /// this doesn't actually delete the team, it deletes the members of the team. the team itself will be deleted in updateState.
    pub fn deleteTeam(w: &mut Now, this: Idx<Team>, ignoreDead: bool) {
        // If this Team is the Player's default team, we need to Evacuate everyone or else Garrisoned buildings will fall victim to this deletion as well, since they were added to the Default when captured. Design intends with
        // this script to kill the people out from inside.
        if w[Team::getControllingPlayer(w, this)].m_defaultTeam == Some(this) {
            Team::evacuateTeam(w, this)
        }
        for obj in all(w, this) {
            if !(ignoreDead && w[obj].isEffectivelyDead()) {
                TheGameLogic_destroyObject(w, obj)
            }
        }
    }
    /// Without an amount they die.
    pub fn damageTeamMembers(w: &mut Now, this: Idx<Team>, amount: Real) {
        for obj in all(w, this) {
            if !isStanding(w, obj) {
                continue;
            }
            // do max amount of damage to object
            if amount < 0.0 {
                Object_kill(w, obj)
            } else {
                let in_ = DamageInfoInput {
                    m_damageType: DamageType::DAMAGE_UNRESISTABLE,
                    m_deathType: DeathType::DEATH_NORMAL,
                    m_amount: amount,
                    ..Default::default()
                };
                Object_attemptDamage(w, obj, &mut DamageInfo { in_, ..Default::default() })
            }
        }
    }
    /// Transfer our units to new team.
    pub fn transferUnitsTo(w: &mut Now, this: Idx<Team>, newTeam: Idx<Team>) {
        if this != newTeam {
            for obj in all(w, this) {
                Object_setTeam(w, obj, Some(newTeam))
            }
        }
    }
    /// Team's destructor.
    pub fn deleteInstance(w: &mut Now, this: Idx<Team>) {
        let id = w[this].m_id;
        // TeamFactory::teamAboutToBeDeleted
        if w.the::<PlayerList>().m_hasTeamRelations {
            for team in w.all::<Team>().collect::<Vec<_>>() {
                Team::removeOverrideTeamRelationship(w, team, Some(id));
            }
            w.the_mut::<PlayerList>().m_teamRelations.iter_mut().for_each(|all| _ = all.remove(&id))
        }
        ScriptEngine_notifyOfTeamDestruction(w, this);
        // The original keeps the pointer to the team that is gone: a house was the only one in it, and now those are in there who have captured it.
        let instead = w[Team::getControllingPlayer(w, this)].m_defaultTeam.filter(|team| *team != this);
        GarrisonContain_forgetTeam(w, this, instead);
        // Tell the players a team is going away.
        for player in w.the::<PlayerList>().m_players.clone() {
            AIPlayer_aiPreTeamDestroy(w, player, this);
            // The original keeps the pointer to the team that is gone.
            if w[player].m_defaultTeam == Some(this) {
                w[player].m_defaultTeam = None
            }
        }
        for obj in all(w, this) {
            Object_setTeam(w, obj, None)
        }
        let proto = w[this].m_proto;
        w[proto].m_teamInstances.retain(|team| *team != this);
        w.give_back(this)
    }

    /// Try to recruit a unit from other teams of this player.
    pub fn tryToRecruit(w: &Now, this: Idx<Team>, tTemplate: ThingTemplateRef, teamHome: &Coord3D, maxDist: Real) -> Option<Obj> {
        let myPlayer = Team::getControllingPlayer(w, this);
        let myPriority = Team::getTemplateInfo(w, this).m_productionPriority;
        // it might be ok, if tTemplate is really just a "build-variations" template...
        let variations = &rules(w).TheThingFactory[tTemplate].m_buildVariations;
        let isWanted = |is: ThingTemplateRef| rules(w).isEquivalentTo(is, tTemplate) || variations.contains(&rules(w).TheThingFactory[is].m_nameString);
        // Each team in the making asks again and again for each that it lacks, and mostly there is none of the kind.
        if belongings(w, myPlayer).is_some_and(|his| !his.kinds.iter().any(|kind| isWanted(kind.template))) {
            return None;
        }
        let mut candidates: Vec<Obj> = Player::objects(w, myPlayer).filter(|obj| isWanted(w[*obj].m_template)).collect();
        // The original goes over the list of all objects, in which the newest is the first.
        candidates.sort_by_key(|obj| std::cmp::Reverse(w.number(*obj)));
        let (mut distSqr, mut recruit) = (maxDist * maxDist, None);
        for obj in candidates {
            let Some(team) = w[obj].m_team else { continue };
            // Team is building, so don't steal it's members yet.
            if !w[team].m_active || Team::getTemplateInfo(w, team).m_productionPriority >= myPriority {
                continue;
            }
            // Default team always recruitable.
            let isDefaultTeam = w[myPlayer].m_defaultTeam == Some(team);
            // Check & see if individual team has been marked for recruitability.
            let isRecruitable =
                if w[team].m_isRecruitablitySet { w[team].m_isRecruitable } else { isDefaultTeam || Team::getTemplateInfo(w, team).m_isAIRecruitable };
            // Don't recruit held units.
            if !isRecruitable || w[obj].m_ai.is_some_and(|ai| !w[ai].m_isRecruitable) || w[obj].isDisabledByType(DisabledType::DISABLED_HELD) {
                continue;
            }
            let pos = w[obj].getPosition();
            let (dx, dy) = (teamHome.x - pos.x, teamHome.y - pos.y);
            let dist = dx * dx + dy * dy;
            if isDefaultTeam && recruit.is_none() {
                distSqr = dist
            }
            if dist <= distSqr {
                (recruit, distSqr) = (Some(obj), dist)
            }
        }
        recruit
    }

    // ---- where they are: areas of the map, for scripts

    /// All members entered the area
    pub fn didAllEnter(w: &Now, this: Idx<Team>, pTrigger: PolygonTriggerRef, whichToConsider: u32) -> bool {
        // If any units entered or exited, they set this flag.
        let mut entered = false;
        w[this].m_enteredOrExited
            && considered(w, this, whichToConsider).all(|obj| {
                let enters = Object::didEnter(w, obj, pTrigger);
                entered |= enters;
                enters || Object::isInside(w, obj, pTrigger)
            })
            && entered
    }
    /// One member entered the area
    pub fn didPartialEnter(w: &Now, this: Idx<Team>, pTrigger: PolygonTriggerRef, whichToConsider: u32) -> bool {
        w[this].m_enteredOrExited && considered(w, this, whichToConsider).any(|obj| Object::didEnter(w, obj, pTrigger))
    }
    /// One member exited the area
    pub fn didPartialExit(w: &Now, this: Idx<Team>, pTrigger: PolygonTriggerRef, whichToConsider: u32) -> bool {
        w[this].m_enteredOrExited && considered(w, this, whichToConsider).any(|obj| Object::didExit(w, obj, pTrigger))
    }
    /// All members exited the area
    pub fn didAllExit(w: &Now, this: Idx<Team>, pTrigger: PolygonTriggerRef, whichToConsider: u32) -> bool {
        let mut exited = false;
        w[this].m_enteredOrExited
            && considered(w, this, whichToConsider).all(|obj| {
                let exits = Object::didExit(w, obj, pTrigger);
                exited |= exits;
                exits || !Object::isInside(w, obj, pTrigger)
            })
            && exited
    }
    /// All members are inside the area. Empty teams are not inside, nor those of whom nobody is considered.
    pub fn allInside(w: &Now, this: Idx<Team>, pTrigger: PolygonTriggerRef, whichToConsider: u32) -> bool {
        let mut all = considered(w, this, whichToConsider).map(|obj| Object::isInside(w, obj, pTrigger)).peekable();
        Team::hasAnyObjects(w, this) && all.peek().is_some() && all.all(|inside| inside)
    }
    /// One or more in, one or more out.
    pub fn someInsideSomeOutside(w: &Now, this: Idx<Team>, pTrigger: PolygonTriggerRef, whichToConsider: u32) -> bool {
        let (mut inside, mut outside) = (false, false);
        considered(w, this, whichToConsider).for_each(|obj| if Object::isInside(w, obj, pTrigger) { inside = true } else { outside = true });
        inside && outside
    }

    // ---- its scripts

    pub fn notifyTeamOfObjectDeath(w: &mut Now, this: Idx<Team>) {
        runScript(w, this, |info| &info.m_scriptOnUnitDestroyed)
    }
    /// Clears m_enteredExited, checks & clears m_created, and runs the scripts for what has happened to it.
    pub fn updateState(w: &mut Now, this: Idx<Team>) {
        w[this].m_enteredOrExited = false;
        if !w[this].m_active {
            return;
        }
        let hasOnDestroyed = !Team::getTemplateInfo(w, this).m_scriptOnDestroyed.is_empty();
        if std::mem::take(&mut w[this].m_created) {
            runScript(w, this, |info| &info.m_scriptOnCreate);
            // Set up info for the onDestroyed script, if needed.
            if hasOnDestroyed {
                let share = Team::getTemplateInfo(w, this).m_destroyedThreshold;
                let team = &mut w[this];
                team.m_curUnits += team.m_members.len() as i32;
                let units = team.m_curUnits;
                team.m_destroyThreshold = math::real::toInt(units as Real - units as Real * share).min(units - 1).max(0)
            }
        }

        // Do enemy sighted/on clear checks.
        if w[this].m_checkEnemySighted {
            let (anyAliveInTeam, seeEnemy) = looksForEnemies(w, this);
            let team = &mut w[this];
            (team.m_prevSeeEnemy, team.m_seeEnemy) = (team.m_seeEnemy, seeEnemy);
            // If we're all dead, don't do all clear.
            if anyAliveInTeam && team.m_prevSeeEnemy != seeEnemy {
                runScript(w, this, |info| if seeEnemy { &info.m_scriptOnEnemySighted } else { &info.m_scriptOnAllClear })
            }
        }

        // Do onDestroyed checks.
        if hasOnDestroyed {
            let units = Team::members(w, this).filter(|obj| !w[*obj].isEffectivelyDead()).count() as i32;
            let team = &mut w[this];
            if std::mem::replace(&mut team.m_curUnits, units) != units && units <= team.m_destroyThreshold {
                runScript(w, this, |info| &info.m_scriptOnDestroyed);
                w[this].m_destroyThreshold = -1 // don't trigger again.
            }
        }

        // Do onIdle checks.
        if !Team::getTemplateInfo(w, this).m_scriptOnIdle.is_empty() {
            let (anyAliveInTeam, isIdle) = allAreIdle(w, this);
            if anyAliveInTeam && isIdle && w[this].m_wasIdle {
                runScript(w, this, |info| &info.m_scriptOnIdle)
            }
            w[this].m_wasIdle = isIdle
        }
    }
    /// Does the condition succeed? If so, run it. If it is a run once script, also mark that we shouldn't run it again.
    pub fn updateGenericScripts(w: &mut Now, this: Idx<Team>) {
        // Sixty-four computer players have hundreds of teams with some, in each turn, and as many without.
        if !w[this].m_shouldAttemptGenericScript.contains(&true) {
            return;
        }
        let proto = w[this].m_proto;
        if w[proto].m_genericScripts.is_empty() {
            w[proto].m_genericScripts = w[proto].m_teamTemplate.m_teamGenericScripts.iter().map(|name| scriptNumber(w, name)).collect()
        }
        for i in 0..GENERIC_SCRIPTS {
            if !w[this].m_shouldAttemptGenericScript[i] {
                continue;
            }
            let script = w[proto].m_genericScripts[i];
            if script == NO_SCRIPT {
                w[this].m_shouldAttemptGenericScript[i] = false;
                continue;
            }
            if ScriptEngine_evaluateConditions(w, script, Some(this), None) {
                if ScriptEngine_getScript(w, script).m_isOneShot {
                    w[this].m_shouldAttemptGenericScript[i] = false
                }
                let name = Team::getTemplateInfo(w, this).m_teamGenericScripts[i].clone();
                ScriptEngine_executeActionsOf(w, &name, Some(this))
            }
        }
    }
}

/// Or NO_SCRIPT
pub(crate) fn scriptNumber(w: &W, name: &AsciiString) -> u32 {
    if name.is_empty() { NO_SCRIPT } else { ScriptEngine_findScript(w, name).unwrap_or(NO_SCRIPT) }
}
/// For what changes the list while one goes over it
fn all(w: &W, this: Idx<Team>) -> Vec<Obj> {
    Team::members(w, this).collect()
}
/// The questions about areas ask only of these. Things without ai should consider themselves ground units.
fn considered<'w>(w: &'w Now, this: Idx<Team>, whichToConsider: u32) -> impl Iterator<Item = Obj> + 'w {
    Team::members(w, this).filter(move |obj| {
        let surfaces = match w[*obj].m_ai {
            Some(ai) => w[ai].m_locomotorSet.map_or(0, |set| w[set].m_validLocomotorSurfaces as u32),
            None => LocomotorSurfaceType::LOCOMOTORSURFACE_GROUND.0 as u32,
        };
        // locoSetMatches: 1 is for what drives on the ground, 2 for what flies
        let which = whichToConsider & 1 | (whichToConsider & 2) << 2;
        which & surfaces != 0 && !w[*obj].isEffectivelyDead() && !Object::isKindOf(w, *obj, KindOfType::KINDOF_INERT)
    })
}
fn runScript(w: &mut Now, this: Idx<Team>, which: impl Fn(&TeamTemplateInfo) -> &AsciiString) {
    let name = which(Team::getTemplateInfo(w, this)).clone();
    if !name.is_empty() {
        ScriptEngine_runScript(w, &name, Some(this))
    }
}
/// Whether anybody of the team is alive who has an AI, and whether none of them is at work
fn allAreIdle(w: &W, this: Idx<Team>) -> (bool, bool) {
    let mut anyAliveInTeam = false;
    let isIdle = Team::members(w, this).filter(|obj| !w[*obj].isEffectivelyDead()).filter_map(|obj| w[obj].m_ai).all(|ai| {
        anyAliveInTeam = true;
        AIInterface::isIdle(w, ai)
    });
    (anyAliveInTeam, isIdle)
}
/// Whether anybody of the team is alive, and whether one of them has an enemy in sight.
fn looksForEnemies(w: &W, this: Idx<Team>) -> (bool, bool) {
    const OFF_MAP: u8 = Object_ObjectPrivateStatusBits::OFF_MAP.0 as u8;
    let enemies = w.the::<PlayerList>().enemiesOf(w[this].m_player);
    let mut anyAliveInTeam = false;
    let seeEnemy = Team::members(w, this).filter(|obj| !w[*obj].isEffectivelyDead()).any(|obj| {
        anyAliveInTeam = true;
        // only consider enemies, and only stuff that is not dead
        let isEnemy = |it: Obj| {
            let isOnSameMap = (w[it].m_privateStatus ^ w[obj].m_privateStatus) & OFF_MAP == 0;
            Object::getRelationship(w, obj, it) == Relationship::ENEMIES && !w[it].isEffectivelyDead() && isOnSameMap
        };
        getClosestObjectOf(w, enemies, Around::Thing(obj), w[obj].m_visionRange, DistanceCalculationType::FROM_CENTER_2D, isEnemy).is_some()
    });
    (anyAliveInTeam, seeEnemy)
}

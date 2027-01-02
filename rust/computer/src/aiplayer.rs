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

//! Translated to Rust and changed: of AIPlayer.cpp what a computer player does in each frame, how it makes its teams, and what it learns and buys.

use crate::*;
use economy::{BuildAssistant, ProductionUpdate};
use math::basetype::REAL_TO_INT;
use members::members;
use text::AsciiString;

/// Of one kind of team that scripts order no more than so many wait to be built. This is not in the C++. There a map that orders a team again when the last one is destroyed can make the game stand still, as that of the laser general does in
/// the challenge: the script is asked for each team of the kind, and one that waits has nobody in it and counts as destroyed, so whenever the script is switched on again there are twice as many.
pub const MOST_WAITING_TEAMS: usize = 500;

/// Who plays for a player from now on. Player::setPlayerType
pub fn newAIPlayer(w: &mut Now, player: Idx<Player>, isSkirmish: bool) -> Idx<AIPlayer> {
    let ai = freshAIPlayer(w, player);
    // turn off ai production by default, and on in a skirmish.
    w[player].m_canBuildUnits = isSkirmish;
    let this = if isSkirmish { w.add_free(AISkirmishPlayer { base: ai, ..Default::default() }).up() } else { w.add_free(ai) };
    w[player].m_ai = Some(this);
    this
}
pub(crate) fn freshAIPlayer(w: &W, player: Idx<Player>) -> AIPlayer {
    AIPlayer {
        m_player: player,
        m_playerIndex: w[player].m_playerIndex,
        m_frameLastBuildingBuilt: w.getFrame(),
        m_difficulty: ScriptEngine_getGlobalDifficulty(w),
        m_teamSeconds: REAL_TO_INT(rules(w).TheAIData.m_teamSeconds),
        ..Default::default()
    }
}

/// Of a thing that a computer wants to train: None when it has no factory for it, and else whether one of them has nothing to do
pub type Factories = Vec<(ThingTemplateRef, Option<bool>)>;

#[members]
impl AIPlayer {
    pub fn isSkirmishAI(w: &W, this: Idx<AIPlayer>) -> bool {
        w.is::<AISkirmishPlayer>(this)
    }
    /// Perform computer-controlled player AI
    pub fn update(w: &mut Now, this: Idx<AIPlayer>) {
        // Not in the C++: the fourth level thinks for itself, and uses of all this what it needs.
        if let Some(brutal) = w.down::<AIPlayer, AISkirmishPlayer>(this).filter(|_| AISkirmishPlayer::isBrutal(w, this)) {
            Self::checkReadyTeams(w, this);
            Self::checkQueuedTeams(w, this);
            Self::queueUnitsOfBrutal(w, this);
            if AISkirmishPlayer::buildsOn(w) {
                w.timed("doBaseBuilding", |w| Self::doBaseBuilding(w, this));
                w.timed("grow", |w| Self::grow(w, this))
            }
            return AISkirmishPlayer::playBrutal(w, brutal);
        }
        let standIn = w.down::<_, StandInPlayer>(this);
        if let Some(this) = standIn {
            if StandInPlayer::holds(w, this) {
                return;
            }
            StandInPlayer::beforeTurn(w, this)
        }
        w.timed("doBaseBuilding", |w| Self::doBaseBuilding(w, this)); // See if it's time to build another building.
        w.timed("checkReadyTeams", |w| Self::checkReadyTeams(w, this)); // See if any teams are ready to start.
        w.timed("checkQueuedTeams", |w| Self::checkQueuedTeams(w, this)); // See if any teams are complete.
        w.timed("doTeamBuilding", |w| Self::doTeamBuilding(w, this)); // See if it's time to start another team.
        w.timed("doUpgradesAndSkills", |w| Self::doUpgradesAndSkills(w, this)); // See if it's time to build an upgrade or buy a skill.
        w.timed("grow", |w| Self::grow(w, this)); // Not in the C++: among more than eight it builds on.
        Self::updateBridgeRepair(w, this); // Handle any bridge repairs.
        standIn.into_iter().for_each(|this| StandInPlayer::leadRest(w, this))
    }
    /// Whom it is after. In a mission the scripts say it.
    pub fn getAiEnemy(w: &mut Now, this: Idx<AIPlayer>) -> Option<Idx<Player>> {
        w.down::<AIPlayer, AISkirmishPlayer>(this).and_then(|this| AISkirmishPlayer::getAiEnemy(w, this))
    }

    // ---- training

    /// Search the computer player's buildings for one that can build what the order wants, and start training the unit.
    /// If busyOK, it will queue a unit even if one is building: for a team that is `m_priorityBuild`.  This lets script invoked teams "push" to the front of the queue.
    pub fn startTraining(w: &mut Now, this: Idx<AIPlayer>, team: usize, order: usize) {
        let queued = &w[this].m_teamBuildQueue[team];
        let (thing, busyOK) = (queued.m_workOrders[order].m_thing, queued.m_priorityBuild);
        // Not in the C++: what is put aside for something that earns is no soldier's.
        let (aside, fetches) = (Self::putAside(w, this), queued.m_workOrders[order].m_isResourceGatherer);
        if aside > 0 && !fetches && !rules(w).thing(thing).isKindOf(KindOfType::KINDOF_DOZER) {
            let player = w[this].m_player;
            if w[player].m_money.countMoney() < aside + ThingTemplate::calcCostToBuild(w, thing, Some(player)) as u32 {
                return;
            }
        }
        let Some(factory) = Self::findFactory(w, this, thing, busyOK) else { return };
        let Some(production) = ProductionUpdate::of(w, factory) else { return };
        let productionID = ProductionUpdate::requestUniqueUnitID(w, production);
        if ProductionUpdate::queueCreateUnit(w, production, thing, productionID) {
            w[this].m_teamBuildQueue[team].m_workOrders[order].m_factoryID = w.getID(factory)
        }
    }
    /// Search the computer player's buildings for one that can build the given request.
    /// If busyOK is true, it will return a busy factory if there are no idle ones.
    pub fn findFactory(w: &mut Now, this: Idx<AIPlayer>, thing: ThingTemplateRef, busyOK: bool) -> Option<Obj> {
        Self::factoryFor(w, this, thing).filter(|(_, isIdle)| *isIdle || busyOK).map(|(factory, _)| factory)
    }
    /// One that can build it, and whether it has nothing to do. Only where all are busy it is a busy one.
    fn factoryFor(w: &mut Now, this: Idx<AIPlayer>, thing: ThingTemplateRef) -> Option<(Obj, bool)> {
        let player = w[this].m_player;
        let mut busyFactory = None; // We prefer a factory that isn't busy.
        for i in 0..w[player].m_pBuildList.len() {
            let Some(factory) = w.findObjectByID(w[player].m_pBuildList[i].m_objectID) else { continue };
            if Object::getControllingPlayer(w, factory) != Some(player) {
                w[player].m_pBuildList[i].m_objectID = ObjectID::INVALID_ID;
                continue;
            }
            // ignore buildings that are under construction, or that are being sold.
            if hasStatus(w, factory, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) || hasStatus(w, factory, ObjectStatusTypes::OBJECT_STATUS_SOLD) {
                continue;
            }
            // If it doesn't produce, or not this one, continue.
            let Some(production) = ProductionUpdate::of(w, factory) else { continue };
            if Self::isNoSchoolFor(w, this, factory, thing) {
                continue; // Not in the C++: a barracks for hackers alone
            }
            if !BuildAssistant::isPossibleToMakeUnit(w, factory, thing) {
                continue;
            }
            if w[production].m_productionCount == 0 {
                return Some((factory, true)); // found a not busy factory.
            }
            busyFactory = Some((factory, false))
        }
        // We didn't find an idle factory, so return the busy one.
        busyFactory
    }

    /// Invoked when a unit I am training comes into existence
    pub fn onUnitProduced(w: &mut Now, this: Idx<AIPlayer>, factory: Option<Obj>, unit: Obj) {
        // factory could be NULL at the start of the game.
        let Some(factory) = factory else { return };
        let id = w.getID(factory);
        let isIt = |order: &WorkOrder| {
            order.m_factoryID == id && order.m_numCompleted < order.m_numRequired && rules(w).isEquivalentTo(w[unit].m_template, order.m_thing)
        };
        let places = w[this].m_teamBuildQueue.iter().enumerate();
        // Not set in the C++. See docs/order.md: a new dozer neither becomes the one that repairs nor makes the computer build at once.
        let mut supplyTruck = true;
        if let Some((at, i)) = places.filter_map(|(at, team)| Some((at, team.m_workOrders.iter().position(isIt)?))).next() {
            let unitID = w.getID(unit);
            let team = &mut w[this].m_teamBuildQueue[at];
            // found associated order, mark it complete. no longer using this factory.
            let it = &mut team.m_workOrders[i];
            it.m_numCompleted += 1;
            it.m_factoryID = ObjectID::INVALID_ID;
            let isResourceGatherer = it.m_isResourceGatherer;
            if team.m_reinforcement {
                team.m_reinforcementID = unitID
            }
            // put new unit into the team under construction
            if let Some(team) = team.m_team {
                Object_setTeam(w, unit, Some(team));
                if let (Some(home), Some(ai)) = (homeOf(w, team), w[unit].m_ai) {
                    let path = vec![w[ai].m_stateMachine.m_goalPosition, home];
                    order(
                        w,
                        unit,
                        AICommandParms {
                            m_coords: path,
                            ..AICommandParms::new(AICommandType::AICMD_FOLLOW_EXITPRODUCTION_PATH, CommandSourceType::CMD_FROM_AI)
                        },
                    )
                }
            }
            // tell it to start gathering resources. Here is the special bit for this exit style, force wanting on SupplyTruck types
            if let Some(truck) = Object::getSupplyTruckAI(w, unit) {
                supplyTruck = isResourceGatherer;
                SupplyTruckInterface::setForceWantingState(w, truck, supplyTruck);
                if supplyTruck {
                    Self::assignGatherer(w, this, unit)
                }
            }
        }
        if !supplyTruck && Object::isKindOf(w, unit, KindOfType::KINDOF_DOZER) {
            if w[this].m_dozerQueuedForRepair {
                (w[this].m_repairDozer, w[this].m_dozerQueuedForRepair) = (w.getID(unit), false)
            } else {
                (w[this].m_buildDelay, w[this].m_structureTimer) = (0, 1)
            }
        }
        w[this].m_teamDelay = 0 // Cause the update queues & selection to happen immediately.
    }

    // ---- the queues

    fn newTeamInQueue(w: &mut Now, this: Idx<AIPlayer>, team: Option<Idx<Team>>, m_workOrders: Vec<WorkOrder>) -> TeamInQueue {
        let now = w.getFrame();
        w[this].m_teamsQueued += 1;
        TeamInQueue { m_team: team, m_workOrders, m_frameStarted: now, m_number: w[this].m_teamsQueued, ..Default::default() }
    }
    /// A single unit for the default team, in front of the queue
    pub fn queueOne(w: &mut Now, this: Idx<AIPlayer>, order: WorkOrder) {
        let team = w[w[this].m_player].m_defaultTeam;
        let queued = Self::newTeamInQueue(w, this, team, vec![order]);
        w[this].m_teamBuildQueue.insert(0, TeamInQueue { m_priorityBuild: true, ..queued });
        w[this].m_teamDelay = 0
    }
    /// TeamInQueue's destructor: If we have a team, activate it.  If it is empty, Team.cpp will remove empty active teams.
    fn drop(w: &mut Now, queued: TeamInQueue) {
        // Reinforcements go over to another team, and theirs is gone when it had nobody else.
        if let Some(team) = queued.m_team.filter(|team| w.isThere(*team)) {
            Team::setActive(w, team)
        }
    }
    /// The computer player goes, and with him both queues.
    pub(crate) fn dropQueues(w: &mut Now, this: Idx<AIPlayer>) {
        let ai = &mut w[this];
        let queued: Vec<TeamInQueue> = ai.m_teamBuildQueue.drain(..).chain(ai.m_teamReadyQueue.drain(..)).collect();
        queued.into_iter().for_each(|queued| Self::drop(w, queued))
    }
    /// A team is about to be destroyed. The members of the team all got killed before we could finish building the team, or before we could activate it.
    /// A fault of the C++: behind one that has gone it goes on with the second one of the list.
    pub fn aiPreTeamDestroy(w: &mut Now, this: Idx<AIPlayer>, deletedTeam: Idx<Team>) {
        type Queue = fn(&mut AIPlayer) -> &mut Vec<TeamInQueue>;
        const QUEUES: [Queue; 2] = [|ai| &mut ai.m_teamBuildQueue, |ai| &mut ai.m_teamReadyQueue];
        for queue in QUEUES {
            let mut i = 0;
            while let Some(queued) = queue(&mut w[this]).get(i) {
                i += 1;
                if queued.m_team == Some(deletedTeam) {
                    let gone = queue(&mut w[this]).remove(i - 1);
                    Self::drop(w, gone);
                    i = 1
                }
            }
        }
    }
    fn clearTeamFlags(w: &mut Now, this: Idx<AIPlayer>) {
        if Self::isSkirmishAI(w, this) {
            ScriptEngine_clearTeamFlags(w)
        }
    }
    /// The script whose actions a team of this kind has to do when it is made, if it has one
    fn startScript(w: &W, team: Option<Idx<Team>>) -> Option<AsciiString> {
        let info = Team::getTemplateInfo(w, team?);
        (info.m_executeActions && ScriptEngine_hasAction(w, &info.m_productionCondition)).then(|| info.m_productionCondition.clone())
    }

    fn mayStart(w: &W, queued: &TeamInQueue) -> bool {
        // If 60 seconds passed, start anyway.
        let isExpired = queued.m_frameStarted + (seconds(w, 60) as u32) < w.getFrame();
        let (mut allIdle, mut anyIdle) = (true, false);
        if queued.m_reinforcement {
            if let Some(obj) = w.findObjectByID(queued.m_reinforcementID).filter(|obj| w[*obj].m_ai.is_some()) {
                allIdle = isIdle(w, obj);
                anyIdle = allIdle
            }
        } else if let Some(team) = queued.m_team {
            allIdle = Team::isIdle(w, team);
            anyIdle = w[team].m_members.iter().any(|obj| isIdle(w, *obj))
        }
        // With a start action, don't wait for allIdle as the team may be guarding.
        allIdle || isExpired || anyIdle && Self::startScript(w, queued.m_team).is_some()
    }
    /// For one that is still being built: somebody of it stands idle, and there is something that he can do.
    fn scriptOfIdle(w: &W, queued: &TeamInQueue) -> Option<AsciiString> {
        let team = queued.m_team?;
        // Few kinds of teams have such a script, and that is asked sooner than who of them is idle.
        let hasIdle = Team::getTemplateInfo(w, team).m_executeActions && w[team].m_members.iter().any(|obj| isIdle(w, *obj));
        if hasIdle { Self::startScript(w, Some(team)) } else { None }
    }
    /// `checkReadyTeams` and `checkQueuedTeams` would find nothing to do.
    pub(crate) fn areAllWaiting(w: &W, this: Idx<AIPlayer>) -> bool {
        let isWaiting = |queued: &TeamInQueue| !isOver(w, queued) && !isComplete(queued) && Self::scriptOfIdle(w, queued).is_none();
        w[this].m_teamReadyQueue.iter().all(|queued| !Self::mayStart(w, queued)) && w[this].m_teamBuildQueue.iter().all(isWaiting)
    }
    /// See if any ready teams have finished moving to the rally point.
    pub fn checkReadyTeams(w: &mut Now, this: Idx<AIPlayer>) {
        let mut i = 0;
        while let Some(queued) = w[this].m_teamReadyQueue.get(i) {
            i += 1;
            if !Self::mayStart(w, queued) {
                continue;
            }
            // Start the team up.
            let queued = w[this].m_teamReadyQueue.remove(i - 1);
            if queued.m_reinforcement {
                if let Some(obj) = w.findObjectByID(queued.m_reinforcementID) {
                    AIUpdateInterface_joinTeam(w, obj)
                }
            } else if let Some(team) = queued.m_team {
                // mark our completed team as "active" - this will invoke any OnCreate scripts, etc.
                Team::setActive(w, team);
                Self::clearTeamFlags(w, this)
            }
            Self::drop(w, queued);
            i = 1 // As in aiPreTeamDestroy
        }
    }
    /// See if any queued teams have finished building, or have run out of time.
    pub fn checkQueuedTeams(w: &mut Now, this: Idx<AIPlayer>) {
        // See if any teams are expired.
        let mut i = 0;
        while let Some(queued) = w[this].m_teamBuildQueue.get(i) {
            i += 1;
            if !isOver(w, queued) {
                continue;
            }
            let isReady = isMinimumBuilt(queued);
            let mut queued = w[this].m_teamBuildQueue.remove(i - 1);
            if isReady {
                // Move to ready queue
                w[this].m_teamReadyQueue.insert(0, queued)
            } else {
                Self::disband(w, &mut queued);
                Self::drop(w, queued);
                Self::clearTeamFlags(w, this)
            }
            i = 1
        }
        // See if any teams are ready.
        let mut i = 0;
        while let Some(queued) = w[this].m_teamBuildQueue.get(i) {
            i += 1;
            if isComplete(queued) {
                // Move to ready queue
                let queued = w[this].m_teamBuildQueue.remove(i - 1);
                w[this].m_teamReadyQueue.insert(0, queued);
                i = 1;
                continue;
            }
            let (team, number) = (queued.m_team, queued.m_number);
            if let Some(script) = Self::scriptOfIdle(w, queued) {
                ScriptEngine_executeActionsOf(w, &script, team);
                // The script may have changed the queue.
                let at = w[this].m_teamBuildQueue.iter().position(|it| it.m_number == number);
                i = at.map_or(w[this].m_teamBuildQueue.len(), |at| at + 1)
            }
        }
    }
    /// Disbands the team (moves units into the default team).
    fn disband(w: &mut Now, queued: &mut TeamInQueue) {
        let Some(team) = queued.m_team else { return };
        let home = w[Team::getControllingPlayer(w, team)].m_defaultTeam;
        if home != Some(team) {
            if let Some(home) = home {
                Team::transferUnitsTo(w, team, home)
            }
            queued.m_team = None;
            if !w[w[team].m_proto].m_isSingleton {
                Team::deleteInstance(w, team)
            }
        }
    }

    // ---- which team next

    /// See if it is time to start another ai team building.
    pub fn doTeamBuilding(w: &mut Now, this: Idx<AIPlayer>) {
        if let Some(this) = w.down::<_, StandInPlayer>(this)
            && StandInPlayer::makesNobody(w, this)
        {
            return;
        }
        if !w[w[this].m_player].m_canBuildUnits {
            return;
        }
        let isSkirmish = Self::isSkirmishAI(w, this);
        let (most, again) = if isSkirmish { (seconds(w, 3), seconds(w, 2)) } else { (i32::MAX, seconds(w, 5)) };
        let passed = stepsOfATurn(w) as i32;
        let ai = &mut w[this];
        // See if we are ready to start trying a team.
        if !ai.m_readyToBuildTeam {
            ai.m_teamTimer -= passed;
            if ai.m_teamTimer <= 0 {
                ai.m_readyToBuildTeam = true;
                ai.m_teamDelay = 0
            }
            ai.m_teamTimer = ai.m_teamTimer.min(most)
        }
        // This timer is to keep from banging on the logic each frame.  If something interesting happens, like a building is added or a unit finished, the timers are shortcut.
        ai.m_teamDelay -= passed;
        if ai.m_teamDelay < 1 {
            Self::queueUnits(w, this); // update the queues.
            if w[this].m_readyToBuildTeam && Self::selectTeamToBuild(w, this) {
                Self::queueUnits(w, this)
            }
            // Note that this timer gets shortcut when a unit or building is completed.
            w[this].m_teamDelay = again
        }
    }
    /// Dozers and trucks go the way of the other levels.
    fn queueUnitsOfBrutal(w: &mut Now, this: Idx<AIPlayer>) {
        w[this].m_teamDelay -= stepsOfATurn(w) as i32;
        if w[this].m_teamDelay < 1 {
            Self::queueUnits(w, this);
            w[this].m_teamDelay = seconds(w, 1)
        }
    }
    /// Check the team build list, & queue up units at any idle factories.
    pub fn queueUnits(w: &mut Now, this: Idx<AIPlayer>) {
        // Brutal says itself when it is the turn of a truck.
        if w[this].m_difficulty == GameDifficulty::DIFFICULTY_BRUTAL {
            Self::forgetWhoHasCome(w, this);
            Self::lookAfterGatherers(w, this)
        } else {
            Self::queueSupplyTruck(w, this)
        }
        Self::queueUnitsFrom(w, this, 0)
    }
    /// For the teams from this place in its queue on
    pub fn queueUnitsFrom(w: &mut Now, this: Idx<AIPlayer>, first: usize) {
        let player = w[this].m_player;
        let maxDist = rules(w).TheAIData.m_maxRecruitDistance;
        // For each member of the current team to build, try to find a faction building to build it.
        for at in first..w[this].m_teamBuildQueue.len() {
            let Some(team) = w[this].m_teamBuildQueue[at].m_team else { continue };
            let home = homeOf(w, team).or_else(|| Self::getBaseCenter(w, this));
            for i in 0..w[this].m_teamBuildQueue[at].m_workOrders.len() {
                // check if there is a unit on the map that we can steal (recruit) instead of building
                let isWaiting = |w: &Now| w[this].m_teamBuildQueue[at].m_workOrders[i].isWaitingToBuild();
                let thing = w[this].m_teamBuildQueue[at].m_workOrders[i].m_thing;
                while isWaiting(w) {
                    let from = home.unwrap_or(w[this].m_baseCenter);
                    let Some(unit) = Team::tryToRecruit(w, team, thing, &from, maxDist) else { break };
                    w[this].m_teamBuildQueue[at].m_workOrders[i].m_numCompleted += 1;
                    Object_setTeam(w, unit, Some(team));
                    match home {
                        Some(home) => moveTo(w, unit, &home),
                        None => AIUpdateInterface_aiIdle(w, unit, CommandSourceType::CMD_FROM_AI), // stop, you've been recruited.
                    }
                }
                let it = &mut w[this].m_teamBuildQueue[at].m_workOrders[i];
                if it.isWaitingToBuild() && isOutOfReach(w, player, thing) {
                    let it = &mut w[this].m_teamBuildQueue[at].m_workOrders[i];
                    it.m_numRequired = it.m_numCompleted
                }
                if isWaiting(w) {
                    // start the creation of a new unit
                    Self::startTraining(w, this, at, i)
                } else {
                    // we are under construction, verify our factory still exists
                    let factory = w.findObjectByID(w[this].m_teamBuildQueue[at].m_workOrders[i].m_factoryID);
                    if factory.is_none_or(|it| Object::getControllingPlayer(w, it) != Some(player)) {
                        w[this].m_teamBuildQueue[at].m_workOrders[i].m_factoryID = ObjectID::INVALID_ID
                    }
                }
            }
        }
    }
    /// Return true if team can be considered for building. The second says that money is all that is missing.
    /// `factories`: what has been found out for other teams since a factory has begun something, or an empty list. Many teams ask for the same few units.
    pub fn isPossibleToBuildTeam(
        w: &mut Now,
        this: Idx<AIPlayer>,
        proto: Idx<TeamPrototype>,
        requireIdleFactory: bool,
        factories: &mut Factories,
    ) -> (bool, bool) {
        let player = w[this].m_player;
        // Make sure we have at least one idle factory, and factories for all unit types.
        let (mut anyIdle, mut isAnyLeft, mut cost) = (false, false, 0);
        for i in 0..w[proto].m_teamTemplate.m_unitsInfo.len() {
            let info = w[proto].m_teamTemplate.m_unitsInfo[i].clone();
            let Some(thing) = findTemplate(w, &info.unitThingName) else { continue };
            if isOutOfReach(w, player, thing) {
                continue;
            }
            isAnyLeft = true;
            let known = factories.iter().find(|(it, _)| *it == thing).map(|(_, isIdle)| *isIdle);
            let Some(isIdle) = known.unwrap_or_else(|| {
                let isIdle = w.timed("factoryFor", |w| Self::factoryFor(w, this, thing)).map(|(_, isIdle)| isIdle);
                factories.push((thing, isIdle));
                isIdle
            }) else {
                return (false, false); // Couldn't find a factory.
            };
            anyIdle |= isIdle;
            let thingCost = ThingTemplate::calcCostToBuild(w, thing, Some(player)) as Real;
            cost = REAL_TO_INT(cost as Real + thingCost * ((info.maxUnits + info.minUnits) as Real / 2.0))
        }
        // Without the pro rules a team of nobody can be made.
        if !isAnyLeft && proRules(w).isOn() {
            return (false, false);
        }
        cost = REAL_TO_INT(cost as Real * rules(w).TheAIData.m_teamResourcesToBuild);
        if w[player].m_money.countMoney() < (cost as u32).saturating_add(Self::putAside(w, this)) {
            return (false, true); // too expensive
        }
        (anyIdle || !requireIdleFactory, false)
    }
    /// Check if this team is buildable, doesn't exceed maximum limits, meets conditions, and isn't under construction.
    pub fn isAGoodIdeaToBuildTeam(w: &mut Now, this: Idx<AIPlayer>, proto: Idx<TeamPrototype>, factories: &mut Factories) -> bool {
        TeamPrototype::evaluateProductionCondition(w, proto)
            && Self::mayHaveAnother(w, this, proto)
            && Self::isPossibleToBuildTeam(w, this, proto, true, factories).0
    }
    /// Not too many of them yet, and none is being built. In the C++ that is all that there is to it: see growth.rs.
    pub fn mayHaveAnother(w: &W, this: Idx<AIPlayer>, proto: Idx<TeamPrototype>) -> bool {
        let (most, atOnce) = Self::mostTeams(w, this, proto);
        TeamPrototype::countTeamInstances(w, proto) < most && Self::countInQueue(w, this, proto) < atOnce
    }
    /// currently building one of these.
    fn isInQueue(w: &W, this: Idx<AIPlayer>, proto: Idx<TeamPrototype>) -> bool {
        Self::countInQueue(w, this, proto) > 0
    }
    fn countInQueue(w: &W, this: Idx<AIPlayer>, proto: Idx<TeamPrototype>) -> usize {
        w[this].m_teamBuildQueue.iter().filter(|queued| queued.m_team.is_some_and(|team| w[team].m_proto == proto)).count()
    }
    /// See if any existing teams need reinforcements, and have higher priority.
    pub fn selectTeamToReinforce(w: &mut Now, this: Idx<AIPlayer>, minPriority: i32) -> bool {
        // Find a high production priority team that needs reinforcements.
        let player = w[this].m_player;
        let (mut curPriority, mut best) = (minPriority, None); // Don't reinforce a team unless it is above min priority.
        for proto in w[player].m_playerTeamPrototypes.clone() {
            let info = &w[proto].m_teamTemplate;
            if !info.m_automaticallyReinforce || info.m_productionPriority <= curPriority || Self::isInQueue(w, this, proto) {
                continue;
            }
            let (priority, units) = (info.m_productionPriority, info.m_unitsInfo.clone());
            // Check the team instances.
            for team in w[proto].m_teamInstances.clone().into_iter().filter(|team| Team::hasAnyUnits(w, *team)).collect::<Vec<_>>() {
                for unit in units.iter().filter(|unit| unit.maxUnits >= 1) {
                    let Some(thing) = findTemplate(w, &unit.unitThingName) else { continue };
                    // See if there is a factory available.
                    if count(w, team, thing) < unit.maxUnits && Self::findFactory(w, this, thing, false).is_some() {
                        (curPriority, best) = (priority, Some((team, thing)))
                    }
                }
            }
        }
        let Some((team, thing)) = best else { return false };
        // We have something to build.
        let order = WorkOrder { m_thing: thing, m_required: true, ..Default::default() };
        let queued = Self::newTeamInQueue(w, this, Some(team), vec![order]);
        // Put in front of queue.
        w[this].m_teamBuildQueue.insert(0, TeamInQueue { m_reinforcement: true, ..queued });
        // start the creation of a new unit
        let first = w[team].m_members.last().map(|first| *w[*first].getPosition());
        let origin = first.unwrap_or(Team::getTemplateInfo(w, team).m_homeLocation);
        let maxDist = rules(w).TheAIData.m_maxRecruitDistance;
        if let Some(unit) = Team::tryToRecruit(w, team, thing, &origin, maxDist) {
            let id = w.getID(unit);
            let queued = &mut w[this].m_teamBuildQueue[0];
            (queued.m_workOrders[0].m_numCompleted, queued.m_reinforcementID) = (1, id);
            Object_setTeam(w, unit, Some(team));
            AIUpdateInterface_aiIdle(w, unit, CommandSourceType::CMD_FROM_AI)
        } else {
            Self::startTraining(w, this, 0, 0)
        }
        w[this].m_teamDelay = 0;
        true
    }
    /// Determine the next team to build.  Return true if one was selected.
    pub fn selectTeamToBuild(w: &mut Now, this: Idx<AIPlayer>) -> bool {
        let player = w[this].m_player;
        // collect all teams that are possible to build, and are at the highest priority
        let (mut candidates, mut factories) = (Vec::new(), Factories::new());
        for proto in w[player].m_playerTeamPrototypes.clone() {
            if Self::isAGoodIdeaToBuildTeam(w, this, proto, &mut factories) {
                candidates.push((proto, w[proto].m_teamTemplate.m_productionPriority))
            }
        }
        const NONE: i32 = -99999;
        let hiPri = candidates.iter().fold(NONE, |most, (_, priority)| most.max(*priority));
        if Self::selectTeamToReinforce(w, this, hiPri) {
            return true;
        }
        // check if no team prototypes are valid for production
        if hiPri == NONE {
            return false;
        }
        candidates.retain(|(_, priority)| *priority == hiPri);
        // pick a random team from the hi-priority set
        let which = w.int(0, candidates.len() as i32 - 1);
        // Build it at low priority, as we have selected it automagically.
        Self::buildSpecificAITeam(w, this, candidates[which as usize].0, false);
        let (data, money) = (&rules(w).TheAIData, w[player].m_money.countMoney());
        let mut timer = w[this].m_teamSeconds.wrapping_mul(seconds(w, 1));
        if money < data.m_resourcesPoor as u32 {
            timer = REAL_TO_INT(timer as Real / data.m_teamPoorMod)
        } else if money > data.m_resourcesWealthy as u32 {
            timer = REAL_TO_INT(timer as Real / data.m_teamWealthyMod)
        }
        (w[this].m_readyToBuildTeam, w[this].m_teamTimer) = (false, timer);
        true
    }
    /// Build a specific team.  If priorityBuild, put at front of queue with priority set.
    pub fn buildSpecificAITeam(w: &mut Now, this: Idx<AIPlayer>, proto: Idx<TeamPrototype>, priorityBuild: bool) {
        if !w[w[this].m_player].m_canBuildUnits || priorityBuild && Self::isSingletonAtWork(w, proto) {
            return;
        }
        if priorityBuild && Self::waitingTeams(w, this, proto) >= MOST_WAITING_TEAMS {
            return;
        }
        // Check & make sure we have factories. Without the money queue it up anyway; else the tech tree doesn't work.
        if Self::isPossibleToBuildTeam(w, this, proto, false, &mut Factories::new()) == (false, false) {
            return;
        }
        // Create "Team in queue" based on team population: queue up optional units, and the required ones before them.
        let mut orders = Vec::new();
        let units = w[proto].m_teamTemplate.m_unitsInfo.clone();
        let things: Vec<(ThingTemplateRef, &TCreateUnitsInfo)> = units.iter().filter_map(|unit| Some((findTemplate(w, &unit.unitThingName)?, unit))).collect();
        for &(thing, unit) in things.iter().filter(|(_, unit)| unit.maxUnits > unit.minUnits) {
            orders.insert(0, WorkOrder { m_thing: thing, m_numRequired: unit.maxUnits - unit.minUnits, ..Default::default() })
        }
        for &(thing, unit) in &things {
            orders.insert(0, WorkOrder { m_thing: thing, m_numRequired: unit.minUnits, m_required: true, ..Default::default() })
        }
        if orders.is_empty() {
            return;
        }
        // We have something to build. create inactive team to place members into as they are built; when team is complete, the team is activated
        let name = w[proto].m_name.clone();
        let team = TeamFactory::createInactiveTeam(w, &name);
        let queued = Self::newTeamInQueue(w, this, team, orders);
        let at = if priorityBuild { 0 } else { w[this].m_teamBuildQueue.len() };
        w[this].m_teamBuildQueue.insert(at, TeamInQueue { m_priorityBuild: priorityBuild, ..queued });
        w[this].m_teamDelay = 0;
        if let Some(script) = Self::startScript(w, team) {
            ScriptEngine_executeActionsOf(w, &script, team)
        }
    }
    fn waitingTeams(w: &W, this: Idx<AIPlayer>, proto: Idx<TeamPrototype>) -> usize {
        w[this].m_teamBuildQueue.iter().filter(|queued| queued.m_team.is_some_and(|team| w[team].m_proto == proto)).count()
    }
    /// The one team of its kind is there, and somebody is in it.
    fn isSingletonAtWork(w: &mut Now, proto: Idx<TeamPrototype>) -> bool {
        w[proto].m_isSingleton && w[proto].m_teamInstances.first().is_some_and(|team| Team::hasAnyObjects(w, *team))
    }
    /// Recruit a specific team, within the specific radius of the home position.
    pub fn recruitSpecificAITeam(w: &mut Now, this: Idx<AIPlayer>, proto: Idx<TeamPrototype>, recruitRadius: Real) {
        let recruitRadius = if recruitRadius < 1.0 { 99999.0 } else { recruitRadius };
        if Self::isSingletonAtWork(w, proto) {
            return;
        }
        let name = w[proto].m_name.clone();
        let Some(team) = TeamFactory::createInactiveTeam(w, &name) else { return };
        let (home, units) = (w[proto].m_teamTemplate.m_homeLocation, w[proto].m_teamTemplate.m_unitsInfo.clone());
        let mut unitsRecruited = 0;
        for unit in &units {
            let Some(thing) = findTemplate(w, &unit.unitThingName) else { continue };
            for _ in 0..unit.maxUnits {
                let Some(obj) = Team::tryToRecruit(w, team, thing, &home, recruitRadius) else { break };
                unitsRecruited += 1;
                Object_setTeam(w, obj, Some(team));
                moveTo(w, obj, &home)
            }
        }
        if unitsRecruited > 0 {
            let queued = Self::newTeamInQueue(w, this, Some(team), Vec::new());
            w[this].m_teamReadyQueue.insert(0, queued)
        } else if !w[proto].m_isSingleton {
            Team::deleteInstance(w, team) // disband.
        }
    }

    // ---- upgrades and sciences

    /// Build an upgrade.
    pub fn buildUpgrade(w: &mut Now, this: Idx<AIPlayer>, name: &AsciiString) {
        let player = w[this].m_player;
        let Some((upgrade, template)) = findUpgrade(w, name) else { return };
        let mask = template.m_upgradeMask;
        // See if it is in progress, or there. And no money.
        if template.m_type == UpgradeType::UPGRADE_TYPE_OBJECT
            || w[player].hasUpgradeInProduction(mask)
            || w[player].hasUpgradeComplete(mask)
            || !Player::canAffordUpgrade(w, player, upgrade)
        {
            return;
        }
        // Find a production queue.
        for i in 0..w[player].m_pBuildList.len() {
            let Some(factory) = w.findObjectByID(w[player].m_pBuildList[i].m_objectID) else { continue };
            if hasStatus(w, factory, ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
                || hasStatus(w, factory, ObjectStatusTypes::OBJECT_STATUS_SOLD)
                || !economy::canProduceUpgrade(w, factory, upgrade)
            {
                continue;
            }
            // Try to queue it.
            if let Some(production) = ProductionUpdate::of(w, factory)
                && ProductionUpdate::queueUpgrade(w, production, upgrade)
            {
                return;
            }
        }
    }
    /// See if it is time to start another upgrade or skill building.
    pub fn doUpgradesAndSkills(w: &mut Now, this: Idx<AIPlayer>) {
        let player = w[this].m_player;
        // can't do updates on the first few frames
        if w.getFrame() < frames(w, 2) || w[player].m_sciencePurchasePoints <= 0 {
            return;
        }
        let Some(side) = rules(w).TheAIData.m_sideInfo.iter().find(|it| it.m_side == w[player].m_side) else { return };
        if w[this].m_skillsetSelector == INVALID_SKILLSET_SELECTION {
            // Pick randomly among the skillsets that have skills.
            // Designers sometimes only define skillset 1 & 2, or some such.  jba.
            let limit = side.m_skillSets[1..].iter().take_while(|set| !set.m_skills.is_empty()).count() as i32;
            // Non-skirmish default to 0.  jba.
            let which = if Self::isSkirmishAI(w, this) { w.int(0, limit) } else { 0 };
            w[this].m_skillsetSelector = which
        }
        for science in skillsOf(w, this) {
            Player::attemptToPurchaseScience(w, player, *science);
        }
    }

    pub fn getBaseCenter(w: &W, this: Idx<AIPlayer>) -> Option<Coord3D> {
        w[this].m_baseCenterSet.then(|| w[this].m_baseCenter)
    }
}

/// What he learns, one after the other, once he has chosen
pub(crate) fn skillsOf<'a>(w: &W<'a>, this: Idx<AIPlayer>) -> &'a [ScienceType] {
    let Some(side) = rules(w).TheAIData.m_sideInfo.iter().find(|it| it.m_side == w[w[this].m_player].m_side) else { return &[] };
    &side.m_skillSets.get(w[this].m_skillsetSelector as usize).unwrap_or(&side.m_skillSets[0]).m_skills
}

/// Where a team gathers, if the map says so
fn homeOf(w: &W, team: Idx<Team>) -> Option<Coord3D> {
    Some(Team::getTemplateInfo(w, team)).filter(|info| info.m_hasHomeLocation).map(|info| info.m_homeLocation)
}

fn count(w: &W, team: Idx<Team>, thing: ThingTemplateRef) -> i32 {
    let mut counts = [0];
    Team::countObjectsByThingTemplate(w, team, &[thing], false, true, &mut counts);
    counts[0]
}

/// Returns true if the team has run out of build time.
fn isBuildTimeExpired(w: &W, queued: &TeamInQueue) -> bool {
    let most = queued.m_team.map_or(0, |team| Team::getTemplateInfo(w, team).m_initialIdleFrames);
    // Below 1: Unlimited time.
    most >= 1 && w.getFrame() > queued.m_frameStarted + frames(w, most)
}
/// Its time has run out, and no factory is at work for it, or it has too few all the same.
fn isOver(w: &W, queued: &TeamInQueue) -> bool {
    isBuildTimeExpired(w, queued) && !(isMinimumBuilt(queued) && !areBuildsComplete(queued))
}
fn isComplete(queued: &TeamInQueue) -> bool {
    queued.m_workOrders.iter().all(|order| order.m_numRequired <= order.m_numCompleted)
}
/// Returns true if the team has started building at least the minimum number of units.
fn isMinimumBuilt(queued: &TeamInQueue) -> bool {
    queued.m_workOrders.iter().filter(|order| order.m_required).all(|order| {
        let isBuilding = order.m_factoryID != ObjectID::INVALID_ID;
        order.m_numRequired <= order.m_numCompleted + isBuilding as i32
    })
}
/// Returns true if all units in factories have finished building.
fn areBuildsComplete(queued: &TeamInQueue) -> bool {
    queued.m_workOrders.iter().all(|order| order.m_factoryID == ObjectID::INVALID_ID)
}

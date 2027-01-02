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

//! Translated to Rust and changed: AIPlayer.h, AISkirmishPlayer.h and BuildListInfo of SidesList.h: what a computer player remembers. What he does stands in the crate `computer`.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord2D, Coord3D};
use std::collections::BTreeMap;
use text::AsciiString;
use world::{Idx, W};
use xfer::{Saved, Snapshot, Xfer, XferMode, xferVersion};

/// m_resourceGatherers, all of them nobody: the original saves them and never uses them.
const MAX_RESOURCE_GATHERERS: usize = 10;

fields! {
    /// A building that a computer player wants to have, and what has become of it.
    #[derive(Clone)]
    pub struct BuildListInfo, version 2 {
        /// The name of this building.
        m_buildingName: AsciiString, save;
        /// The thing template name for this model's info.
        m_templateName: AsciiString, save;
        m_location: Coord3D, save;
        /// Offset to the natural rally point.
        m_rallyPointOffset: Coord2D, save;
        /// Initial orientation of the building.
        m_angle: Real, save;
        /// Whether the building is built at the start of the game.
        m_isInitiallyBuilt: bool, save;
        /// Number of rebuilds allowed.
        m_numRebuilds: u32, save;
        m_script: AsciiString, save;
        m_health: i32 = 100, save;
        m_whiner: bool = true, save;
        m_unsellable: bool, save;
        m_repairable: bool = true, save;
        /// If true, the ai will build.  If false, script has to enable this.
        m_automaticallyBuild: bool = true, save;
        /// the object on the map instantiated by this info
        m_objectID: ObjectID, save;
        /// frame when object was built
        m_objectTimestamp: u32, save;
        /// True if being constructed by dozer.
        m_underConstruction: bool, save;
        m_resourceGatherers: [i32; MAX_RESOURCE_GATHERERS], save;
        /// Uses gatherers to get supplies.
        m_isSupplyBuilding: bool, save;
        m_desiredGatherers: i32, save;
        m_priorityBuild: bool, save;
        m_currentGatherers: i32, save(since 2);
        /// Not of its list, but put there to be built once
        m_isExtra: bool, state;
    }
}
/// m_numRebuilds of what is built again for ever
pub const UNLIMITED_REBUILDS: u32 = 0xffffffff;
impl BuildListInfo {
    pub fn isBuildable(&self) -> bool {
        self.m_numRebuilds > 0 || self.m_numRebuilds == UNLIMITED_REBUILDS
    }
    pub fn incrementNumRebuilds(&mut self) {
        if self.m_numRebuilds != UNLIMITED_REBUILDS {
            self.m_numRebuilds += 1
        }
    }
    pub fn decrementNumRebuilds(&mut self) {
        if self.m_numRebuilds > 0 && self.m_numRebuilds != UNLIMITED_REBUILDS {
            self.m_numRebuilds -= 1
        }
    }
}

fields! {
    /// When a team is selected for training, a list of these "work orders" are created, one for each member of the team.
    /// This pairs team members with production buildings to keep track of who is building what, and allows us to track if
    /// a building was destroyed while in the process of training a unit.
    #[derive(Clone)]
    pub struct WorkOrder, version 1 {
        m_thing: ThingTemplateRef = ThingTemplateRef::NONE, save;
        /// ID of object that is building this, or zero if no-one is
        m_factoryID: ObjectID, save;
        m_numCompleted: i32, save;
        m_numRequired: i32 = 1, save;
        /// True if part of minimum requirement.
        m_required: bool, save;
        m_isResourceGatherer: bool, save;
    }
}
impl WorkOrder {
    /// return true if nothing is yet building this unit
    pub fn isWaitingToBuild(&self) -> bool {
        self.m_factoryID == ObjectID::INVALID_ID && self.m_numCompleted < self.m_numRequired
    }
}

fields! {
    /// A team that is being built, or that gathers before it sets out
    #[derive(Clone)]
    pub struct TeamInQueue, state {
        m_workOrders: Vec<WorkOrder>, state;
        /// True if the team is specifically requested.
        m_priorityBuild: bool, state;
        /// the team that units built by the m_workOrders go into
        m_team: Option<Idx<Team>>, state;
        /// Frame we started building.
        m_frameStarted: u32, state;
        /// Has it been sent to it's start location?
        m_sentToStartLocation: bool, state;
        /// Only saved: nothing ever makes it true.
        m_stopQueueing: bool, state;
        /// True if it is a unit to reinforce an existing team.
        m_reinforcement: bool, state;
        m_reinforcementID: ObjectID, state;
        /// Not in the C++, where a pointer says it: which of them it is, when scripts change the queue in the middle of a round.
        m_number: u32, state;
    }
}
impl Snapshot for TeamInQueue {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        snapshots(&mut self.m_workOrders, xfer)?;
        self.m_priorityBuild.xfer(xfer)?;
        self.m_team.xfer(xfer)?;
        self.m_frameStarted.xfer(xfer)?;
        self.m_sentToStartLocation.xfer(xfer)?;
        self.m_stopQueueing.xfer(xfer)?;
        self.m_reinforcement.xfer(xfer)?;
        self.m_reinforcementID.xfer(xfer)
    }
}
/// A list behind its length of 16 bits, each as a class of its own
fn snapshots<T: Snapshot + Default>(all: &mut Vec<T>, xfer: &mut dyn Xfer) -> xfer::Result<()> {
    let mut count = all.len() as u16;
    count.xfer(xfer)?;
    if xfer.getXferMode() == XferMode::XFER_LOAD {
        *all = (0..count).map(|_| T::default()).collect()
    }
    all.iter_mut().try_for_each(|it| Snapshot::xfer(it, xfer))
}

fields! {
    /// Something that earns money for a computer player, and where it stood when he looked last
    #[derive(Clone, Copy)]
    pub struct Earner, state {
        m_id: ObjectID, state;
        m_at: Coord3D, state;
    }
}
fields! {
    /// A place, and since when it is one
    #[derive(Clone, Copy)]
    pub struct Spot, state {
        m_at: Coord3D, state;
        m_since: u32, state;
    }
}
fields! {
    /// Where hackers sit: in a house, or around a place
    #[derive(Clone)]
    pub struct Camp, state {
        m_at: Coord3D, state;
        m_house: ObjectID, state;
        m_hackers: Vec<ObjectID>, state;
    }
}
fields! {
    /// A soldier who is on his way to take a building that pays
    #[derive(Clone, Copy)]
    pub struct Captor, state {
        m_id: ObjectID, state;
        m_target: ObjectID, state;
        /// So long he may take
        m_until: u32, state;
    }
}
fields! {
    /// What a computer player remembers of what makes money without supplies, when more than eight play. Not in the original, and in no saved game of its form.
    #[derive(Clone)]
    pub struct Income, state {
        m_lookedIn: u32, state;
        m_earners: Vec<Earner>, state;
        /// Places where one has fallen lately
        m_falls: Vec<Spot>, state;
        /// Where something is to be built that he could pay for, and since when nobody has begun it
        m_unbegun: Vec<Spot>, state;
        /// For how many minutes his buildings have stood, all together, and how many have fallen; what is long ago counts less
        m_stood: Real, state;
        m_fell: Real, state;
        /// What the score said at the last look: money earned, buildings lost
        m_earned: i32, state;
        m_lost: i32, state;
        /// Money that is put aside for the next one, and what that costs
        m_purse: Real, state;
        m_wants: Real, state;
        m_isInDanger: bool, state;
        /// So many fight on the map that its money makes its army no larger: growth.rs
        m_isCrowded: bool, state;
        /// Buildings of the map that pay whoever has them
        m_onMap: Option<Vec<ObjectID>>, state;
        m_captors: Vec<Captor>, state;
        m_camps: Vec<Camp>, state;
        /// The factories that train hackers and nobody else
        m_schools: Vec<ObjectID>, state;
        m_trainedIn: u32, state;
    }
}

const MAX_STRUCTURES_TO_REPAIR: usize = AIPlayer_MAX_STRUCTURES_TO_REPAIR as usize;
fields! {
    /// The computer-controlled opponent: of a mission as it stands here, of a skirmish as AISkirmishPlayer.
    #[derive(Clone)]
    pub struct AIPlayer, state {
        /// the Player we represent
        m_player: Idx<Player> = Idx::first(), state;
        m_playerIndex: u8, state;
        /// List of teams being built, the first one first
        m_teamBuildQueue: Vec<TeamInQueue>, state;
        /// List of teams built, waiting to reach rally point.
        m_teamReadyQueue: Vec<TeamInQueue>, state;
        /// How many teams have been in the queues: the next one's m_number
        m_teamsQueued: u32, state;
        /// True if the team select timer has expired.
        m_readyToBuildTeam: bool, state;
        /// True if the buildDelay timer has expired.
        m_readyToBuildStructure: bool, state;
        /// Counts out the time between teams, as specified by ini. Important - don't start building teams until frame 1.
        m_teamTimer: i32 = 2, state;
        /// Counts out the time between structures, as specified by ini. Important - don't start building structures until frame 1.
        m_structureTimer: i32 = 2, state;
        /// How many seconds to delay between teams.
        m_teamSeconds: i32 = 10, state;
        /// Delay for building in case we are resource or prereq. limited.
        m_buildDelay: i32, state;
        /// Delay for teams in case we are resource or factory prereq. limited.
        m_teamDelay: i32, state;
        /// When we built the last building.
        m_frameLastBuildingBuilt: u32, state;
        m_difficulty: GameDifficulty, state;
        m_skillsetSelector: i32 = INVALID_SKILLSET_SELECTION, state;
        /// Center of the initial build list of structures.
        m_baseCenter: Coord3D, state;
        /// True if baseCenter is valid.
        m_baseCenterSet: bool, state;
        /// Radius of the initial build list of structures.
        m_baseRadius: Real, state;
        m_structuresToRepair: [ObjectID; MAX_STRUCTURES_TO_REPAIR], state;
        m_structuresInQueue: i32, state;
        m_repairDozer: ObjectID, state;
        m_repairDozerOrigin: Coord3D, state;
        m_dozerQueuedForRepair: bool, state;
        /// the repair dozer is trying to repair the bridge.
        m_dozerIsRepairing: bool, state;
        m_bridgeTimer: i32, state;
        m_supplySourceAttackCheckFrame: u32, state;
        m_attackedSupplyCenter: ObjectID, state;
        m_curWarehouseID: ObjectID, state;
        m_income: Income, state;
    }
}
class!(AIPlayer = classes::AI_PLAYER, shared, open);
impl Snapshot for AIPlayer {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        snapshots(&mut self.m_teamBuildQueue, xfer)?;
        snapshots(&mut self.m_teamReadyQueue, xfer)?;
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            // No file has the numbers.
            self.m_teamsQueued = 0;
            for team in self.m_teamBuildQueue.iter_mut().chain(&mut self.m_teamReadyQueue) {
                team.m_number = self.m_teamsQueued;
                self.m_teamsQueued += 1
            }
        }
        let mut playerIndex = self.m_playerIndex as i32;
        playerIndex.xfer(xfer)?;
        if playerIndex != self.m_playerIndex as i32 {
            return Err(xfer::Error("SC_INVALID_DATA"));
        }
        self.m_readyToBuildTeam.xfer(xfer)?;
        self.m_readyToBuildStructure.xfer(xfer)?;
        self.m_teamTimer.xfer(xfer)?;
        self.m_structureTimer.xfer(xfer)?;
        self.m_buildDelay.xfer(xfer)?;
        self.m_teamDelay.xfer(xfer)?;
        self.m_teamSeconds.xfer(xfer)?;
        self.m_curWarehouseID.xfer(xfer)?;
        self.m_frameLastBuildingBuilt.xfer(xfer)?;
        self.m_difficulty.xfer(xfer)?;
        self.m_skillsetSelector.xfer(xfer)?;
        self.m_baseCenter.xfer(xfer)?;
        self.m_baseCenterSet.xfer(xfer)?;
        self.m_baseRadius.xfer(xfer)?;
        xfer::piece(&mut self.m_structuresToRepair, xfer)?;
        self.m_repairDozer.xfer(xfer)?;
        self.m_structuresInQueue.xfer(xfer)?;
        self.m_dozerQueuedForRepair.xfer(xfer)?;
        self.m_dozerIsRepairing.xfer(xfer)?;
        self.m_bridgeTimer.xfer(xfer)
    }
}

fields! {
    /// An army of a computer player that is out
    #[derive(Clone)]
    pub struct Army, state {
        m_soldiers: Vec<ObjectID>, state;
        /// Against whom it has set out, and the building to which it goes now
        m_whom: u8, state;
        m_goal: Coord3D, state;
        /// It has been called back, since the base is in danger.
        m_isHome: bool, state;
        /// Where its middle has been, and since when
        m_stoodAt: Coord3D, state;
        m_stoodSince: u32, state;
        /// When somebody of it has fought last
        m_foughtLast: u32, state;
    }
}
fields! {
    /// A few who look for an enemy of whom nobody knows where he is: see computer/src/search.rs.
    #[derive(Clone)]
    pub struct Seekers, state {
        m_soldiers: Vec<ObjectID>, state;
        m_goal: Coord3D, state;
    }
}
fields! {
    /// What a computer player remembers of its wars when more than eight play. Not in the original, and in no saved game of its form.
    #[derive(Clone)]
    pub struct War, state {
        /// How hard each of the others has struck it lately: so many of its things, older ones count less
        m_blows: BTreeMap<u8, Real>, state;
        m_armies: Vec<Army>, state;
        m_search: Vec<Seekers>, state;
        /// Where those have begun at whose start nobody of it has looked around yet. None: it has not asked the map.
        m_starts: Option<BTreeMap<u8, Coord3D>>, state;
        /// Of each piece of the map in which look it was seen last, counted from 1, and how often it has looked. Empty as long as nobody hides.
        m_seen: Vec<u32>, state;
        m_looks: u32, state;
        /// Since when the next army gathers
        m_gathersSince: u32, state;
        /// What stood at home a while ago, in money, and when that was: who grows no more has no reason to wait
        m_hadAtHome: Real, state;
        m_hadSince: u32, state;
        /// Where and whom its last superweapon has struck, and in which frame it was fired
        m_struckAt: Coord3D, state;
        m_struckWhom: u8, state;
        m_struckFrame: u32, state;
    }
}
fields! {
    /// The opponent of a skirmish: he lays out his base himself, chooses whom he hates, and builds what defends him.
    #[derive(Clone)]
    pub struct AISkirmishPlayer : AIPlayer, version 1 {
        /// First is 0.
        m_curFrontBaseDefense: i32, save;
        /// First is 0.
        m_curFlankBaseDefense: i32, save;
        m_curFrontLeftDefenseAngle: Real, save;
        m_curFrontRightDefenseAngle: Real, save;
        m_curLeftFlankLeftDefenseAngle: Real, save;
        m_curLeftFlankRightDefenseAngle: Real, save;
        m_curRightFlankLeftDefenseAngle: Real, save;
        m_curRightFlankRightDefenseAngle: Real, save;
        m_frameToCheckEnemy: u32, state;
        m_currentEnemy: Option<Idx<Player>>, state;
        m_war: War, state;
        /// Only the fourth level has it.
        m_brutal: Brutal, state;
        /// For trials: he does without the money that the scripts of his side hand him.
        m_isPoor: bool, state;
    }
}
class!(AISkirmishPlayer = classes::AI_SKIRMISH_PLAYER, shared, open, is AIPlayer);

/// With more who play than this computer players think otherwise: of wars between neighbours, and not of one opponent on a map for two.
pub const FEW_PLAYERS: usize = 8;
/// More than eight have begun this game, by the rules Optimized: whoever has lost counts too, so that it holds until the last one. With eight or fewer, and by the rules Original, computers are the original's.
pub fn isManyPlayers(w: &W) -> bool {
    // Each computer asks it many times in a step: who counts to the ninth knows it.
    w.isOptimized()
        && w.the::<PlayerList>().m_players.iter().filter(|player| w[**player].m_isPlayableSide && !w[**player].m_observer).nth(FEW_PLAYERS).is_some()
}

/// When whose scripts have their turn. That is 30 times a second, and in the original for all in the same step. Where more than eight play each computer has a step of its own in this time, and when more than
/// COMPUTERS_AT_ONCE of them are alive it has a turn only half as often: all that sixty-four of them think in a single step was what made the longest ones.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct ScriptTurns {
    /// So many steps from one turn of those who are no computers to the next
    pub each: u32,
    /// The same for computers, if each has a step of his own
    pub ofComputers: Option<u32>,
    /// In this step all have had theirs but for these computers.
    pub isNow: bool,
}
/// Some things last a single step, and scripts ask for them: that somebody is at the end of his way, or has gone into a house, or that a bridge has fallen. With 60 steps a second scripts look in every second one, so it has to last until
/// they have looked: whether that is so.
pub fn haveScriptsLooked(w: &W) -> bool {
    w.repairs() < 10 || ScriptTurns::of(w).isNow
}
const COMPUTERS_AT_ONCE: usize = 32;
impl ScriptTurns {
    /// As it was when this step began: nobody has to look at the players for it.
    pub fn of(w: &W) -> ScriptTurns {
        w.the::<GameLogic>().m_scriptTurns.unwrap_or(ScriptTurns { each: frames(w, 1).max(1), ofComputers: None, isNow: true })
    }
    /// For whoever begins a step
    pub fn count(w: &W) -> ScriptTurns {
        if w.isMacro() {
            return ScriptTurns { each: stepsOfATurn(w), ofComputers: None, isNow: true };
        }
        let each = frames(w, 1);
        let alive = || w.the::<PlayerList>().m_players.iter().filter(|player| w[**player].m_isSkirmishAI && w[**player].isPlayerActive()).count();
        ScriptTurns { each, ofComputers: isManyPlayers(w).then(|| each * if alive() > COMPUTERS_AT_ONCE { 2 } else { 1 }), isNow: true }
    }
    pub fn has(&self, w: &W, player: Idx<Player>, step: u32) -> bool {
        match self.ofComputers.filter(|_| w[player].m_isSkirmishAI) {
            Some(each) => step.wrapping_add(w[player].m_playerIndex as u32).is_multiple_of(each),
            None => step.is_multiple_of(self.each),
        }
    }
    /// After so many steps everybody's scripts have had one.
    pub fn longest(&self) -> u32 {
        self.ofComputers.unwrap_or(self.each)
    }
}

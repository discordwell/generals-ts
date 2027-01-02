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

//! Translated to Rust and changed: Team.h: who belongs together, and the kinds of teams that a player can have, out of the map and out of the scripts of the skirmish. Here stand the rows, and how they hang together; what teams do is in
//! the crate `teams`.

use crate::*;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use std::collections::BTreeMap;
use std::collections::btree_map::Entry;
use text::AsciiString;
use world::{Idx, Now, One, W};
use xfer::State;

pub const NO_SCRIPT: u32 = u32::MAX;
pub const GENERIC_SCRIPTS: usize = MAX_GENERIC_SCRIPTS as usize;

fields! {
    /// Things that belong together, and to one player. What scripts and computer players know of a team stands here too.
    #[derive(Clone)]
    pub struct Team, state {
        m_id: u32, state;
        /// What kind of team it is
        m_proto: Idx<TeamPrototype> = Idx::first(), state;
        /// Whose it is. That of its prototype, here too since everybody asks it in each frame.
        m_player: u8, state;
        /// Who is in it. The newest is the last one here; the original's list begins with him: `Team::members`.
        m_members: Vec<Obj>, state;
        /// How it sees others, where a script has said that it sees them otherwise than its player does: by the number of a team, by that of a player
        m_teamRelations: BTreeMap<u32, Relationship>, state;
        m_playerRelations: BTreeMap<u8, Relationship>, state;
        /// Name of the state that scripts give it
        m_state: AsciiString, state;
        /// True if one of its units entered or exited a trigger area this frame.
        m_enteredOrExited: bool, state;
        /// False while it is being made: until it is complete nobody may take its members, and no script of its own runs.
        m_active: bool, state;
        /// True when it has just become active: until the scripts have seen it.
        m_created: bool, state;
        /// Only keep track of enemy sighted if there is a script that cares.
        m_checkEnemySighted: bool, state;
        m_seeEnemy: bool, state;
        m_prevSeeEnemy: bool, state;
        m_wasIdle: bool, state;
        /// With so many units left or fewer its script for that runs. -1: it has.
        m_destroyThreshold: i32, state;
        m_curUnits: i32, state;
        /// Of a team that follows a path of waypoints
        m_currentWaypoint: WaypointID = WaypointID(0), state; // none, as a saved game has it
        m_shouldAttemptGenericScript: [bool; GENERIC_SCRIPTS] = [true; GENERIC_SCRIPTS], state;
        /// A script has said of this one team whether others may take its members.
        m_isRecruitablitySet: bool, state;
        m_isRecruitable: bool, state;
        /// Whom a computer player's team attacks together
        m_commonAttackTarget: ObjectID, state;
    }
}
class!(Team = classes::TEAM, shared);
impl world::Pointed for Team {
    const POINTED: xfer::Pointed = xfer::Pointed::Team;
}

fields! {
    /// So many of these units belong to a team
    #[derive(Clone)]
    pub struct TCreateUnitsInfo, state {
        minUnits: i32, state;
        maxUnits: i32, state;
        unitThingName: AsciiString, state;
    }
}
fields! {
    /// This is the info for creating reinforcement and AI teams: what the map says of a kind of team. The names of its fields there are the keys of its Dict, as `teamUnitType1`.
    #[derive(Clone)]
    pub struct TeamTemplateInfo, version 1 {
        m_productionPriority: i32, save;
        /// 7 kinds at most, and only those of which there can be one
        m_unitsInfo: Vec<TCreateUnitsInfo>, state;
        /// Where the team gathers, if it has such a place
        m_homeLocation: Coord3D, state;
        m_hasHomeLocation: bool, state;
        m_scriptOnCreate: AsciiString, state;
        m_scriptOnIdle: AsciiString, state;
        /// How long it may be in the making. In frames of the original, as the map says it
        m_initialIdleFrames: i32, state;
        m_scriptOnEnemySighted: AsciiString, state;
        m_scriptOnAllClear: AsciiString, state;
        m_scriptOnUnitDestroyed: AsciiString, state;
        m_scriptOnDestroyed: AsciiString, state;
        /// Of how many of its units the script m_scriptOnDestroyed runs: a part of all
        m_destroyedThreshold: Real, state;
        m_isAIRecruitable: bool, state;
        m_isBaseDefense: bool, state;
        m_isPerimeterDefense: bool, state;
        m_automaticallyReinforce: bool, state;
        m_transportsReturn: bool, state;
        m_avoidThreats: bool, state;
        m_attackCommonTarget: bool, state;
        /// How many such teams there can be at a time
        m_maxInstances: i32, state;
        m_productionPrioritySuccessIncrease: i32, state;
        m_productionPriorityFailureDecrease: i32, state;
        m_initialTeamAttitude: AttitudeType = AttitudeType::AI_NORMAL, state;
        m_transportUnitType: AsciiString, state;
        m_startReinforceWaypoint: AsciiString, state;
        m_teamStartsFull: bool, state;
        m_transportsExit: bool, state;
        m_veterancy: VeterancyLevel, state;
        /// The script whose conditions say that it is time for such a team
        m_productionCondition: AsciiString, state;
        /// The actions of that script run too, when the team is made.
        m_executeActions: bool, state;
        m_teamGenericScripts: [AsciiString; GENERIC_SCRIPTS], state;
    }
}
fields! {
    /// A kind of team that a player can have, and those that there are of it
    #[derive(Clone)]
    pub struct TeamPrototype, state {
        m_id: u32, state;
        m_name: AsciiString, state;
        /// m_flags has TEAM_SINGLETON: there is exactly one, and it stays also when nobody is in it.
        m_isSingleton: bool, state;
        m_owningPlayer: u8, state;
        m_teamTemplate: TeamTemplateInfo, state;
        m_attackPriorityName: AsciiString, state;
        /// The newest first
        m_teamInstances: Vec<Idx<Team>>, state;
        /// There is no such script, or not for how hard its player plays.
        m_productionConditionAlwaysFalse: bool, state;
        /// The script m_productionCondition has been looked up. The original has a copy of it from then on.
        m_hasProductionConditionScript: bool, state;
        /// When that copy is asked next, if it says that one has to wait
        m_frameToEvaluateAt: u32, state;
        // The numbers of scripts that `m_teamTemplate` names, and NO_SCRIPT where there is none, since somebody has asked for the first time
        m_genericScripts: Vec<u32>, derived;
        m_productionScript: Option<u32>, derived;
    }
}
class!(TeamPrototype = classes::TEAM_PROTOTYPE, shared);

/// What a team asks of a script before it runs it.
#[derive(Clone, Copy)]
pub struct ScriptHead {
    pub m_isOneShot: bool,
    // For whom it is, by how hard he plays
    pub m_easy: bool,
    pub m_normal: bool,
    pub m_hard: bool,
    /// Its conditions are asked only each so many seconds.
    pub m_delayEvaluationSeconds: i32,
}

impl Team {
    /// Who is in it, in the original's order: the newest first.
    pub fn members<'w>(w: &'w W, this: Idx<Team>) -> impl Iterator<Item = Obj> + 'w {
        w[this].m_members.iter().rev().copied()
    }
    pub fn getName<'w>(w: &'w W, this: Idx<Team>) -> &'w AsciiString {
        &w[w[this].m_proto].m_name
    }
    pub fn getTemplateInfo<'w>(w: &'w W, this: Idx<Team>) -> &'w TeamTemplateInfo {
        &w[w[this].m_proto].m_teamTemplate
    }
    pub fn getControllingPlayer(w: &W, this: Idx<Team>) -> Idx<Player> {
        w.the::<PlayerList>().getNthPlayer(w[this].m_player)
    }
    /// What this team thinks of that one: what a script has said of the two, or else what its player thinks of the other's.
    #[inline]
    pub fn getRelationship(w: &W, this: Idx<Team>, that: Idx<Team>) -> Relationship {
        let list = w.the::<PlayerList>();
        let (mine, his) = (&w[this], &w[that]);
        if list.m_hasTeamRelations {
            let said = mine.m_teamRelations.get(&his.m_id).or(mine.m_playerRelations.get(&his.m_player));
            if let Some(r) = said.or(list.m_teamRelations[mine.m_player as usize].get(&his.m_id)) {
                return list.orTruce(*r, mine.m_player, his.m_player);
            }
        }
        list.getRelationship(mine.m_player, his.m_player)
    }
}

/// TheTeamFactory: all kinds of teams
#[derive(Default)]
pub struct TeamFactory {
    /// The original has them by the numbers of their names, which come as names are read: here they stand as they were made, or as a saved game has them.
    pub m_prototypes: Vec<Idx<TeamPrototype>>,
    pub m_uniqueTeamPrototypeID: u32,
    pub m_uniqueTeamID: u32,
    /// Not in the C++: m_prototypes by their names
    byName: BTreeMap<AsciiString, Idx<TeamPrototype>>,
    /// By the places of the kinds: there is no team of it, as somebody has seen who looked. A computer player has some hundred and fifty kinds and teams of ten, and everything that is his is found by way of his teams.
    empty: Vec<bool>,
    /// The same for: none of its teams has a script left that it asks in each turn. That only changes when another one is made.
    silent: Vec<bool>,
}
impl TeamFactory {
    /// False too where nobody has looked yet
    #[inline(always)]
    pub fn isKnownEmpty(&self, kind: Idx<TeamPrototype>) -> bool {
        self.empty.get(kind.place()).is_some_and(|it| *it)
    }
    /// Whoever lets teams ask their own scripts passes over this kind: `Player::updateGenericScripts`.
    #[inline(always)]
    pub fn isSilent(&self, kind: Idx<TeamPrototype>) -> bool {
        self.silent.get(kind.place()).is_some_and(|it| *it)
    }
    /// So it is from now on, if that is so.
    pub fn noteSilent(w: &mut Now, kind: Idx<TeamPrototype>) {
        if w[kind].m_teamInstances.iter().all(|team| !w[*team].m_shouldAttemptGenericScript.contains(&true)) {
            note(&mut w.the_mut::<TeamFactory>().silent, kind, true)
        }
    }
    /// Is there no team of this kind? The next one who asks for all teams passes over it.
    pub fn isEmpty(w: &mut Now, kind: Idx<TeamPrototype>) -> bool {
        if w.the::<TeamFactory>().isKnownEmpty(kind) {
            return true;
        }
        let isEmpty = w[kind].m_teamInstances.is_empty();
        if isEmpty {
            note(&mut w.the_mut::<TeamFactory>().empty, kind, true)
        }
        isEmpty
    }
    /// One is made of it, or the kind itself.
    fn noteNew(&mut self, kind: Idx<TeamPrototype>) {
        note(&mut self.empty, kind, false);
        note(&mut self.silent, kind, false)
    }
    pub fn findTeamPrototype(w: &W, name: &[u8]) -> Option<Idx<TeamPrototype>> {
        w.the::<TeamFactory>().byName.get(name).copied()
    }
    /// All teams and their kinds go, and nobody has one: before a map or a saved game brings others.
    pub fn clear(w: &mut Now) {
        for player in w.the::<PlayerList>().m_players.clone() {
            w[player].m_defaultTeam = None;
            for kind in std::mem::take(&mut w[player].m_playerTeamPrototypes) {
                w[kind].m_teamInstances.clone().into_iter().for_each(|team| w.give_back(team));
                w.give_back(kind)
            }
        }
        *w.the_mut::<TeamFactory>() = TeamFactory::default()
    }
    /// A new kind of teams. Of two with one name the second one is known only to its player, as in the original.
    pub fn addPrototype(w: &mut Now, prototype: TeamPrototype) -> Idx<TeamPrototype> {
        let (name, player) = (prototype.m_name.clone(), w.the::<PlayerList>().getNthPlayer(prototype.m_owningPlayer));
        let id = prototype.m_id;
        let this = w.add_free(prototype);
        let factory = w.the_mut::<TeamFactory>();
        factory.noteNew(this);
        factory.m_uniqueTeamPrototypeID = factory.m_uniqueTeamPrototypeID.max(id);
        if let Entry::Vacant(free) = factory.byName.entry(name) {
            free.insert(this);
            factory.m_prototypes.push(this)
        }
        w[player].m_playerTeamPrototypes.push(this);
        this
    }
    /// Once it has no teams any more
    pub fn removePrototype(w: &mut Now, this: Idx<TeamPrototype>) {
        let (name, player) = (w[this].m_name.clone(), w.the::<PlayerList>().getNthPlayer(w[this].m_owningPlayer));
        let factory = w.the_mut::<TeamFactory>();
        factory.m_prototypes.retain(|it| *it != this);
        if factory.byName.get(&name) == Some(&this) {
            factory.byName.remove(&name);
        }
        w[player].m_playerTeamPrototypes.retain(|it| *it != this);
        w.give_back(this)
    }
    /// Team's constructor. `id`: a saved game and the page say it, else it is the next one.
    pub fn addTeam(w: &mut Now, prototype: Idx<TeamPrototype>, id: Option<u32>) -> Idx<Team> {
        let factory = w.the_mut::<TeamFactory>();
        factory.noteNew(prototype);
        let id = id.unwrap_or(factory.m_uniqueTeamID + 1);
        factory.m_uniqueTeamID = factory.m_uniqueTeamID.max(id);
        let kind = &w[prototype];
        let m_checkEnemySighted = !kind.m_teamTemplate.m_scriptOnAllClear.is_empty() || !kind.m_teamTemplate.m_scriptOnEnemySighted.is_empty();
        let team = w.add_free(Team { m_id: id, m_proto: prototype, m_player: kind.m_owningPlayer, m_checkEnemySighted, ..Default::default() });
        w[prototype].m_teamInstances.insert(0, team);
        team
    }
}
fn note(all: &mut Vec<bool>, kind: Idx<TeamPrototype>, is: bool) {
    if all.len() <= kind.place() {
        all.resize(kind.place() + 1, false)
    }
    all[kind.place()] = is
}
impl One for TeamFactory {
    const NUMBER: usize = ones::TEAM_FACTORY;
}
impl State for TeamFactory {
    fn put(&self, to: &mut Vec<u8>) {
        self.m_prototypes.put(to);
        self.m_uniqueTeamPrototypeID.put(to);
        self.m_uniqueTeamID.put(to);
        self.byName.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.empty.clear();
        self.silent.clear();
        self.m_prototypes.take(from)?;
        self.m_uniqueTeamPrototypeID.take(from)?;
        self.m_uniqueTeamID.take(from)?;
        self.byName.take(from)
    }
}

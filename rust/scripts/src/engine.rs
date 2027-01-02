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

//! Translated to Rust and changed: ScriptEngine.h and ScriptEngine.cpp: what runs the scripts of a map and of computer players, and what it remembers.
//!
//! **Thirty times a second,** also in a game of sixty steps: each second step is a turn of it. Counters, timers, fades and the waiting of sequential scripts go down by one in each turn, and maps and scripts are made for thirty: so
//! every number of theirs stays what it is in seconds. Nothing in between is lost: who has come into an area or gone out of it, and what has died, is remembered until the next turn.
//!
//! All of it is a deed in HEAD, before any unit has its turn: a script sees what the one before it has done, in both orders.

use crate::conditions::{KindsAsked, compareBy, isCommandButtonReady, isTeamContained};
use crate::page::{ActionRef, showAction};
use crate::party;
use crate::scripts::*;
use crate::templates::*;
use computer::PlayerPlayerAI;
use enums::*;
use fields::fields;
use ground::TerrainLogic;
use math::basetype::Coord3D;
use math::trig::{Cos, Sin};
use object::*;
use std::collections::BTreeMap;
use std::f32::consts::PI;
use std::sync::Arc;
use teams::*;
use text::AsciiString;
use world::{Idx, Now, One, W, World};

const MAX_SPIN_COUNT: i32 = 20;
const FRAMES_TO_FADE_IN_AT_START: i32 = 33;
const NONE_STRING: &str = "<none>";
const FRAMES_TO_SHOW_WIN_LOSE_MESSAGE: i32 = 120;
const ATTACK_PRIORITY_DEFAULT: i32 = 1;
/// How often a second the engine has its turn. In macro mode once, and its clocks go on by as many turns as would have been.
const TURNS: u32 = 30;
fn passed(w: &W) -> i32 {
    if w.isMacro() { (TURNS * stepsOfATurn(w) / stepsPerSecond(w)) as i32 } else { 1 }
}

const INNER_PERIMETER: &str = "InnerPerimeter";
const OUTER_PERIMETER: &str = "OuterPerimeter";
pub(crate) const MY_INNER_PERIMETER: &str = "[Skirmish]MyInnerPerimeter";
pub(crate) const MY_OUTER_PERIMETER: &str = "[Skirmish]MyOuterPerimeter";
const ENEMY_INNER_PERIMETER: &str = "[Skirmish]EnemyInnerPerimeter";
const ENEMY_OUTER_PERIMETER: &str = "[Skirmish]EnemyOuterPerimeter";
/// Where armies meet. The original's maps have one for all, those of this repository one for each start, with its number behind the name. By the rules Original nobody knows of those, as in 2003.
const COMBAT_ZONE: &str = "CombatZone";

fields! {
    /// A number with a name. As a timer it goes down by one in each turn, to -1.
    #[derive(Clone)]
    pub struct TCounter, state {
        value: i32, state;
        name: AsciiString, state;
        isCountdownTimer: bool, state;
    }
}
fields! {
    #[derive(Clone)]
    pub struct TFlag, state {
        value: bool, state;
        name: AsciiString, state;
    }
}
fields! {
    /// How much a unit that has this list likes to shoot at whom
    #[derive(Clone)]
    pub struct AttackPriorityInfo, state {
        m_name: AsciiString, state;
        m_defaultPriority: i32 = ATTACK_PRIORITY_DEFAULT, state;
        m_priorityMap: BTreeMap<u32, i32>, state;
    }
}
impl AttackPriorityInfo {
    /// Of the last override
    pub fn getPriority(&self, tThing: ThingTemplateRef) -> i32 {
        self.m_priorityMap.get(&(tThing.index() as u32)).copied().unwrap_or(self.m_defaultPriority)
    }
    pub fn getHighest(&self) -> i32 {
        self.m_priorityMap.values().copied().fold(self.m_defaultPriority, i32::max)
    }
}
fields! {
    /// A list of kinds of things with a name of its own, which scripts take for one kind
    #[derive(Clone)]
    pub struct ObjectTypes, state {
        m_listName: AsciiString, state;
        m_objectTypes: Vec<AsciiString>, state;
    }
}
impl ObjectTypes {
    pub fn isInSet(&self, objectType: &[u8]) -> bool {
        self.m_objectTypes.iter().any(|it| **it == *objectType)
    }
}
fields! {
    #[derive(Clone)]
    pub struct NamedReveal, state {
        m_revealName: AsciiString, state;
        m_waypointName: AsciiString, state;
        m_radiusToReveal: f32, state;
        m_playerName: AsciiString, state;
    }
}
fields! {
    /// The wind in the trees. It blows from the beginning, and only the page asks for it, which has its own: but a saved game has this one, and with a period of 0 no palm was seen any more.
    #[derive(Clone)]
    pub struct BreezeInfo, state {
        m_direction: f32 = PI / 3.0, state;
        m_directionVec: [f32; 2] = [Sin(PI / 3.0), Cos(PI / 3.0)], state;
        m_intensity: f32 = 0.07 * PI / 4.0, state;
        m_lean: f32 = 0.07 * PI / 4.0, state;
        m_randomness: f32 = 0.2, state;
        /// In frames of the original, 30 a second
        m_breezePeriod: i16 = 30 * 5, state;
        m_breezeVersion: i16, state;
    }
}
fields! {
    /// A script whose actions a team or a thing does one after the other, each when it is done with the one before it
    #[derive(Clone)]
    pub struct SequentialScript, state {
        m_teamToExecOn: Option<Idx<Team>>, state;
        m_objectID: ObjectID, state;
        m_scriptToExecuteSequentially: Option<ScriptRef>, state;
        m_currentInstruction: i32 = SequentialScript_START_INSTRUCTION, state;
        m_timesToLoop: i32, state;
        m_framesToWait: i32 = -1, state;
        m_dontAdvanceInstruction: bool, state;
    }
}

/// Which counters may be timers that run: nobody has to go over the thousands that sixty-four computers have. Whoever gets one to change is noted, and passed over again when it is seen that it is none. It is worked out from m_counters.
#[derive(Clone, Default, Debug)]
pub struct MayRun {
    /// GameLogic::m_statesTaken, as it was then
    since: Option<u32>,
    all: Vec<u32>,
    has: Vec<bool>,
}
impl MayRun {
    fn note(&mut self, at: usize) {
        if self.has.len() <= at {
            self.has.resize(at + 1, false)
        }
        if !std::mem::replace(&mut self.has[at], true) {
            self.all.push(at as u32)
        }
    }
}
type Named = (AsciiString, ObjectID);
fields! {
    #[derive(Clone)]
    pub struct ScriptEngine, state {
        /// The scripts themselves, which are the same as long as the game goes on
        m_scripts: Arc<Scripts>, derived;
        /// The kinds of teams of who stands in for a player, by his number, and for whom a computer does now: standin.rs
        m_standInTeams: Arc<Vec<Vec<TeamPrototype>>>, derived;
        m_isAway: Players, state;
        /// By the number of the player: a computer has played him from the beginning on.
        m_computers: Vec<bool>, derived;
        /// By the number of the player: the name that the map has for him. Scripts call him so.
        m_playerNames: Vec<AsciiString>, state;
        /// One of the nine battles against generals: their maps mean him who sits at the screen where they say "ThePlayer".
        m_isChallengeCampaign: bool, state;
        /// A mission: a computer's units are stronger or weaker by its difficulty.
        m_isSinglePlayerGame: bool, state;
        /// Who sits at this screen. Only what the screen shows asks for him, and games for one.
        m_localPlayer: Option<u8>, derived;
        /// The numbers of those who play a mission together, each with an army of his own, or nothing: party.rs. The first is the map's own person.
        m_party: Vec<u8>, state;
        /// How scripts call the first
        m_partyNames: Vec<AsciiString>, state;
        /// Of whom a script speaks just now when it names him: his place in `m_party`
        m_member: u8, derived;
        /// How many teams and buildings scripts have given to them
        m_gifts: u32, state;
        /// Each of them gets his part of the people as soon as the opening scene is over.
        m_isToShare: bool, state;
        /// What is another than in the file, by the number of the script, the group and the condition
        m_isActive: Vec<bool>, state;
        m_frameToEvaluateAt: Vec<u32>, state;
        m_conditionTeamName: Vec<AsciiString>, state;
        m_isGroupActive: Vec<bool>, state;
        /// m_customData and m_customFrame of each condition: 1 true, -1 false, 0 not asked yet, and when that was. Of a party all for the first one, and then again for each of the others
        m_custom: Vec<(i32, u32)>, state;

        /// Each of them: first who does it now, behind him what he does afterwards
        m_sequentialScripts: Vec<Vec<SequentialScript>>, state;
        /// The first has no name and stands for none.
        m_counters: Vec<TCounter>, state;
        m_flags: Vec<TFlag>, state;
        m_mayRun: MayRun, derived;
        /// Where the counters and flags of the parameters stand, by the numbers of `Scripts::counters`. 0: not yet
        m_counterAt: Vec<u32>, state;
        m_flagAt: Vec<u32>, state;
        /// The first is the default, with an empty name.
        m_attackPriorityInfo: Vec<AttackPriorityInfo>, state;
        m_endGameTimer: i32 = -1, state;
        /// What a script has said at the end: DEFEAT, and not VICTORY
        m_isLost: bool, state;
        m_closeWindowTimer: i32 = -1, state;
        m_callingTeam: Option<Idx<Team>>, state;
        m_callingObject: Option<Obj>, state;
        m_conditionTeam: Option<Idx<Team>>, state;
        m_conditionObject: Option<Obj>, state;
        /// Whose scripts run
        m_currentPlayer: Option<Idx<Player>>, state;
        /// Nobody: there was one, and he is gone.
        m_namedObjects: Vec<(AsciiString, Option<Obj>)>, state;
        m_firstUpdate: bool = true, state;
        m_currentTrackName: AsciiString, state;
        m_fade: ScriptEngine_TFade, state;
        m_minFade: f32, state;
        m_maxFade: f32, state;
        m_curFadeValue: f32, state;
        m_curFadeFrame: i32, state;
        m_fadeFramesIncrease: i32, state;
        m_fadeFramesHold: i32, state;
        m_fadeFramesDecrease: i32, state;
        m_frameObjectCountChanged: u32, state;
        m_objectCounts: BTreeMap<(u8, AsciiString), i32>, state;
        m_completedVideo: Vec<AsciiString>, state;
        m_testingSpeech: Vec<(AsciiString, u32)>, state;
        m_testingAudio: Vec<(AsciiString, u32)>, state;
        m_uiInteractions: Vec<AsciiString>, state;
        /// By player
        m_triggeredSpecialPowers: Vec<Vec<Named>>, state;
        m_midwaySpecialPowers: Vec<Vec<Named>>, state;
        m_finishedSpecialPowers: Vec<Vec<Named>>, state;
        m_completedUpgrades: Vec<Vec<Named>>, state;
        m_acquiredSciences: Vec<Vec<ScienceType>>, state;
        m_toppleDirections: Vec<(AsciiString, Coord3D)>, state;
        m_namedReveals: Vec<NamedReveal>, state;
        /// ScriptConditionsFile.s_transportStatuses: of each that a script has asked for, how many were in it then, and when that was
        m_transportStatuses: Vec<(ObjectID, (u32, u32))>, state;
        /// How long the speeches and sounds are for which scripts wait, in milliseconds. In a room 0: they do not end at the same time everywhere. Where several lead the army below 0 until one of them has said it.
        m_audioLengths: BTreeMap<AsciiString, f32>, state;
        /// The camera is on a way on which a script has sent it. Only where there is a page to say that it has come to its end.
        m_cameraMoves: bool, state;
        /// How many times
        m_cameraSent: u32, state;
        /// Several lead the army of the one who sits at the screen: src/engine/crew.ts.
        m_isCrew: bool, state;
        /// So many windows have stopped the time there, and the number of the one that does now, or 0
        m_popups: u32, state;
        m_popup: u32, state;
        /// What scripts have had the pages do there, each once and the latest last, as `Seen::Script` has it: a page that comes in the middle does of it what has not passed.
        m_shown: Vec<[i32; 7]>, state;
        /// The piece of music that is heard, and how many times it has come to its end
        m_musicTrack: (AsciiString, i32), state;
        /// Time stands still for that long.
        m_freezeForCamera: bool, state;
        /// How many steps of the game there have been
        m_step: u32, state;
        m_hasPage: bool, state;
        /// For judge/rustscripts.ts, if somebody wants it: each script that was asked and what it said, and each action that was done
        m_trace: Option<Vec<String>>, derived;
        m_breezeInfo: BreezeInfo, state;
        m_gameDifficulty: GameDifficulty = GameDifficulty::DIFFICULTY_NORMAL, state;
        m_freezeByScript: bool, state;
        m_allObjectTypeLists: Vec<ObjectTypes>, state;
        /// How often a script has changed one of them
        m_listsChanged: u32, state;
        /// By the number of a condition: of which kinds of things it asks. From its words and m_allObjectTypeLists
        m_kindsAsked: KindsAsked, derived;
        m_objectsShouldReceiveDifficultyBonus: bool = true, state;
        m_ChooseVictimAlwaysUsesNormal: bool, state;
        m_shownMPLocalDefeatWindow: bool, state;
    }
}
impl One for ScriptEngine {
    const NUMBER: usize = ones::SCRIPT_ENGINE;
}

/// What a game begins with: the scripts of each side, as they stand for its player.
#[derive(Clone, Default)]
pub struct Begin {
    pub lists: Vec<Option<ScriptList>>,
    /// By the number of the player. Only games in which several people play have some, and they begin here and at no page.
    pub standIns: Vec<Option<StandIn>>,
    /// By the number of the player: a computer plays him.
    pub computers: Vec<bool>,
    pub playerNames: Vec<AsciiString>,
    pub isChallengeCampaign: bool,
    pub isSinglePlayerGame: bool,
    pub localPlayer: Option<u8>,
    /// See `m_party`. It does not stand among the bytes: who is in it comes with the mission or the saved game.
    pub party: Vec<u8>,
    /// See `m_audioLengths`
    pub audioLengths: BTreeMap<AsciiString, f32>,
    /// Somebody shows what scripts do, and says when a film or the camera has come to its end.
    pub hasPage: bool,
    /// See `m_isCrew`
    pub isCrew: bool,
}
impl xfer::State for Begin {
    fn put(&self, to: &mut Vec<u8>) {
        self.lists.put(to);
        self.playerNames.put(to);
        self.isChallengeCampaign.put(to);
        self.isSinglePlayerGame.put(to);
        self.localPlayer.put(to);
        self.audioLengths.put(to);
        self.hasPage.put(to);
        self.isCrew.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.lists.take(from)?;
        self.playerNames.take(from)?;
        self.isChallengeCampaign.take(from)?;
        self.isSinglePlayerGame.take(from)?;
        xfer::State::take(&mut self.localPlayer, from)?;
        self.audioLengths.take(from)?;
        self.hasPage.take(from)?;
        self.isCrew.take(from)
    }
}

pub fn engine<'w>(w: &'w W) -> &'w ScriptEngine {
    w.the()
}
pub(crate) fn of<T: Default>(all: &mut Vec<T>, player: u8) -> &mut T {
    let length = all.len().max(player as usize + 1);
    all.resize_with(length, T::default);
    &mut all[player as usize]
}
/// What isSpecialPowerTriggered, isSpecialPowerMidway, isSpecialPowerComplete and isUpgradeComplete do, each with its own list: it is there once, and then no more.
pub fn takeFrom(list: &mut Vec<Vec<Named>>, player: u8, name: &AsciiString, sourceObj: ObjectID) -> bool {
    let list = of(list, player);
    let at = list.iter().position(|pair| pair.0 == *name && (sourceObj == ObjectID::INVALID_ID || sourceObj == pair.1));
    at.map(|at| list.remove(at)).is_some()
}

impl ScriptEngine {
    /// A new game, or one that goes on: what stands in `begin` is as it was.
    pub fn new(begin: Begin) -> ScriptEngine {
        let (standIns, m_standInTeams) = begin.standIns.into_iter().map(|it| it.map_or((None, Vec::new()), |it| (Some(it.list), it.teams))).unzip();
        let scripts = Scripts::new(begin.lists, standIns);
        let mut it = ScriptEngine {
            m_playerNames: begin.playerNames,
            m_isChallengeCampaign: begin.isChallengeCampaign,
            m_isSinglePlayerGame: begin.isSinglePlayerGame,
            m_localPlayer: begin.localPlayer,
            m_audioLengths: begin.audioLengths,
            m_hasPage: begin.hasPage,
            m_isCrew: begin.isCrew,
            m_isActive: scripts.scripts.iter().map(|it| it.m_isActive).collect(),
            m_frameToEvaluateAt: scripts.scripts.iter().map(|it| it.m_frameToEvaluateAt).collect(),
            m_conditionTeamName: scripts.scripts.iter().map(|it| it.m_conditionTeamName.clone()).collect(),
            m_isGroupActive: scripts.groups.iter().map(|it| it.m_isGroupActive).collect(),
            m_custom: vec![(0, 0); scripts.conditions as usize * begin.party.len().max(1)],
            m_party: begin.party,
            m_counters: vec![TCounter::default()],
            m_flags: vec![TFlag::default()],
            m_attackPriorityInfo: vec![AttackPriorityInfo::default()],
            m_scripts: Arc::new(scripts),
            m_standInTeams: Arc::new(m_standInTeams),
            m_computers: begin.computers,
            ..Default::default()
        };
        for player in 0..it.m_standInTeams.len() {
            if !it.isFromComputer(player) {
                it.letStandInSleep(player)
            }
        }
        it.m_partyNames = it.namesOfFirst();
        it.fadeIn();
        it.knowCounters();
        it
    }
    /// The counters and flags have come from somewhere else: where does each stand?
    pub fn knowCounters(&mut self) {
        self.m_mayRun.since = None;
        let of = |names: &[AsciiString], has: Vec<&AsciiString>| {
            let at: BTreeMap<&AsciiString, u32> = has.into_iter().enumerate().skip(1).rev().map(|(at, name)| (name, at as u32)).collect();
            names.iter().map(|name| at.get(name).copied().unwrap_or(0)).collect()
        };
        self.m_counterAt = of(&self.m_scripts.counters, self.m_counters.iter().map(|it| &it.name).collect());
        self.m_flagAt = of(&self.m_scripts.flags, self.m_flags.iter().map(|it| &it.name).collect())
    }
    /// default to a fade in from black.
    pub fn fadeIn(&mut self) {
        self.m_fade = ScriptEngine_TFade::FADE_MULTIPLY;
        (self.m_curFadeFrame, self.m_minFade, self.m_maxFade, self.m_curFadeValue) = (0, 1.0, 0.0, 0.0);
        (self.m_fadeFramesIncrease, self.m_fadeFramesHold, self.m_fadeFramesDecrease) = (0, 0, FRAMES_TO_FADE_IN_AT_START)
    }

    pub fn isFlagSet(&self, name: &[u8]) -> bool {
        self.m_flags.iter().any(|it| it.value && it.name[..] == *name)
    }
    pub fn getCounter(&self, name: &[u8]) -> Option<&TCounter> {
        self.m_counters[1..].iter().find(|it| *it.name == *name)
    }
    /// The counter of a parameter. It is made when somebody asks for it first.
    pub fn counter(&mut self, of: &Parameter) -> &mut TCounter {
        let at = &mut self.m_counterAt[of.m_int as usize - 1];
        if *at == 0 {
            *at = self.m_counters.len() as u32;
            self.m_counters.push(TCounter { name: of.m_string.clone(), ..Default::default() })
        }
        let at = *at as usize;
        self.m_mayRun.note(at);
        &mut self.m_counters[at]
    }
    /// Does the first condition not hold? As `evaluateFlag` and the others say it; what nobody has asked for yet they have to make.
    pub(crate) fn isShut(&self, gate: &Gate) -> bool {
        let counter = |of: i32| Some(self.m_counterAt[of as usize - 1]).filter(|at| *at != 0).map(|at| &self.m_counters[at as usize]);
        let holds = match *gate {
            Gate::Open => None,
            Gate::Flag(of, is) => {
                let at = Some(self.m_flagAt[of as usize - 1]).filter(|at| *at != 0 && self.m_uiInteractions.is_empty());
                at.map(|at| self.m_flags[at as usize].value == is)
            }
            Gate::Counter(of, comparison, value) => counter(of).map(|it| compareBy(it.value, comparison, value)),
            Gate::Timer(of) => counter(of).map(|it| it.isCountdownTimer && it.value < 1),
        };
        holds == Some(false) && self.m_trace.is_none()
    }
    pub fn flag(&mut self, of: &Parameter) -> &mut TFlag {
        let at = &mut self.m_flagAt[of.m_int as usize - 1];
        if *at == 0 {
            *at = self.m_flags.len() as u32;
            self.m_flags.push(TFlag { name: of.m_string.clone(), ..Default::default() })
        }
        &mut self.m_flags[*at as usize]
    }
    pub fn getObjectTypes(&self, objectTypeList: &[u8]) -> Option<&ObjectTypes> {
        self.m_allObjectTypeLists.iter().find(|it| *it.m_listName == *objectTypeList)
    }
    /// The named attack info, if non-existent the default one.
    pub fn getAttackInfo(&self, name: &[u8]) -> AttackPriorityInfoRef {
        AttackPriorityInfoRef::new(self.m_attackPriorityInfo.iter().skip(1).position(|it| *it.m_name == *name).map_or(0, |at| at + 1))
    }
    /// The named attack info, made if it is not there yet.
    pub fn findAttackInfo(&mut self, name: &AsciiString) -> &mut AttackPriorityInfo {
        let at = self.getAttackInfo(name).index();
        if at != 0 {
            return &mut self.m_attackPriorityInfo[at];
        }
        self.m_attackPriorityInfo.push(AttackPriorityInfo { m_name: name.clone(), ..Default::default() });
        self.m_attackPriorityInfo.last_mut().unwrap()
    }
    pub fn startEndGameTimer(&mut self) {
        self.m_endGameTimer = FRAMES_TO_SHOW_WIN_LOSE_MESSAGE
    }
    pub fn startCloseWindowTimer(&mut self) {
        self.m_closeWindowTimer = FRAMES_TO_SHOW_WIN_LOSE_MESSAGE
    }
    /// Nothing but the scripts has a turn then, and the frames are not counted on.
    pub fn isTimeFrozen(&self) -> bool {
        self.m_freezeByScript || self.m_freezeForCamera && self.m_cameraMoves || self.m_popup != 0
    }
    /// Several machines play this game, and not every one of them is honest.
    pub fn isAmongOthers(&self) -> bool {
        self.m_localPlayer.is_none() || self.m_isCrew
    }
    pub fn isGameEnding(&self) -> bool {
        self.m_endGameTimer >= 0
    }
    /// Removes a dead object from the cache. Don't remove it, cause we want to check whether we ever knew a name later
    fn removeObjectFromCache(&mut self, deadObject: Obj) {
        if let Some(it) = self.m_namedObjects.iter_mut().find(|it| it.1 == Some(deadObject)) {
            it.1 = None
        }
    }

    pub fn updateFades(&mut self) {
        self.m_curFadeFrame += 1;
        let mut fade = self.m_curFadeFrame;
        if fade <= self.m_fadeFramesIncrease {
            let factor = self.m_curFadeFrame as f32 / self.m_fadeFramesIncrease as f32;
            self.m_curFadeValue = self.m_minFade + factor * (self.m_maxFade - self.m_minFade);
            return;
        }
        fade -= self.m_fadeFramesIncrease;
        if fade <= self.m_fadeFramesHold {
            self.m_curFadeValue = self.m_maxFade;
            return;
        }
        fade -= self.m_fadeFramesHold;
        if fade <= self.m_fadeFramesDecrease {
            let factor = fade as f32 / (self.m_fadeFramesDecrease + 1).max(1) as f32;
            self.m_curFadeValue = self.m_maxFade + factor * (self.m_minFade - self.m_maxFade);
            return;
        }
        // time is up.
        self.m_fade = ScriptEngine_TFade::FADE_NONE
    }
}

// ---- The turn of the engine ----

impl ScriptEngine {
    pub fn update(w: &mut World) {
        // Its own count, since the world's stands still while a script has frozen time.
        let turns = w.ask(ScriptTurns::count);
        let it = w.the_mut::<ScriptEngine>();
        it.m_step = it.m_step.wrapping_add(1);
        let (step, isOfAll) = (it.m_step, it.m_step.is_multiple_of(turns.each));
        w.the_mut::<GameLogic>().m_scriptTurns = Some(ScriptTurns { isNow: isOfAll, ..turns });
        let it = w.the::<ScriptEngine>();
        // In the steps between it is the turn of some computers alone, when each has one of his own.
        if (isOfAll || turns.ofComputers.is_some() && !it.m_firstUpdate) && !it.m_isNowhere() {
            players::countMany(w);
            w.the_mut::<GameLogic>().m_isStill = true;
            w.now_nobody(|w| Self::turn(w, isOfAll, |w, player| turns.has(w, player, step)));
            w.the_mut::<GameLogic>().m_isStill = false
        }
    }
    /// No map has put any scripts here.
    fn m_isNowhere(&self) -> bool {
        self.m_playerNames.is_empty()
    }
    fn turn(w: &mut Now, isOfAll: bool, hasTurn: impl Fn(&W, Idx<Player>) -> bool) {
        if isOfAll && !Self::beginTurn(w) || engine(w).m_endGameTimer >= 0 {
            return;
        }
        // Evaluate the scripts.
        let all = engine(w).m_scripts.clone();
        for (number, list) in all.lists.iter().enumerate() {
            let player = w.the::<PlayerList>().m_players.get(number).copied();
            if !player.map_or(isOfAll, |player| hasTurn(w, player)) {
                continue;
            }
            w.the_mut::<ScriptEngine>().m_currentPlayer = player;
            let standIn = all.standIns.get(number).and_then(Option::as_ref).filter(|_| engine(w).m_isAway.has(number as u8));
            if list.is_none() && standIn.is_none() {
                continue; // m_currentPlayer keeps this player, as in the C++
            }
            let lists = || list.iter().chain(standIn);
            lists().for_each(|list| Self::executeScripts(w, &all, list.scripts.clone()));
            for group in lists().flat_map(|list| list.groups.clone()) {
                // Don't execute inactive groups, nor subroutine groups.
                if engine(w).m_isGroupActive[group as usize] && !all.groups[group as usize].m_isGroupSubroutine {
                    Self::executeScripts(w, &all, all.groups[group as usize].scripts.clone())
                }
            }
            w.the_mut::<ScriptEngine>().m_currentPlayer = None
        }

        // Reset the entered/exited flag in teams, so the next update sets them correctly.  Also, execute any team created scripts.
        w.timed("updateTeamStates", |w| PlayerList::updateTeamStates(w, hasTurn));
        if isOfAll {
            // Clear the UI Interaction flags.
            w.the_mut::<ScriptEngine>().m_uiInteractions.clear();
            // update all sequential stuff.
            Self::evaluateAndProgressAllSequentialScripts(w)
        }
    }
    /// What counts the turns. Returns false when the game is only timing down.
    fn beginTurn(w: &mut Now) -> bool {
        if engine(w).m_firstUpdate {
            Self::createNamedCache(w);
            w.the_mut::<ScriptEngine>().m_firstUpdate = false
        }
        let (passed, taken) = (passed(w), w.the::<GameLogic>().m_statesTaken);
        let it = w.the_mut::<ScriptEngine>();
        // That of the windows runs in the page, which has them. The same for the end of the game.
        if it.m_closeWindowTimer > 0 {
            it.m_closeWindowTimer = (it.m_closeWindowTimer - passed).max(0)
        }
        if it.m_endGameTimer > 0 {
            it.m_endGameTimer = (it.m_endGameTimer - passed).max(0)
        }
        if it.m_fade != ScriptEngine_TFade::FADE_NONE {
            it.updateFades()
        }
        if it.m_endGameTimer >= 0 {
            return false;
        }
        // Update any countdown timers. If counter has any time left, decrement.  Counters go to -1 and stop.
        if it.m_mayRun.since != Some(taken) {
            it.m_mayRun = MayRun { since: Some(taken), ..Default::default() };
            (1..it.m_counters.len()).for_each(|at| it.m_mayRun.note(at))
        }
        let (counters, mayRun) = (&mut it.m_counters, &mut it.m_mayRun);
        mayRun.all.retain(|at| {
            let timer = &mut counters[*at as usize];
            let runs = timer.isCountdownTimer && timer.value >= 0;
            if runs {
                timer.value = (timer.value - passed).max(-1)
            }
            mayRun.has[*at as usize] = runs;
            runs
        });
        true
    }

    /// Execute a list of scripts
    fn executeScripts(w: &mut Now, all: &Scripts, scripts: std::ops::Range<ScriptRef>) {
        // Sixty-four computer players have tens of thousands of them, and most have done what they do, are not looked at in this turn, or wait for a flag or a clock. Three lists say so, and nobody has to go to the script itself.
        let now = w.getFrame();
        let isDue = |w: &Now, at: &usize| {
            let it = engine(w);
            it.m_isActive[*at] && now >= it.m_frameToEvaluateAt[*at] && !it.isShut(all.gate(*at))
        };
        let mut next = scripts.start as usize;
        while let Some(at) = (next..scripts.end as usize).find(|at| isDue(w, at)) {
            next = at + 1;
            // Don't execute subroutines, except when called by other scripts.
            if !all.scripts[at].m_isSubroutine {
                Self::executeScript(w, all, at as ScriptRef)
            }
        }
    }
    pub fn executeScript(w: &mut Now, all: &Scripts, number: ScriptRef) {
        let at = number as usize;
        let script = &all.scripts[at];
        let it = engine(w);
        if !it.m_isActive[at] {
            return;
        }
        // If script doesn't match difficulty level, return.
        let difficulty = it.m_currentPlayer.map_or(it.m_gameDifficulty, |player| Player::getPlayerDifficulty(w, player));
        let isFor = match difficulty {
            GameDifficulty::DIFFICULTY_EASY => script.m_easy,
            GameDifficulty::DIFFICULTY_NORMAL => script.m_normal,
            GameDifficulty::DIFFICULTY_HARD => script.m_hard,
            // It knows by itself what to do. The scripts of a side would give it money from nowhere and sight through the fog.
            GameDifficulty::DIFFICULTY_BRUTAL => false,
            _ => true,
        };
        // If we are doing peridic evaluation, check the frame.
        if !isFor || w.getFrame() < it.m_frameToEvaluateAt[at] {
            return;
        }
        if script.m_delayEvaluationSeconds > 0 {
            let then = w.getFrame() + script.m_delayEvaluationSeconds as u32 * w.steps();
            w.the_mut::<ScriptEngine>().m_frameToEvaluateAt[at] = then
        }

        let savConditionTeam = engine(w).m_conditionTeam;
        let name = &engine(w).m_conditionTeamName[at];
        let proto = if name.is_empty() { None } else { TeamFactory::findTeamPrototype(w, name) };
        let teams = proto.map_or(Vec::new(), |proto| w[proto].m_teamInstances.clone());
        let setActive = |w: &mut Now, active| w.the_mut::<ScriptEngine>().m_isActive[at] = active;
        for &team in &teams {
            // We have a team referred to in the conditions.  Iterate over the instances of the team, applying the script conditions (and possibly actions) to each instance of the team. One that the script
            // has ended for another before is no more.
            if !w[proto.unwrap()].m_teamInstances.contains(&team) {
                continue;
            }
            w.the_mut::<ScriptEngine>().m_conditionTeam = Some(team);
            if Self::evaluateConditions(w, script, None, None) {
                Self::executeActions(w, number, false);
                if script.m_isOneShot {
                    setActive(w, false)
                }
            } else {
                Self::executeActions(w, number, true)
            }
        }
        if teams.is_empty() {
            w.the_mut::<ScriptEngine>().m_conditionTeam = None;
            let holds = Self::evaluateConditions(w, script, None, None);
            Self::executeActions(w, number, !holds);
            if script.m_isOneShot && (holds || !script.m_actionFalse.is_empty()) {
                setActive(w, false)
            }
        }
        w.the_mut::<ScriptEngine>().m_conditionTeam = savConditionTeam
    }

    /// Does one of the or-clauses hold?
    pub fn evaluateConditions(w: &mut Now, script: &Script, thisTeam: Option<Idx<Team>>, player: Option<Idx<Player>>) -> bool {
        let player = thisTeam.map(|team| Team::getControllingPlayer(w, team)).or(player);
        let it = w.the_mut::<ScriptEngine>();
        let latch = (std::mem::replace(&mut it.m_callingTeam, thisTeam), it.m_currentPlayer);
        it.m_currentPlayer = player.or(it.m_currentPlayer);
        // No conditions in a clause: go to the next or.
        let holds = script.m_condition.iter().any(|all| !all.is_empty() && all.iter().all(|it| Self::evaluateCondition(w, it)));
        let now = w.getFrame();
        let it = w.the_mut::<ScriptEngine>();
        (it.m_callingTeam, it.m_currentPlayer) = latch;
        if let Some(trace) = &mut it.m_trace {
            trace.push(format!("{now} {} {}", script.m_scriptName, holds as u8))
        }
        holds
    }
    fn evaluateCondition(w: &mut Now, condition: &Condition) -> bool {
        if engine(w).isParty() { party::evaluate(w, condition, Self::ask) } else { Self::ask(w, condition) }
    }
    fn ask(w: &mut Now, condition: &Condition) -> bool {
        let template = conditionTemplate(condition.m_conditionType);
        match template.asks {
            Some(asks) => w.timed(template.m_internalName, |w| asks(w, condition, &condition.m_parms)),
            None => {
                notYet(template.m_internalName);
                false
            }
        }
    }
    /// The actions of a script, or its false ones
    fn executeActions(w: &mut Now, number: ScriptRef, isFalse: bool) {
        // Few have something to do when they do not hold.
        if isFalse && engine(w).m_scripts.scripts[number as usize].m_actionFalse.is_empty() {
            return;
        }
        let all = engine(w).m_scripts.clone();
        let script = &all.scripts[number as usize];
        let actions = if isFalse { &script.m_actionFalse } else { &script.m_action };
        for (place, action) in actions.iter().enumerate() {
            Self::executeAction(w, action, ActionRef { script: number, isFalse, place: place as u16 })
        }
    }
    pub(crate) fn executeAction(w: &mut Now, action: &ScriptAction, which: ActionRef) {
        let template = actionTemplate(action.m_actionType);
        let now = w.getFrame();
        if let Some(trace) = &mut w.the_mut::<ScriptEngine>().m_trace {
            trace.push(format!("{now}   {}", template.m_internalName))
        }
        let isParty = engine(w).isParty();
        let forAll = |w: &mut Now, does: fn(&mut Now, &[Parameter])| {
            if isParty { party::act(w, action, |w| does(w, &action.m_parms)) } else { does(w, &action.m_parms) }
        };
        match template.does {
            Some(Does::Here(does)) => w.timed(template.m_internalName, |w| forAll(w, does)),
            Some(Does::Page) => {
                showAction(w, which);
                if isParty && action.m_actionType == ScriptAction_ScriptActionType::ENABLE_INPUT {
                    party::openingIsOver(w)
                }
            }
            Some(Does::Both(does)) => {
                forAll(w, does);
                showAction(w, which)
            }
            None => notYet(template.m_internalName),
        }
    }

    /// For a test: what an action does to the world that no script of this game has, as `ScriptAction` stands among the bytes of its scripts
    pub fn act(w: &mut Now, mut words: &[u8]) -> xfer::Result<()> {
        let mut action = ScriptAction::default();
        xfer::State::take(&mut action, &mut words)?;
        let template = actionTemplate(action.m_actionType);
        // Only this game knows which number a counter or a flag has.
        let scripts = w.the::<ScriptEngine>().m_scripts.clone();
        for (kind, parameter) in template.m_parameters.iter().zip(&mut action.m_parms) {
            let names = match *kind {
                Parameter_ParameterType::COUNTER => &scripts.counters,
                Parameter_ParameterType::FLAG => &scripts.flags,
                _ => continue,
            };
            let Some(at) = names.iter().position(|name| *name == parameter.m_string) else {
                return Err(xfer::Error("no script of this map knows this counter or flag"));
            };
            parameter.m_int = at as i32 + 1
        }
        match template.does {
            Some(Does::Here(does) | Does::Both(does)) => does(w, &action.m_parms),
            Some(Does::Page) => {}
            None => notYet(template.m_internalName),
        }
        Ok(())
    }

    /// `f` runs with what it is told of whom the scripts mean by "this", and afterwards they mean again whom they meant.
    fn called(w: &mut Now, team: Option<Idx<Team>>, f: impl FnOnce(&mut Now)) {
        let player = team.map(|team| Team::getControllingPlayer(w, team));
        let it = w.the_mut::<ScriptEngine>();
        let latch = (std::mem::replace(&mut it.m_callingTeam, team), std::mem::replace(&mut it.m_currentPlayer, player));
        f(w);
        let it = w.the_mut::<ScriptEngine>();
        (it.m_callingTeam, it.m_currentPlayer) = latch
    }
    /// Executes a subroutine script, or script group - tests conditions, and executes actions or false actions.
    pub fn callSubroutine(w: &mut Now, scriptName: &AsciiString) {
        let all = engine(w).m_scripts.clone();
        if let Some(group) = all.findGroup(scriptName) {
            if all.groups[group as usize].m_isGroupSubroutine && engine(w).m_isGroupActive[group as usize] {
                Self::executeScripts(w, &all, all.groups[group as usize].scripts.clone())
            }
        } else if let Some(script) = all.findScript(scriptName)
            && all.scripts[script as usize].m_isSubroutine
        {
            Self::executeScript(w, &all, script)
        }
    }
    fn isNoScript(scriptName: &AsciiString) -> bool {
        scriptName.is_empty() || *scriptName == *NONE_STRING
    }
    pub fn runScript(w: &mut Now, scriptName: &AsciiString, thisTeam: Option<Idx<Team>>) {
        if !Self::isNoScript(scriptName) {
            // The C++ assigns m_conditionTeam to itself afterwards: the caller's is lost.
            w.the_mut::<ScriptEngine>().m_conditionTeam = None;
            Self::called(w, thisTeam, |w| Self::callSubroutine(w, scriptName))
        }
    }
    pub fn runObjectScript(w: &mut Now, scriptName: &AsciiString, thisObject: Option<Obj>) {
        if !Self::isNoScript(scriptName) {
            let latch = std::mem::replace(&mut w.the_mut::<ScriptEngine>().m_callingObject, thisObject);
            Self::callSubroutine(w, scriptName);
            w.the_mut::<ScriptEngine>().m_callingObject = latch
        }
    }
    /// friend_executeAction with the actions of the script of this name
    pub fn executeActionsOf(w: &mut Now, scriptName: &AsciiString, thisTeam: Option<Idx<Team>>) {
        if let Some(script) = engine(w).m_scripts.findScript(scriptName) {
            Self::called(w, thisTeam, |w| Self::executeActions(w, script, false))
        }
    }
}

// ---- Names ----

impl ScriptEngine {
    /// Fills the named object cache initally.
    pub fn createNamedCache(w: &mut Now) {
        let all: Vec<Obj> = allObjects(w).collect();
        let named = all.into_iter().map(|obj| (getName(w, obj), obj)).filter(|(name, _)| !name.is_empty()).map(|(name, obj)| (name, Some(obj))).collect();
        w.the_mut::<ScriptEngine>().m_namedObjects = named
    }
    /// adds an object to the cache, allowing it to be looked up by name
    pub fn addObjectToCache(w: &mut Now, newObject: Obj) {
        let name = getName(w, newObject);
        if name.is_empty() {
            return;
        }
        let all = &mut w.the_mut::<ScriptEngine>().m_namedObjects;
        match all.iter_mut().find(|it| it.0 == name || it.1 == Some(newObject)) {
            Some(it) if it.0 == name => it.1 = it.1.or(Some(newObject)),
            Some(it) => it.0 = name.clone(),
            None => all.push((name.clone(), Some(newObject))),
        }
        if engine(w).getUnitNamed(&name) == Some(newObject) {
            Self::tellName(w, newObject, &name)
        }
    }
    /// Looks for existing cached object with same name and replaces that object point with the supplied one.
    /// This is an important feature for units that change into something else. Good examples include terrorists
    /// entering a vehicle to convert it to a carbomb, pilots adding veterancy to vehicles, hijackers stealing
    /// vehicles, and infantry taking over disabled vehicles.
    pub fn transferObjectName(w: &mut Now, unitName: &AsciiString, newObject: Obj) {
        if unitName.is_empty() {
            return;
        }
        // John Ahlquist: When transferring an object name, make sure the new object isn't already in
        // the vector. If so, remove it, or it'll end up there twice and cause a crash.
        if !getName(w, newObject).is_empty() {
            w.the_mut::<ScriptEngine>().removeObjectFromCache(newObject)
        }
        let more = w[newObject].m_more.unwrap();
        w[more].m_name = unitName.clone();
        Self::tellName(w, newObject, unitName);
        let it = w.the_mut::<ScriptEngine>().m_namedObjects.iter_mut().find(|it| it.0 == *unitName);
        if let Some(it) = it {
            let old = it.1.replace(newObject);
            if let Some(old) = old {
                // if you are transferring your name, you should also transfer any custom indicator color you have.
                let color = w[old].m_indicatorColor;
                w[newObject].m_indicatorColor = color
            }
        }
    }
    fn tellName(w: &mut Now, object: Obj, name: &AsciiString) {
        let seen = Seen::Named { who: w.getID(object), name: name.clone() };
        w.the_mut::<Shown>().0.push((Audience::All, seen))
    }
    pub fn notifyOfObjectDestruction(w: &mut Now, deadObject: Obj) {
        let named = !getName(w, deadObject).is_empty();
        let it = w.the_mut::<ScriptEngine>();
        if named {
            it.removeObjectFromCache(deadObject)
        }
        for who in [&mut it.m_conditionObject, &mut it.m_callingObject] {
            if *who == Some(deadObject) {
                *who = None
            }
        }
    }
    pub fn getUnitNamed(&self, unitName: &[u8]) -> Option<Obj> {
        if *unitName == *THIS_OBJECT.as_bytes() {
            return self.m_callingObject.or(self.m_conditionObject);
        }
        self.m_namedObjects.iter().find(|it| *it.0 == *unitName).and_then(|it| it.1)
    }
    pub fn didUnitExist(&self, unitName: &[u8]) -> bool {
        self.m_namedObjects.iter().find(|it| *it.0 == *unitName).is_some_and(|it| it.1.is_none())
    }

    pub fn getTeamNamed(w: &W, teamName: &[u8]) -> Option<Idx<Team>> {
        let it = engine(w);
        if *teamName == *TEAM_THE_PLAYER.as_bytes() && it.m_isChallengeCampaign {
            // Designers have built their Generals' Challenge maps, referencing "teamThePlayer" meaning the local player's default (parent) team.
            // However, they've also built many of their single player maps with this string, where "teamThePlayer" is not intended as an alias.
            return Self::getLocalPlayer(w).and_then(|player| w[Self::member(w, player)].m_defaultTeam);
        }
        if *teamName == *THIS_TEAM.as_bytes() {
            return it.m_callingTeam.or(it.m_conditionTeam);
        }
        if let Some(team) = [it.m_callingTeam, it.m_conditionTeam].into_iter().flatten().find(|team| **Team::getName(w, *team) == *teamName) {
            return Some(team);
        }
        let proto = &w[TeamFactory::findTeamPrototype(w, teamName)?];
        let team = proto.m_teamInstances.first().copied();
        let player = w.the::<PlayerList>().getNthPlayer(proto.m_owningPlayer);
        if it.isParty() && team == w[player].m_defaultTeam {
            return w[Self::member(w, player)].m_defaultTeam;
        }
        // A singleton that is not active is no team.
        team.filter(|team| !proto.m_isSingleton || w[*team].m_active)
    }
    fn member(w: &W, player: Idx<Player>) -> Idx<Player> {
        w.the::<PlayerList>().getNthPlayer(engine(w).memberFor(w[player].m_playerIndex))
    }
    pub fn getLocalPlayer(w: &W) -> Option<Idx<Player>> {
        // Of a party another one sits at each screen, and scripts mean the same one everywhere.
        engine(w).m_party.first().copied().or(engine(w).m_localPlayer).map(|player| w.the::<PlayerList>().getNthPlayer(player))
    }
    pub fn getSkirmishEnemyPlayer(w: &mut Now) -> Option<Idx<Player>> {
        let current = engine(w).m_currentPlayer?;
        Player::getCurrentEnemy(w, current).or_else(|| {
            // get the human player. In generals challenge, ThePlayer is a dummy player. jba. [8/15/2003]
            let it = engine(w);
            let isDummy = |at: usize| it.m_isChallengeCampaign && it.m_playerNames.get(at).is_some_and(|name| *name == *THE_PLAYER);
            let mut all = w.the::<PlayerList>().m_players.iter().copied().enumerate();
            all.find(|(at, player)| w[*player].m_playerType == PlayerType::PLAYER_HUMAN && !isDummy(*at)).map(|(_, player)| player)
        })
    }
    pub fn getPlayerFromAsciiString(w: &mut Now, playerString: &[u8]) -> Option<Idx<Player>> {
        let it = engine(w);
        let is = |name: &str| *playerString == *name.as_bytes();
        if is(LOCAL_PLAYER) || is(THE_PLAYER) && it.m_isChallengeCampaign {
            // Designers have built their Generals' Challenge maps, referencing "ThePlayer" meaning the local player.
            // However, they've also built many of their single player maps with this string, where "ThePlayer" is not intended as an alias.
            return Self::getLocalPlayer(w).map(|player| Self::member(w, player));
        }
        if is(THIS_PLAYER) {
            return it.m_currentPlayer;
        }
        if is(THIS_PLAYER_ENEMY) {
            return Self::getSkirmishEnemyPlayer(w);
        }
        let at = it.m_playerNames.iter().position(|name| **name == *playerString)?;
        w.the::<PlayerList>().m_players.get(it.memberFor(at as u8) as usize).copied()
    }
    /// The name of an area as the map has it: the one around my base, or the one around that of my enemy, has his number.
    pub fn qualifiedAreaName(w: &mut Now, name: &AsciiString) -> Option<AsciiString> {
        let current = engine(w).m_currentPlayer;
        let is = |names: [&str; 2]| names.iter().any(|it| *name == **it);
        let side = if is([MY_INNER_PERIMETER, ENEMY_INNER_PERIMETER]) { INNER_PERIMETER } else { OUTER_PERIMETER };
        let number = if is([MY_INNER_PERIMETER, MY_OUTER_PERIMETER]) {
            w[current?].m_mpStartIndex + 1
        } else if is([ENEMY_INNER_PERIMETER, ENEMY_OUTER_PERIMETER]) {
            current.and_then(|player| Player::getCurrentEnemy(w, player)).map_or(-1, |enemy| w[enemy].m_mpStartIndex + 1)
        } else if *name == *COMBAT_ZONE
            && w.isOptimized()
            && let Some(player) = current
        {
            let mine: AsciiString = format!("{COMBAT_ZONE}{}", w[player].m_mpStartIndex + 1).as_str().into();
            let isThere = w.the::<TerrainLogic>().getTriggerAreaByName(&mine).is_some();
            return Some(if isThere { mine } else { name.clone() });
        } else {
            return Some(name.clone());
        };
        Some(format!("{side}{number}").as_str().into())
    }
    pub fn clearTeamFlags(w: &mut Now) {
        const FLAGS: [&str; 8] = [
            "USA Team is Building",
            "USA Air Team Is Building",
            "USA Inf Team Is Building",
            "China Team is Building",
            "China Air Team Is Building",
            "China Inf Team Is Building",
            "GLA Team is Building",
            "GLA Inf Team is Building",
        ];
        for flag in w.the_mut::<ScriptEngine>().m_flags.iter_mut().skip(1) {
            let name = flag.name.as_bytes();
            let word = name.len() - name.iter().rev().take_while(|c| c.is_ascii_digit()).count();
            if FLAGS.iter().any(|it| *it.as_bytes() == name[..word]) {
                flag.value = false
            }
        }
    }
}

/// Object::getName: what the map or a script calls it
pub fn getName(w: &Now, obj: Obj) -> AsciiString {
    w[obj].m_more.map_or(AsciiString::new(), |more| w[more].m_name.clone())
}
/// AIGroup::isIdle and isGroupAiDead, of a team
fn isGroupIdle(w: &W, team: Idx<Team>) -> bool {
    crate::actions::groupOf(w, team).into_iter().all(|obj| w[obj].m_ai.is_none_or(|ai| AIInterface::isIdle(w, ai) || w[obj].isEffectivelyDead()))
}
fn isGroupAiDead(w: &W, team: Idx<Team>) -> bool {
    crate::actions::groupOf(w, team).into_iter().all(|obj| w[obj].isEffectivelyDead())
}
/// What a player thinks of somebody: what a script has said of his team, or else of his player
pub fn relationTo(w: &W, player: Idx<Player>, that: Obj) -> Relationship {
    Player::getRelationship(w, player, w[that].m_team)
}
/// PartitionFilterPlayerAffiliation: does he see it as one of these? What is his own always counts: a computer looks for the nearest enemy or nobody's tank of a kind, and means its own, which its Frenzy is for.
pub fn isOfThese(w: &W, player: Idx<Player>, that: Obj, these: &[Relationship]) -> bool {
    these.contains(&relationTo(w, player, that)) || Object::getControllingPlayer(w, that) == Some(player)
}
pub fn isOffMap(w: &W, obj: Obj) -> bool {
    w[obj].m_privateStatus as i32 & Object_ObjectPrivateStatusBits::OFF_MAP.0 != 0
}
/// The name of its template
pub fn templateName<'a>(w: &W<'a>, obj: Obj) -> &'a AsciiString {
    &rules(w).TheThingFactory[w[obj].m_template].m_nameString
}

// ---- Scripts that go step by step ----

impl ScriptEngine {
    pub fn appendSequentialScript(w: &mut Now, script: &SequentialScript) {
        let new = SequentialScript { m_currentInstruction: SequentialScript_START_INSTRUCTION, ..script.clone() };
        let all = &mut w.the_mut::<ScriptEngine>().m_sequentialScripts;
        let isHis = |it: &&mut Vec<SequentialScript>| {
            (new.m_objectID != ObjectID::INVALID_ID && new.m_objectID == it[0].m_objectID)
                || (new.m_teamToExecOn.is_some() && new.m_teamToExecOn == it[0].m_teamToExecOn)
        };
        match all.iter_mut().find(isHis) {
            Some(his) => his.push(new),
            None => all.push(vec![new]),
        }
    }
    pub fn setSequentialTimer(w: &mut Now, obj: Option<Obj>, team: Option<Idx<Team>>, frameCount: i32) {
        let id = obj.map(|obj| w.getID(obj));
        let isHis = |it: &&mut Vec<SequentialScript>| id.is_some_and(|id| it[0].m_objectID == id) || team.is_some() && it[0].m_teamToExecOn == team;
        if let Some(his) = w.the_mut::<ScriptEngine>().m_sequentialScripts.iter_mut().find(isHis) {
            his[0].m_framesToWait = frameCount
        }
    }
    pub fn removeAllSequentialScripts(w: &mut Now, obj: Obj) {
        let id = w.getID(obj);
        w.the_mut::<ScriptEngine>().m_sequentialScripts.retain(|it| it[0].m_objectID != id)
    }
    pub fn notifyOfTeamDestruction(w: &mut Now, team: Idx<Team>) {
        let it = w.the_mut::<ScriptEngine>();
        it.m_sequentialScripts.retain(|it| it[0].m_teamToExecOn != Some(team));
        for who in [&mut it.m_callingTeam, &mut it.m_conditionTeam] {
            if *who == Some(team) {
                *who = None
            }
        }
    }

    /// Out of the list goes who was at it, with all that waited behind him (`all`) or alone.
    fn cleanupSequentialScript(w: &mut Now, it: usize, all: bool) {
        let list = &mut w.the_mut::<ScriptEngine>().m_sequentialScripts;
        if it >= list.len() {
            return;
        }
        if all {
            list[it].clear()
        } else {
            list[it].remove(0);
        }
        if list[it].is_empty() {
            list.remove(it);
        }
    }
    fn evaluateAndProgressAllSequentialScripts(w: &mut Now) {
        // An action can take scripts out of the list or append some while we walk: then `it` stands on another script, as in the C++, or behind the end, where the C++ would read on.
        let (mut it, mut lastIt, mut spinCount) = (0, usize::MAX, 0);
        while it < engine(w).m_sequentialScripts.len() {
            spinCount = if it == lastIt { spinCount + 1 } else { 0 };
            if spinCount > MAX_SPIN_COUNT {
                it += 1;
                continue;
            }
            lastIt = it;
            it = Self::progressSequentialScript(w, it)
        }
        w.the_mut::<ScriptEngine>().m_currentPlayer = None
    }
    /// One step of the script at `it`. Where to go on: there again, if it may have more to do in this frame.
    fn progressSequentialScript(w: &mut Now, it: usize) -> usize {
        let now = |w: &Now| engine(w).m_sequentialScripts[it][0].clone();
        let seqScript = now(w);
        let team = seqScript.m_teamToExecOn;
        let obj = w.findObjectByID(seqScript.m_objectID);
        if obj.is_none() && team.is_none() {
            Self::cleanupSequentialScript(w, it, false);
            return it;
        }
        let player = obj.map_or_else(|| team.map(|team| Team::getControllingPlayer(w, team)), |obj| Object::getControllingPlayer(w, obj));
        w.the_mut::<ScriptEngine>().m_currentPlayer = player.filter(|player| w[*player].isSkirmishAIPlayer());

        let hasAI = obj.is_some_and(|obj| w[obj].m_ai.is_some());
        if !hasAI && team.is_none() {
            return it + 1;
        }
        let isIdle = |w: &Now| obj.and_then(|obj| w[obj].m_ai).is_some_and(|ai| AIInterface::isIdle(w, ai));
        let isTeamIdle = |w: &Now| team.is_some_and(|team| isGroupIdle(w, team));
        if !((isIdle(w) || isTeamIdle(w)) && seqScript.m_framesToWait < 1 || seqScript.m_framesToWait == 0) {
            if seqScript.m_framesToWait > 0 {
                w.the_mut::<ScriptEngine>().m_sequentialScripts[it][0].m_framesToWait = (seqScript.m_framesToWait - passed(w)).max(0)
            }
            return it + 1;
        }

        // Time to progress to the next task.
        let all = engine(w).m_scripts.clone();
        let this = &mut w.the_mut::<ScriptEngine>().m_sequentialScripts[it][0];
        if this.m_dontAdvanceInstruction {
            this.m_dontAdvanceInstruction = false
        } else {
            this.m_currentInstruction += 1
        }
        let place = this.m_currentInstruction;
        let number = this.m_scriptToExecuteSequentially;
        let Some(action) = number.and_then(|number| all.scripts[number as usize].m_action.get(place as usize)) else {
            if this.m_timesToLoop != 0 {
                if this.m_timesToLoop != -1 {
                    this.m_timesToLoop -= 1
                }
                this.m_framesToWait = -1;
                let again = this.clone();
                Self::appendSequentialScript(w, &again)
            }
            Self::cleanupSequentialScript(w, it, false);
            return it;
        };
        this.m_framesToWait = -1;
        let engine_ = w.the_mut::<ScriptEngine>();
        (engine_.m_conditionTeam, engine_.m_conditionObject) = (team, obj);

        use ScriptAction_ScriptActionType as T;
        let p = &action.m_parms;
        let waits = match action.m_actionType {
            T::SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_ALL => !isCommandButtonReady(w, &p[1], &p[2], true),
            T::SKIRMISH_WAIT_FOR_COMMANDBUTTON_AVAILABLE_PARTIAL => !isCommandButtonReady(w, &p[1], &p[2], false),
            T::TEAM_WAIT_FOR_NOT_CONTAINED_ALL => isTeamContained(w, &p[0], true),
            T::TEAM_WAIT_FOR_NOT_CONTAINED_PARTIAL => isTeamContained(w, &p[0], false),
            _ => {
                Self::executeAction(w, action, ActionRef { script: number.unwrap(), isFalse: false, place: place as u16 });
                // The action may have told him to wait, or may have ended him.
                engine(w).m_sequentialScripts.get(it).is_some_and(|it| it[0].m_dontAdvanceInstruction)
            }
        };
        // Check to see if executing our action told us to wait. If so, skip to the next Sequential script
        if waits {
            if let Some(this) = w.the_mut::<ScriptEngine>().m_sequentialScripts.get_mut(it) {
                this[0].m_dontAdvanceInstruction = true
            }
            return it + 1;
        }
        let team = team.filter(|team| w.isThere(*team));
        let isTeamIdle = team.is_some_and(|team| isGroupIdle(w, team));
        if !isIdle(w) && !isTeamIdle {
            return it + 1;
        }
        // pretend like we've already advanced to allow multiple checks on this object this frame. But check to make sure they aren't dead.
        if obj.is_some_and(|obj| w[obj].isEffectivelyDead()) || team.is_some_and(|team| isGroupAiDead(w, team)) {
            Self::cleanupSequentialScript(w, it, true)
        }
        it
    }
}

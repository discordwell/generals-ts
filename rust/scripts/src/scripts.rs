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

//! Translated to Rust and changed: Scripts.h and Scripts.cpp: the scripts of a map as they lie in its file. Nothing in here changes while a game runs: what does (who is active, when somebody looks again) is the script engine's.

use bitflags::{KindOfMaskType, ObjectStatusMaskType};
use enums::*;
use formats::datachunk::{CorruptFile, DataChunkInfo, DataChunkInput, DataChunkParser, Result};
use math::basetype::Coord3D;
use object::TeamPrototype;
use std::collections::BTreeMap;
use std::ops::Range;
use text::{AsciiString, equalNoCase};
use xfer::State;

use crate::templates::{actionTemplate, conditionTemplate};

pub const LOCAL_PLAYER: &str = "<Local Player>";
pub const THIS_PLAYER: &str = "<This Player>";
pub const THE_PLAYER: &str = "ThePlayer";
pub const TEAM_THE_PLAYER: &str = "teamThePlayer";
pub const THIS_PLAYER_ENEMY: &str = "<This Player's Enemy>";
pub const THIS_TEAM: &str = "<This Team>";
pub const THIS_OBJECT: &str = "<This Object>";
const MAX_PARMS: usize = 12;

/// A parameter, in either a condition or an action.
#[derive(Clone, Default, Debug, PartialEq)]
pub struct Parameter {
    pub m_paramType: Parameter_ParameterType,
    /// Of a counter and a flag the number of its name: see `Scripts`.
    pub m_int: i32,
    pub m_real: f32,
    pub m_string: AsciiString,
    pub m_coord: Coord3D,
    pub m_objectStatus: ObjectStatusMaskType,
}
impl Parameter {
    pub fn new(m_paramType: Parameter_ParameterType, m_int: i32) -> Parameter {
        Parameter { m_paramType, m_int, ..Default::default() }
    }
    pub fn getInt(&self) -> i32 {
        self.m_int
    }
    pub fn getBool(&self) -> bool {
        self.m_int != 0
    }
    pub fn getReal(&self) -> f32 {
        self.m_real
    }
    pub fn getString(&self) -> &AsciiString {
        &self.m_string
    }
    pub fn getCoord3D(&self) -> Coord3D {
        if self.m_paramType == Parameter_ParameterType::COORD3D { self.m_coord } else { Coord3D::default() }
    }
    pub fn getStatus(&self) -> ObjectStatusMaskType {
        self.m_objectStatus
    }

    fn qualify(&mut self, how: &Qualify) {
        match self.m_paramType {
            Parameter_ParameterType::SIDE => {
                if how.named(&self.m_string) == how.playerTemplateName {
                    self.m_string = how.newPlayerName.clone()
                }
            }
            Parameter_ParameterType::TEAM if self.m_string == *THIS_TEAM => {}
            Parameter_ParameterType::TEAM
            | Parameter_ParameterType::SCRIPT
            | Parameter_ParameterType::COUNTER
            | Parameter_ParameterType::FLAG
            | Parameter_ParameterType::SCRIPT_SUBROUTINE => self.m_string = how.named(&self.m_string),
            _ => {}
        }
    }

    fn ReadParameter(file: &mut DataChunkInput) -> Result<Parameter> {
        let mut parm = Parameter::new(Parameter_ParameterType(file.readInt()), 0);
        if parm.m_paramType == Parameter_ParameterType::COORD3D {
            (parm.m_coord.x, parm.m_coord.y, parm.m_coord.z) = (file.readReal(), file.readReal(), file.readReal())
        } else {
            (parm.m_int, parm.m_real, parm.m_string) = (file.readInt(), file.readReal(), file.readAsciiString())
        }
        parm.heal()?;
        Ok(parm)
    }
    /// What old files call otherwise, and names that the engine wants as numbers
    fn heal(&mut self) -> Result<()> {
        match self.m_paramType {
            // quick hack to make loading models with "Fundamentalist" switch to "GLA"
            Parameter_ParameterType::OBJECT_TYPE => {
                if let Some(rest) = self.m_string.strip_prefix(b"Fundamentalist") {
                    let mut name = [b"GLA", rest].concat();
                    name.truncate(255);
                    self.m_string = name.into()
                }
            }
            // quick hack to make obsolete capture building upgrades switch to the new one. jba.
            Parameter_ParameterType::UPGRADE => {
                let old = ["Upgrade_AmericaRangerCaptureBuilding", "Upgrade_ChinaRedguardCaptureBuilding", "Upgrade_GLARebelCaptureBuilding"];
                if old.iter().any(|name| self.m_string == **name) {
                    self.m_string = "Upgrade_InfantryCaptureBuilding".into()
                }
            }
            Parameter_ParameterType::OBJECT_STATUS => {
                if let Some(i) = ObjectStatusMaskType::getSingleBitFromName(&self.m_string) {
                    self.m_objectStatus.set(i, true)
                }
            }
            Parameter_ParameterType::KIND_OF_PARAM => {
                let names = KindOfMaskType::getBitNames();
                if self.m_string.is_empty() {
                    // Seems weird, but this is so WB will load them into the proper format.
                    self.m_string = names.get(self.m_int as usize).ok_or(CorruptFile)?.as_bytes().into();
                    return Ok(());
                }
                // MISSILE was split into two kinds -- SMALL_MISSILE and BALLISTIC_MISSILE.
                if equalNoCase(&self.m_string, b"MISSILE") {
                    self.m_string = "SMALL_MISSILE".into()
                }
                // These no longer exist, and the first kind, OBSTACLE, takes their place.
                let gone = ["CRUSHER", "CRUSHABLE", "OVERLAPPABLE"].iter().any(|name| equalNoCase(&self.m_string, name.as_bytes()));
                self.m_int = if gone { 0 } else { KindOfMaskType::getSingleBitFromName(&self.m_string).ok_or(CorruptFile)? }
            }
            _ => {}
        }
        Ok(())
    }
}

/// An action that can be executed by a script. What it takes and does stands in the table of templates.rs.
#[derive(Clone, Default, Debug, PartialEq)]
pub struct ScriptAction {
    pub m_actionType: ScriptAction_ScriptActionType,
    pub m_parms: Vec<Parameter>,
}
/// A condition. What it takes and asks stands in the table of templates.rs.
#[derive(Clone, Default, Debug, PartialEq)]
pub struct Condition {
    pub m_conditionType: Condition_ConditionType,
    pub m_parms: Vec<Parameter>,
    /// Which of all conditions of the game it is: the engine keeps for each what it has found out last (m_customData, m_customFrame).
    pub number: u32,
}
/// A script: when one of the or-clauses is true, all of whose conditions have to hold, the actions are executed, and else the false ones.
#[derive(Clone, Debug, PartialEq)]
pub struct Script {
    pub m_scriptName: AsciiString,
    /// At the beginning. Later the engine knows.
    pub m_isActive: bool,
    /// If true, script is made not active after executing the m_action actions.
    pub m_isOneShot: bool,
    pub m_isSubroutine: bool,
    pub m_easy: bool,
    pub m_normal: bool,
    pub m_hard: bool,
    /// Number of seconds to delay evaluation.
    pub m_delayEvaluationSeconds: i32,
    pub m_condition: Vec<Vec<Condition>>,
    pub m_action: Vec<ScriptAction>,
    pub m_actionFalse: Vec<ScriptAction>,
    /// Of a game that goes on here: what the engine before this one knew. In a file there is nothing of it.
    pub m_frameToEvaluateAt: u32,
    pub m_conditionTeamName: AsciiString,
}
impl Default for Script {
    fn default() -> Self {
        Script {
            m_scriptName: AsciiString::new(),
            m_isActive: true,
            m_isOneShot: true,
            m_isSubroutine: false,
            m_easy: true,
            m_normal: true,
            m_hard: true,
            m_delayEvaluationSeconds: 0,
            m_condition: Vec::new(),
            m_action: Vec::new(),
            m_actionFalse: Vec::new(),
            m_frameToEvaluateAt: 0,
            m_conditionTeamName: AsciiString::new(),
        }
    }
}
#[derive(Clone, Debug, PartialEq)]
pub struct ScriptGroup {
    pub m_groupName: AsciiString,
    /// At the beginning. Later the engine knows.
    pub m_isGroupActive: bool,
    pub m_isGroupSubroutine: bool,
    pub m_firstScript: Vec<Script>,
}
impl Default for ScriptGroup {
    fn default() -> Self {
        ScriptGroup { m_groupName: AsciiString::new(), m_isGroupActive: true, m_isGroupSubroutine: false, m_firstScript: Vec::new() }
    }
}
/// A script list belongs to a Player. It contains the top level scripts, and the script groups.
#[derive(Clone, Default, Debug, PartialEq)]
pub struct ScriptList {
    pub m_firstScript: Vec<Script>,
    pub m_firstGroup: Vec<ScriptGroup>,
}

/// How the scripts that are made for a side become those of one player of it: his names get his number behind them, and where they mean the side they mean him.
pub struct Qualify {
    pub qualifier: AsciiString,
    pub playerTemplateName: AsciiString,
    pub newPlayerName: AsciiString,
}
impl Qualify {
    fn named(&self, name: &AsciiString) -> AsciiString {
        [&name[..], &self.qualifier].concat().into()
    }
}
impl Script {
    /// Of all conditions and then of all actions
    pub fn allParameters(&self) -> impl Iterator<Item = &Parameter> {
        let conditions = self.m_condition.iter().flatten().map(|it| &it.m_parms);
        conditions.chain(self.m_action.iter().chain(&self.m_actionFalse).map(|it| &it.m_parms)).flatten()
    }
    fn parameters(&mut self) -> impl Iterator<Item = &mut Parameter> {
        let conditions = self.m_condition.iter_mut().flatten().map(|it| &mut it.m_parms);
        let actions = self.m_action.iter_mut().chain(&mut self.m_actionFalse).map(|it| &mut it.m_parms);
        conditions.chain(actions).flatten()
    }
    pub fn duplicateAndQualify(&self, how: &Qualify) -> Script {
        let mut new = self.clone();
        new.m_scriptName = how.named(&new.m_scriptName);
        new.parameters().for_each(|it| it.qualify(how));
        new
    }
}
impl ScriptGroup {
    pub fn duplicateAndQualify(&self, how: &Qualify) -> ScriptGroup {
        let m_firstScript = self.m_firstScript.iter().map(|it| it.duplicateAndQualify(how)).collect();
        ScriptGroup { m_groupName: how.named(&self.m_groupName), m_firstScript, ..*self }
    }
}
impl ScriptList {
    pub fn duplicateAndQualify(&self, how: &Qualify) -> ScriptList {
        ScriptList {
            m_firstScript: self.m_firstScript.iter().map(|it| it.duplicateAndQualify(how)).collect(),
            m_firstGroup: self.m_firstGroup.iter().map(|it| it.duplicateAndQualify(how)).collect(),
        }
    }
}

/// What a computer needs that takes the place of somebody in the middle of a game: the scripts of his side and the kinds of teams that they speak of, all with his number behind their names. Whoever can go has them from the beginning, so that
/// all machines know the same, also one that gets the state of another. They sleep as long as he is there: standin.rs.
#[derive(Clone, Default)]
pub struct StandIn {
    pub list: ScriptList,
    pub teams: Vec<TeamPrototype>,
}
impl StandIn {
    /// `side`: the name of the one whom the scripts are made for, with the number behind it. `player`: his own.
    pub fn new(mut list: ScriptList, teams: Vec<TeamPrototype>, side: &AsciiString, player: &AsciiString) -> StandIn {
        let groups = list.m_firstGroup.iter_mut().flat_map(|group| &mut group.m_firstScript);
        for script in list.m_firstScript.iter_mut().chain(groups) {
            // They give a computer money now and then, and sell all when it has lost. Nobody shall have that from being away.
            use ScriptAction_ScriptActionType as T;
            let isKept = |it: &ScriptAction| ![T::PLAYER_GIVE_MONEY, T::PLAYER_SELL_EVERYTHING].contains(&it.m_actionType);
            script.m_action.retain(isKept);
            script.m_actionFalse.retain(isKept);
            // His own default team stays.
            let (from, to) = ([b"team", &side[..]].concat(), [b"team", &player[..]].concat());
            let teams = script.parameters().filter(|it| it.m_paramType == Parameter_ParameterType::TEAM && *it.m_string == from[..]);
            teams.for_each(|it| it.m_string = to[..].into())
        }
        StandIn { list, teams }
    }
}

// ---- From the file of a map, or of scripts alone ----

impl ScriptAction {
    fn ParseAction(file: &mut DataChunkInput, info: &DataChunkInfo) -> Result<ScriptAction> {
        use Parameter_ParameterType as P;
        use ScriptAction_ScriptActionType as T;
        let mut it = ScriptAction { m_actionType: T(file.readInt()), m_parms: Vec::new() };
        let mut template = actionTemplate(it.m_actionType);
        if info.version >= 2 {
            let key = file.readName();
            if template.m_internalName.as_bytes() != key {
                //  name and id don't match.  Find the name. An unknown one is compared with the last template, as in the original.
                let found = (0..T::NUM_ITEMS.0).map(T).find(|number| actionTemplate(*number).m_internalName.as_bytes() == key);
                it.m_actionType = found.unwrap_or(T::NO_OP);
                template = actionTemplate(found.unwrap_or(T(T::NUM_ITEMS.0 - 1)))
            }
        }
        readParameters(file, &mut it.m_parms)?;

        // heal old files.
        let parms = &mut it.m_parms;
        let real = || Parameter::new(P::REAL, 0);
        match (it.m_actionType, parms.len()) {
            (T::SKIRMISH_FIRE_SPECIAL_POWER_AT_MOST_COST, 1) => {
                parms.insert(0, Parameter { m_paramType: P::SIDE, m_string: THIS_PLAYER.into(), ..Default::default() })
            }
            (T::TEAM_FOLLOW_WAYPOINTS, 2) => parms.push(Parameter::new(P::BOOLEAN, 1)),
            (T::SKIRMISH_BUILD_BASE_DEFENSE_FRONT, 1) => {
                if parms.remove(0).getBool() {
                    it.m_actionType = T::SKIRMISH_BUILD_BASE_DEFENSE_FLANK
                }
            }
            (T::NAMED_SET_ATTITUDE | T::TEAM_SET_ATTITUDE, 2..) if parms[1].m_paramType == P::INT => parms[1] = Parameter::new(P::AI_MOOD, parms[1].m_int),
            (T::MAP_REVEAL_AT_WAYPOINT | T::MAP_SHROUD_AT_WAYPOINT, 2) => parms.push(Parameter::new(P::SIDE, 0)),
            (T::MAP_REVEAL_ALL | T::MAP_REVEAL_ALL_PERM | T::MAP_REVEAL_ALL_UNDO_PERM | T::MAP_SHROUD_ALL, 0) => parms.push(Parameter::new(P::SIDE, 0)),
            // Default it to TRUE, as per conversation with JohnL
            (T::SPEECH_PLAY, 1) => parms.push(Parameter::new(P::BOOLEAN, 1)),
            (T::CAMERA_MOD_SET_FINAL_ZOOM | T::CAMERA_MOD_SET_FINAL_PITCH, 1) => parms.extend([Parameter::new(P::PERCENT, 0), Parameter::new(P::PERCENT, 0)]),
            (T::MOVE_CAMERA_TO | T::MOVE_CAMERA_ALONG_WAYPOINT_PATH | T::CAMERA_LOOK_TOWARD_OBJECT, 3) => parms.extend([real(), real()]),
            (T::RESET_CAMERA | T::ZOOM_CAMERA | T::PITCH_CAMERA | T::ROTATE_CAMERA, 2) => parms.extend([real(), real()]),
            (T::CAMERA_LOOK_TOWARD_WAYPOINT, 2) => parms.extend([real(), real(), Parameter::new(P::BOOLEAN, 0)]),
            (T::CAMERA_LOOK_TOWARD_WAYPOINT, 4) => parms.push(Parameter::new(P::BOOLEAN, 0)),
            _ => {}
        }
        if template.m_parameters.len() != it.m_parms.len() {
            return Ok(ScriptAction { m_actionType: T::NO_OP, m_parms: Vec::new() }); // Invalid script
        }
        Ok(it)
    }
}
impl Condition {
    fn ParseCondition(file: &mut DataChunkInput, info: &DataChunkInfo) -> Result<Condition> {
        use Condition_ConditionType as T;
        use Parameter_ParameterType as P;
        let mut it = Condition { m_conditionType: T(file.readInt()), ..Default::default() };
        let mut template = conditionTemplate(it.m_conditionType);
        if info.version >= 4 {
            let key = file.readName();
            if template.m_internalName.as_bytes() != key {
                let found = (0..T::NUM_ITEMS.0).map(T).find(|number| conditionTemplate(*number).m_internalName.as_bytes() == key);
                it.m_conditionType = found.unwrap_or(T::CONDITION_FALSE);
                template = conditionTemplate(found.unwrap_or(T(T::NUM_ITEMS.0 - 1)))
            }
        }
        readParameters(file, &mut it.m_parms)?;
        const ParameterChangesVer2: [T; 7] = [
            T::TEAM_INSIDE_AREA_PARTIALLY,
            T::TEAM_INSIDE_AREA_ENTIRELY,
            T::TEAM_OUTSIDE_AREA_ENTIRELY,
            T::TEAM_ENTERED_AREA_ENTIRELY,
            T::TEAM_ENTERED_AREA_PARTIALLY,
            T::TEAM_EXITED_AREA_ENTIRELY,
            T::TEAM_EXITED_AREA_PARTIALLY,
        ];
        if info.version < 2 && ParameterChangesVer2.contains(&it.m_conditionType) {
            if it.m_parms.len() != 2 {
                return Err(CorruptFile);
            }
            it.m_parms.push(Parameter::new(P::SURFACES_ALLOWED, 3))
        }
        // heal old files.
        if it.m_conditionType == T::SKIRMISH_SPECIAL_POWER_READY && it.m_parms.len() == 1 {
            it.m_parms.insert(0, Parameter { m_paramType: P::SIDE, m_string: THIS_PLAYER.into(), ..Default::default() })
        }
        if template.m_parameters.len() != it.m_parms.len() {
            return Ok(Condition::default()); // Invalid script: CONDITION_FALSE
        }
        Ok(it)
    }
}
fn readParameters(file: &mut DataChunkInput, parms: &mut Vec<Parameter>) -> Result<()> {
    let count = usize::try_from(file.readInt()).ok().filter(|count| *count <= MAX_PARMS).ok_or(CorruptFile)?;
    for _ in 0..count {
        parms.push(Parameter::ReadParameter(file)?)
    }
    Ok(())
}

const fn parser<U>(
    label: &'static str,
    parentLabel: &'static str,
    parse: fn(&mut DataChunkInput, &DataChunkInfo, &mut U) -> Result<bool>,
) -> DataChunkParser<U> {
    DataChunkParser { label, parentLabel, parse }
}
impl Script {
    fn ParseScript(file: &mut DataChunkInput, info: &DataChunkInfo) -> Result<Script> {
        const PARSERS: &[DataChunkParser<Script>] = &[
            parser("OrCondition", "Script", |file, _, script: &mut Script| {
                const PARSERS: &[DataChunkParser<Vec<Condition>>] = &[parser("Condition", "OrCondition", |file, info, all: &mut Vec<Condition>| {
                    all.push(Condition::ParseCondition(file, info)?);
                    Ok(true)
                })];
                let mut all = Vec::new();
                let went = file.parse(PARSERS, &mut all);
                script.m_condition.push(all);
                went
            }),
            parser("ScriptAction", "Script", |file, info, script: &mut Script| {
                script.m_action.push(ScriptAction::ParseAction(file, info)?);
                Ok(true)
            }),
            parser("ScriptActionFalse", "Script", |file, info, script: &mut Script| {
                script.m_actionFalse.push(ScriptAction::ParseAction(file, info)?);
                Ok(true)
            }),
        ];
        let mut script = Script { m_scriptName: file.readAsciiString(), ..Default::default() };
        // m_comment, m_conditionComment, m_actionComment
        (0..3).for_each(|_| _ = file.readAsciiString());
        let flags = [(); 6].map(|_| file.readByte() != 0);
        [script.m_isActive, script.m_isOneShot, script.m_easy, script.m_normal, script.m_hard, script.m_isSubroutine] = flags;
        if info.version >= 2 {
            script.m_delayEvaluationSeconds = file.readInt()
        }
        file.parse(PARSERS, &mut script)?;
        Ok(script)
    }
}
impl ScriptGroup {
    fn ParseGroup(file: &mut DataChunkInput, info: &DataChunkInfo) -> Result<ScriptGroup> {
        const PARSERS: &[DataChunkParser<ScriptGroup>] = &[parser("Script", "ScriptGroup", |file, info, group: &mut ScriptGroup| {
            group.m_firstScript.push(Script::ParseScript(file, info)?);
            Ok(true)
        })];
        let mut group = ScriptGroup { m_groupName: file.readAsciiString(), m_isGroupActive: file.readByte() != 0, ..Default::default() };
        if info.version == 2 {
            group.m_isGroupSubroutine = file.readByte() != 0
        }
        file.parse(PARSERS, &mut group)?;
        Ok(group)
    }
}
/// A program that reads a file with scripts has this among its parsers, under the name of the chunk that is around it: `""` in a file of scripts, `"SidesList"` in a map.
pub fn ParseScriptsDataChunk(file: &mut DataChunkInput, _info: &DataChunkInfo, lists: &mut Vec<ScriptList>) -> Result<bool> {
    const PARSERS: &[DataChunkParser<Vec<ScriptList>>] = &[parser("ScriptList", "PlayerScriptsList", |file, _, lists: &mut Vec<ScriptList>| {
        const PARSERS: &[DataChunkParser<ScriptList>] = &[
            parser("Script", "ScriptList", |file, info, list: &mut ScriptList| {
                list.m_firstScript.push(Script::ParseScript(file, info)?);
                Ok(true)
            }),
            parser("ScriptGroup", "ScriptList", |file, info, list: &mut ScriptList| {
                list.m_firstGroup.push(ScriptGroup::ParseGroup(file, info)?);
                Ok(true)
            }),
        ];
        let mut list = ScriptList::default();
        let went = file.parse(PARSERS, &mut list);
        lists.push(list);
        went
    })];
    // Of two in a file the second one counts.
    lists.clear();
    file.parse(PARSERS, lists)
}

// ---- All of a game ----

/// Which script: its place among all of the game.
pub type ScriptRef = u32;

/// A group and the list of a side as they lie in `Scripts`
#[derive(Clone, Default, Debug)]
pub struct GroupOf {
    pub m_groupName: AsciiString,
    pub m_isGroupActive: bool,
    pub m_isGroupSubroutine: bool,
    pub scripts: Range<ScriptRef>,
}
#[derive(Clone, Default, Debug)]
pub struct ListOf {
    pub scripts: Range<ScriptRef>,
    pub groups: Range<u32>,
}

/// All scripts of a game side by side: those of the first side, then of its groups, then those of the next side. That is the order in which the original looks for a name.
/// What a script asks before anything else, if nothing at all comes of it when the answer is no. Most of the twenty thousand scripts of sixty-four computer players wait for a flag or a clock: these lie side by side here, and nobody has to go to the
/// script, its clauses, conditions and parameters, each of which lies somewhere else.
#[derive(Debug)]
pub(crate) enum Gate {
    /// The script itself has to be asked.
    Open,
    // With the numbers that the parameters have
    Flag(i32, bool),
    Counter(i32, i32, i32),
    Timer(i32),
}
impl Gate {
    fn of(script: &Script) -> Gate {
        let [all] = &script.m_condition[..] else { return Gate::Open };
        if script.m_delayEvaluationSeconds > 0 || !script.m_actionFalse.is_empty() {
            return Gate::Open;
        }
        let Some(Condition { m_conditionType, m_parms: p, .. }) = all.first() else { return Gate::Open };
        match *m_conditionType {
            Condition_ConditionType::FLAG => Gate::Flag(p[0].getInt(), p[1].getBool()),
            Condition_ConditionType::COUNTER => Gate::Counter(p[0].getInt(), p[1].getInt(), p[2].getInt()),
            Condition_ConditionType::TIMER_EXPIRED => Gate::Timer(p[0].getInt()),
            _ => Gate::Open,
        }
    }
}
#[derive(Default, Debug)]
pub struct Scripts {
    pub scripts: Vec<Script>,
    pub groups: Vec<GroupOf>,
    /// By the number of the side
    pub lists: Vec<Option<ListOf>>,
    /// What a stand-in of this player has, behind all of them
    pub standIns: Vec<Option<ListOf>>,
    /// The names of counters and flags, which parameters know by their number here, from 1 on
    pub counters: Vec<AsciiString>,
    pub flags: Vec<AsciiString>,
    /// How many conditions there are
    pub conditions: u32,
    /// By script
    gates: Vec<Gate>,
    scriptNamed: BTreeMap<AsciiString, ScriptRef>,
    groupNamed: BTreeMap<AsciiString, u32>,
}
impl Scripts {
    pub fn new(lists: Vec<Option<ScriptList>>, standIns: Vec<Option<ScriptList>>) -> Scripts {
        let mut all = Scripts::default();
        all.lists = lists.into_iter().map(|list| Some(all.addList(list?))).collect();
        all.standIns = standIns.into_iter().map(|list| Some(all.addList(list?))).collect();
        let (mut counters, mut flags) = (BTreeMap::new(), BTreeMap::new());
        let number = |names: &mut BTreeMap<AsciiString, i32>, list: &mut Vec<AsciiString>, name: &AsciiString| {
            *names.entry(name.clone()).or_insert_with(|| {
                list.push(name.clone());
                list.len() as i32
            })
        };
        for script in &mut all.scripts {
            let conditions = script.m_condition.iter_mut().flatten().map(|it| (conditionTemplate(it.m_conditionType).m_parameters, &mut it.m_parms));
            let actions = script.m_action.iter_mut().chain(&mut script.m_actionFalse).map(|it| (actionTemplate(it.m_actionType).m_parameters, &mut it.m_parms));
            // What the action takes counts, and not what the file calls it.
            for (kind, parameter) in conditions.chain(actions).flat_map(|(kinds, parms)| kinds.iter().zip(parms)) {
                match *kind {
                    Parameter_ParameterType::COUNTER => parameter.m_int = number(&mut counters, &mut all.counters, &parameter.m_string),
                    Parameter_ParameterType::FLAG => parameter.m_int = number(&mut flags, &mut all.flags, &parameter.m_string),
                    _ => {}
                }
            }
        }
        for condition in all.scripts.iter_mut().flat_map(|script| script.m_condition.iter_mut().flatten()) {
            condition.number = all.conditions;
            all.conditions += 1
        }
        all.gates = all.scripts.iter().map(Gate::of).collect();
        all
    }
    pub(crate) fn gate(&self, script: usize) -> &Gate {
        &self.gates[script]
    }
    fn addList(&mut self, list: ScriptList) -> ListOf {
        let scripts = self.add(list.m_firstScript);
        let first = self.groups.len() as u32;
        for group in list.m_firstGroup {
            let scripts = self.add(group.m_firstScript);
            self.groupNamed.entry(group.m_groupName.clone()).or_insert(self.groups.len() as u32);
            let ScriptGroup { m_groupName, m_isGroupActive, m_isGroupSubroutine, .. } = group;
            self.groups.push(GroupOf { m_groupName, m_isGroupActive, m_isGroupSubroutine, scripts })
        }
        ListOf { scripts, groups: first..self.groups.len() as u32 }
    }
    /// All of them, those in groups too, in the order in which they run
    /// Of which side a script is, and its place among all of that side. None: of a stand-in
    pub(crate) fn sideOf(&self, script: ScriptRef) -> Option<(usize, ScriptRef)> {
        self.lists.iter().enumerate().find_map(|(side, list)| {
            let list = list.as_ref()?;
            let end = self.groups[list.groups.start as usize..list.groups.end as usize].last().map_or(list.scripts.end, |group| group.scripts.end);
            (list.scripts.start..end).contains(&script).then(|| (side, script - list.scripts.start))
        })
    }
    pub(crate) fn of(&self, list: &ListOf) -> Vec<ScriptRef> {
        list.scripts.clone().chain(list.groups.clone().flat_map(|group| self.groups[group as usize].scripts.clone())).collect()
    }
    fn add(&mut self, scripts: Vec<Script>) -> Range<ScriptRef> {
        let first = self.scripts.len() as ScriptRef;
        for script in scripts {
            self.scriptNamed.entry(script.m_scriptName.clone()).or_insert(self.scripts.len() as ScriptRef);
            self.scripts.push(script)
        }
        first..self.scripts.len() as ScriptRef
    }
    /// Locates a script by name.
    pub fn findScript(&self, name: &[u8]) -> Option<ScriptRef> {
        self.scriptNamed.get(name).copied()
    }
    /// Locates a group by name.
    pub fn findGroup(&self, name: &[u8]) -> Option<u32> {
        self.groupNamed.get(name).copied()
    }
}

// ---- As bytes, from whoever has started the game: src/rust/scripts.ts writes them ----

macro_rules! state {
    ($($t:ident { $($field:ident)* })*) => {$(
        impl State for $t {
            fn put(&self, to: &mut Vec<u8>) {
                $(self.$field.put(to);)*
            }
            fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
                $(self.$field.take(from)?;)*
                Ok(())
            }
        }
    )*};
}
impl State for Parameter {
    fn put(&self, to: &mut Vec<u8>) {
        self.m_paramType.put(to);
        self.m_int.put(to);
        self.m_real.put(to);
        self.m_string.put(to);
        self.m_coord.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.m_paramType.take(from)?;
        self.m_int.take(from)?;
        self.m_real.take(from)?;
        self.m_string.take(from)?;
        self.m_coord.take(from)?;
        // The mask of a status is its name in another form.
        self.heal().map_err(|_| xfer::Error("SC_INVALID_DATA"))
    }
}
state! {
    ScriptAction { m_actionType m_parms }
    Condition { m_conditionType m_parms }
    Script { m_scriptName m_isActive m_isOneShot m_isSubroutine m_easy m_normal m_hard m_delayEvaluationSeconds m_condition m_action m_actionFalse m_frameToEvaluateAt m_conditionTeamName }
    ScriptGroup { m_groupName m_isGroupActive m_isGroupSubroutine m_firstScript }
    ScriptList { m_firstScript m_firstGroup }
}

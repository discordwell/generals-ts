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

//! Translated to Rust and changed: SidesList.cpp, of Player.cpp initFromDict and of Team.cpp the constructor of TeamTemplateInfo: who plays, with which scripts and kinds of teams. What the original keeps as dictionaries is
//! read out of them once.

use crate::gameinfo::{GameInfo, Partner};
use enums::*;
use formats::datachunk::{DataChunkInfo, DataChunkInput, DataChunkParser, Dict, Result};
use ground::{ParseSidesDataChunk, TerrainLogic};
use math::basetype::Coord3D;
use object::*;
use scripts::{ParseScriptsDataChunk, Qualify, ScriptList, StandIn};
use text::{AsciiString, NameKeyGenerator, UnicodeString};

/// SidesInfo: one who plays, or whom the map has
#[derive(Clone, Default)]
pub struct SidesInfo {
    pub playerName: AsciiString,
    pub playerDisplayName: UnicodeString,
    pub playerIsHuman: bool,
    /// The side, by the name that a map has for it
    pub playerFaction: AsciiString,
    pub playerAllies: Vec<AsciiString>,
    pub playerEnemies: Vec<AsciiString>,
    pub playerColor: Option<i32>,
    pub playerNightColor: Option<i32>,
    pub playerStartMoney: u32,
    pub multiplayerStartIndex: i32,
    pub multiplayerIsLocal: bool,
    pub playerIsSkirmish: bool,
    pub skirmishDifficulty: Option<GameDifficulty>,
    pub handicap: Handicap,
    pub m_pBuildList: Vec<ground::BuildListInfo>,
    pub m_scripts: Option<ScriptList>,
}
/// TeamsInfo: a kind of team, of a player or of nobody
#[derive(Clone, Default)]
pub struct TeamsInfo {
    pub teamName: AsciiString,
    pub teamOwner: AsciiString,
    pub teamIsSingleton: bool,
    pub info: TeamTemplateInfo,
}

/// How the engine calls whoever plays a mission beside the map's own person, as `playerN` of a skirmish, in which the first is 0
pub(crate) fn partnerName(i: usize) -> AsciiString {
    AsciiString::from(&format!("player{}", i + 1)[..])
}
/// Dictionaries, and the numbers that names have in them
struct Names<'a>(&'a Dict, &'a mut NameKeyGenerator);
impl Names<'_> {
    fn text(&mut self, name: &str) -> AsciiString {
        self.0.getAsciiString(self.1.nameToKey(name.as_bytes())).cloned().unwrap_or_default()
    }
    fn bool(&mut self, name: &str) -> bool {
        self.0.getBool(self.1.nameToKey(name.as_bytes())).unwrap_or(false)
    }
    fn maybe(&mut self, name: &str) -> Option<i32> {
        self.0.getInt(self.1.nameToKey(name.as_bytes()))
    }
    fn int(&mut self, name: &str) -> i32 {
        self.maybe(name).unwrap_or(0)
    }
    fn real(&mut self, name: &str) -> Option<Real> {
        self.0.getReal(self.1.nameToKey(name.as_bytes()))
    }
    /// The words of a list
    fn words(&mut self, name: &str) -> Vec<AsciiString> {
        self.text(name).split(|c| b" \n\r\t".contains(c)).filter(|word| !word.is_empty()).map(Into::into).collect()
    }
}
impl SidesInfo {
    fn of(side: &ground::SidesInfo, names: &mut NameKeyGenerator) -> SidesInfo {
        let d = Names(&side.m_dict, names);
        let mut handicap = Handicap::default();
        let numbers = std::cell::RefCell::new(Names(&side.m_dict, d.1));
        handicap.readFromDict(|name| numbers.borrow_mut().real(name));
        let mut d = numbers.into_inner();
        SidesInfo {
            playerName: d.text("playerName"),
            playerDisplayName: d.0.getUnicodeString(d.1.nameToKey(b"playerDisplayName")).cloned().unwrap_or_default(),
            playerIsHuman: d.bool("playerIsHuman"),
            playerFaction: d.text("playerFaction"),
            playerAllies: d.words("playerAllies"),
            playerEnemies: d.words("playerEnemies"),
            playerColor: d.maybe("playerColor"),
            playerNightColor: d.maybe("playerNightColor"),
            playerStartMoney: d.int("playerStartMoney") as u32,
            multiplayerStartIndex: d.int("multiplayerStartIndex"),
            multiplayerIsLocal: d.bool("multiplayerIsLocal"),
            playerIsSkirmish: d.bool("playerIsSkirmish"),
            skirmishDifficulty: d.maybe("skirmishDifficulty").map(GameDifficulty),
            handicap,
            m_pBuildList: side.m_pBuildList.clone(),
            m_scripts: None,
        }
    }
    fn isCivilian(&self) -> bool {
        self.playerFaction == *"FactionCivilian"
    }
}
impl TeamsInfo {
    fn of(team: &Dict, names: &mut NameKeyGenerator, ground: &TerrainLogic) -> TeamsInfo {
        let mut d = Names(team, names);
        let mut info = TeamTemplateInfo::default();
        for i in 1..=7 {
            let [minUnits, maxUnits] = ["Min", "Max"].map(|which| d.int(&format!("teamUnit{which}Count{i}")).min(rules::MOST_AT_ONCE));
            let (key, isNamed) = (format!("teamUnitType{i}"), d.1.nameToKey(format!("teamUnitType{i}").as_bytes()));
            if maxUnits > 0 && d.0.getAsciiString(isNamed).is_some() {
                info.m_unitsInfo.push(TCreateUnitsInfo { minUnits, maxUnits, unitThingName: d.text(&key) })
            }
        }
        let home = d.text("teamHome");
        // Of several with this name the last one counts.
        let home = ground.m_waypoints.0.iter().rfind(|way| !home.is_empty() && way.m_name == home);
        // The original reads the teams before it has the heights of the map, so a home lies at the height 0, and so does the goal of whoever is sent there.
        (info.m_hasHomeLocation, info.m_homeLocation) = (home.is_some(), home.map_or(Default::default(), |way| Coord3D { z: 0.0, ..way.m_location }));
        info.m_scriptOnCreate = d.text("teamOnCreateScript");
        info.m_scriptOnIdle = d.text("teamOnIdleScript");
        info.m_initialIdleFrames = d.int("teamInitialIdleFrames");
        info.m_scriptOnEnemySighted = d.text("teamEnemySightedScript");
        info.m_scriptOnAllClear = d.text("teamAllClearScript");
        info.m_scriptOnUnitDestroyed = d.text("teamOnUnitDestroyedScript");
        info.m_scriptOnDestroyed = d.text("teamOnDestroyedScript");
        info.m_destroyedThreshold = d.real("teamDestroyedThreshold").unwrap_or(0.0);
        info.m_isAIRecruitable = d.bool("teamIsAIRecruitable");
        info.m_isBaseDefense = d.bool("teamIsBaseDefense");
        info.m_isPerimeterDefense = d.bool("teamIsPerimeterDefense");
        info.m_automaticallyReinforce = d.bool("teamAutoReinforce");
        info.m_transportsReturn = d.bool("teamTransportsReturn");
        info.m_avoidThreats = d.bool("teamAvoidThreats");
        info.m_attackCommonTarget = d.bool("teamAttackCommonTarget");
        info.m_maxInstances = d.int("teamMaxInstances");
        info.m_productionPriority = d.int("teamProductionPriority");
        info.m_productionPrioritySuccessIncrease = d.int("teamProductionPrioritySuccessIncrease");
        info.m_productionPriorityFailureDecrease = d.int("teamProductionPriorityFailureDecrease");
        info.m_initialTeamAttitude = d.maybe("teamAggressiveness").map_or(AttitudeType::AI_NORMAL, AttitudeType);
        info.m_transportUnitType = d.text("teamTransport");
        info.m_startReinforceWaypoint = d.text("teamReinforcementOrigin");
        info.m_teamStartsFull = d.bool("teamStartsFull");
        info.m_transportsExit = d.bool("teamTransportsExit");
        info.m_veterancy = VeterancyLevel(d.int("teamVeterancy"));
        info.m_productionCondition = d.text("teamProductionCondition");
        info.m_executeActions = d.bool("teamExecutesActionsOnCreate");
        for (i, script) in info.m_teamGenericScripts.iter_mut().enumerate() {
            *script = d.text(&format!("teamGenericScriptHook{i}"))
        }
        TeamsInfo { teamName: d.text("teamName"), teamOwner: d.text("teamOwner"), teamIsSingleton: d.bool("teamIsSingleton"), info }
    }
    /// A player's own team
    pub(crate) fn default(player: &AsciiString) -> TeamsInfo {
        TeamsInfo { teamName: teamOf(player), teamOwner: player.clone(), teamIsSingleton: true, ..Default::default() }
    }
    /// That of a side becomes one of its player: his number stands behind its name and those of its scripts.
    fn qualify(&self, player: &AsciiString, qualifier: &AsciiString) -> TeamsInfo {
        let mut it = self.clone();
        let qualify = |name: &mut AsciiString| *name = [&name[..], qualifier].concat().into();
        it.teamOwner = player.clone();
        qualify(&mut it.teamName);
        let info = &mut it.info;
        let scripts = [
            &mut info.m_scriptOnCreate,
            &mut info.m_scriptOnIdle,
            &mut info.m_scriptOnUnitDestroyed,
            &mut info.m_scriptOnDestroyed,
            &mut info.m_scriptOnEnemySighted,
            &mut info.m_scriptOnAllClear,
            &mut info.m_productionCondition,
        ];
        scripts.into_iter().chain(&mut info.m_teamGenericScripts).filter(|name| !name.is_empty()).for_each(qualify);
        it
    }
}
fn teamOf(player: &AsciiString) -> AsciiString {
    [b"team", &player[..]].concat().into()
}

/// Of so many armies a file of scripts may speak: 16 in the original, and a mod with armies of its own has more.
const MOST_SKIRMISH_SIDES: i32 = 64;

/// Of a file of scripts: whose they are, and the kinds of teams that they speak of
#[derive(Default)]
struct ScriptFile {
    scripts: Vec<ScriptList>,
    players: Vec<AsciiString>,
    teams: Vec<Dict>,
    /// Of a map: its sides
    sides: Vec<ground::SidesInfo>,
    names: NameKeyGenerator,
}
impl ScriptFile {
    fn read(bytes: &[u8], names: &NameKeyGenerator) -> Result<ScriptFile> {
        const PARSERS: &[DataChunkParser<ScriptFile>] = &[
            DataChunkParser { label: "PlayerScriptsList", parentLabel: "", parse: |file, info, to| ParseScriptsDataChunk(file, info, &mut to.scripts) },
            DataChunkParser { label: "ScriptsPlayers", parentLabel: "", parse: ScriptFile::ParsePlayersDataChunk },
            DataChunkParser {
                label: "ScriptTeams",
                parentLabel: "",
                parse: |file, _, to| {
                    while !file.atEndOfChunk() {
                        to.teams.push(file.readDict(&mut to.names)?)
                    }
                    Ok(true)
                },
            },
            // Of a map: behind its sides
            DataChunkParser {
                label: "SidesList",
                parentLabel: "",
                parse: |file, info, to| {
                    const PARSERS: &[DataChunkParser<Vec<ScriptList>>] =
                        &[DataChunkParser { label: "PlayerScriptsList", parentLabel: "SidesList", parse: ParseScriptsDataChunk }];
                    (to.sides, to.teams) = ParseSidesDataChunk(file, info, &mut to.names)?;
                    to.scripts.clear();
                    file.parse(PARSERS, &mut to.scripts)
                },
            },
        ];
        let mut it = ScriptFile { names: names.clone(), ..Default::default() };
        DataChunkInput::new(bytes).parse(PARSERS, &mut it)?;
        Ok(it)
    }
    fn ParsePlayersDataChunk(file: &mut DataChunkInput, info: &DataChunkInfo, to: &mut ScriptFile) -> Result<bool> {
        let hasDicts = info.version >= 2 && file.readInt() != 0;
        for at in 0..file.readInt().min(MOST_SKIRMISH_SIDES) as usize {
            let name = file.readAsciiString();
            match to.players.get_mut(at) {
                Some(before) => *before = name,
                None => to.players.push(name),
            }
            if hasDicts {
                file.readDict(&mut to.names)?;
            }
        }
        Ok(true)
    }
}

/// The list of Sides.
#[derive(Default)]
pub struct SidesList {
    pub m_sides: Vec<SidesInfo>,
    pub m_teamrec: Vec<TeamsInfo>,
    /// What the map, or the files, have for whoever plays a side: scripts and kinds of teams
    m_skirmishSides: Vec<SidesInfo>,
    m_skirmishTeamrec: Vec<TeamsInfo>,
    /// How many digits the number of a place has, in the names of scripts and teams. With one as with twelve, "A1" of place 2 would be "A" of place 12.
    m_digits: usize,
    names: NameKeyGenerator,
}
impl SidesList {
    /// Those of a map. `bytes`: its file, out of which `ground` has come too.
    pub fn ofMap(ground: &TerrainLogic, bytes: &[u8], names: &NameKeyGenerator) -> Result<SidesList> {
        let ScriptFile { scripts, teams, sides, mut names, .. } = ScriptFile::read(bytes, names)?;
        let mut m_sides: Vec<SidesInfo> = sides.iter().map(|side| SidesInfo::of(side, &mut names)).collect();
        for (side, list) in m_sides.iter_mut().zip(scripts) {
            side.m_scripts = Some(list)
        }
        let m_teamrec = teams.iter().map(|team| TeamsInfo::of(team, &mut names, ground)).collect();
        Ok(SidesList { m_sides, m_teamrec, names, ..Default::default() })
    }

    /// Saves off any player, and resets the sides so we can add the skirmish players. `skirmishScripts`: SkirmishScripts.scb, for a map without scripts of its own for those who play. `hasAllSides`: whoever it knows can be played.
    pub fn prepareForMP_or_Skirmish(&mut self, ground: &TerrainLogic, hasAllSides: bool, skirmishScripts: impl FnOnce() -> Option<Vec<u8>>) -> Result<()> {
        self.m_skirmishTeamrec = std::mem::take(&mut self.m_teamrec);
        self.m_skirmishSides = self.m_sides.clone();
        // Don't remove FactionCivilian. And one can't remove the last side.
        let mut i = 0;
        while i < self.m_sides.len() {
            if self.m_sides[i].isCivilian() {
                i += 1
            } else if self.m_sides.len() == 1 {
                break;
            } else {
                self.m_sides.remove(i);
            }
        }
        let has = |list: &ScriptList| !list.m_firstScript.is_empty() || !list.m_firstGroup.is_empty();
        if self.m_skirmishSides.iter().any(|side| !side.isCivilian() && side.m_scripts.as_ref().is_some_and(has)) {
            return Ok(());
        }
        self.m_skirmishTeamrec.clear();
        let Some(bytes) = skirmishScripts() else { return Ok(()) };
        let mut file = ScriptFile::read(&bytes, &self.names)?;
        if hasAllSides {
            self.addMissingSides(&file.players)
        }
        for team in &file.teams {
            let team = TeamsInfo::of(team, &mut file.names, ground);
            if self.m_skirmishSides.iter().any(|side| side.playerName == team.teamOwner) {
                self.addSkirmishTeam(team)
            }
        }
        for (list, player) in file.scripts.into_iter().zip(&file.players) {
            if let Some(side) = self.m_skirmishSides.iter_mut().find(|side| side.playerName == *player) {
                side.m_scripts = Some(list)
            }
        }
        self.names = file.names;
        Ok(())
    }
    /// A fault of the original: a map of the first game knows its three sides alone, and there a computer who plays a general does nothing at all. What the file of scripts has for a side is enough to play it (docs/repairs.md).
    fn addMissingSides(&mut self, players: &[AsciiString]) {
        for playerName in players {
            if let Some(side) = playerName.strip_prefix(b"Skirmish")
                && self.m_skirmishSides.iter().all(|side| side.playerName != *playerName)
            {
                let playerFaction = [b"Faction", side].concat().into();
                self.m_skirmishSides.push(SidesInfo { playerName: playerName.clone(), playerFaction, ..Default::default() })
            }
        }
    }
    fn addSkirmishTeam(&mut self, team: TeamsInfo) {
        self.m_skirmishTeamrec.push(team)
    }

    /// Those who play in the slots of a game, and always somebody who watches.
    pub fn addPlayers(&mut self, game: &GameInfo, rules: &Rules, isSkirmish: bool, hasBrutal: bool) {
        let nameOf = |i: usize| AsciiString::from(&format!("player{i}")[..]);
        let sides: Vec<&PlayerTemplate> = rules.ThePlayerTemplateStore.iter().map(|(_, side)| side).collect();
        self.m_digits = (game.m_slot.len() - 1).to_string().len();
        let colors = rules.TheMultiplayerSettings.colorsFor(game.m_slot.len());
        let factionOf = |i: i32| sides.get(i as usize).map_or("FactionObserver".into(), |side| rules.TheNameKeyGenerator.keyToName(side.m_nameKey).clone());
        for i in (0..game.m_slot.len()).filter(|i| game.m_slot[*i].isOccupied()) {
            let slot = &game.m_slot[i];
            let others = (0..game.m_slot.len()).filter(|j| *j != i && game.m_slot[*j].isOccupied());
            // if our team is None, or our team is not equal to their team, then they are our enemy
            let isEnemy = |j: &usize| slot.m_teamNumber == -1 || game.m_slot[*j].m_teamNumber != slot.m_teamNumber;
            let (enemies, allies): (Vec<usize>, Vec<usize>) = others.partition(isEnemy);
            let color = colors.get(slot.m_color as usize);
            self.m_sides.push(SidesInfo {
                playerName: nameOf(i),
                playerDisplayName: slot.m_name.clone(),
                playerIsHuman: slot.isHuman(),
                playerFaction: factionOf(slot.m_playerTemplate),
                playerAllies: allies.into_iter().map(nameOf).collect(),
                // Whom the events of a pack bring is everybody's enemy.
                playerEnemies: enemies.into_iter().map(nameOf).chain(rules.eventArmy().map(|_| rules::PACK_ARMY.into())).collect(),
                playerColor: color.map(MultiplayerColor::getColor),
                playerNightColor: color.map(MultiplayerColor::getNightColor),
                multiplayerStartIndex: slot.m_startPos,
                multiplayerIsLocal: slot.isHuman() && game.m_localSlot == Some(i),
                playerIsSkirmish: isSkirmish,
                skirmishDifficulty: match slot.m_state {
                    SlotState::SLOT_EASY_AI => Some(GameDifficulty::DIFFICULTY_EASY),
                    SlotState::SLOT_MED_AI => Some(GameDifficulty::DIFFICULTY_NORMAL),
                    SlotState::SLOT_BRUTAL_AI => Some(GameDifficulty::DIFFICULTY_HARD),
                    // The original has three levels, and by its rules the fourth is its third.
                    SlotState::SLOT_HARDEST_AI if hasBrutal => Some(GameDifficulty::DIFFICULTY_BRUTAL),
                    SlotState::SLOT_HARDEST_AI => Some(GameDifficulty::DIFFICULTY_HARD),
                    _ => None,
                },
                ..Default::default()
            });
            self.m_teamrec.push(TeamsInfo::default(&nameOf(i)))
        }
        if let Some(mission) = &game.m_mission {
            self.addPartners(&mission.m_partners, rules)
        }
        let color = rules.TheMultiplayerSettings.m_colorList.first();
        self.m_sides.push(SidesInfo {
            playerName: "ReplayObserver".into(),
            playerDisplayName: "Observer".into(),
            playerIsHuman: true,
            playerFaction: "FactionObserver".into(),
            playerColor: color.map(MultiplayerColor::getColor),
            playerNightColor: color.map(MultiplayerColor::getNightColor),
            ..Default::default()
        });
        self.m_teamrec.push(TeamsInfo::default(&"ReplayObserver".into()))
    }

    /// Nobody has chosen one: the one that is least like all that the map's players have
    fn freeColor(&self, colors: &[MultiplayerColor]) -> usize {
        let parts = |color: i32| [color >> 16 & 255, color >> 8 & 255, color & 255];
        let unlike = |one: i32, other: i32| parts(one).into_iter().zip(parts(other)).map(|(a, b)| (a - b) * (a - b)).sum::<i32>();
        let taken: Vec<i32> = self.m_sides.iter().filter_map(|side| side.playerColor).collect();
        let free = |color: &MultiplayerColor| taken.iter().map(|it| unlike(*it, color.getColor())).min().unwrap_or(0);
        (0..colors.len()).rev().max_by_key(|i| free(&colors[*i])).unwrap_or(0)
    }
    /// Who plays a mission beside the map's own person: what the map says of that one holds for him too, and the two are allies.
    pub fn addPartners(&mut self, partners: &[Partner], rules: &Rules) {
        let Some(first) = self.m_sides.iter().position(|side| side.multiplayerIsLocal).or_else(|| self.m_sides.iter().position(|side| side.playerIsHuman))
        else {
            return;
        };
        for (i, partner) in partners.iter().enumerate() {
            let name = partnerName(i);
            let side = rules.ThePlayerTemplateStore.iter().nth(partner.m_playerTemplate as usize).map(|(_, side)| side);
            let colors = &rules.TheMultiplayerSettings.m_colorList;
            let color = colors.get(partner.m_color as usize).or_else(|| colors.get(self.freeColor(colors)));
            let of = self.m_sides[first].clone();
            for side in &mut self.m_sides {
                for names in [&mut side.playerAllies, &mut side.playerEnemies] {
                    if names.contains(&of.playerName) {
                        names.push(name.clone())
                    }
                }
            }
            self.m_sides[first].playerAllies.push(name.clone());
            let his = SidesInfo {
                playerName: name.clone(),
                playerDisplayName: partner.m_name.clone(),
                playerIsHuman: true,
                playerFaction: side.map_or(of.playerFaction, |side| rules.TheNameKeyGenerator.keyToName(side.m_nameKey).clone()),
                playerAllies: of.playerAllies.into_iter().chain([of.playerName]).collect(),
                playerEnemies: of.playerEnemies,
                playerColor: color.map(MultiplayerColor::getColor),
                playerNightColor: color.map(MultiplayerColor::getNightColor),
                playerStartMoney: of.playerStartMoney,
                multiplayerStartIndex: i as i32 + 1,
                ..Default::default()
            };
            match self.m_sides.get_mut(partner.m_instead as usize) {
                Some(side) => *side = his,
                None => self.m_sides.push(his),
            }
            self.m_teamrec.push(TeamsInfo::default(&name))
        }
    }

    /// Which player he is who has this name in the map
    pub fn numberOf(&self, name: &str) -> Option<u8> {
        let mut named = self.m_sides.iter().filter(|side| !side.playerName.is_empty());
        named.position(|side| side.playerName == *name).map(|at| at as u8 + 1)
    }

    /// What is missing in a map, or contradicts itself
    pub fn validateSides(&mut self) {
        // ensure we have at least one player, and at least one neutral player.
        if self.m_sides.iter().all(|side| !side.playerName.is_empty()) {
            self.m_sides.push(SidesInfo::default());
            self.m_teamrec.push(TeamsInfo::default(&AsciiString::default()))
        }
        // now ensure that every player has a proper "default team", and that all have valid allies & enemies.
        let known: Vec<AsciiString> = self.m_sides.iter().map(|side| side.playerName.clone()).collect();
        for side in &mut self.m_sides {
            let team = teamOf(&side.playerName);
            match self.m_teamrec.iter_mut().find(|it| it.teamName == team) {
                // make sure the team owner points back to the player. default teams are always singletons.
                Some(team) => (team.teamOwner, team.teamIsSingleton) = (side.playerName.clone(), true),
                None => self.m_teamrec.push(TeamsInfo::default(&side.playerName)),
            }
            for names in [&mut side.playerAllies, &mut side.playerEnemies] {
                names.retain(|name| *name != side.playerName && known.contains(name))
            }
        }
        // ensure there's no overlap between team names and player names. (if there is, the player wins and the team is whacked.)
        self.m_teamrec.retain(|team| !known.contains(&team.teamName));
        for team in &mut self.m_teamrec {
            if !known.contains(&team.teamOwner) {
                team.teamOwner = AsciiString::default()
            }
        }
    }

    /// Of Player::initFromDict: whoever plays the side `faction` gets its scripts and its kinds of teams, each with his number behind its name. Somebody who sits there has the scripts of the civilians alone.
    /// The original puts them where the side with the player's number lies, and takes them from there for the player of this number, whoever's side that is.
    /// The name that he has from then on.
    pub fn giveScripts(&mut self, side: usize, player: u8, rules: &Rules) -> AsciiString {
        let place = player as usize;
        let sideOf = |faction: &AsciiString| {
            let template = rules.playerTemplateNamed(faction);
            template.is_some().then(|| rules.ThePlayerTemplateStore[template].m_side.clone())
        };
        let (player, me) = (self.m_sides[side].playerName.clone(), self.m_sides[side].clone());
        let (isHuman, number) = (!self.isSkirmishAI(side, rules), me.multiplayerStartIndex);
        // m_mpStartIndex is still the one of the game before: in a fresh one 0.
        let (wanted, number) = if isHuman { (Some("Civilian".into()), 0) } else { (sideOf(&me.playerFaction), number) };
        let Some(from) = self.m_skirmishSides.iter().position(|it| wanted.is_some() && sideOf(&it.playerFaction) == wanted) else { return player };
        let original = self.m_skirmishSides[from].playerName.clone();
        let qualifier = AsciiString::from(&format!("{number:0digits$}", digits = self.m_digits)[..]);
        let name: AsciiString = [&original[..], &qualifier].concat().into();
        let how = Qualify { qualifier: qualifier.clone(), playerTemplateName: name.clone(), newPlayerName: player.clone() };
        if isHuman {
            // Only the first one gets them.
            if let Some(scripts) = self.m_skirmishSides[from].m_scripts.take() {
                self.m_sides[place].m_scripts = Some(scripts.duplicateAndQualify(&how))
            }
            return player;
        }
        self.m_sides[place].m_scripts = self.m_skirmishSides[from].m_scripts.as_ref().map(|scripts| scripts.duplicateAndQualify(&how));
        self.m_teamrec.retain(|team| team.teamOwner != player);
        for team in self.m_skirmishTeamrec.iter().filter(|team| team.teamOwner == original) {
            let team = team.qualify(&player, &qualifier);
            if self.m_teamrec.iter().all(|it| it.teamName != team.teamName) {
                self.m_teamrec.push(team)
            }
        }
        name
    }
    /// What a computer needs that takes the place of who plays this side himself (scripts/src/standin.rs): what `giveScripts` gives a computer. None when the map has nobody of his side.
    pub fn standInOf(&self, side: usize, player: u8, rules: &Rules) -> Option<StandIn> {
        let sideOf = |faction: &AsciiString| {
            let template = rules.playerTemplateNamed(faction);
            template.is_some().then(|| rules.ThePlayerTemplateStore[template].m_side.clone())
        };
        let me = &self.m_sides[side];
        let wanted = sideOf(&me.playerFaction)?;
        let from = self.m_skirmishSides.iter().find(|it| sideOf(&it.playerFaction).as_ref() == Some(&wanted))?;
        let qualifier = AsciiString::from(&format!("{:0digits$}", me.multiplayerStartIndex, digits = self.m_digits)[..]);
        let name: AsciiString = [&from.playerName[..], &qualifier].concat().into();
        let how = Qualify { qualifier: qualifier.clone(), playerTemplateName: name.clone(), newPlayerName: me.playerName.clone() };
        let list = from.m_scripts.as_ref().map(|scripts| scripts.duplicateAndQualify(&how)).unwrap_or_default();
        let isHis = |team: &&TeamsInfo| team.teamOwner == from.playerName && team.teamName != teamOf(&from.playerName);
        let kinds = self.m_skirmishTeamrec.iter().filter(isHis).map(|team| team.qualify(&me.playerName, &qualifier));
        let kind = |team: TeamsInfo| TeamPrototype {
            m_name: team.teamName,
            m_isSingleton: team.teamIsSingleton,
            m_owningPlayer: player,
            m_teamTemplate: team.info,
            ..Default::default()
        };
        Some(StandIn::new(list, kinds.map(kind).collect(), &name, &me.playerName))
    }
    /// Does a computer play him as in a skirmish? The map has to have somebody of his side: poorly-formed user maps might not.
    pub fn isSkirmishAI(&self, side: usize, rules: &Rules) -> bool {
        let sideOf = |faction: &AsciiString| {
            let template = rules.playerTemplateNamed(faction);
            template.is_some().then(|| rules.ThePlayerTemplateStore[template].m_side.clone())
        };
        let me = &self.m_sides[side];
        me.playerIsSkirmish
            && !me.playerIsHuman
            && self.m_skirmishSides.iter().any(|it| sideOf(&it.playerFaction).is_some_and(|it| Some(it) == sideOf(&me.playerFaction)))
    }
}

/// MultiplayerScripts.scb: the words at the end, when several play against each other
pub fn multiplayerScripts(bytes: &[u8], names: &NameKeyGenerator) -> Result<Option<ScriptList>> {
    Ok(ScriptFile::read(bytes, names)?.scripts.into_iter().next())
}

#[cfg(test)]
mod tests {
    use super::*;

    const KINDS: [&str; 5] = ["SidesList", "PlayerScriptsList", "ScriptList", "ScriptGroup", "ScriptsPlayers"];
    fn chunk(kind: &str, content: &[u8]) -> Vec<u8> {
        let id = KINDS.iter().position(|it| *it == kind).unwrap() as u32 + 1;
        [&id.to_le_bytes()[..], &1u16.to_le_bytes(), &(content.len() as i32).to_le_bytes(), content].concat()
    }
    fn word(text: &str) -> Vec<u8> {
        [&(text.len() as u16).to_le_bytes()[..], text.as_bytes()].concat()
    }
    /// For each player one group of scripts with this name
    fn scripts(groups: &[&str]) -> Vec<u8> {
        let lists: Vec<_> = groups.iter().map(|name| chunk("ScriptList", &chunk("ScriptGroup", &[word(name), vec![1]].concat()))).collect();
        chunk("PlayerScriptsList", &lists.concat())
    }
    /// The groups and the players of a file
    fn read(chunks: &[Vec<u8>]) -> (Vec<String>, Vec<String>) {
        let mut all = [b"CkMp", &(KINDS.len() as i32).to_le_bytes()[..]].concat();
        for (name, id) in KINDS.iter().zip(1u32..) {
            all.extend([&[name.len() as u8], name.as_bytes(), &id.to_le_bytes()].concat())
        }
        all.extend(chunks.concat());
        let file = ScriptFile::read(&all, &NameKeyGenerator::default()).unwrap();
        let shown = |it: &AsciiString| text::shown(it).to_string();
        (file.scripts.iter().flat_map(|list| &list.m_firstGroup).map(|group| shown(&group.m_groupName)).collect(), file.players.iter().map(shown).collect())
    }

    #[test]
    fn a_second_list_of_scripts_sides_or_players_takes_the_place_of_the_first() {
        let sides = |inside: Vec<u8>| chunk("SidesList", &[vec![0; 4], inside].concat());
        assert_eq!(read(&[sides(scripts(&["a", "b"])), sides(scripts(&["c"]))]).0, ["c"]);
        assert_eq!(read(&[sides(scripts(&["a", "b"])), sides(vec![])]).0, [""; 0]);
        assert_eq!(read(&[scripts(&["a", "b"]), scripts(&["c", "d"])]).0, ["c", "d"]);
        // Of the names each takes the place of the one before it.
        let players = |names: &[&str]| {
            chunk("ScriptsPlayers", &[(names.len() as i32).to_le_bytes().to_vec(), names.iter().flat_map(|name| word(name)).collect()].concat())
        };
        assert_eq!(read(&[players(&["x", "y"]), players(&["z"])]).1, ["z", "y"]);
        // A mod has more armies than the game.
        assert_eq!(read(&[players(&["a"; 20])]).1.len(), 20)
    }
}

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

//! Translated to Rust and changed: GameInfo.cpp as far as the logic asks it: who plays in which slot, on which map and with what. And of GameLogic.cpp how those get a side, a colour and a place who have left it to chance.

use enums::SlotState;
use fields::fields;
use math::basetype::RTS;
use math::randomvalue::RandomValue;
use object::*;
use text::{AsciiString, UnicodeString, equalNoCase};
use xfer::State;

/// As many places as a game of the original has
pub const MAX_SLOTS: usize = 8;
/// And as many as one can have here that is Optimized
pub const MOST_SLOTS: usize = 64;
pub const PLAYERTEMPLATE_RANDOM: i32 = -1;
pub const PLAYERTEMPLATE_OBSERVER: i32 = -2;

#[derive(Clone, Debug)]
pub struct GameSlot {
    pub m_state: SlotState,
    pub m_name: UnicodeString,
    /// Of MultiplayerSettings::colorsFor, or -1: by chance. So are the side and the place.
    pub m_color: i32,
    pub m_startPos: i32,
    pub m_playerTemplate: i32,
    /// -1 for nobody's
    pub m_teamNumber: i32,
}
impl Default for GameSlot {
    fn default() -> Self {
        GameSlot {
            m_state: SlotState::SLOT_CLOSED,
            m_name: UnicodeString::new(),
            m_color: -1,
            m_startPos: -1,
            m_playerTemplate: PLAYERTEMPLATE_RANDOM,
            m_teamNumber: -1,
        }
    }
}
impl GameSlot {
    pub fn isHuman(&self) -> bool {
        self.m_state == SlotState::SLOT_PLAYER
    }
    pub fn isAI(&self) -> bool {
        [SlotState::SLOT_EASY_AI, SlotState::SLOT_MED_AI, SlotState::SLOT_BRUTAL_AI, SlotState::SLOT_HARDEST_AI].contains(&self.m_state)
    }
    pub fn isOccupied(&self) -> bool {
        self.isHuman() || self.isAI()
    }
    pub fn isObserver(&self) -> bool {
        self.m_playerTemplate == PLAYERTEMPLATE_OBSERVER
    }
    fn plays(&self) -> bool {
        self.isOccupied() && !self.isObserver()
    }
}

/// Eight at least, closed at first, and as many as the line of settings has
#[derive(Clone, Debug)]
pub struct Slots(Vec<GameSlot>);
impl Default for Slots {
    fn default() -> Self {
        Slots(vec![GameSlot::default(); MAX_SLOTS])
    }
}
impl std::ops::Deref for Slots {
    type Target = [GameSlot];
    fn deref(&self) -> &[GameSlot] {
        &self.0
    }
}
impl std::ops::DerefMut for Slots {
    fn deref_mut(&mut self) -> &mut [GameSlot] {
        &mut self.0
    }
}

#[derive(Clone, Default, Debug)]
pub struct GameInfo {
    /// The folder of the map among the game's or the player's own, as `maps/name`, or its file
    pub m_map: AsciiString,
    pub m_seed: u32,
    pub m_superweaponRestriction: u16,
    pub m_startingCash: u32,
    pub m_oldFactionsOnly: bool,
    pub m_slot: Slots,
    /// Who sits here, if one of them does
    pub m_localSlot: Option<usize>,
    /// Of ours, behind the eighth slot: a large battle, the rules that the players have agreed on, and how many of the repairs it has (docs/repairs.md)
    pub m_isLargeBattle: bool,
    pub m_proRules: AsciiString,
    pub m_repairs: i32,
    /// What they have changed in the numbers of the game: `rules::Changes`. Empty where nothing is.
    pub m_balance: AsciiString,
    /// A game for one player, GAME_SINGLE_PLAYER: the map says who plays there. Only a challenge has a slot too, for the general whom the player has chosen.
    pub m_mission: Option<Mission>,
    /// The random numbers of the logic go on from here, and do not begin with `m_seed`.
    pub m_randomWords: Option<[u32; 6]>,
    /// It goes on without him also when only one person plays: another machine than his has it.
    pub m_isPlayedElsewhere: bool,
}

fields! {
    /// What a campaign says to its next map, and what the player's settings have to do with it
    #[derive(Clone)]
    pub struct Mission, state {
        m_difficulty: i32, state;
        /// m_rankPointsToAddAtGameStart: what the player has earned in the missions before
        m_rankPoints: i32, state;
        m_isChallengeCampaign: bool, state;
        /// Of TheGlobalData and the level of detail: whether bushes are there, and whether what a building clears away is no more than seen
        m_useTrees: bool, state;
        m_forceFluffToProp: bool, state;
        /// Who plays beside the map's own person. Mostly nobody
        m_partners: Vec<Partner>, state;
    }
}
fields! {
    /// He has an army of his own, allied with that of the map's person (docs/own-armies.md).
    #[derive(Clone)]
    pub struct Partner, state {
        m_name: UnicodeString, state;
        /// A number among the colours of TheMultiplayerSettings, or -1: one that nobody has
        m_color: i32 = -1, state;
        /// His side by its number, or -1: that of the first one
        m_playerTemplate: i32 = -1, state;
        m_begins: Begins, state;
        /// Where
        m_x: f32, state;
        m_y: f32, state;
        /// A store of his own beside it, as the one that lies nearest to the first one's base, and where
        m_hasStore: bool, state;
        m_storeX: f32, state;
        m_storeY: f32, state;
        /// In a map that has as many players as there can be: the number of the one whose place he takes, who does nothing in it. Else -1.
        m_instead: i32 = -1, state;
        /// What of the first one's people is his from the start, where the map gives no base: 0 nothing; a distance: all that stand so near to the point; or scripts::EACH_SECOND
        m_shares: f32, state;
        /// A place of his own to which supplies are brought, as the first one's, and where: in a mission that begins with that and without money
        m_hasHall: bool, state;
        m_hallX: f32, state;
        m_hallY: f32, state;
    }
}
/// What he has in the first frame
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub enum Begins {
    /// What scripts give him, or what comes to him from the first one
    #[default]
    WithNothing,
    /// As his side begins a skirmish: a command centre, and somebody who builds
    WithBase,
    /// Somebody who builds
    WithBuilder,
}
impl State for Begins {
    fn put(&self, to: &mut Vec<u8>) {
        (*self as i32).put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let mut number = 0i32;
        number.take(from)?;
        *self = [Begins::WithNothing, Begins::WithBase, Begins::WithBuilder].get(number as usize).copied().unwrap_or_default();
        Ok(())
    }
}

/// atoi, and with 16 that of hexadecimal digits: as far as it goes
fn number(text: &str, radix: u32) -> i32 {
    let (sign, digits) = text.strip_prefix('-').map_or((1, text), |rest| (-1, rest));
    digits.chars().map_while(|c| c.to_digit(radix)).fold(0i32, |sum, digit| sum.wrapping_mul(radix as i32).wrapping_add(digit as i32)) * sign
}

impl GameInfo {
    /// ParseAsciiStringToGameInfo: the settings as they stand in the head of a recording. None for a line that is none.
    pub fn parse(options: &str, rules: &Rules) -> Option<GameInfo> {
        GameInfo::read(options, rules, false)
    }
    /// The settings of a room, where each has chosen for himself, perhaps with a page of his own making. What nobody can choose is left to chance, as src/engine/room.ts has it (fillGame): it ends the game of nobody, and nobody begins as who he may not be or
    /// sees the map as one who only watches. `locked`: see `lockedSides`.
    pub fn parseOfRoom(options: &str, rules: &Rules, locked: &[AsciiString]) -> Option<GameInfo> {
        let mut game = GameInfo::read(options, rules, true)?;
        let canStart: Vec<bool> = rules.ThePlayerTemplateStore.iter().map(|(_, side)| game.canStart(rules, locked, side)).collect();
        for slot in game.m_slot.iter_mut().filter(|slot| !canStart.get(slot.m_playerTemplate as usize).is_some_and(|it| *it)) {
            slot.m_playerTemplate = PLAYERTEMPLATE_RANDOM
        }
        Some(game)
    }
    fn canStart(&self, rules: &Rules, locked: &[AsciiString], side: &PlayerTemplate) -> bool {
        !side.m_startingBuilding.is_empty() && !(self.m_oldFactionsOnly && !side.m_oldFaction) && !isLocked(rules, locked, side)
    }
    fn read(options: &str, rules: &Rules, isOfRoom: bool) -> Option<GameInfo> {
        let mut game = GameInfo { m_startingCash: rules.TheGlobalData.m_defaultStartingCash, ..Default::default() };
        let mut seen = Vec::new();
        for pair in options.split(';').filter(|pair| !pair.is_empty()) {
            let (key, value) = pair.split_once('=').filter(|(_, value)| !value.is_empty())?;
            seen.push(key);
            match key {
                // What of the map the others have stands before it, in two digits.
                "M" => game.m_map = value.get(2..)?.into(),
                "SD" => game.m_seed = number(value, 10) as u32,
                "C" if number(value, 10) <= 0 => return None,
                "SR" => game.m_superweaponRestriction = number(value, 10) as u16,
                "SC" => game.m_startingCash = number(value, 10) as u32,
                "O" => game.m_oldFactionsOnly = value.eq_ignore_ascii_case("y"),
                "S" => game.parseSlots(value, rules, isOfRoom)?,
                "US" | "MC" | "MS" | "C" => {}
                _ => return None,
            }
        }
        let isGenerals = RTS::GENERALS();
        let needed = ["M", "MC", "MS", "SD", "S", "C"].iter().chain(["US", "SR", "SC", "O"].iter().filter(|_| !isGenerals));
        needed.into_iter().all(|key| seen.contains(key)).then_some(game)
    }
    fn parseSlots(&mut self, list: &str, rules: &Rules, isOfRoom: bool) -> Option<()> {
        let all: Vec<&str> = list.split(':').filter(|slot| !slot.is_empty()).collect();
        // Behind the eighth may stand more of them, and then what begins with another letter.
        let count = all.iter().take_while(|slot| b"HCOX".contains(&slot.as_bytes()[0])).count();
        if !(MAX_SLOTS..=MOST_SLOTS).contains(&count) {
            return None;
        }
        let (slots, behind) = all.split_at(count);
        self.m_slot = Slots(vec![GameSlot::default(); count]);
        let (colors, sides) = (rules.TheMultiplayerSettings.colorsFor(count).len() as i32, rules.ThePlayerTemplateStore.iter().count() as i32);
        let byChance = isOfRoom.then_some(-1);
        let within = |value: &str, most: i32| Some(number(value, 10)).filter(|it| (-1..most).contains(it)).or(byChance);
        for (i, slot) in slots.iter().enumerate() {
            let mut words = slot.split(',').filter(|word| !word.is_empty());
            let first = words.next()?;
            self.m_slot[i].m_state = match first.as_bytes() {
                [b'H', ..] => SlotState::SLOT_PLAYER,
                [b'C', b'E', ..] => SlotState::SLOT_EASY_AI,
                [b'C', b'M', ..] => SlotState::SLOT_MED_AI,
                [b'C', b'H', ..] => SlotState::SLOT_BRUTAL_AI,
                [b'C', b'B', ..] => SlotState::SLOT_HARDEST_AI,
                [b'O', ..] => SlotState::SLOT_OPEN,
                [b'X', ..] => SlotState::SLOT_CLOSED,
                _ => return None,
            };
            if !self.m_slot[i].isOccupied() {
                continue;
            }
            if self.m_slot[i].isHuman() {
                self.m_slot[i].m_name = first[1..].into();
                // His address and port, and whether he has accepted and has the map
                words.nth(1)?;
                words.next().filter(|word| word.len() == 2)?;
            }
            let slot = &mut self.m_slot[i];
            slot.m_color = within(words.next()?, colors)?;
            slot.m_playerTemplate = Some(number(words.next()?, 10)).filter(|it| (PLAYERTEMPLATE_OBSERVER..sides).contains(it)).or(byChance)?;
            slot.m_startPos = within(words.next()?, count as i32)?;
            slot.m_teamNumber = within(words.next()?, count as i32 / 2)?;
        }
        for behind in behind {
            let value = &behind[1..];
            match behind.as_bytes()[0] {
                b'R' => self.m_isLargeBattle = number(value, 10) == 1,
                b'P' => self.m_proRules = value.into(),
                b'F' => self.m_repairs = number(value, 10),
                b'B' => self.m_balance = (*behind).into(),
                _ => {}
            }
        }
        // Nobody here knows what comes after the newest ones.
        (0..=REPAIRS).contains(&self.m_repairs).then_some(())
    }
    /// Whether somebody can go, and a computer takes his place. On his own machine nobody can who plays alone.
    pub fn canBeLeft(&self) -> bool {
        let people = self.m_slot.iter().filter(|slot| slot.isHuman()).count();
        self.m_mission.is_none() && people > if self.m_isPlayedElsewhere { 0 } else { 1 }
    }
    /// For a game by the rules Optimized: those that its settings name, and without a word the newest
    pub fn repairs(&self) -> i32 {
        if self.m_repairs == 0 { REPAIRS } else { self.m_repairs }
    }

    /// Where more play than there are colors nobody has one alone: taken is then whichever more of them have than another.
    fn isColorTaken(&self, color: i32, colors: i32) -> bool {
        let users = |color: i32| self.m_slot.iter().filter(|slot| slot.m_color == color).count();
        users(color) > (0..colors).map(users).min().unwrap_or(0)
    }
    fn isStartPositionTaken(&self, pos: i32) -> bool {
        self.m_slot.iter().any(|slot| slot.m_startPos == pos)
    }

    /// In QuickMatch, people can possibly set preferred color and house. If there is a collision, the first player will get the color, and the other(s) will map to random.
    pub fn checkForDuplicateColors(&mut self, rules: &Rules) {
        let colors = rules.TheMultiplayerSettings.colorsFor(self.m_slot.len()).len() as i32;
        for i in (0..self.m_slot.len()).rev().filter(|i| self.m_slot[*i].isOccupied()).collect::<Vec<_>>() {
            let color = self.m_slot[i].m_color;
            if (0..colors).contains(&color) {
                self.m_slot[i].m_color = -1;
                // we were the only one using the color.  it is safe to keep using it.
                if !self.isColorTaken(color, colors) {
                    self.m_slot[i].m_color = color
                }
            }
        }
    }
    /// `locked`: see `lockedSides`.
    pub fn populateRandomSideAndColor(&mut self, rules: &Rules, locked: &[AsciiString], random: &mut RandomValue) {
        let sides: Vec<&PlayerTemplate> = rules.ThePlayerTemplateStore.iter().map(|(_, side)| side).collect();
        let startSlots: Vec<usize> = (0..sides.len()).filter(|i| self.canStart(rules, locked, sides[*i])).collect();
        let colors = rules.TheMultiplayerSettings.colorsFor(self.m_slot.len()).len() as i32;
        for i in 0..self.m_slot.len() {
            if !self.m_slot[i].isOccupied() {
                continue;
            }
            if !self.m_slot[i].isObserver() && !(0..sides.len() as i32).contains(&self.m_slot[i].m_playerTemplate) && !startSlots.is_empty() {
                // our RNG is basically shit -- horribly nonrandom at the start of the sequence. get a few values at random to get rid of the dreck.
                // there's no mathematical basis for this, but empirically, it helps a lot.
                for _ in 0..random.GetGameLogicRandomSeed() % 7 {
                    random.GameLogicRandomValue(0, 1);
                }
                self.m_slot[i].m_playerTemplate = startSlots[random.GameLogicRandomValue(0, 1000) as usize % startSlots.len()] as i32
            }
            if !(0..colors).contains(&self.m_slot[i].m_color) && colors > 0 {
                self.m_slot[i].m_color = loop {
                    let color = random.GameLogicRandomValue(0, colors - 1);
                    if !self.isColorTaken(color, colors) {
                        break color;
                    }
                }
            }
        }
    }
    /// Whoever plays has a side and a colour. He has none where the rules of a mod have no side to begin with, or no colours.
    pub fn haveSidesAndColors(&self, rules: &Rules) -> bool {
        let (sides, colors) = (rules.ThePlayerTemplateStore.iter().count() as i32, rules.TheMultiplayerSettings.colorsFor(self.m_slot.len()).len() as i32);
        let has = |slot: &GameSlot| (0..colors).contains(&slot.m_color) && (slot.isObserver() || (0..sides).contains(&slot.m_playerTemplate));
        self.m_slot.iter().filter(|slot| slot.isOccupied()).all(has)
    }
    /// `places`: where the map has room for a player each, as far as it says so.
    pub fn populateRandomStartPosition(&mut self, places: &[Option<(Real, Real)>], random: &mut RandomValue) {
        let count = places.len();
        // couldn't find a waypoint.  must be kinda far away.
        let apart = |i: usize, j: usize| match (places[i], places[j]) {
            _ if i == j => 0.0,
            (Some(a), Some(b)) => ((a.0 - b.0) * (a.0 - b.0) + (a.1 - b.1) * (a.1 - b.1)).sqrt(),
            _ => 1000000.0,
        };
        // see if a start spot has been chosen at all yet
        let mut taken: Vec<bool> = (0..self.m_slot.len()).map(|i| i >= count).collect();
        let mut hasStartSpotBeenPicked = false;
        for slot in self.m_slot.iter().filter(|slot| slot.plays() && slot.m_startPos >= 0) {
            (hasStartSpotBeenPicked, taken[slot.m_startPos as usize]) = (true, true)
        }
        // puts teammates next to each other: where the first of each team stands.
        let mut teamPosIdx = vec![None; self.m_slot.len()];
        for i in 0..self.m_slot.len() {
            let slot = &self.m_slot[i];
            if !slot.plays() || (0..count as i32).contains(&slot.m_startPos) {
                continue;
            }
            // The first game does not ask who belongs together.
            let team = usize::try_from(slot.m_teamNumber).ok().filter(|_| !RTS::GENERALS());
            let free = (0..count).filter(|at| !taken[*at]);
            let pos = if !hasStartSpotBeenPicked {
                // We're the first real spot.  Pick randomly. Who only watches has none that counts when they are all taken, or this would never end.
                let isFull = (0..count as i32).all(|pos| self.isStartPositionTaken(pos));
                loop {
                    let pos = random.GameLogicRandomValue(0, count as i32 - 1);
                    if isFull || !self.isStartPositionTaken(pos) {
                        break pos as usize;
                    }
                }
            } else if let Some(mate) = team.and_then(|team| teamPosIdx[team]) {
                // pick position closest to team
                free.fold((0, Real::MAX), |best, at| if apart(mate, at) < best.1 { (at, apart(mate, at)) } else { best }).0
            } else {
                // pick position furthest from all other teams
                let others = |at: usize| (0..count).filter(|n| taken[*n] && *n != at).fold(0.0, |sum, n| sum + apart(at, n));
                let farther = |best: Option<(usize, Real)>, at: usize| if best.is_none_or(|best| others(at) > best.1) { Some((at, others(at))) } else { best };
                free.fold(None, farther).map_or(0, |best| best.0)
            };
            hasStartSpotBeenPicked = true;
            self.m_slot[i].m_startPos = pos as i32;
            taken[pos] = true;
            if let Some(team) = team.filter(|team| teamPosIdx[*team].is_none()) {
                teamPosIdx[team] = Some(pos)
            }
        }
        // now go back & assign observer spots
        let nobodyPlays = !self.m_slot.iter().any(GameSlot::plays);
        for i in (0..self.m_slot.len()).filter(|i| self.m_slot[*i].isOccupied() && self.m_slot[*i].isObserver()).collect::<Vec<_>>() {
            self.m_slot[i].m_startPos = loop {
                if nobodyPlays {
                    break 0;
                }
                let pos = random.GameLogicRandomValue(0, count as i32 - 1);
                if self.isStartPositionTaken(pos) {
                    break pos;
                }
            }
        }
    }
}

/// A balance set for a game of computers alone: its list stands in this file, as `judge/balance.ts --line` writes it, and then behind the slots.
pub fn withBalance(settings: &str, file: Option<&str>) -> std::result::Result<String, String> {
    let Some(file) = file else { return Ok(settings.into()) };
    let list = std::fs::read_to_string(file).map_err(|error| format!("{file}: {error}"))?;
    Ok(format!("{}{}:;", settings.trim_end_matches(';'), list.trim()))
}

/// Whether nobody may begin as this side: startsLocked. `locked`: see `lockedSides`.
pub fn isLocked(rules: &Rules, locked: &[AsciiString], side: &PlayerTemplate) -> bool {
    let name = rules.TheNameKeyGenerator.keyToName(side.m_nameKey);
    locked.iter().any(|it| equalNoCase(it, name))
}
/// What `lockedSides` reads
pub const GENERALS: &[u8] = b"Data\\INI\\ChallengeMode.ini";
/// ChallengeMode.ini has a page for each general, and there stands too whether anybody may begin as he. Who may not is no side by chance either. Of all else in it the page is in need alone.
pub fn lockedSides(file: &[u8]) -> Vec<AsciiString> {
    let text = String::from_utf8_lossy(file);
    let (mut locked, mut side, mut isEnabled) = (Vec::new(), None, false);
    for line in text.lines() {
        let mut words = line.split(';').next().unwrap_or("").split([' ', '\t', '=', '\r']).filter(|word| !word.is_empty());
        let (Some(first), second) = (words.next(), words.next()) else { continue };
        match first.to_ascii_lowercase().as_str() {
            "startsenabled" => isEnabled = second.is_some_and(|it| it.eq_ignore_ascii_case("yes")),
            "playertemplate" => side = second,
            "end" => {
                locked.extend(side.take().filter(|_| !isEnabled).map(AsciiString::from));
                isEnabled = false
            }
            _ => {}
        }
    }
    locked
}

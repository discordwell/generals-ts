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

//! Translated to Rust and changed: Player.h, PlayerList.h, Money.h, Energy.h, ScoreKeeper.h, Upgrade.h and Team.h: who plays, what he has, and which things belong to him. What a player does stands in the crate
//! `players`.
//!
//! A player is known by his number, which is the original's index: 0 is nobody's side, the neutral one. `w.the::<PlayerList>().getNthPlayer(i)` finds his row.

use crate::*;
use bitflags::{KindOfMaskType, UpgradeMaskType};
use enums::*;
use fields::fields;
use std::collections::BTreeMap;
use text::{AsciiString, NameKeyType, UnicodeString};
use world::{Idx, Now, W};
use xfer::{Saved, State, Xfer, XferMode};

/// Nobody's side: what stands on the map for whoever takes it
pub const NEUTRAL_PLAYER: u8 = 0;
/// As many players as a game can have here, all together
pub const MOST_PLAYERS: usize = u128::BITS as usize;
/// A set of players. The original has 16 bits for it, here there is room for 128: 64 who play, the neutral one, the civilians, and who watches.
#[derive(Clone, Copy, PartialEq, Eq, Default, Debug)]
pub struct Players(pub u128);
impl Players {
    pub const NONE: Players = Players(0);
    #[inline(always)]
    pub const fn of(player: u8) -> Players {
        Players(1 << player)
    }
    #[inline(always)]
    pub const fn has(self, player: u8) -> bool {
        self.0 >> player & 1 != 0
    }
    pub const fn isEmpty(self) -> bool {
        self.0 == 0
    }
    pub fn set(&mut self, player: u8, is: bool) {
        if is { self.0 |= 1 << player } else { self.0 &= !(1 << player) }
    }
    /// By their numbers
    pub fn iter(self) -> impl Iterator<Item = u8> {
        let mut left = self.0;
        std::iter::from_fn(move || {
            let next = (left != 0).then_some(left.trailing_zeros() as u8);
            left &= left.wrapping_sub(1);
            next
        })
    }
    /// PlayerMaskType, for the original's files and the judge's dump
    pub const fn mask(self) -> u16 {
        self.0 as u16
    }
}
impl std::ops::BitOr for Players {
    type Output = Players;
    #[inline(always)]
    fn bitor(self, that: Players) -> Players {
        Players(self.0 | that.0)
    }
}
impl std::ops::BitAnd for Players {
    type Output = Players;
    #[inline(always)]
    fn bitand(self, that: Players) -> Players {
        Players(self.0 & that.0)
    }
}
impl State for Players {
    fn put(&self, to: &mut Vec<u8>) {
        (self.0 as u64).put(to);
        ((self.0 >> 64) as u64).put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let (mut low, mut high) = (0u64, 0u64);
        low.take(from)?;
        high.take(from)?;
        self.0 = low as u128 | (high as u128) << 64;
        Ok(())
    }
}

impl Saved for Players {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        if xfer.getPlayerCount() > MAX_PLAYER_COUNT as usize {
            let (mut low, mut high) = (self.0 as u64, (self.0 >> 64) as u64);
            low.xfer(xfer)?;
            high.xfer(xfer)?;
            self.0 = low as u128 | (high as u128) << 64;
            return Ok(());
        }
        let mut mask = self.mask();
        mask.xfer(xfer)?;
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            self.0 = mask as u128
        }
        Ok(())
    }
}

/// A count for each player, as long as somebody has one
#[derive(Clone, Default, PartialEq, Debug)]
pub struct PerPlayer(Vec<i32>);
impl PerPlayer {
    pub fn of(&mut self, player: u8) -> &mut i32 {
        if self.0.len() <= player as usize {
            self.0.resize(player as usize + 1, 0)
        }
        &mut self.0[player as usize]
    }
}
impl State for PerPlayer {
    fn put(&self, to: &mut Vec<u8>) {
        self.0.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.0.take(from)
    }
}
impl Saved for PerPlayer {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let mut all = self.0.clone();
        all.resize(xfer.getPlayerCount(), 0);
        all.iter_mut().try_for_each(|count| count.xfer(xfer))?;
        if xfer.getXferMode() == XferMode::XFER_LOAD {
            self.0 = if all.iter().any(|count| *count != 0) { all } else { Vec::new() }
        }
        Ok(())
    }
}

fields! {
    /// How much money a player has.
    #[derive(Clone, Copy)]
    pub struct Money, version 1 {
        m_money: u32, save;
    }
}
impl Money {
    pub fn countMoney(&self) -> u32 {
        self.m_money
    }
}

fields! {
    /// What a player's buildings give and take of power, in kilowatts.
    #[derive(Clone, Copy)]
    pub struct Energy, state {
        m_energyProduction: i32, state;
        m_energyConsumption: i32, state;
        /// If power is sabotaged, the frame will be greater than now.
        m_powerSabotagedTillFrame: u32, state;
    }
}
impl Energy {
    pub fn getProduction(&self, now: u32) -> i32 {
        // Power sabotaged, therefore no power.
        if now < self.m_powerSabotagedTillFrame { 0 } else { self.m_energyProduction }
    }
    pub fn getConsumption(&self) -> i32 {
        self.m_energyConsumption
    }
    pub fn hasSufficientPower(&self, now: u32) -> bool {
        now >= self.m_powerSabotagedTillFrame && self.m_energyProduction >= self.m_energyConsumption
    }
    /// How much of the energy needed is produced. Without consumption it is the production itself.
    pub fn getEnergySupplyRatio(&self, now: u32) -> Real {
        // Power sabotaged, therefore no power, no ratio.
        if now < self.m_powerSabotagedTillFrame {
            0.0
        } else if self.m_energyConsumption == 0 {
            self.m_energyProduction as Real
        } else {
            self.m_energyProduction as Real / self.m_energyConsumption as Real
        }
    }
}

/// How many of each template
pub type ObjectCountMap = BTreeMap<u32, i32>;
fields! {
    /// What stands in the score screen at the end.
    #[derive(Clone)]
    pub struct ScoreKeeper, state {
        /// The total money that was harvested, refined, received in crates
        m_totalMoneyEarned: i32, state;
        /// The total money spent on units, buildings, repairs
        m_totalMoneySpent: i32, state;
        /// How many units of each player we have killed
        m_totalUnitsDestroyed: BTreeMap<u8, i32>, state;
        m_totalUnitsBuilt: i32, state;
        m_totalUnitsLost: i32, state;
        m_totalBuildingsDestroyed: BTreeMap<u8, i32>, state;
        m_totalBuildingsBuilt: i32, state;
        m_totalBuildingsLost: i32, state;
        m_totalTechBuildingsCaptured: i32, state;
        m_totalFactionBuildingsCaptured: i32, state;
        m_currentScore: i32, state;
        m_objectsBuilt: ObjectCountMap, state;
        /// By whose they were
        m_objectsDestroyed: BTreeMap<u8, ObjectCountMap>, state;
        m_objectsLost: ObjectCountMap, state;
        m_objectsCaptured: ObjectCountMap, state;
    }
}

fields! {
    /// An upgrade that a player has or is making.
    #[derive(Clone, Copy)]
    pub struct Upgrade, state {
        m_template: UpgradeTemplateRef, state;
        m_status: UpgradeStatusType, state;
    }
}
fields! {
    /// What some building makes cheaper for its player
    #[derive(Clone)]
    pub struct KindOfPercentProductionChange, state {
        m_kindOf: KindOfMaskType, state;
        m_percent: Real, state;
        /// How many such buildings there are
        m_ref: u32, state;
    }
}

fields! {
    /// All tunnels of a player: whoever goes into one sits in all of them.
    #[derive(Clone)]
    pub struct TunnelTracker, version 1 {
        /// I have to try to keep track of these because Caves need to iterate on them.
        m_tunnelIDs: Vec<ObjectID>, save;
        m_containList: Vec<ObjectID>, save(with xfer::counted::<i32, _>);
        /// How many tunnels have registered so we know when we should kill our contain list
        m_tunnelCount: u32, save;
        /// If we have team(s) guarding a tunnel network system, this is one of the current targets.
        m_curNemesisID: ObjectID, state;
        m_nemesisTimestamp: u32, state;
    }
}
/// The groups that a player gives a number, and the one that is selected
pub type Squad = Vec<ObjectID>;
fields! {
    /// Not in the C++: whom one of those has chosen who lead an army together, and his groups on the number keys.
    #[derive(Clone)]
    pub struct Hand, state {
        m_currentSelection: Squad, state;
        m_squads: [Squad; NUM_HOTKEY_SQUADS], state;
    }
}
pub const NUM_HOTKEY_SQUADS: usize = 10;

fields! {
    #[derive(Clone)]
    pub struct BattlePlanBonuses, state {
        m_armorScalar: Real, state;
        /// Represents having weapon bonuses for bombardment plan
        m_bombardment: i32, state;
        /// Represents having weapon bonuses for searchAndDestroy plan
        m_searchAndDestroy: i32, state;
        /// Represents having weapon bonuses for holdTheLine plan
        m_holdTheLine: i32, state;
        m_sightRangeScalar: Real, state;
        m_validKindOf: KindOfMaskType, state;
        m_invalidKindOf: KindOfMaskType, state;
    }
}

xfer::saved_fields!(BattlePlanBonuses { m_armorScalar m_bombardment m_searchAndDestroy m_holdTheLine m_sightRangeScalar m_validKindOf m_invalidKindOf });

fields! {
    /// A special power that all command centers of a player share
    #[derive(Clone, Copy)]
    pub struct SpecialPowerReadyTimerType, state {
        /// The ID of a SpecialPowerTemplate
        m_templateID: u32, state;
        m_readyFrame: u32, state;
    }
}
xfer::saved_fields!(SpecialPowerReadyTimerType { m_templateID m_readyFrame });

fields! {
    /// A closed fault: somebody sees what these kinds of a player's things see, also those that come to him later.
    #[derive(Clone, PartialEq)]
    pub struct Spy, state {
        m_whichUnits: KindOfMaskType, state;
        m_byWhom: u8, state;
    }
}

fields! {
    /// A "player" is an entity that has a set of teams and things. Whoever wants to know who is his ally asks `PlayerList`.
    #[derive(Clone)]
    pub struct Player, state {
        m_playerIndex: u8, state;
        /// The name in the map's file: "player0", "Skirmish..."
        m_playerName: AsciiString, state;
        m_playerNameKey: NameKeyType, state;
        /// Only to be shown: a program that plays along knows nobody's name.
        m_playerDisplayName: UnicodeString, derived;
        /// Of his side: what is cheaper and faster for it, and the sciences that it begins with. The neutral player has none.
        m_playerTemplate: PlayerTemplateRef, state;
        m_side: AsciiString, state;
        m_baseSide: AsciiString, state;
        m_playerType: PlayerType = PlayerType::PLAYER_COMPUTER, state;
        /// Who plays for him, if he is a computer player
        m_ai: Option<Idx<AIPlayer>>, state;
        /// What he wants to build, the next one first
        m_pBuildList: Vec<BuildListInfo>, state;
        /// It is played by an AISkirmishPlayer
        m_isSkirmishAI: bool, state;
        /// Its template says that one can play it: not the civilians, not who watches
        m_isPlayableSide: bool, state;
        m_mpStartIndex: i32, state;
        m_color: i32, state;
        m_nightColor: i32, state;

        m_money: Money, state;
        m_energy: Energy, state;
        m_scoreKeeper: ScoreKeeper, state;
        m_academyStats: AcademyStats, state;
        m_handicap: Handicap, state;
        m_kindOfPercentProductionChangeList: Vec<KindOfPercentProductionChange>, state;

        /// The newest first
        m_upgradeList: Vec<Upgrade>, state;
        m_upgradesInProgress: UpgradeMaskType, state;
        m_upgradesCompleted: UpgradeMaskType, state;

        m_radarCount: i32, state;
        m_disableProofRadarCount: i32, state;
        m_radarDisabled: bool, state;

        m_sciences: Vec<ScienceType>, state;
        m_sciencesDisabled: Vec<ScienceType>, state;
        m_sciencesHidden: Vec<ScienceType>, state;
        m_rankLevel: i32, state;
        m_skillPoints: i32, state;
        m_sciencePurchasePoints: i32, state;
        /// Skill points for the next rank
        m_levelUp: i32, state;
        m_levelDown: i32, state;
        m_skillPointsModifier: Real = 1.0, state;

        m_defaultTeam: Option<Idx<Team>>, state;
        /// The kinds of teams that he can have, in the order of the map's
        m_playerTeamPrototypes: Vec<Idx<TeamPrototype>>, state;
        m_canBuildUnits: bool = true, state;
        m_canBuildBase: bool = true, state;
        m_observer: bool, state;
        m_isPreorder: bool, state;
        m_isPlayerDead: bool, state;
        m_listInScoreScreen: bool = true, state;
        m_unitsShouldHunt: bool, state;
        m_logicalRetaliationModeEnabled: bool, state;
        m_cashBountyPercent: Real, state;
        m_attackedBy: Players, state;
        /// Only in the first game, where all that a player has is spied upon, and not some kinds of his units: by whom how often
        m_visionSpiedBy: PerPlayer, state;
        m_visionSpiedMask: Players, state;
        /// Only in Optimized. A saved game does not have it: after loading everybody who spies says so again.
        m_spies: Vec<Spy>, state;
        m_attackedFrame: u32, state;
        /// ResourceGatheringManager's: all that there are, whosever they are, in the order in which they have come
        m_supplyWarehouses: Vec<ObjectID>, state;
        m_supplyCenters: Vec<ObjectID>, state;
        m_tunnelSystem: TunnelTracker, state;
        m_specialPowerReadyTimerList: Vec<SpecialPowerReadyTimerType>, state;
        m_battlePlanBonuses: Option<BattlePlanBonuses>, state;
        m_bombardBattlePlans: i32, state;
        m_holdTheLineBattlePlans: i32, state;
        m_searchAndDestroyBattlePlans: i32, state;
        m_squads: [Squad; NUM_HOTKEY_SQUADS], state;
        m_currentSelection: Squad, state;
        /// Not in the C++: of those who lead this army together, all but the first. His is what stands above, and that of whose order is carried out.
        m_hands: Vec<Hand>, state;
        /// Not in the C++: the building that hasAnyBuildings has found last. Mostly it still stands.
        m_foundBuilding: ObjectID, state;
    }
}
class!(Player = classes::PLAYER, shared);
impl Player {
    /// The hand of this seat in the place of the first one's, and back with the second call
    pub fn swapHand(&mut self, seat: usize) {
        let Some(at) = seat.checked_sub(1) else { return };
        if self.m_hands.len() <= at {
            self.m_hands.resize_with(at + 1, Hand::default)
        }
        let hand = &mut self.m_hands[at];
        std::mem::swap(&mut self.m_currentSelection, &mut hand.m_currentSelection);
        std::mem::swap(&mut self.m_squads, &mut hand.m_squads)
    }
    pub fn getPlayerIndex(&self) -> u8 {
        self.m_playerIndex
    }
    pub fn isPlayerObserver(&self) -> bool {
        self.m_observer
    }
    pub fn isPlayerDead(&self) -> bool {
        self.m_isPlayerDead
    }
    /// Still alive, and somebody who plays
    pub fn isPlayerActive(&self) -> bool {
        !self.m_observer && !self.m_isPlayerDead
    }
    pub fn isSkirmishAIPlayer(&self) -> bool {
        self.m_isSkirmishAI
    }
    pub fn hasScience(&self, science: ScienceType) -> bool {
        self.m_sciences.contains(&science)
    }
    pub fn getNumBattlePlansActive(&self) -> i32 {
        self.m_bombardBattlePlans + self.m_holdTheLineBattlePlans + self.m_searchAndDestroyBattlePlans
    }
    /// Of a power that all command centers of a player share: when it is ready. None as long as none of them has had to do with it: then it is ready at once.
    pub fn getSpecialPowerReadyFrame(&self, power: &SpecialPowerTemplate) -> Option<u32> {
        self.m_specialPowerReadyTimerList.iter().find(|timer| timer.m_templateID == power.m_id).map(|timer| timer.m_readyFrame)
    }
    pub fn expressSpecialPowerReadyFrame(&mut self, power: &SpecialPowerTemplate, frame: u32) {
        match self.m_specialPowerReadyTimerList.iter_mut().find(|timer| timer.m_templateID == power.m_id) {
            Some(timer) => timer.m_readyFrame = frame,
            None => self.m_specialPowerReadyTimerList.push(SpecialPowerReadyTimerType { m_templateID: power.m_id, m_readyFrame: frame }),
        }
    }
    pub fn hasUpgradeComplete(&self, mask: UpgradeMaskType) -> bool {
        self.m_upgradesCompleted.testForAll(mask)
    }
    pub fn hasUpgradeInProduction(&self, mask: UpgradeMaskType) -> bool {
        self.m_upgradesInProgress.testForAll(mask)
    }
    pub fn hasRadar(&self) -> bool {
        // Nope, no matter how many you have, if I say no, you don't have it
        !(self.m_radarDisabled && self.m_disableProofRadarCount == 0) && self.m_radarCount > 0
    }
    /// What he thinks of a team: what a script has said of it, or else of its player
    pub fn getRelationship(w: &W, this: Idx<Player>, that: Option<Idx<Team>>) -> Relationship {
        let Some(team) = that else { return Relationship::NEUTRAL };
        let (list, me) = (w.the::<PlayerList>(), w[this].m_playerIndex);
        let said = list.m_teamRelations[me as usize].get(&w[team].m_id);
        said.copied().unwrap_or_else(|| list.getRelationship(me, w[team].m_player))
    }
    /// All teams that he has: one kind after the other, and of each kind the newest first.
    pub fn teams<'w>(w: &'w W, this: Idx<Player>) -> impl Iterator<Item = Idx<Team>> + 'w {
        let factory = w.the::<TeamFactory>();
        w[this].m_playerTeamPrototypes.iter().filter(|kind| !factory.isKnownEmpty(**kind)).flat_map(move |kind| w[*kind].m_teamInstances.iter().copied())
    }
    /// How many units he has, and how many buildings of those that count for a victory
    pub fn strength(w: &W, this: Idx<Player>) -> (u32, u32) {
        let (mut units, mut buildings) = (0, 0);
        let mut count = |template: ThingTemplateRef, many: u32| {
            let is = |kind: KindOfType| rules(w).TheThingFactory[template].isKindOf(kind);
            if is(KindOfType::KINDOF_STRUCTURE) {
                buildings += many * u32::from(is(KindOfType::KINDOF_MP_COUNT_FOR_VICTORY))
            } else {
                units += many * u32::from(is(KindOfType::KINDOF_VEHICLE) || is(KindOfType::KINDOF_INFANTRY))
            }
        };
        match belongingsNow(w, this) {
            Some(his) => his.kinds.iter().for_each(|kind| count(kind.template, kind.live as u32)),
            None => Player::objects(w, this).filter(|obj| !w[*obj].isEffectivelyDead()).for_each(|obj| count(w[obj].m_template, 1)),
        }
        (units, buildings)
    }
    /// Everything that he has, team by team.
    pub fn objects<'w>(w: &'w W, this: Idx<Player>) -> impl Iterator<Item = Obj> + 'w {
        Player::teams(w, this).flat_map(move |team| Team::members(w, team))
    }
}

/// ThePlayerList, and who thinks what of whom: sets, so that whoever asks for one among 64 does not go over all of them.
#[derive(Default)]
pub struct PlayerList {
    /// By number, the neutral one first
    pub m_players: Vec<Idx<Player>>,
    /// Whom each calls his ally, he himself among them, and whom his enemy. Who is in neither set he has nothing to do with.
    pub m_allies: Vec<Players>,
    pub m_enemies: Vec<Players>,
    /// Who was said to be neutral. It is the same as nothing said, but a saved game tells them apart.
    pub m_neutrals: Vec<Players>,
    /// m_teamRelations of each player, by the number of the team: what scripts have said
    pub m_teamRelations: Vec<BTreeMap<u32, Relationship>>,
    /// The first of all that `setTeamRelationship` and a team's own relations have: while there are none, nobody looks for them.
    pub m_hasTeamRelations: bool,
    /// Who keeps the truce of the pro rules in this frame: none of them is an enemy of another. Nobody when there is none.
    pub m_truce: Players,
}
/// Whether these two are one, or play a mission together: then what belongs to one carries and shelters the people of the other like his own.
pub fn areTogether(w: &W, one: Option<u8>, other: Option<u8>) -> bool {
    let party = |it: Option<u8>| it.and_then(|player| ScriptEngine_getParty(w, player));
    one == other || party(one).is_some_and(|it| party(other) == Some(it))
}
/// Those who play a mission together with him, he among them, or nobody
pub fn partyOf(w: &W, player: Idx<Player>) -> Vec<Idx<Player>> {
    let Some(party) = ScriptEngine_getParty(w, w[player].m_playerIndex) else { return Vec::new() };
    w.the::<PlayerList>().m_players.iter().copied().filter(|it| ScriptEngine_getParty(w, w[*it].m_playerIndex) == Some(party)).collect()
}
/// All who play a mission together have one net of tunnels: this one's.
pub fn keeperOfTunnels(w: &W, player: Idx<Player>) -> Idx<Player> {
    ScriptEngine_getParty(w, w[player].m_playerIndex).map_or(player, |(first, _)| w.the::<PlayerList>().getNthPlayer(first))
}
/// Each of them lets people out of it, whosever it is.
pub fn opensTunnel(w: &W, player: u8, obj: Obj) -> bool {
    w[obj].m_contain.is_some_and(|it| ContainModuleInterface::isTunnelContain(w, it)) && areTogether(w, Some(player), Object::getPlayerIndex(w, obj))
}
impl PlayerList {
    pub fn getPlayerCount(&self) -> usize {
        self.m_players.len()
    }
    pub fn getNthPlayer(&self, player: u8) -> Idx<Player> {
        self.m_players[player as usize]
    }
    pub fn getRelationship(&self, this: u8, that: u8) -> Relationship {
        if self.m_enemies[this as usize].has(that) {
            self.orTruce(Relationship::ENEMIES, this, that)
        } else if self.m_allies[this as usize].has(that) {
            Relationship::ALLIES
        } else {
            Relationship::NEUTRAL
        }
    }
    pub fn everybody(&self) -> Players {
        Players(u128::MAX.checked_shr((MOST_PLAYERS - self.m_players.len()) as u32).unwrap_or(0))
    }
    /// Those whom `getRelationship` calls its allies, itself among them
    pub fn alliesOf(&self, this: u8) -> Players {
        Players(self.m_allies[this as usize].0 & !self.m_enemies[this as usize].0)
    }
    /// During a truce enemies are neutral to each other, so nobody aims at another by himself. Who belongs to the map may be fought.
    pub fn orTruce(&self, r: Relationship, this: u8, that: u8) -> Relationship {
        if r == Relationship::ENEMIES && this != that && self.m_truce.has(this) && self.m_truce.has(that) { Relationship::NEUTRAL } else { r }
    }
    /// For voices that warn: an enemy is one during a truce too.
    pub fn isFoe(&self, this: u8, that: u8) -> bool {
        self.m_enemies[this as usize].has(that)
    }
    /// A bit for each player who has things that one of this player's holds for an enemy's: for searches. Where scripts have said of a team what others think of it, that is anybody.
    pub fn enemiesOf(&self, this: u8) -> u128 {
        if self.m_hasTeamRelations { crate::ANYBODY } else { self.m_enemies[this as usize].0 }
    }
    pub fn setPlayerRelationship(&mut self, this: u8, that: u8, r: Relationship) {
        self.m_allies[this as usize].set(that, r == Relationship::ALLIES);
        self.m_enemies[this as usize].set(that, r == Relationship::ENEMIES);
        self.m_neutrals[this as usize].set(that, r == Relationship::NEUTRAL)
    }
}
impl world::One for PlayerList {
    const NUMBER: usize = ones::PLAYERS;
}
impl State for PlayerList {
    fn put(&self, to: &mut Vec<u8>) {
        self.m_players.put(to);
        self.m_allies.put(to);
        self.m_enemies.put(to);
        self.m_neutrals.put(to);
        self.m_teamRelations.put(to);
        self.m_hasTeamRelations.put(to);
        self.m_truce.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.m_players.take(from)?;
        self.m_allies.take(from)?;
        self.m_enemies.take(from)?;
        self.m_neutrals.take(from)?;
        self.m_teamRelations.take(from)?;
        self.m_hasTeamRelations.take(from)?;
        self.m_truce.take(from)
    }
}

impl Object {
    /// Object::clearStatus of a building that is finished. Mines beneath it go: an enemy's explode, the others are only taken away.
    pub fn endConstruction(w: &mut Now, this: Obj) {
        let it = &mut w[this];
        let was = it.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION);
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION, false);
        it.setStatus(ObjectStatusTypes::OBJECT_STATUS_RECONSTRUCTING, false);
        if !was {
            return;
        }
        forgetCounts(w, Object::getPlayerIndex(w, this));
        let it = &w[this];
        for them in PartitionManager_iteratePotentialCollisions(w, it.getPosition(), &it.m_geometryInfo, it.getOrientation(), false) {
            if !Object::isKindOf(w, them, KindOfType::KINDOF_MINE) {
                continue;
            }
            if Object::getRelationship(w, this, them) == Relationship::ENEMIES { Object_kill(w, them) } else { TheGameLogic_destroyObject(w, them) }
        }
        // By the rules Original it comes into its cells anew, and before whoever has come there since it was begun.
        if w.isExact() {
            PartitionManager_makeDirty(w, this)
        }
    }
    #[inline]
    pub fn getRelationship(w: &W, this: Obj, that: Obj) -> Relationship {
        let (Some(mine), Some(his)) = (w[this].m_team, w[that].m_team) else { return Relationship::NEUTRAL };
        if w[this].isUndetectedDefector() {
            Relationship::NEUTRAL // so my AI does not give away my position by auto acquire
        } else if w[that].isUndetectedDefector() {
            Relationship::ALLIES // so I treat undetecteddefectors like they were my very own
        } else {
            Team::getRelationship(w, mine, his)
        }
    }
    /// The number of whoever it belongs to
    #[inline]
    pub fn getPlayerIndex(w: &W, this: Obj) -> Option<u8> {
        w[this].m_team.map(|team| w[team].m_player)
    }
    pub fn isNeutralControlled(w: &W, this: Obj) -> bool {
        Self::getPlayerIndex(w, this) == Some(NEUTRAL_PLAYER)
    }
    pub fn getControllingPlayer(w: &W, this: Obj) -> Option<Idx<Player>> {
        w[this].m_team.map(|team| Team::getControllingPlayer(w, team))
    }
}

/// Do his units go by what his side sees, and tell him nothing else (docs/seen-only.md, Orders)? So it is for all people, and for a computer of the level Brutal. The other computers, and the sides that the scripts of a mission lead, know by their
/// scripts what nobody sees. Since the repairs of number 9 in every game; before, and by the rules Original, only for people where one machine plays for all (`Rules::known`).
pub fn goesByWhatItSees(w: &W, player: Idx<Player>) -> bool {
    let (isNew, isOn) = (w.repairs() >= 9, rules(w).known);
    if !isNew && !isOn {
        return false;
    }
    let him = &w[player];
    match him.m_playerType {
        PlayerType::PLAYER_HUMAN => true,
        _ => isNew && him.m_ai.is_some_and(|ai| w[ai].m_difficulty == GameDifficulty::DIFFICULTY_BRUTAL),
    }
}
/// The player cannot see him, so he cannot order anything done to him.
pub fn isObjectShroudedForAction(w: &W, source: Obj, target: Obj, commandSource: CommandSourceType) -> bool {
    let Some(player) = Object::getControllingPlayer(w, source).map(|player| &w[player]) else { return false };
    player.m_playerType == PlayerType::PLAYER_HUMAN
        && commandSource != CommandSourceType::CMD_FROM_SCRIPT
        && Object_getShroudedStatus(w, target, player.m_playerIndex).0 >= ObjectShroudStatus::OBJECTSHROUD_FOGGED.0
}

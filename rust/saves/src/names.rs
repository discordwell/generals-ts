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

//! What a pointer is called in a file, and whom a name in it means.

use enums::ObjectID;
use object::{Obj, Team};
use rules::*;
use std::collections::BTreeMap;
use std::sync::Arc;
use text::{AsciiString, NameKeyType};
use world::Idx;
use xfer::{Error, Pointed, Result, Saved, Snapshot, State, Xfer, XferMode};

/// Names whose stores no crate has yet. A pointer to one of them is its place here, so that it comes out as it went in. It goes with the game.
#[derive(Clone, Default)]
pub struct Unknown(Vec<AsciiString>);
/// Such a pointer has this bit: it is no place in any store.
const UNKNOWN: u32 = 1 << 30;
impl State for Unknown {
    fn put(&self, to: &mut Vec<u8>) {
        self.0.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> Result<()> {
        self.0.take(from)
    }
}

/// Everybody who can be pointed at, by reference and by the number that a file has.
#[derive(Clone)]
pub struct Names {
    pub rules: Arc<Rules>,
    objects: (BTreeMap<u32, u32>, BTreeMap<u32, u32>),
    teams: (BTreeMap<u32, u32>, BTreeMap<u32, u32>),
    /// The areas of the map, whose places are those in TerrainLogic::m_triggers
    pub areas: Vec<AsciiString>,
    /// Its waypoints: a pointer to one is its number.
    pub waypoints: Vec<(i32, AsciiString)>,
    pub unknown: Unknown,
    pub isLargeBattle: bool,
    /// By the rules Original: `Xfer::mendsTheGame`
    pub isExact: bool,
    /// For how many players the file has room, if the original's 16 do not do
    pub players: usize,
    /// Class and field that come next, for whoever asks why it failed
    at: (&'static str, &'static str),
    /// m_attackPriorityInfo of the script engine: an AI points to one of them.
    pub attackInfos: Vec<AsciiString>,
}
impl Names {
    pub fn new(rules: Arc<Rules>) -> Self {
        Names {
            rules,
            objects: Default::default(),
            teams: Default::default(),
            areas: Vec::new(),
            waypoints: Vec::new(),
            unknown: Unknown::default(),
            isLargeBattle: false,
            isExact: false,
            players: 0,
            at: ("", ""),
            attackInfos: Vec::new(),
        }
    }
    pub fn addObject(&mut self, object: Obj, id: ObjectID) {
        self.objects.0.insert(object.bits(), id.0 as u32);
        self.objects.1.insert(id.0 as u32, object.bits());
    }
    pub fn addTeam(&mut self, team: Idx<Team>, id: u32) {
        self.teams.0.insert(team.bits(), id);
        self.teams.1.insert(id, team.bits());
    }
    pub fn hasTeam(&self, id: u32) -> bool {
        self.teams.1.contains_key(&id)
    }

    fn key(&self, name: &[u8]) -> Option<NameKeyType> {
        self.rules.TheNameKeyGenerator.findKey(name)
    }
    fn nameOf(&self, to: Pointed, at: u32) -> Result<AsciiString> {
        if at & UNKNOWN != 0 {
            return self.unknown.0.get((at & !UNKNOWN) as usize).cloned().ok_or(Error("XFER_POINTER"));
        }
        let (rules, i) = (&self.rules, at as usize);
        Ok(match to {
            Pointed::ThingTemplate => rules.TheThingFactory[Ref::new(i)].m_nameString.clone(),
            Pointed::WeaponTemplate => rules.TheWeaponStore[Ref::new(i)].m_name.clone(),
            Pointed::LocomotorTemplate => rules.TheLocomotorStore[Ref::new(i)].m_name.clone(),
            Pointed::UpgradeTemplate => rules.TheUpgradeCenter[Ref::new(i)].m_name.clone(),
            Pointed::ParticleSystemTemplate => rules.TheParticleSystemManager[Ref::new(i)].m_name.clone(),
            Pointed::CommandButton => rules.TheControlBar.m_commandButtons[Ref::new(i)].m_name.clone(),
            Pointed::PolygonTrigger => self.areas.get(i).cloned().ok_or(Error("XFER_POINTER"))?,
            Pointed::AttackPriorityInfo => self.attackInfos.get(i).cloned().unwrap_or_default(),
            Pointed::Waypoint => self.waypoints.iter().find(|(id, _)| *id == at as i32).map(|(_, name)| name.clone()).unwrap_or_default(),
            _ => return Err(Error("XFER_POINTER")),
        })
    }
    fn find(&mut self, to: Pointed, name: AsciiString) -> Result<u32> {
        let key = self.key(&name);
        fn at<T>(store: &Overridables<T>, key: Option<NameKeyType>) -> Option<usize> {
            key.map(|key| store.find(key)).filter(|at| at.is_some()).map(|at| at.index())
        }
        let found = match to {
            Pointed::ThingTemplate => at(&self.rules.TheThingFactory, key),
            Pointed::WeaponTemplate => at(&self.rules.TheWeaponStore, key),
            Pointed::LocomotorTemplate => at(&self.rules.TheLocomotorStore, key),
            Pointed::UpgradeTemplate => at(&self.rules.TheUpgradeCenter, key),
            Pointed::ParticleSystemTemplate => at(&self.rules.TheParticleSystemManager, key),
            Pointed::CommandButton => at(&self.rules.TheControlBar.m_commandButtons, key),
            Pointed::PolygonTrigger if self.areas.contains(&name) => self.areas.iter().position(|it| *it == name),
            // The default one for a name that there is not
            Pointed::AttackPriorityInfo if !self.attackInfos.is_empty() => Some(self.attackInfos.iter().position(|it| *it == name).unwrap_or(0)),
            Pointed::Waypoint if self.waypoints.iter().any(|(_, it)| *it == name) => {
                self.waypoints.iter().find(|(_, it)| *it == name).map(|(id, _)| *id as usize)
            }
            _ => {
                let known = self.unknown.0.iter().position(|it| *it == name);
                let place = known.unwrap_or_else(|| {
                    self.unknown.0.push(name);
                    self.unknown.0.len() - 1
                });
                return Ok(place as u32 | UNKNOWN);
            }
        };
        found.map(|at| at as u32).ok_or(Error("XFER_UNKNOWN_STRING"))
    }
}

/// Hands everything on to another Xfer, and turns pointers into what a file has for them.
pub struct Linked<'a> {
    pub xfer: &'a mut dyn Xfer,
    pub names: &'a mut Names,
}
impl Linked<'_> {
    fn pointer(&mut self, to: Pointed, at: &mut Option<u32>) -> Result<()> {
        let isLoading = self.getXferMode() == XferMode::XFER_LOAD;
        // What a place of a new list has before it is read is nobody.
        *at = at.filter(|_| !isLoading);
        if let Pointed::Object | Pointed::Team = to {
            let table = if to == Pointed::Object { &self.names.objects } else { &self.names.teams };
            // INVALID_ID and TEAM_ID_INVALID are 0.
            let mut id = at.map_or(Ok(0), |at| table.0.get(&at).copied().ok_or(Error("XFER_POINTER")))?;
            id.xfer(&mut *self.xfer)?;
            if isLoading {
                *at = if id == 0 { None } else { Some(*table.1.get(&id).ok_or(Error("XFER_POINTER"))?) }
            }
            return Ok(());
        }
        let mut name = at.map_or(Ok(AsciiString::default()), |at| self.names.nameOf(to, at))?;
        self.xfer.xferAsciiString(&mut name)?;
        if isLoading {
            // Object::xfer asks for the area also when it has no name, as most water has none, and gets the first of those.
            let isNameless = name.is_empty() && !(to == Pointed::PolygonTrigger && self.names.at.0 == "TTriggerInfo" && self.names.areas.contains(&name));
            *at = if isNameless { None } else { Some(self.names.find(to, name)?) }
        }
        Ok(())
    }
}
impl Xfer for Linked<'_> {
    fn getXferMode(&self) -> XferMode {
        self.xfer.getXferMode()
    }
    fn xferImplementation(&mut self, data: &mut [u8]) -> Result<()> {
        self.xfer.xferImplementation(data)
    }
    fn beginBlock(&mut self) -> Result<i32> {
        self.xfer.beginBlock()
    }
    fn endBlock(&mut self) -> Result<()> {
        self.xfer.endBlock()
    }
    fn skip(&mut self, dataSize: i32) -> Result<()> {
        self.xfer.skip(dataSize)
    }
    fn xferSnapshot(&mut self, snapshot: &mut dyn Snapshot) -> Result<()> {
        snapshot.xfer(self)
    }
    fn xferAsciiString(&mut self, text: &mut AsciiString) -> Result<()> {
        self.xfer.xferAsciiString(text)
    }
    fn xferUnicodeString(&mut self, text: &mut text::UnicodeString) -> Result<()> {
        self.xfer.xferUnicodeString(text)
    }
    fn xferDrawableID(&mut self, id: &mut i32) -> Result<()> {
        self.xfer.xferDrawableID(id)
    }
    fn xferMatrix3D(&mut self, mtx: &mut math::matrix3d::Matrix3D) -> Result<()> {
        self.xfer.xferMatrix3D(mtx)
    }
    fn at(&mut self, class: &'static str, field: &'static str) {
        self.names.at = (class, field);
        self.xfer.at(class, field)
    }
    fn isLargeBattle(&self) -> bool {
        self.names.isLargeBattle
    }
    fn mendsTheGame(&self) -> bool {
        self.names.isExact
    }
    fn onlyLooks(&self) -> bool {
        self.xfer.onlyLooks()
    }
    fn bytesLeft(&self) -> usize {
        self.xfer.bytesLeft()
    }
    fn getPlayerCount(&self) -> usize {
        self.names.players.max(self.xfer.getPlayerCount())
    }
    fn xferPointer(&mut self, to: Pointed, at: &mut Option<u32>) -> Result<()> {
        let from = self.names.at;
        self.pointer(to, at).inspect_err(|_| eprintln!("{to:?} of {}.{} is nobody, or not known", from.0, from.1))
    }
    fn xferUpgradeMask(&mut self, bits: &mut u128) -> Result<()> {
        xfer::xferVersion(&mut *self.xfer, 1)?;
        // TheUpgradeCenter's list has the last one first.
        let all: Vec<(u128, &AsciiString)> = self.names.rules.TheUpgradeCenter.iter().map(|(_, it)| (it.m_upgradeMask.0, &it.m_name)).collect();
        let has = |bits: u128, mask: u128| mask != 0 && bits & mask == mask;
        let mut count = all.iter().filter(|(mask, _)| has(*bits, *mask)).count() as u16;
        count.xfer(&mut *self.xfer)?;
        if self.xfer.getXferMode() == XferMode::XFER_LOAD {
            *bits = 0;
            for _ in 0..count {
                let mut name = AsciiString::default();
                self.xfer.xferAsciiString(&mut name)?;
                let (mask, _) = all.iter().find(|(_, it)| **it == name).ok_or(Error("XFER_UNKNOWN_STRING"))?;
                *bits |= mask
            }
            return Ok(());
        }
        for (_, name) in all.iter().rev().filter(|(mask, _)| has(*bits, *mask)) {
            self.xfer.xferAsciiString(&mut (*name).clone())?
        }
        Ok(())
    }
}

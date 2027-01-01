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

//! Translated to Rust and changed: of GameLogic.h and CaveSystem.h who is there, and what the room and the scripts have said of this one game. What happens in a frame stands in the crate `logic`.

use crate::*;
use enums::{BuildableStatus, KindOfType};
use math::basetype::Coord3D;
use math::four::F32x4;
use std::collections::BTreeMap;
use text::AsciiString;
use world::{Now, W, World};
use xfer::State;

pub struct GameLogic {
    /// All of them by their numbers
    pub objects: Vec<Obj>,
    pub m_isScoringEnabled: bool,
    pub m_rankLevelLimit: i32,
    pub m_rankPointsToAddAtGameStart: i32,
    /// How many of each superweapon one may have, and 0 for as many as he likes
    pub m_superweaponRestriction: u16,
    /// What scripts have said of who may be built, by the names of their templates
    pub m_thingTemplateBuildableOverrides: BTreeMap<AsciiString, BuildableStatus>,
    /// Another button for one of a command set, or none: by the name of the set and the number of the button
    pub m_controlBarOverrides: BTreeMap<AsciiString, AsciiString>,
    /// How many frames a wreck stays at most. -1: as long as its own rule says
    pub m_scriptHulkMaxLifetimeOverride: i32,
    // For the picture
    pub m_showBehindBuildingMarkers: bool,
    pub m_drawIconUI: bool,
    pub m_showDynamicLOD: bool,
    /// When somebody has gone into an area of the map or out of one last
    pub m_frameObjectsChangedTriggerAreas: u32,
    /// It is counted anew at the beginning of each step.
    pub m_scriptTurns: Option<ScriptTurns>,
    /// TheCaveSystem: caves with the same number are one.
    pub m_tunnelTrackerVector: Vec<TunnelTracker>,
    /// TheGameState->isInLoadGame()
    pub isInLoadGame: bool,
    /// By player, if somebody has counted it since it changed: scripts, computer players and each factory ask again and again. It can be worked out again at any time.
    pub m_counted: Vec<Option<Kinds>>,
    m_seers: Seers,
    /// Who is disabled in some way, perhaps with some who are no more, or are it twice. None when nobody knows
    pub m_disabled: Option<Vec<Obj>>,
}
/// All that think, where they are and how far they see, as it was when somebody asked for the first time in this frame: square by square of the map, side by side
#[derive(Default)]
struct Seers {
    frame: Option<u32>,
    /// Where those of each square begin, and behind the last one those who see farther than a square
    squares: Vec<u32>,
    /// x, y, z and how far
    at: [Vec<Real>; 4],
    who: Vec<Seer>,
    /// As they were found, with their squares
    found: Vec<(u32, [Real; 4], Seer)>,
}
type Seer = (Obj, u8);
impl Seers {
    /// Hardly anybody sees farther, so it is enough to look at a square and those around it.
    const SQUARE: Real = 600.0;
    /// So many squares along each side; what lies beyond belongs to the last ones.
    const SIDE: usize = 32;
    const FAR: usize = Self::SIDE * Self::SIDE;
    /// Since somebody asked for the first time all may have moved, but not farther than this. Who sees it from where he is now says `sees`.
    const MOVES: Real = 30.0;

    fn square(x: Real) -> usize {
        ((x / Self::SQUARE) as usize).min(Self::SIDE - 1)
    }
    fn note(&mut self, w: &W) {
        self.found.clear();
        self.squares.clear();
        self.squares.resize(Self::FAR + 2, 0);
        for it in w.the::<GameLogic>().objects.iter().copied() {
            let row = &w[it];
            if row.m_ai.is_none() {
                continue;
            }
            let Some(player) = Object::getPlayerIndex(w, it) else { continue };
            let (pos, far) = (row.getPosition(), row.m_visionRange + Self::MOVES);
            let square = if far < Self::SQUARE { Self::square(pos.x) * Self::SIDE + Self::square(pos.y) } else { Self::FAR };
            self.squares[square + 1] += 1;
            self.found.push((square as u32, [pos.x, pos.y, pos.z, far], (it, player)))
        }
        for i in 1..self.squares.len() {
            self.squares[i] += self.squares[i - 1]
        }
        // Three more, for the last four
        self.at.iter_mut().for_each(|all| all.resize(self.found.len() + 3, 0.0));
        self.who.resize(self.found.len(), (Obj::default(), 0));
        // From the last one on, so that in the end each number is the one of the first
        for (square, at, who) in self.found.iter().rev() {
            let place = &mut self.squares[*square as usize + 1];
            *place -= 1;
            let place = *place as usize;
            self.at.iter_mut().zip(at).for_each(|(all, it)| all[place] = *it);
            self.who[place] = *who
        }
        self.squares.remove(0);
        self.squares.push(self.found.len() as u32)
    }
    /// Whose circle this place lies in, and perhaps a few more
    fn near(&self, to: &Coord3D) -> Vec<Seer> {
        let (x, y) = (Self::square(to.x), Self::square(to.y));
        let mut all = Vec::new();
        for x in x.saturating_sub(1)..(x + 2).min(Self::SIDE) {
            self.nearOf(x * Self::SIDE + y.saturating_sub(1)..x * Self::SIDE + (y + 2).min(Self::SIDE), to, &mut all)
        }
        self.nearOf(Self::FAR..Self::FAR + 1, to, &mut all);
        all
    }
    fn nearOf(&self, squares: std::ops::Range<usize>, to: &Coord3D, all: &mut Vec<Seer>) {
        let (first, end) = (self.squares[squares.start] as usize, self.squares[squares.end] as usize);
        let [toX, toY, toZ] = [to.x, to.y, to.z].map(F32x4::splat);
        for at in (first..end).step_by(4) {
            let [x, y, z, far] = self.at.each_ref().map(|all| F32x4::from_array(all[at..][..4].try_into().unwrap_or_default()));
            let (dx, dy, dz) = (x - toX, y - toY, z - toZ);
            let mut near = (dx * dx + dy * dy + dz * dz).le(far * far).bits() & (0xf >> (at + 4).saturating_sub(end));
            while near != 0 {
                all.push(self.who[at + near.trailing_zeros() as usize]);
                near &= near - 1
            }
        }
    }
}
/// Does he see so far?
pub fn sees(w: &W, it: Obj, to: &Coord3D) -> bool {
    let from = w[it].getPosition();
    let way = Coord3D { x: from.x - to.x, y: from.y - to.y, z: from.z - to.z };
    w[it].m_ai.is_some() && way.length() <= w[it].m_visionRange
}
/// Who of these players sees this place, also out of a house or a transport, by the numbers of their things. It is asked many times in a frame.
pub fn whoSees(w: &mut Now, players: Players, to: &Coord3D) -> Vec<Obj> {
    let now = w.getFrame();
    if w.the::<GameLogic>().m_seers.frame != Some(now) {
        let mut seers = std::mem::take(&mut w.the_mut::<GameLogic>().m_seers);
        seers.frame = Some(now);
        seers.note(w);
        w.the_mut::<GameLogic>().m_seers = seers
    }
    let near = w.the::<GameLogic>().m_seers.near(to);
    near.into_iter().filter(|(it, player)| players.has(*player) && w.isThere(*it) && sees(w, *it, to)).map(|it| it.0).collect()
}
/// How many of each kind a player has, without those that are still being built, and without what flies to hit: that comes and goes all the time, and nobody counts it.
pub type Kinds = Vec<(ThingTemplateRef, i32)>;
/// Something of his has come or gone, changed sides or been finished.
pub fn forgetCounts(w: &mut Now, player: Option<u8>) {
    if let Some(kinds) = player.and_then(|player| w.the_mut::<GameLogic>().m_counted.get_mut(player as usize)) {
        *kinds = None
    }
}
impl Default for GameLogic {
    fn default() -> Self {
        GameLogic {
            objects: Vec::new(),
            m_isScoringEnabled: true,
            m_rankLevelLimit: 1000,
            m_rankPointsToAddAtGameStart: 0,
            m_superweaponRestriction: 0,
            m_thingTemplateBuildableOverrides: BTreeMap::new(),
            m_controlBarOverrides: BTreeMap::new(),
            m_scriptHulkMaxLifetimeOverride: -1,
            m_showBehindBuildingMarkers: true,
            m_drawIconUI: true,
            m_showDynamicLOD: true,
            m_frameObjectsChangedTriggerAreas: 0,
            m_scriptTurns: None,
            m_tunnelTrackerVector: Vec::new(),
            isInLoadGame: false,
            m_counted: Vec::new(),
            m_seers: Seers::default(),
            m_disabled: None,
        }
    }
}
impl world::One for GameLogic {
    const NUMBER: usize = ones::GAME_LOGIC;
}
impl State for GameLogic {
    fn put(&self, to: &mut Vec<u8>) {
        self.objects.put(to);
        self.m_isScoringEnabled.put(to);
        self.m_rankLevelLimit.put(to);
        self.m_rankPointsToAddAtGameStart.put(to);
        self.m_superweaponRestriction.put(to);
        self.m_thingTemplateBuildableOverrides.put(to);
        self.m_controlBarOverrides.put(to);
        self.m_scriptHulkMaxLifetimeOverride.put(to);
        self.m_showBehindBuildingMarkers.put(to);
        self.m_drawIconUI.put(to);
        self.m_showDynamicLOD.put(to);
        self.m_frameObjectsChangedTriggerAreas.put(to);
        self.m_tunnelTrackerVector.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.m_seers = Seers::default();
        self.m_disabled = None;
        self.m_counted.clear();
        self.objects.take(from)?;
        self.m_isScoringEnabled.take(from)?;
        self.m_rankLevelLimit.take(from)?;
        self.m_rankPointsToAddAtGameStart.take(from)?;
        self.m_superweaponRestriction.take(from)?;
        self.m_thingTemplateBuildableOverrides.take(from)?;
        self.m_controlBarOverrides.take(from)?;
        self.m_scriptHulkMaxLifetimeOverride.take(from)?;
        self.m_showBehindBuildingMarkers.take(from)?;
        self.m_drawIconUI.take(from)?;
        self.m_showDynamicLOD.take(from)?;
        self.m_frameObjectsChangedTriggerAreas.take(from)?;
        self.m_tunnelTrackerVector.take(from)
    }
    fn retime(&mut self, _: xfer::Unit, to: xfer::Retime) {
        // The same number of a frame comes once more.
        self.m_seers = Seers::default();
        self.m_scriptHulkMaxLifetimeOverride.retime(xfer::Unit::Left, to);
        self.m_frameObjectsChangedTriggerAreas.retime(xfer::Unit::At, to);
        self.m_tunnelTrackerVector.retime(xfer::Unit::Nothing, to)
    }
}

/// All who are disabled in some way, by their numbers
pub fn whoIsDisabled(w: &mut World) -> Vec<Obj> {
    let is = |it: &Obj| w.isThere(*it) && w[*it].m_disabledMask.any();
    let logic = w.the::<GameLogic>();
    let mut all: Vec<Obj> = logic.m_disabled.as_ref().unwrap_or(&logic.objects).iter().copied().filter(is).collect();
    all.sort_unstable_by_key(|it| w.number(*it));
    all.dedup();
    w.the_mut::<GameLogic>().m_disabled = Some(all.clone());
    all
}
/// Somebody has just been disabled.
pub fn noteDisabled(w: &mut Now, it: Obj) {
    if let Some(all) = &mut w.the_mut::<GameLogic>().m_disabled {
        all.push(it)
    }
}

impl GameLogic {
    pub fn getHulkMaxLifetimeOverride(&self) -> Option<u32> {
        u32::try_from(self.m_scriptHulkMaxLifetimeOverride).ok()
    }
    /// ThingTemplate::getBuildable
    pub fn getBuildable(&self, template: &ThingTemplate) -> BuildableStatus {
        self.m_thingTemplateBuildableOverrides.get(&template.m_nameString).copied().unwrap_or(template.m_buildable)
    }
    /// ThingTemplate::getMaxSimultaneousOfType: 0 for as many as one likes
    pub fn getMaxSimultaneousOfType(&self, template: &ThingTemplate) -> u32 {
        if template.m_maxSimultaneousDeterminedBySuperweaponRestriction {
            self.m_superweaponRestriction as u32
        } else {
            template.m_maxSimultaneousOfType as u32
        }
    }
}
/// TheGameLogic->getFirstObject() and so on: all things, the newest first
pub fn allObjects<'w>(w: &'w W) -> impl Iterator<Item = Obj> + 'w {
    w.the::<GameLogic>().objects.iter().rev().copied()
}
/// Somebody comes or goes: scripts that count things count them anew. We ignore projectiles cause they are frequently created & destroyed, and are not of general interest.  Normal unit count tests consider tanks or infantry or
/// planes, etc. jba.
pub fn tellScripts(w: &mut Now, it: Obj) {
    if !Object::isKindOf(w, it, KindOfType::KINDOF_PROJECTILE) && !Object::isKindOf(w, it, KindOfType::KINDOF_INERT) {
        let now = w.getFrame();
        w.the_mut::<GameLogic>().m_frameObjectsChangedTriggerAreas = now;
        ScriptEngine_notifyOfObjectCreationOrDestruction(w);
        forgetCounts(w, Object::getPlayerIndex(w, it))
    }
}

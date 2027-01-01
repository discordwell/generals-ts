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
use world::{Now, W};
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
    /// TheCaveSystem: caves with the same number are one.
    pub m_tunnelTrackerVector: Vec<TunnelTracker>,
    /// TheGameState->isInLoadGame()
    pub isInLoadGame: bool,
    /// By player, if somebody has counted it since it changed: scripts, computer players and each factory ask again and again. It can be worked out again at any time.
    pub m_counted: Vec<Option<Kinds>>,
    m_seers: Seers,
}
/// All that think, where they are and how far they see, side by side: as it was when somebody asked for the first time in this frame
#[derive(Default)]
struct Seers {
    frame: Option<u32>,
    /// x, y, z and how far
    at: [Vec<Real>; 4],
    who: Vec<(Obj, u8)>,
}
/// Does he see so far?
pub fn sees(w: &W, it: Obj, to: &Coord3D) -> bool {
    let from = w[it].getPosition();
    let way = Coord3D { x: from.x - to.x, y: from.y - to.y, z: from.z - to.z };
    w[it].m_ai.is_some() && way.length() <= w[it].m_visionRange
}
/// Who of these players sees this place, also out of a house or a transport, by the numbers of their things. It is asked many times in a frame.
pub fn whoSees(w: &mut Now, players: Players, to: &Coord3D) -> Vec<Obj> {
    /// Since somebody asked for the first time all may have moved, but not farther than this. Who sees it from where he is now says `sees`.
    const MOVES: Real = 30.0;
    let now = w.getFrame();
    if w.the::<GameLogic>().m_seers.frame != Some(now) {
        let mut seers = std::mem::take(&mut w.the_mut::<GameLogic>().m_seers);
        seers.frame = Some(now);
        seers.at.iter_mut().for_each(Vec::clear);
        seers.who.clear();
        for it in w.the::<GameLogic>().objects.iter().copied().filter(|it| w[*it].m_ai.is_some()) {
            if let Some(player) = Object::getPlayerIndex(w, it) {
                let pos = w[it].getPosition();
                let far = if w[it].m_visionRange > 0.0 { w[it].m_visionRange + MOVES } else { 0.0 };
                seers.at.iter_mut().zip([pos.x, pos.y, pos.z, far]).for_each(|(all, x)| all.push(x));
                seers.who.push((it, player))
            }
        }
        // The last four may have places where nobody is.
        let room = seers.who.len().next_multiple_of(4);
        seers.at.iter_mut().for_each(|all| all.resize(room, 0.0));
        w.the_mut::<GameLogic>().m_seers = seers
    }
    let Seers { at, who, .. } = &w.the::<GameLogic>().m_seers;
    let [x, y, z, far] = at.each_ref().map(|all| all.as_chunks::<4>().0);
    let [toX, toY, toZ] = [to.x, to.y, to.z].map(F32x4::splat);
    let mut all = Vec::new();
    for (i, (((x, y), z), far)) in x.iter().zip(y).zip(z).zip(far).enumerate() {
        let [dx, dy, dz, far] = [F32x4::from_array(*x) - toX, F32x4::from_array(*y) - toY, F32x4::from_array(*z) - toZ, F32x4::from_array(*far)];
        let mut near = (dx * dx + dy * dy + dz * dz).le(far * far).bits();
        while near != 0 {
            all.extend(who.get(4 * i + near.trailing_zeros() as usize));
            near &= near - 1
        }
    }
    all.into_iter().filter(|(it, player)| players.has(*player) && w.isThere(*it) && sees(w, *it, to)).map(|it| it.0).collect()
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
            m_tunnelTrackerVector: Vec::new(),
            isInLoadGame: false,
            m_counted: Vec::new(),
            m_seers: Seers::default(),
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

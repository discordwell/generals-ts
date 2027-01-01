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
        ScriptEngine_notifyOfObjectCreationOrDestruction(w)
    }
}

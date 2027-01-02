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
use enums::{BuildableStatus, KindOfType, MAX_COMMANDS_PER_SET};
use math::basetype::Coord3D;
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
    /// Places where somebody has just been found out, each with the players who shall hear of it: until the orders of this batch are given (`StealthUpdate::markAsDetected`)
    pub m_foundOut: Vec<(Players, Coord3D)>,
    /// Who is disabled in some way, perhaps with some who are no more, or are it twice. None when nobody knows
    pub m_disabled: Option<Vec<Obj>>,
}
/// Does he see so far?
pub fn sees(w: &W, it: Obj, to: &Coord3D) -> bool {
    let from = w[it].getPosition();
    let way = Coord3D { x: from.x - to.x, y: from.y - to.y, z: from.z - to.z };
    w[it].m_ai.is_some() && way.length() <= w[it].m_visionRange
}
/// How many of each kind a player has, without those that are still being built, so 0 when all of them are, and without what flies to hit: that comes and goes all the time, and nobody counts it.
pub type Kinds = Vec<(ThingTemplateRef, i32)>;
/// Something of his has come or gone, changed sides or been finished.
pub fn forgetCounts(w: &mut Now, player: Option<u8>) {
    if let Some(kinds) = player.and_then(|player| w.the_mut::<GameLogic>().m_counted.get_mut(player as usize)) {
        *kinds = None
    }
}
/// CommandSet::getCommandButton for each place of a set: with what scripts have put there or taken away (GameLogic::findControlBarOverride)
pub fn commandsOf(w: &W, set: &[u8]) -> [CommandButtonRef; MAX_COMMANDS_PER_SET as usize] {
    let (rules, overrides) = (rules(w), &w.the::<GameLogic>().m_controlBarOverrides);
    let known = rules.TheNameKeyGenerator.findKey(set).map(|key| rules.TheControlBar.m_commandSets.find(key)).filter(|set| set.is_some());
    let Some(known) = known else { return [CommandButtonRef::NONE; MAX_COMMANDS_PER_SET as usize] };
    let mut buttons = rules.commandSet(known).m_command;
    for (key, button) in overrides.iter().filter(|(key, _)| key[1..] == *set) {
        if let Some(place) = buttons.get_mut((key[0] - b'0') as usize) {
            *place = rules.TheNameKeyGenerator.findKey(button).map_or(CommandButtonRef::NONE, |key| rules.TheControlBar.m_commandButtons.find(key))
        }
    }
    buttons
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
            m_foundOut: Vec::new(),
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
        self.m_disabled = None;
        self.m_foundOut.clear();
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

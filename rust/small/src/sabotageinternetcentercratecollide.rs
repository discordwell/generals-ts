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

//! Translated to Rust and changed: SabotageInternetCenterCrateCollide.cpp and SabotageInternetCenterCrateCollide.h: a saboteur gets into an internet center: no hacker in it earns anything for a while, and its owner does not see what it spies on.

use crate::*;
use enums::KindOfType;
use fields::fields;
use object::*;
use powers::SpyVisionUpdate;

fields! {
    #[derive(Clone)]
    pub struct SabotageInternetCenterCrateCollide : CrateCollide, version 1 {

    }
}
class!(SabotageInternetCenterCrateCollide = classes::SABOTAGE_INTERNET_CENTER_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl SabotageInternetCenterCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: |w, this, other| CrateCollide::mayBeSabotaged(w, this, other, &[KindOfType::KINDOF_FS_INTERNET_CENTER]),
        executeCrateBehavior: |w, this, other| {
            if !CrateCollide::beginSabotage(w, other, Some("m_sabotageShutDownBuilding")) {
                return false;
            }
            CrateCollide::saySabotaged(w, other);
            let frames = data::<SabotageInternetCenterCrateCollideModuleData>(w, this).m_sabotageFrames;
            let frame = w.getFrame().wrapping_add(frames);
            // Disable all internet center spy visions (they stack) without visually disabling the other centers. This goes before the disabling below, since that will use the normal disabled code.
            if let Some(player) = Object::getControllingPlayer(w, other) {
                for center in Player::objects(w, player).filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_FS_INTERNET_CENTER)).collect::<Vec<_>>() {
                    for vision in w[center].m_behaviors.clone().iter().filter_map(|module| module.down::<SpyVisionUpdate>()) {
                        SpyVisionUpdate::setDisabledUntilFrame(w, vision, frame)
                    }
                }
            }
            CrateCollide::disableHacked(w, other, frames);
            // Disable all the hackers inside.
            for hacker in w[other].m_contain.map_or(Vec::new(), |contain| ContainModuleInterface::getContainedItemsList(w, contain)) {
                CrateCollide::disableHacked(w, hacker, frames)
            }
            true
        },
        kind: |_, _| CrateKind::SABOTAGE,
    };
}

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

//! Translated to Rust and changed: ReplaceObjectUpgrade.cpp and ReplaceObjectUpgrade.h: creates a new Object in our exact location and then deletes our object.

use crate::findTemplate;
use fields::fields;
use object::*;
use players::*;

fields! {
    #[derive(Clone)]
    pub struct ReplaceObjectUpgrade : UpgradeModule, version 1 {

    }
}
class!(ReplaceObjectUpgrade = classes::REPLACE_OBJECT_UPGRADE, private, is UpgradeModule BehaviorModule);

impl ReplaceObjectUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, this| {
            let me = w.me().idx();
            // Team implies player. It is a subset.
            let (myMatrix, myTeam) = (*w[me].getTransformMatrix(), w[me].m_team);
            let replacementTemplate = findTemplate(w, &data::<ReplaceObjectUpgradeModuleData>(w, this).m_replaceObjectName);
            if replacementTemplate.is_none() {
                return;
            }
            // Remove us first since occupation of cells is apparently not a refcount, but a flag. If I don't remove, then the new thing will be placed, and then on deletion I will remove "his" marks.
            Pathfinder_removeObjectFromPathfindMap(w, me);
            TheGameLogic_destroyObject(w, me);

            let replacementObject = TheThingFactory_newObject(w, replacementTemplate, myTeam);
            setTransformMatrix(&mut w.be(replacementObject), &myMatrix);
            Pathfinder_addObjectToPathfindMap(w, replacementObject);
            // Now onCreates were called at the constructor. This magically created thing needs to be considered as Built for Game specific stuff.
            economy::onBuildComplete(w, replacementObject);
            if let Some(player) = Object::getControllingPlayer(w, replacementObject) {
                Player::onStructureConstructionComplete(w, player, Some(me), replacementObject, false)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}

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

//! Translated to Rust and changed: SubObjectsUpgrade.cpp and SubObjectsUpgrade.h: shows or hides a list of subobjects based on upgrade statii. It will override any animation subobjects states.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SubObjectsUpgrade : UpgradeModule, version 1 {

    }
}
class!(SubObjectsUpgrade = classes::SUB_OBJECTS_UPGRADE, private, is UpgradeModule BehaviorModule);

impl SubObjectsUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        // That nothing stands against it has been asked before it is called (wouldUpgrade): the original asks once more.
        upgradeImplementation: Some(|w, this| Self::showParts(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };
    fn showParts(w: &mut W, this: Idx<SubObjectsUpgrade>) {
        let (who, data) = (w.getID(w.me().idx()), data::<SubObjectsUpgradeModuleData>(w, this));
        let (on, off) = (data.m_showSubObjectNames.clone(), data.m_hideSubObjectNames.clone());
        if !on.is_empty() || !off.is_empty() {
            show(w, Audience::Thing, Seen::SubObjects { who, show: on, hide: off })
        }
    }
    /// A page that comes in the middle of a game has the things out of the state of another machine, and has heard of none of their parts.
    pub fn showAllAgain(w: &mut world::World) {
        for this in w.all::<SubObjectsUpgrade>().filter(|this| w[*this].m_upgradeMux.m_upgradeExecuted).collect::<Vec<_>>() {
            if let Some(it) = w.owner::<_, Object>(this) {
                w.now(it, |w| Self::showParts(w, this))
            }
        }
    }
}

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

//! Translated to Rust and changed: of GrantScienceUpgrade.cpp and GrantScienceUpgrade.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;
use players::*;

fields! {
    #[derive(Clone)]
    pub struct GrantScienceUpgrade : UpgradeModule, version 1 {
        m_scienceType: ScienceType = ScienceType::SCIENCE_INVALID, state;
    }
}
class!(GrantScienceUpgrade = classes::GRANT_SCIENCE_UPGRADE, private, is UpgradeModule BehaviorModule);

impl GrantScienceUpgrade {
    pub const MODULE: ModuleClass = ModuleClass {
        upgradeImplementation: Some(|w, this| {
            let me = w.me().idx();
            let name = &data::<GrantScienceUpgradeModuleData>(w, this).m_grantScienceName;
            let science = rules(w).TheNameKeyGenerator.findKey(name).map_or(ScienceType::SCIENCE_INVALID, |key| ScienceType(key.0));
            w[own::<Self>(this)].m_scienceType = science;
            if let Some(player) = Object::getControllingPlayer(w, me) {
                Player::grantScience(w, player, science);
            }
        }),
        ..ModuleClass::of::<Self>()
    };
}

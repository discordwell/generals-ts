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

//! Translated to Rust and changed: GrantUpgradeCreate.cpp and GrantUpgradeCreate.h: whoever is made, or has just been built, gives an upgrade to his player or has it himself.

use enums::*;
use fields::fields;
use object::*;
use players::*;

fields! {
    #[derive(Clone)]
    pub struct GrantUpgradeCreate : CreateModule, version 1 {

    }
}
class!(GrantUpgradeCreate = classes::GRANT_UPGRADE_CREATE, private, is CreateModule BehaviorModule);

impl GrantUpgradeCreate {
    pub const MODULE: ModuleClass = ModuleClass {
        // Only those that wait for being built otherwise, and are finished when they come
        onCreate: Some(|w, this| {
            const BEGUN: ObjectStatusTypes = ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION;
            let waits = data::<GrantUpgradeCreateModuleData>(w, this).m_exemptStatus.test(BEGUN);
            if waits && w.owner::<_, Object>(this).is_some_and(|me| !w[me].testStatus(BEGUN)) {
                Self::grant(w, this)
            }
        }),
        onBuildComplete: Some(|w, this| {
            if std::mem::take(&mut w[own::<Self>(this)].m_needToRunOnBuildComplete) {
                Self::grant(w, this)
            }
        }),
        ..ModuleClass::of::<Self>()
    };
    fn grant(w: &mut Now, this: Idx<BehaviorModule>) {
        let (Some(me), Some((upgrade, template))) = (w.owner(this), findUpgrade(w, &data::<GrantUpgradeCreateModuleData>(w, this).m_upgradeName)) else {
            return;
        };
        if template.m_type != UpgradeType::UPGRADE_TYPE_PLAYER {
            Object::giveUpgrade(w, me, upgrade)
        } else if let Some(player) = Object::getControllingPlayer(w, me) {
            Player::addUpgrade(w, player, upgrade, UpgradeStatusType::UPGRADE_STATUS_COMPLETE);
            AcademyStats::recordUpgrade(w, player, template, true)
        }
    }
}

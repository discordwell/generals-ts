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

//! Translated to Rust and changed: AutoDepositUpdate.cpp and AutoDepositUpdate.h: gives its owner money every so often: oil, a black market, a supply drop zone.

use crate::cashColor;
use enums::*;
use fields::fields;
use math::basetype::RTS;
use object::*;
use players::*;

fields! {
    #[derive(Clone)]
    pub struct AutoDepositUpdate : UpdateModule, version 2 {
        m_depositOnFrame: u32, save;
        m_awardInitialCaptureBonus: bool, save;
        m_initialized: bool, save(since 2);
    }
}
class!(AutoDepositUpdate = classes::AUTO_DEPOSIT_UPDATE, private, is UpdateModule BehaviorModule);

impl AutoDepositUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<AutoDepositUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_depositOnFrame = w.getFrame().wrapping_add(data.m_depositFrame)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        ..ModuleClass::of::<Self>()
    };

    /// Test and award the initial capture bonus
    pub fn awardInitialCaptureBonus(w: &mut Now, this: Idx<Self>, player: Idx<Player>) {
        let modData = data::<AutoDepositUpdateModuleData>(w, this);
        w[this].m_depositOnFrame = w.getFrame().wrapping_add(modData.m_depositFrame);
        if !w[this].m_awardInitialCaptureBonus || modData.m_initialCaptureBonus <= 0 {
            return;
        }
        Money::deposit(w, player, modData.m_initialCaptureBonus as u32);
        ScoreKeeper::addMoneyEarned(w, player, modData.m_initialCaptureBonus);
        // Display cash income floating over the blacklotus
        if let Some(me) = w.owner(this) {
            let color = cashColor(w, player);
            cashText(w, "GUI:AddCash", modData.m_initialCaptureBonus as u32, me, 10.0, color)
        }
        w[this].m_awardInitialCaptureBonus = false
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, modData, now) = (w.me().idx(), data::<AutoDepositUpdateModuleData>(w, this.idx()), w.getFrame());
        if now < w[this].m_depositOnFrame {
            return w.dozes(w[this].m_depositOnFrame - now);
        }
        if !w[this].m_initialized {
            // Note - we have to set these in update, because during load the team is set, and we don't want to award initial bonus on load.
            (w[this].m_awardInitialCaptureBonus, w[this].m_initialized) = (true, true)
        }
        w[this].m_depositOnFrame = now.wrapping_add(modData.m_depositFrame);
        let Some(player) = Object::getControllingPlayer(w, me).filter(|_| !Object::isNeutralControlled(w, me) && modData.m_depositAmount > 0) else {
            return UPDATE_SLEEP_NONE;
        };
        // makes sure that buildings under construction do not get a bonus CCB
        if w[me].m_constructionPercent != object::CONSTRUCTION_COMPLETE {
            return UPDATE_SLEEP_NONE;
        }
        let moneyAmount = modData.m_depositAmount + getUpgradedSupplyBoost(w, player, &modData.m_upgradeBoost);
        if modData.m_isActualMoney {
            let score = modData.m_depositAmount;
            w.then(rank::MONEY, me, move |w| {
                Money::deposit(w, player, moneyAmount as u32);
                // The score does not count the boost.
                ScoreKeeper::addMoneyEarned(w, player, score)
            })
        }
        if moneyAmount > 0 {
            let isHidden = !RTS::GENERALS()
                && w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
                && !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
            let audience = if isHidden { Audience::Player(w[player].getPlayerIndex()) } else { Audience::Place };
            let mut pos = *w[me].getPosition();
            pos.z += 10.0; // add a little z to make it show up above the unit.
            let color = cashColor(w, player);
            show(w, audience, Seen::Floating { label: "GUI:AddCash".as_bytes().into(), amount: moneyAmount, pos, color })
        }
        UPDATE_SLEEP_NONE
    }
}
/// What an upgrade of the player adds to the money. A fault of the original is left out: its variable for the upgrade is static, so the first line UpgradedBoost that is ever looked at decides for all others which upgrade counts.
pub fn getUpgradedSupplyBoost(w: &W, player: Idx<Player>, boosts: &[upgradePair]) -> i32 {
    let has = |it: &&upgradePair| findUpgrade(w, &it.r#type).is_some_and(|(_, upgrade)| w[player].hasUpgradeComplete(upgrade.m_upgradeMask));
    boosts.iter().find(has).map_or(0, |it| it.amount)
}

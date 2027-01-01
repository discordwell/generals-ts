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

//! Translated to Rust and changed: PropagandaTowerBehavior.cpp and PropagandaTowerBehavior.h: a speaker that heals friends around it and lets them shoot faster, as long as they are near.

use crate::wake;
use bitflags::DisabledMaskType;
use damage::ObjectDamage;
use enums::*;
use fields::fields;
use object::*;
use players::*;
use weapons::ObjectWeapons;

fields! {
    #[derive(Clone)]
    pub struct PropagandaTowerBehavior : UpdateModule, version 1 {
        /// last frame we did a scan on
        m_lastScanFrame: u32, save;
        /// objects that are inside our area of influence, the last one first
        m_insideList: Vec<ObjectID>, save(with xfer::countedBackwards::<u16, _>);
        /// Upgrade required to use the upgraded pulse FX
        m_upgradeRequired: UpgradeTemplateRef, state;
    }
}
class!(PropagandaTowerBehavior = classes::PROPAGANDA_TOWER_BEHAVIOR, private, is UpdateModule BehaviorModule);

const ENTHUSIASTIC: WeaponBonusConditionType = WeaponBonusConditionType::WEAPONBONUSCONDITION_ENTHUSIASTIC;
const SUBLIMINAL: WeaponBonusConditionType = WeaponBonusConditionType::WEAPONBONUSCONDITION_SUBLIMINAL;
/// Whom an enthusiastic crowd consists of: who counts for anything
const COUNTS: [KindOfType; 4] =
    [KindOfType::KINDOF_SCORE, KindOfType::KINDOF_SCORE_CREATE, KindOfType::KINDOF_SCORE_DESTROY, KindOfType::KINDOF_MP_COUNT_FOR_VICTORY];

impl PropagandaTowerBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, this| Self::update(w, this.cast())),
        // Need to process when disabled, because our update needs to actively let go of our effect on people.
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        // convert module upgrade name to a pointer
        onObjectCreated: Some(|w, this| {
            let upgrade = findUpgrade(w, &data::<PropagandaTowerBehaviorModuleData>(w, this).m_upgradeRequired);
            w[own::<Self>(this)].m_upgradeRequired = upgrade.map_or(UpgradeTemplateRef::NONE, |it| it.0)
        }),
        // remove any benefits from anybody in our area of influence
        onDelete: Some(|w, this| Self::letGo(w, own(this))),
        onDie: Some(|w, this, _| Self::letGo(w, own(this))),
        onCapture: Some(|w, this, _, newOwner| {
            // We don't function for the neutral player.
            if newOwner == NEUTRAL_PLAYER {
                Self::letGo(w, own(this));
                wake(w, own::<Self>(this), UPDATE_SLEEP_FOREVER)
            } else {
                wake(w, own::<Self>(this), UPDATE_SLEEP_NONE)
            }
        }),
        ..ModuleClass::of::<Self>()
    };

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, modData) = (w.me().idx(), data::<PropagandaTowerBehaviorModuleData>(w, this.idx()));
        // prevent the tower from working while under construction
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
            return UPDATE_SLEEP_NONE;
        }
        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD) {
            Self::removeAllInfluence(w, this);
            return UPDATE_SLEEP_FOREVER;
        }
        if w[me].isEffectivelyDead() {
            return UPDATE_SLEEP_FOREVER;
        }
        // We need to let go of everyone if we are EMPd or underpowered or yadda, but not if we are only held. And if our container is contained, we turn off, as isPassengersAllowedToFire does for attacking. A known fault, repaired: they worked out of a tunnel or a helicopter.
        let isOff = (0..DisabledType::DISABLED_COUNT.0).any(|kind| kind != DisabledType::DISABLED_HELD.0 && w[me].isDisabledByType(DisabledType(kind)));
        let isInside = if w.isOptimized() { isShutUp(w, me) } else { w[me].m_containedBy.is_some_and(|container| w[container].m_containedBy.is_some()) };
        if isOff || isInside {
            Self::removeAllInfluence(w, this);
            return UPDATE_SLEEP_NONE;
        }
        let currentFrame = w.getFrame();
        if currentFrame.wrapping_sub(w[this].m_lastScanFrame) >= modData.m_scanDelayInFrames {
            Self::doScan(w, this, modData);
            w[this].m_lastScanFrame = currentFrame
        }
        // go through any objects in our area of influence and do the effect logic on them, and forget who has gone or never counts
        let inside = std::mem::take(&mut w[this].m_insideList);
        let (inside, counting): (Vec<ObjectID>, Vec<Obj>) = inside
            .into_iter()
            .filter_map(|id| Some((id, w.findObjectByID(id)?)))
            .filter(|(_, obj)| COUNTS.iter().any(|kind| Object::isKindOf(w, *obj, *kind)))
            .unzip();
        w[this].m_insideList = inside;
        let isUpgraded = Self::isUpgraded(w, this.idx());
        let percent = if isUpgraded { modData.m_upgradedAutoHealPercentPerSecond } else { modData.m_autoHealPercentPerSecond };
        let perStep = percent / stepsPerSecond(w) as Real;
        for obj in counting {
            Self::effectLogic(w, me, obj, isUpgraded, perStep, modData.m_scanDelayInFrames)
        }
        UPDATE_SLEEP_NONE
    }
    fn isUpgraded(w: &W, this: Idx<Self>) -> bool {
        let (upgrade, player) = (w[w.mine(this)].m_upgradeRequired, Object::getControllingPlayer(w, w.me().idx()));
        upgrade.is_some() && player.is_some_and(|player| w[player].hasUpgradeComplete(rules(w).TheUpgradeCenter[upgrade].m_upgradeMask))
    }
    /// Grant effect to this object
    fn effectLogic(w: &mut W, me: Obj, obj: Obj, isUpgraded: bool, healthPercent: Real, scanDelay: u32) {
        if w[obj].m_weaponSet.hasAnyDamageWeapon() {
            for (bonus, is) in [(ENTHUSIASTIC, true), (SUBLIMINAL, isUpgraded)] {
                if is && !w[obj].testWeaponBonusCondition(bonus) {
                    w.tell(rank::ORDER, obj, move |w| Object::changeWeaponBonusCondition(w, bonus, true))
                }
            }
        }
        // grant health to this object as well. The healing does not stack: an object is healed by one tower only, until that one's scan delay is over.
        if let Some(body) = Object::getActiveBody(w, obj) {
            let amount = healthPercent * w[body].m_maxHealth;
            w.then(rank::DAMAGE, obj, move |w| {
                Object::attemptHealingFromSoleBenefactor(w, obj, amount, me, scanDelay);
            })
        }
    }
    /// taking effect away
    fn endEffect(w: &mut W, id: ObjectID) {
        if let Some(obj) = w.findObjectByID(id) {
            w.tell(rank::ORDER, obj, |w| {
                Object::changeWeaponBonusCondition(w, ENTHUSIASTIC, false);
                Object::changeWeaponBonusCondition(w, SUBLIMINAL, false)
            })
        }
    }
    /// Remove all influence from objects we've given bonuses to
    fn removeAllInfluence(w: &mut W, this: Mine<Self>) {
        for id in std::mem::take(&mut w[this].m_insideList) {
            Self::endEffect(w, id)
        }
    }
    fn letGo(w: &mut Now, this: Idx<Self>) {
        if let Some(me) = w.owner::<_, Object>(this) {
            let mut w = w.be(me);
            let this = w.mine(this);
            Self::removeAllInfluence(&mut w, this)
        }
    }

    fn doScan(w: &mut W, this: Mine<Self>, modData: &PropagandaTowerBehaviorModuleData) {
        let me = w.me().idx();
        let isHidden =
            |w: &W, it: Obj| w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED) && !w[it].testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED);
        // so they don't give up their position. Certainly don't play if we ourselves are stealthed.
        let mut isSecret = isHidden(w, me);
        if let Some(overlord) = w[me].m_containedBy {
            isSecret |= isHidden(w, overlord);
            // towers that are riding IN things cannot do their scan: this is an Emperor tank in a helicopter. Nor those that are riding ON things that are in turn riding IN things.
            let ridesInside = Object::isKindOf(w, me, KindOfType::KINDOF_VEHICLE) && !Object::isKindOf(w, me, KindOfType::KINDOF_PORTABLE_STRUCTURE);
            if ridesInside || w[overlord].m_containedBy.is_some() {
                return;
            }
        }
        // The act of scanning is when we play our effect: the right pulse
        let upgrade = w[this].m_upgradeRequired;
        let hasUpgrade = upgrade.is_some()
            && if rules(w).TheUpgradeCenter[upgrade].m_type == UpgradeType::UPGRADE_TYPE_OBJECT {
                Object::hasUpgrade(w, me, upgrade)
            } else {
                Self::isUpgraded(w, this.idx())
            };
        let fx = if hasUpgrade { modData.m_upgradedPulseFX } else { modData.m_pulseFX };
        if !isSecret {
            effectOn(w, fx, me)
        } else if let Some(player) = Object::getPlayerIndex(w, me).filter(|_| fx.is_some()) {
            let (fx, who, pos) = (rules(w).TheFXListStore.keyOf(fx), w.getID(me), *w[me].getPosition());
            show(w, Audience::Player(player), Seen::Effect { fx, who, pos })
        }

        // scan objects in our region. Ignore ourselves, unless Design wants us to affect ourselves
        let counts = |it: Obj| {
            Object::getRelationship(w, me, it) == Relationship::ALLIES
                && !w[it].isEffectivelyDead()
                && w[it].isOffMap() == w[me].isOffMap()
                && !Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE)
                && (it != me || modData.m_affectsSelf)
        };
        let center = Around::Pos(*w[me].getPosition());
        let found = iterateObjectsInRange(w, center, modData.m_scanRadius, DistanceCalculationType::FROM_CENTER_2D, counts);
        let newInsideList: Vec<ObjectID> = found.into_iter().rev().map(|(it, _)| w.getID(it)).collect();
        // now that we have a list of objects that are in our area of influence, look through the objects that were last recorded as in our area of influence and remove any bonus we've given them (if they are within the
        // area of effect of another tower it's OK, they'll get the bonus back again when that tower does a scan which won't be too long
        for id in std::mem::take(&mut w[this].m_insideList) {
            if !newInsideList.contains(&id) {
                Self::endEffect(w, id)
            }
        }
        w[this].m_insideList = newInsideList
    }
}
/// Is it inside of something, itself or what carries it?
fn isShutUp(w: &W, object: Obj) -> bool {
    let outside = |it: Obj| Some((it, w[it].m_containedBy?));
    std::iter::successors(outside(object), |(_, container)| outside(*container))
        .any(|(inside, container)| w[container].m_contain.is_some_and(|contain| ContainModuleInterface::isEnclosingContainerFor(w, contain, inside)))
}

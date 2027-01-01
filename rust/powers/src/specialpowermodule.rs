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

//! Translated to Rust and changed: of SpecialPowerModule.cpp and SpecialPowerModule.h what happens when a power is used. When it is ready stands in `object`.

use crate::*;
use enums::*;
use math::basetype::{Coord3D, RTS};
use object::*;

/// What MissileLauncherBuildingUpdate writes as the frame in which the power is ready when it refuses a launch.
pub const FRAME_OF_REFUSED_LAUNCH: u32 = u32::MAX;

/// For each superweapon what Eva says, by who launched it: to himself, to his allies, to his enemies.
fn launchWarning(kind: SpecialPowerType) -> Option<[EvaMessage; 3]> {
    use EvaMessage as E;
    use SpecialPowerType as T;
    Some(match kind {
        T::SPECIAL_PARTICLE_UPLINK_CANNON | T::SUPW_SPECIAL_PARTICLE_UPLINK_CANNON | T::LAZR_SPECIAL_PARTICLE_UPLINK_CANNON => {
            [E::EVA_SuperweaponLaunched_Own_ParticleCannon, E::EVA_SuperweaponLaunched_Ally_ParticleCannon, E::EVA_SuperweaponLaunched_Enemy_ParticleCannon]
        }
        T::SPECIAL_NEUTRON_MISSILE | T::NUKE_SPECIAL_NEUTRON_MISSILE | T::SUPW_SPECIAL_NEUTRON_MISSILE => {
            [E::EVA_SuperweaponLaunched_Own_Nuke, E::EVA_SuperweaponLaunched_Ally_Nuke, E::EVA_SuperweaponLaunched_Enemy_Nuke]
        }
        T::SPECIAL_SCUD_STORM => {
            [E::EVA_SuperweaponLaunched_Own_ScudStorm, E::EVA_SuperweaponLaunched_Ally_ScudStorm, E::EVA_SuperweaponLaunched_Enemy_ScudStorm]
        }
        T::SPECIAL_GPS_SCRAMBLER | T::SLTH_SPECIAL_GPS_SCRAMBLER => {
            [E::EVA_SuperweaponLaunched_Own_GPS_Scrambler, E::EVA_SuperweaponLaunched_Ally_GPS_Scrambler, E::EVA_SuperweaponLaunched_Enemy_GPS_Scrambler]
        }
        T::SPECIAL_SNEAK_ATTACK => {
            [E::EVA_SuperweaponLaunched_Own_Sneak_Attack, E::EVA_SuperweaponLaunched_Ally_Sneak_Attack, E::EVA_SuperweaponLaunched_Enemy_Sneak_Attack]
        }
        _ => return None,
    })
}

#[members::members(SpecialPowerRules)]
impl SpecialPowerModule {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| SpecialPowerModule::construct(w, own(this))),
        specialPower: Some(&Self::SPECIAL_POWER),
        ..ModuleClass::of::<SpecialPowerModule>()
    };
    /// What a class need not say itself
    pub const SPECIAL_POWER: SpecialPowerModuleInterface = SpecialPowerModuleInterface {
        doSpecialPower: Self::doSpecialPower,
        doSpecialPowerAtObject: Self::doSpecialPowerAtObject,
        doSpecialPowerAtLocation: Self::doSpecialPowerAtLocation,
        doSpecialPowerUsingWaypoints: Self::doSpecialPowerUsingWaypoints,
        onSpecialPowerCreation: Self::onSpecialPowerCreation,
        getReferenceThingTemplate: |_, _| ThingTemplateRef::NONE,
    };

    /// Is this module designed for the power? By its last override, whichever of them somebody has.
    pub fn isModuleForPower(w: &W, this: Idx<SpecialPowerModule>, power: SpecialPowerTemplateRef) -> bool {
        isSamePower(w, data::<SpecialPowerModuleData>(w, this).m_specialPowerTemplate, power)
    }
    /// The object and its player, without whom nothing of this happens
    pub fn who(w: &W, this: Idx<SpecialPowerModule>) -> Option<(Obj, Idx<Player>)> {
        let me = w.owner::<_, Object>(this)?;
        Some((me, Object::getControllingPlayer(w, me)?))
    }

    /// Of Player::getOrStartSpecialPowerReadyFrame: the clock of a shared power begins when somebody asks for it the first time, and a use sets only a clock that runs.
    pub fn startSharedClock(w: &mut Now, this: Idx<SpecialPowerModule>) {
        if let (Some(power), Some((_, player))) = (SpecialPowerModule::getSpecialPowerTemplate(w, this), Self::who(w, this))
            && power.m_sharedNSync
            && w[player].getSpecialPowerReadyFrame(power).is_none()
        {
            let now = w.getFrame();
            w[player].expressSpecialPowerReadyFrame(power, now)
        }
    }

    /// THIS gets called by addScience(), that is, when the General has purchased a new special power, and this module is thus activated.
    pub fn onSpecialPowerCreation(w: &mut Now, this: Idx<SpecialPowerModule>) {
        // start a power recharge going
        SpecialPowerModule::startPowerRecharge(w, this);
        // These special powers start ready to fire, so here (and only here) we will expressly set them to ready-now.
        if let (Some(power), Some((_, player))) = (SpecialPowerModule::getSpecialPowerTemplate(w, this), Self::who(w, this))
            && power.m_sharedNSync
        {
            let now = w.getFrame();
            w[player].expressSpecialPowerReadyFrame(power, now);
            w[this].m_availableOnFrame = w[player].getSpecialPowerReadyFrame(power).unwrap_or(now)
        }
        // Some Special powers need to be activated by an Upgrade, so prevent the timer from going until then
        if data::<SpecialPowerModuleData>(w, this).m_startsPaused {
            SpecialPowerModule::pauseCountdown(w, this, true)
        }
    }

    pub fn initiateIntentToDoSpecialPower(w: &mut Now, this: Idx<SpecialPowerModule>, target: &SpecialPowerTarget, commandOptions: u32) -> bool {
        let Some(me) = w.owner::<_, Object>(this) else { return false };
        let power = data::<SpecialPowerModuleData>(w, this).m_specialPowerTemplate;
        // tell our update modules that we intend to do this special power. Once it is executed, don't try to execute any more. Else multi-level spectres launch 2 or 3 at once.
        let modules = specialPowerUpdates(w, me);
        // The first game tells all of them, and asks nobody.
        if RTS::GENERALS() {
            for module in &modules {
                SpecialPowerUpdateInterface::initiateIntentToDoSpecialPower(w, *module, power, target, commandOptions);
            }
            return !modules.is_empty();
        }
        for module in modules {
            if SpecialPowerUpdateModule::doesSpecialPowerUpdatePassScienceTest(w, module)
                && SpecialPowerUpdateInterface::initiateIntentToDoSpecialPower(w, module, power, target, commandOptions)
            {
                return true;
            }
        }
        false
    }

    pub fn triggerSpecialPower(w: &mut Now, this: Idx<SpecialPowerModule>, location: Option<&Coord3D>) {
        Self::aboutToDoSpecialPower(w, this, location); // do BEFORE recharge
        Self::createViewObject(w, this, location);
        // we won't be able to use the power for X number of frames now
        SpecialPowerModule::rechargeAfterUse(w, this)
    }

    /// Somebody who looks at the place, so that one can watch the effect.
    fn createViewObject(w: &mut Now, this: Idx<SpecialPowerModule>, location: Option<&Coord3D>) {
        let Some((_, player)) = Self::who(w, this) else { return };
        let Some(power) = SpecialPowerModule::getSpecialPowerTemplate(w, this) else { return };
        if power.m_viewObjectRange == 0.0 || power.m_viewObjectDuration == 0 {
            return;
        }
        let template = findTemplate(w, &rules(w).TheGlobalData.m_specialPowerViewObjectName);
        let Some(location) = location.filter(|_| template.is_some()) else { return };
        let team = w[player].m_defaultTeam;
        let viewObject = TheThingFactory_newObject(w, template, team);
        setPosition(&mut w.be(viewObject), location);
        w[viewObject].m_shroudClearingRange = power.m_viewObjectRange;
        Object_handlePartitionCellMaintenance(w, viewObject);
        if let Some(goes) = Object::findModule::<damage::DeletionUpdate>(w, viewObject) {
            damage::DeletionUpdate::setLifetimeRange(w, goes, power.m_viewObjectDuration, power.m_viewObjectDuration)
        }
    }

    /// There are special powers that require some preliminary processing before the actual special power triggers. When the ini setting "UpdateModuleStartsAttack" is true, then the update module will call this function, which
    /// resets the power recharge, and tells the scriptengine that the attack has started.
    pub fn markSpecialPowerTriggered(w: &mut Now, this: Idx<SpecialPowerModule>, location: Option<&Coord3D>) {
        Self::triggerSpecialPower(w, this, location)
    }

    pub fn aboutToDoSpecialPower(w: &mut Now, this: Idx<SpecialPowerModule>, location: Option<&Coord3D>) {
        let (Some((me, player)), Some(power)) = (Self::who(w, this), SpecialPowerModule::getSpecialPowerTemplate(w, this)) else { return };
        let (player, id) = (w[player].m_playerIndex, w.getID(me));
        // Tell the scripting engine!
        ScriptEngine_notifyOfTriggeredSpecialPower(w, player, &power.m_name, id);
        // All players need to hear these warnings, but there are different Eva messages depending on who launched
        if let Some([own, ally, enemy]) = launchWarning(power.m_type) {
            for that in 0..w.the::<PlayerList>().getPlayerCount() as u8 {
                // Note: counting relationship NEUTRAL as ally.
                let isEnemy = w.the::<PlayerList>().isFoe(that, player);
                let message = if that == player {
                    own
                } else if isEnemy {
                    enemy
                } else {
                    ally
                };
                show(&mut w.be(me), Audience::Player(that), Seen::Eva { message: message.0 })
            }
        }
        // play our initiate sound if we have one, and the sound at the target location if specified
        sound(&mut w.be(me), &power.m_initiateSound);
        if let Some(location) = location {
            if power.m_publicTimer {
                show(&mut w.be(me), Audience::All, Seen::Launch { player, pos: *location })
            }
            soundOfMineAt(&mut w.be(me), &power.m_initiateAtLocationSound, location)
        }
    }

    /// By default, special powers are not triggered by its update module -- in which case it triggers it and resets its timer immediately. When the update module triggers it, then all we do is initiate the special power, and trust
    /// that the update module will do the rest. False: nobody may use it now, or the launch is refused.
    fn begin(w: &mut Now, this: Idx<SpecialPowerModule>, target: &SpecialPowerTarget, commandOptions: u32) -> bool {
        if w[this].m_pausedCount > 0 || SpecialPowerModule::isLocked(w, this) {
            return false;
        }
        Self::initiateIntentToDoSpecialPower(w, this, target, commandOptions);
        // Only trigger the special power immediately if the updatemodule doesn't start the attack. An example of a case that wouldn't trigger immediately is for a unit that needs to close to range before firing the special attack. A
        // case that would trigger immediately is the napalm strike. If we don't call this now, it's up to the update module to do so.
        let isRefused = w[this].m_availableOnFrame == FRAME_OF_REFUSED_LAUNCH;
        if !isRefused && !data::<SpecialPowerModuleData>(w, this).m_updateModuleStartsAttack {
            let location = target.pos.or_else(|| target.obj.map(|obj| *w[obj].getPosition()));
            Self::triggerSpecialPower(w, this, location.as_ref())
        }
        let power = rules(w).specialPower(data::<SpecialPowerModuleData>(w, this).m_specialPowerTemplate);
        if let Some((_, player)) = Self::who(w, this)
            && !isRefused
            && power.m_academyClassificationType == AcademyClassificationType::ACT_SUPERPOWER
        {
            w[player].m_academyStats.m_specialPowersUsed += 1
        }
        !isRefused
    }
    pub fn doSpecialPower(w: &mut Now, this: Idx<SpecialPowerModule>, commandOptions: u32) {
        Self::begin(w, this, &SpecialPowerTarget::default(), commandOptions);
    }
    pub fn doSpecialPowerAtObject(w: &mut Now, this: Idx<SpecialPowerModule>, obj: Obj, commandOptions: u32) {
        Self::begin(w, this, &SpecialPowerTarget { obj: Some(obj), ..Default::default() }, commandOptions);
    }
    pub fn doSpecialPowerAtLocation(w: &mut Now, this: Idx<SpecialPowerModule>, loc: &Coord3D, _angle: Real, commandOptions: u32) {
        Self::begin(w, this, &SpecialPowerTarget { pos: Some(*loc), ..Default::default() }, commandOptions);
    }
    pub fn doSpecialPowerUsingWaypoints(w: &mut Now, this: Idx<SpecialPowerModule>, way: WaypointID, commandOptions: u32) {
        Self::begin(w, this, &SpecialPowerTarget { way: Some(way), ..Default::default() }, commandOptions);
    }
}

/// Two references to one power, whichever of its overrides each has
pub fn isSamePower(w: &W, one: SpecialPowerTemplateRef, other: SpecialPowerTemplateRef) -> bool {
    let store = &rules(w).TheSpecialPowerStore;
    one.is_some() && other.is_some() && store.getFinalOverride(one) == store.getFinalOverride(other)
}

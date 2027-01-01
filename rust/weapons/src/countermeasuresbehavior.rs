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

//! Translated to Rust and changed: CountermeasuresBehavior.cpp: flares of an aircraft: some of the missiles that fly at it follow them.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::vector2::Vector2;
use moving::PhysicsBehaviorMembers;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct CountermeasuresBehavior : UpdateModule, version 2 {
        m_upgradeMux: UpgradeMux, save(snapshot);
        /// countermeasures in the world
        m_counterMeasures: Vec<ObjectID>, save(since 2);
        /// number of countermeasures that can be launched to divert missiles
        m_availableCountermeasures: u32, save(since 2);
        /// number of countermeasures currently able to divert missiles
        m_activeCountermeasures: u32, save(since 2);
        /// number of missiles that have been diverted to countermeasures
        m_divertedMissiles: u32, save(since 2);
        /// grand total of all missiles that were ever fired at me
        m_incomingMissiles: u32, save(since 2);
        /// the frame countermeasures will be launched after initial hostile act
        m_reactionFrame: u32, save(since 2);
        /// frame the next volley is fired
        m_nextVolleyFrame: u32, save(since 2);
        /// the frame countermeasures will be ready to use again
        m_reloadFrame: u32, state;
    }
}
class!(CountermeasuresBehavior = classes::COUNTERMEASURES_BEHAVIOR, shared, is UpdateModule BehaviorModule);

impl CountermeasuresBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<CountermeasuresBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            w[me].m_availableCountermeasures = data.m_numberOfVolleys.wrapping_mul(data.m_volleySize);
            constructAsleep(w, this, UPDATE_SLEEP_NONE)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        upgradeMux: Some(upgradeMux!(CountermeasuresBehavior, CountermeasuresBehaviorModuleData)),
        upgradeImplementation: Some(|w, this| {
            let Some(me) = w.owner::<_, Object>(this) else { return };
            let mut w = w.be(me);
            let this = w.mine(own::<Self>(this));
            setWakeFrame(&mut w, this, UPDATE_SLEEP_NONE)
        }),
        ..ModuleClass::of::<Self>()
    };

    /// Object::reportMissileForCountermeasures: it is known now whether the missile will be diverted.
    pub fn reportMissile(w: &mut Now, victim: Obj, missile: Obj) {
        let Some(this) = Object::findModule::<Self>(w, victim) else { return };
        let (d, now) = (data::<CountermeasuresBehaviorModuleData>(w, this), w.getFrame());
        // Only with the upgrade, and only jets not currently supersonic launch countermeasures
        let isSupersonic = w[victim].m_ai.is_none_or(|ai| w[ai].m_curLocomotorSet == LocomotorSetType::LOCOMOTORSET_SUPERSONIC);
        if !w[this].m_upgradeMux.m_upgradeExecuted || isSupersonic {
            return;
        }
        // Record the number of missiles that have been fired at us
        w[this].m_incomingMissiles = w[this].m_incomingMissiles.wrapping_add(1);
        let hasFlares = w[this].m_availableCountermeasures.wrapping_add(w[this].m_activeCountermeasures) > 0;
        if !hasFlares || w.real(0.0, 1.0) >= d.m_evasionRate {
            return;
        }
        // This missile will be diverted! Make sure the missile diverts after a delay. The delay needs to be larger than the countermeasure reaction time or else the missile won't have a countermeasure to divert to!
        let Some((module, pui)) = Object::getProjectileUpdateInterface(w, missile) else { return };
        (pui.setFramesTillCountermeasureDiversionOccurs)(w, module, d.m_missileDecoyFrames);
        let it = &mut w[this];
        it.m_divertedMissiles = it.m_divertedMissiles.wrapping_add(1);
        if it.m_activeCountermeasures == 0 && it.m_reactionFrame == 0 {
            // We need to launch our first volley of countermeasures, but we can't do it now. If we do, it'll look too artificial. Instead, we need to set up a timer to fake a reaction delay.
            it.m_reactionFrame = now.wrapping_add(d.m_countermeasureReactionFrames)
        }
    }
    /// calculateCountermeasureToDivertTo. Flares are pushed to the back of the list, and only the "newest", as many as one volley has, are looked at. The original means the closest flare, but takes the first that it finds.
    pub fn flareFor(w: &W, victim: Obj) -> Option<Obj> {
        let this = Object::findModule::<Self>(w, victim)?;
        let most = data::<CountermeasuresBehaviorModuleData>(w, this).m_volleySize.max(1) as usize;
        w[this].m_counterMeasures.iter().rev().take(most).find_map(|flare| w.findObjectByID(*flare))
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, me, now) = (data::<CountermeasuresBehaviorModuleData>(w, this.idx()), w.me(), w.getFrame());
        if w[me].isEffectivelyDead() || !w[this].m_upgradeMux.m_upgradeExecuted {
            return UPDATE_SLEEP_FOREVER;
        }
        // Validate all existing flares, and clean them up as needed.
        let before = w[this].m_counterMeasures.len();
        let there: Vec<ObjectID> = w[this].m_counterMeasures.iter().copied().filter(|flare| w.findObjectByID(*flare).is_some()).collect();
        w[this].m_activeCountermeasures = w[this].m_activeCountermeasures.wrapping_sub((before - there.len()) as u32);
        w[this].m_counterMeasures = there;

        // Handle flare volley launching (initial reaction, and continuation firing): we have been shot at and now that the reaction timer has expired, fire a full volley of countermeasures.
        if w[me].isAirborneTarget() && w[this].m_availableCountermeasures != 0 {
            let reacts = w[this].m_reactionFrame == now && now != 0;
            if reacts {
                w[this].m_reactionFrame = 0
            }
            for _ in 0..reacts as u32 + (!reacts && w[this].m_nextVolleyFrame == now) as u32 {
                Self::launchVolley(w, this, d);
                w[this].m_nextVolleyFrame = now.wrapping_add(d.m_framesBetweenVolleys)
            }
        }
        // Handle auto-reloading (data.m_reloadFrames of zero means it's not possible to auto-reload). Aircraft that don't auto-reload require landing at an airfield for resupply.
        if w[this].m_availableCountermeasures == 0 && d.m_reloadFrames != 0 {
            if w[this].m_reloadFrame == 0 {
                w[this].m_reloadFrame = now.wrapping_add(d.m_reloadFrames)
            } else if w[this].m_reloadFrame <= now {
                Self::reloadCountermeasures(&mut w[this], d)
            }
        }
        UPDATE_SLEEP_NONE
    }
    pub fn reloadCountermeasures(&mut self, d: &CountermeasuresBehaviorModuleData) {
        (self.m_availableCountermeasures, self.m_reloadFrame) = (d.m_numberOfVolleys.wrapping_mul(d.m_volleySize), 0)
    }

    fn launchVolley(w: &mut W, this: Mine<Self>, d: &CountermeasuresBehaviorModuleData) {
        let it = &mut w[this];
        let count = d.m_volleySize;
        (it.m_activeCountermeasures, it.m_availableCountermeasures) =
            (it.m_activeCountermeasures.wrapping_add(count), it.m_availableCountermeasures.wrapping_sub(count));
        let (me, this) = (w.me().idx(), this.idx());
        w.then(rank::MAKE, me, move |w| (0..count).for_each(|i| Self::launchFlare(w, me, this, i)))
    }
    /// Each flare in a volley will calculate a different vector to fly out. We have a +/- angle to spread out equally. With only one flare, it'll come straight out the back. Two flares will launch at the extreme positive and
    /// negative angle. Three flares will launch at extreme angles plus straight back. Four or more will divvy it up equally.
    fn launchFlare(w: &mut Now, me: Obj, this: Idx<Self>, i: u32) {
        let d = data::<CountermeasuresBehaviorModuleData>(w, this);
        let (template, volleySize) = (rules(w).knownTemplate(&d.m_flareTemplateName), d.m_volleySize as Real);
        let (Some(physics), true) = (w[me].m_physics, template.is_some()) else { return };
        let ratio = if volleySize != 1.0 { i as Real / (volleySize - 1.0) * 2.0 - 1.0 } else { 0.0 };
        // Calculate the angle to fire the flare by taking the facing angle and rotating it and then scaling it by it's velocity (if it's moving).
        let dir = w[me].getTransformMatrix().Get_X_Vector();
        let mut flareVector = Vector2::new(dir.X, dir.Y);
        flareVector.Normalize();
        flareVector.Rotate(ratio * d.m_volleyArcAngle);
        let (orientation, pos, itsVelocity) = (w[me].getOrientation(), *w[me].getPosition(), w[physics].m_vel);
        let mut velocity = w[physics].getVelocityMagnitude();
        if velocity < perStep(w, 1.0) {
            velocity = perStep(w, -10.0)
        }
        let velocity = velocity * d.m_volleyVelocityFactor;
        let team = Object::getControllingPlayer(w, me).and_then(|player| w[player].m_defaultTeam);
        let flare = TheThingFactory_newObject(w, template, team);
        let id = w.getID(flare);
        w[this].m_counterMeasures.push(id);
        let mut w = w.be(flare);
        setPosition(&mut w, &pos);
        setOrientation(&mut w, orientation);
        if let Some(physics) = w[flare].m_physics.map(|it| w.mine(it)) {
            // transferVelocityTo
            w[physics].m_vel += itsVelocity;
            w[physics].m_velMag = INVALID_VEL_MAG;
            PhysicsBehavior::applyMotiveForce(&mut w, physics, &Coord3D { x: flareVector.X * velocity, y: flareVector.Y * velocity, z: 0.0 })
        }
    }
}

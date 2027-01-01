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

//! Translated to Rust and changed: SlowDeathBehavior.cpp: whoever dies lies there for a while, or is flung into the air, sinks into the ground and goes. What it leaves behind and what bursts meanwhile the files say, for the beginning, the middle and the end.

use crate::*;
use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use math::basetype::PI;
use math::wwmath::WWMath;
use moving::PhysicsBehaviorMembers;
use object::*;

const BEGIN_MIDPOINT_RATIO: Real = 0.35;
const END_MIDPOINT_RATIO: Real = 0.65;

fields! {
    #[derive(Clone)]
    pub struct SlowDeathBehavior : UpdateModule, version 1 {
        /// Frame to be sunken into the ground on
        m_sinkFrame: u32, save;
        /// The midpoint is between .35 through life and .65 through life
        m_midpointFrame: u32, save;
        m_destructionFrame: u32, save;
        /// used to speedup deaths when needed to improve game performance.
        m_acceleratedTimeScale: Real = 1.0, save;
        m_flags: u32, save;
    }
}
class!(SlowDeathBehavior = classes::SLOW_DEATH_BEHAVIOR, private, open, is UpdateModule BehaviorModule);

impl SlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|w, this| Self::update(w, this.cast())),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        onDie: Some(|w, this, damageInfo| {
            if let Some(this) = w.down(this) {
                Self::onDie(w, this, damageInfo)
            }
        }),
        ..ModuleClass::of::<Self>()
    };

    fn isDieApplicable(w: &W, obj: Obj, this: Idx<Self>, damageInfo: &DamageInfo) -> bool {
        isDieApplicable(w, &data::<SlowDeathBehaviorModuleData>(w, this).m_dieMuxData, obj, damageInfo)
    }
    /// Calculating how far past dead we were allows us to pick more spectacular deaths when severly killed, and more sedate ones when only slightly killed.
    /// eg ( 200 hp max, had 10 left, took 50 damage, 40 overkill, (40/200) * 100 = 20 overkill %)
    fn getProbabilityModifier(w: &W, obj: Obj, this: Idx<Self>, damageInfo: &DamageInfo) -> i32 {
        let d = data::<SlowDeathBehaviorModuleData>(w, this);
        let overkillDamage = (damageInfo.out.m_actualDamageDealt - damageInfo.out.m_actualDamageClipped) as i32;
        // Debris has no health: 0 / 0, of which the original's _ftol makes 0 and not the smallest int.
        let maxHealth = Object::getActiveBody(w, obj).map_or(0.0, |body| w[body].m_maxHealth);
        let overkillModifier = (overkillDamage as Real / maxHealth * d.m_modifierBonusPerOverkillPercent) as i32;
        d.m_probabilityModifier.wrapping_add(overkillModifier).max(1)
    }

    fn onDie(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let Some(obj) = w.owner::<_, Object>(this) else { return };
        if !Self::isDieApplicable(w, obj, this, damageInfo) {
            return;
        }
        if let Some(ai) = w[obj].m_ai {
            // has another AI already handled us. (hopefully another SlowDeathBehavior)
            if w[ai].m_isAiDead {
                return;
            }
            let mut him = w.be(obj);
            let ai = him.mine(ai);
            AIUpdateInterface_markAsDead(&mut him, ai)
        }
        // deselect this unit for all players.
        GameLogic_deselectObject(w, obj);
        Self::beginOneOfThem(w, obj, damageInfo)
    }
    /// Of the slow deaths that go with this damage one is chosen by chance, and begins.
    pub fn beginOneOfThem(w: &mut Now, obj: Obj, damageInfo: &DamageInfo) {
        let all: Vec<Idx<Self>> =
            w[obj].m_behaviors.iter().filter_map(|module| w.down(*module)).filter(|it| Self::isDieApplicable(w, obj, *it, damageInfo)).collect();
        let total = all.iter().map(|it| Self::getProbabilityModifier(w, obj, *it, damageInfo)).sum();
        // this returns a value from 1...total, inclusive
        let mut roll = w.int(1, total);
        for it in all {
            roll -= Self::getProbabilityModifier(w, obj, it, damageInfo);
            if roll <= 0 {
                return Self::begin(w, obj, it, damageInfo);
            }
        }
    }
    /// beginSlowDeath of whatever class it is
    fn begin(w: &mut Now, obj: Obj, this: Idx<Self>, damageInfo: &DamageInfo) {
        match this.class() {
            classes::HELICOPTER_SLOW_DEATH_BEHAVIOR => notYet("HelicopterSlowDeathBehavior.beginSlowDeath"),
            classes::JET_SLOW_DEATH_BEHAVIOR => notYet("JetSlowDeathBehavior.beginSlowDeath"),
            classes::NEUTRON_MISSILE_SLOW_DEATH_BEHAVIOR => notYet("NeutronMissileSlowDeathBehavior.beginSlowDeath"),
            classes::BATTLE_BUS_SLOW_DEATH_BEHAVIOR => notYet("BattleBusSlowDeathBehavior.beginSlowDeath"),
            _ => {}
        }
        Self::beginSlowDeath(w, obj, this, damageInfo)
    }

    /// How fast all die is a setting of the picture in the original, for slow machines, and always 1 in a room: here it is 1 for all.
    pub fn beginSlowDeath(w: &mut Now, obj: Obj, this: Idx<Self>, _: &DamageInfo) {
        if w[this].isSlowDeathActivated() {
            return;
        }
        let (d, now) = (data::<SlowDeathBehaviorModuleData>(w, this), w.getFrame());
        let (mut sink, mut midpoint, mut destruction);
        if Object::isKindOf(w, obj, KindOfType::KINDOF_HULK) && TheGameLogic_getHulkMaxLifetimeOverride(w).is_some() {
            // Scripts don't want hulks around, so start sinking immediately!
            let second = frames(w, LOGICFRAMES_PER_SECOND);
            (sink, midpoint, destruction) = (1, second / 2 + 1, second + 1)
        } else {
            let within = |w: &mut Now, delay: u32, variance: u32| (delay.wrapping_add(w.int(0, variance as i32) as u32)) as Real as u32;
            sink = within(w, d.m_sinkDelay, d.m_sinkDelayVariance);
            destruction = within(w, d.m_destructionDelay, d.m_destructionDelayVariance);
            midpoint = w.int((BEGIN_MIDPOINT_RATIO * destruction as Real) as i32, (END_MIDPOINT_RATIO * destruction as Real) as i32) as u32
        }
        w[this].m_acceleratedTimeScale = 1.0;

        // when the first of these counters wants to trigger....
        let mut sleep = sink.min(destruction).min(midpoint);
        if d.m_flingForce > 0.0 {
            Self::flingIntoAir(w, obj, this, d);
            sleep = UPDATE_SLEEP_NONE
        }
        (sink, midpoint, destruction) = (sink + now, midpoint + now, destruction + now);
        let it = &mut w[this];
        (it.m_sinkFrame, it.m_midpointFrame, it.m_destructionFrame) = (sink, midpoint, destruction);
        it.setFlag(SlowDeathBehavior_SLOW_DEATH_ACTIVATED);
        {
            let mut me = w.be(obj);
            let mine = me.mine(this);
            me.awaken(mine, now + sleep.max(UPDATE_SLEEP_NONE))
        }
        Self::doPhaseStuff(w, obj, d, SlowDeathPhaseType::SDPHASE_INITIAL)
    }

    fn flingIntoAir(w: &mut Now, obj: Obj, this: Idx<Self>, d: &SlowDeathBehaviorModuleData) {
        // Just in case this is a stingersoldier or other HELD object, lets set them free so they will fly with their own physics during slow death
        if w[obj].isDisabledByType(DisabledType::DISABLED_HELD) {
            notYet("SlavedUpdate.onSlaverDie")
        }
        let Some(physics) = w[obj].m_physics else { return };
        // make sure we are at least a bit above the ground
        const MIN_ALTITUDE: Real = 1.0;
        if Object::getHeightAboveTerrain(w, obj) < MIN_ALTITUDE {
            let mut pos = *w[obj].getPosition();
            pos.z += MIN_ALTITUDE;
            setPosition(&mut w.be(obj), &pos)
        }
        let force = calcRandomForce(w, -PI, d.m_flingForce, d.m_flingForce + d.m_flingForceVariance, d.m_flingPitch, d.m_flingPitch + d.m_flingPitchVariance);
        let extraFriction = -3.0 * (1.0 / stepsPerSecond(w) as Real);
        let mut me = w.be(obj);
        let physics = me.mine(physics);
        me[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_TO_FALL, true);
        PhysicsBehavior::applyForce(&mut me, physics, &force);
        me[physics].m_extraBounciness = -1.0; // we don't want this guy to bounce at all
        me[physics].m_extraFriction = extraFriction; // reduce his ground friction a bit
        me[physics].setFlag(PhysicsBehavior_PhysicsFlagsType::ALLOW_BOUNCE, true);
        PhysicsBehavior::setAngles(&mut me, WWMath::Atan2(force.y, force.x), 0.0, 0.0);
        w[obj].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_EXPLODED_FLAILING, true);
        w[this].setFlag(SlowDeathBehavior_FLUNG_INTO_AIR)
    }

    /// One of its effects, one of its wrecks and one of its weapons for this part of its death, each by chance
    pub fn doPhaseStuff(w: &mut Now, obj: Obj, d: &SlowDeathBehaviorModuleData, sdphase: SlowDeathPhaseType) {
        if d.m_maskOfLoadedEffects == 0 {
            return; // has no ocl, fx, or weapons.
        }
        let phase = sdphase.0 as usize;
        if let Some(fx) = oneOf(w, &d.m_fx[phase]) {
            seen::effect(&mut w.be(obj), obj, fx)
        }
        if let Some(ocl) = oneOf(w, &d.m_ocls[phase]) {
            createForObject(w, ocl, obj, None, 0);
        }
        if let Some(weapon) = oneOf(w, &d.m_weapons[phase]) {
            let pos = *w[obj].getPosition();
            TheWeaponStore_createAndFireTempWeapon(w, weapon, Some(obj), &pos)
        }
    }
    /// The same from its own turn
    fn phase(w: &mut W, this: Mine<Self>, sdphase: SlowDeathPhaseType) {
        let (me, d) = (w.me().idx(), data::<SlowDeathBehaviorModuleData>(w, this.idx()));
        if d.m_maskOfLoadedEffects != 0 {
            let this = this.idx();
            w.then(rank::MAKE, me, move |w| Self::doPhaseStuff(w, me, data::<SlowDeathBehaviorModuleData>(w, this), sdphase))
        }
    }

    pub fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (d, now, me) = (data::<SlowDeathBehaviorModuleData>(w, this.idx()), w.getFrame(), w.me());
        use ModelConditionFlagType as Flag;
        if w[this].hasFlag(SlowDeathBehavior_FLUNG_INTO_AIR) && !w[this].hasFlag(SlowDeathBehavior_BOUNCED) {
            let isDown = !Object::isAboveTerrain(w, me.idx());
            let it = &mut w[this];
            (it.m_sinkFrame, it.m_midpointFrame, it.m_destructionFrame) = (it.m_sinkFrame + 1, it.m_midpointFrame + 1, it.m_destructionFrame + 1);
            if isDown {
                it.setFlag(SlowDeathBehavior_BOUNCED);
                w[me].m_modelCondition.set(Flag::MODELCONDITION_EXPLODED_FLAILING, false);
                w[me].m_modelCondition.set(Flag::MODELCONDITION_EXPLODED_BOUNCING, true)
            }
            // Here we want to make sure we die if we collide with a tree on the way down
            let tree = w[me].m_physics.and_then(|physics| w.findObjectByID(w[w.mine(physics)].m_lastCollidee));
            if tree.is_some_and(|tree| Object::isKindOf(w, tree, KindOfType::KINDOF_SHRUBBERY)) {
                hold(w);
                w[me].m_modelCondition.set(Flag::MODELCONDITION_EXPLODED_FLAILING, false);
                w[me].m_modelCondition.set(Flag::MODELCONDITION_EXPLODED_BOUNCING, false);
                w[me].m_modelCondition.set(Flag::MODELCONDITION_PARACHUTING, true); // looks like he is snagged in a tree
                let mut pos = *w[me].getPosition();
                pos.z -= d.m_sinkRate * frames(w, 50) as Real; // make him sink faster
                setPosition(w, &pos);
                if !Object::isAboveTerrain(w, me.idx()) {
                    destroyMyself(w)
                }
            }
        }
        if now >= w[this].m_sinkFrame && d.m_sinkRate > 0.0 {
            // disable Physics (if any) so that we can control the sink...
            hold(w);
            let mut pos = *w[me].getPosition();
            pos.z -= d.m_sinkRate / w[this].m_acceleratedTimeScale;
            setPosition(w, &pos)
        }
        if now >= w[this].m_midpointFrame && !w[this].hasFlag(SlowDeathBehavior_MIDPOINT_EXECUTED) {
            Self::phase(w, this, SlowDeathPhaseType::SDPHASE_MIDPOINT);
            w[this].setFlag(SlowDeathBehavior_MIDPOINT_EXECUTED)
        }
        if now >= w[this].m_destructionFrame {
            Self::phase(w, this, SlowDeathPhaseType::SDPHASE_FINAL);
            destroyMyself(w)
        }
        UPDATE_SLEEP_NONE
    }

    fn setFlag(&mut self, flag: i32) {
        self.m_flags |= 1 << flag
    }
    fn hasFlag(&self, flag: i32) -> bool {
        self.m_flags & 1 << flag != 0
    }
    pub fn isSlowDeathActivated(&self) -> bool {
        self.hasFlag(SlowDeathBehavior_SLOW_DEATH_ACTIVATED)
    }
}

/// setDisabled( DISABLED_HELD ) of whose turn it is
fn hold(w: &mut W) {
    let me = w.me();
    if !w[me].isDisabledByType(DisabledType::DISABLED_HELD) {
        let me = me.idx();
        w.then(rank::ORDER, me, move |w| Object_setDisabledUntil(w, me, DisabledType::DISABLED_HELD, UPDATE_SLEEP_FOREVER))
    }
}
/// The object of whose turn it is goes at the end of the frame.
pub fn destroyMyself(w: &mut W) {
    let me = w.me().idx();
    w.then(rank::MAKE, me, move |w| TheGameLogic_destroyObject(w, me))
}
/// One of a list by chance. Nothing is drawn for an empty one, and what is drawn may be nothing.
fn oneOf<T>(w: &mut Now, all: &[Ref<T>]) -> Option<Ref<T>> {
    if all.is_empty() {
        return None;
    }
    let i = w.int(0, all.len() as i32 - 1);
    Some(all[i as usize]).filter(|it| it.is_some())
}

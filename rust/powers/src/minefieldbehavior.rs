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

//! Translated to Rust and changed: MinefieldBehavior.cpp and MinefieldBehavior.h: a mine field: several mines in one thing, each going off when somebody steps on it who should not, and perhaps growing again.

use crate::*;
use damage::*;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, sqr};
use math::wwmath::WWMath;
use object::*;
use xfer::{Saved, Snapshot, Xfer, saved_fields, xferVersion};

pub const MAX_IMMUNITY: usize = 3;

fields! {
    #[derive(Clone)]
    pub struct MinefieldBehavior_DetonatorInfo, state {
        id: ObjectID = ObjectID::INVALID_ID, state;
        /// where
        place: Coord3D, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct MinefieldBehavior_ImmuneInfo, state {
        id: ObjectID = ObjectID::INVALID_ID, state;
        collideTime: u32, state;
    }
}

saved_fields! { MinefieldBehavior_ImmuneInfo { id collideTime } }
fields! {
    #[derive(Clone)]
    pub struct MinefieldBehavior : UpdateModule, state {
        m_virtualMinesRemaining: u32, state;
        m_nextDeathCheckFrame: u32, state;
        m_scootFramesLeft: u32, state;
        m_scootVel: Coord3D, state;
        m_scootAccel: Coord3D, state;
        m_ignoreDamage: bool, state;
        m_regenerates: bool, state;
        m_draining: bool, state;
        m_immunes: [MinefieldBehavior_ImmuneInfo; MAX_IMMUNITY], state;
        m_detonators: Vec<MinefieldBehavior_DetonatorInfo>, state;
    }
}
impl Snapshot for MinefieldBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_virtualMinesRemaining.xfer(xfer)?;
        self.m_nextDeathCheckFrame.xfer(xfer)?;
        self.m_scootFramesLeft.xfer(xfer)?;
        self.m_scootVel.xfer(xfer)?;
        self.m_scootAccel.xfer(xfer)?;
        self.m_ignoreDamage.xfer(xfer)?;
        self.m_regenerates.xfer(xfer)?;
        self.m_draining.xfer(xfer)?;
        xfer::fixed::<u8, _, _>(&mut self.m_immunes, xfer)
    }
}
class!(MinefieldBehavior = classes::MINEFIELD_BEHAVIOR, private, is UpdateModule BehaviorModule);

/// detonations never put our health below this, since we probably auto-regen
const MIN_HEALTH: Real = 0.1;

impl MinefieldBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<MinefieldBehaviorModuleData>(w, this);
            let me = own::<Self>(this);
            (w[me].m_regenerates, w[me].m_virtualMinesRemaining) = (data.m_regenerates, data.m_numVirtualMines);
            // mines aren't auto-acquirable
            let object = w.me();
            w[object].setStatus(ObjectStatusTypes::OBJECT_STATUS_NO_ATTACK_FROM_AI, true);
            constructAsleep(w, this, UPDATE_SLEEP_NONE)
        }),
        update: Some(|w, this| Self::update(w, this.cast())),
        onDie: Some(|w, _, _| {
            let me = w.me().idx();
            TheGameLogic_destroyObject(w, me)
        }),
        onDamage: Some(|w, this, damageInfo| Self::onDamage(w, own(this), damageInfo)),
        onHealing: Some(|w, this, damageInfo| Self::onDamage(w, own(this), damageInfo)),
        onCollide: Some(|w, this, other, _, _| {
            if let Some(other) = other {
                Self::onCollide(w, this.cast(), other)
            }
        }),
        ..ModuleClass::of::<Self>()
    };

    fn calcSleepTime(w: &W, this: Mine<Self>) -> SleepTime {
        let it = &w[this];
        // if we're draining, scooting, or if there is anybody in our immulity monitoring we have to update every frame
        if it.m_draining || it.m_scootFramesLeft > 0 || it.m_immunes.iter().any(|immune| immune.id != ObjectID::INVALID_ID) {
            return UPDATE_SLEEP_NONE;
        }
        // sleep until the next death check frame we already have figured outif we care about it (that is, when our creator dies)
        if it.m_regenerates && data::<MinefieldBehaviorModuleData>(w, this.idx()).m_stopsRegenAfterCreatorDies {
            return it.m_nextDeathCheckFrame.wrapping_sub(w.getFrame()).clamp(1, UPDATE_SLEEP_FOREVER);
        }
        UPDATE_SLEEP_FOREVER
    }

    fn update(w: &mut W, this: Mine<Self>) -> SleepTime {
        let (me, now) = (w.me(), w.getFrame());
        let data = data::<MinefieldBehaviorModuleData>(w, this.idx());
        if w[this].m_scootFramesLeft > 0 {
            Self::scoot(w, this)
        }
        // check for expired immunities.
        for at in 0..MAX_IMMUNITY {
            let MinefieldBehavior_ImmuneInfo { id, collideTime } = w[this].m_immunes[at];
            if id != ObjectID::INVALID_ID && (w.findObjectByID(id).is_none() || now > collideTime + frames(w, 2)) {
                w[this].m_immunes[at] = MinefieldBehavior_ImmuneInfo::default() // he's dead, jim.
            }
        }
        // check to see if the building that made me is gone, and whether therefore, I should go
        if now >= w[this].m_nextDeathCheckFrame && w[this].m_regenerates && data.m_stopsRegenAfterCreatorDies {
            w[this].m_nextDeathCheckFrame = now + data.m_creatorDeathCheckRate;
            let producer = w[me].m_producerID;
            if producer != ObjectID::INVALID_ID && w.findObjectByID(producer).is_none_or(|producer| w[producer].isEffectivelyDead()) {
                (w[this].m_regenerates, w[this].m_draining) = (false, true);
                let me = me.idx();
                w.then(rank::ORDER, me, move |w| AutoHealBehavior_stopHealing(w, me))
            }
        }
        if w[this].m_draining
            && let Some(body) = Object::getActiveBody(w, me.idx())
        {
            let m_amount = w[body].m_maxHealth * data.m_healthPercentToDrainPerSecond / stepsPerSecond(w) as Real;
            let m_sourceID = w.getID(me.idx());
            hit(w, me.idx(), DamageInfoInput { m_amount, m_sourceID, m_damageType: DamageType::DAMAGE_UNRESISTABLE, ..Default::default() })
        }
        Self::calcSleepTime(w, this)
    }
    /// From where it was thrown to where it lies, along the ground
    fn scoot(w: &mut W, this: Mine<Self>) {
        let mut pt = *w[w.me()].getPosition();
        let (accel, vel) = (w[this].m_scootAccel, &mut w[this].m_scootVel);
        (vel.x, vel.y, vel.z) = (vel.x + accel.x, vel.y + accel.y, vel.z + accel.z);
        (pt.x, pt.y, pt.z) = (pt.x + vel.x, pt.y + vel.y, pt.z + vel.z);
        // srj sez: scooting mines always go on the highest layer.
        let layer = TerrainLogic_getHighestLayerForDestination(w, &Coord3D { z: 99999.0, ..pt });
        let me = w.me();
        w[me].m_layer = layer;
        let mut ground = TerrainLogic_getLayerHeight(w, pt.x, pt.y, layer);
        if layer != PathfindLayerEnum::LAYER_GROUND {
            ground += 1.0 // ensure we are slightly above the bridge, to account for fudge & sloppy art
        }
        if pt.z < ground || w[this].m_scootFramesLeft <= 1 {
            pt.z = ground
        }
        setPosition(w, &pt);
        w[this].m_scootFramesLeft -= 1
    }

    fn detonateOnce(w: &mut Now, this: Idx<Self>, position: &Coord3D) {
        let data = data::<MinefieldBehaviorModuleData>(w, this);
        let Some(me) = w.owner::<_, Object>(this) else { return };
        if data.m_detonationWeapon.is_some() {
            TheWeaponStore_createAndFireTempWeapon(w, data.m_detonationWeapon, Some(me), position)
        }
        w[this].m_virtualMinesRemaining = w[this].m_virtualMinesRemaining.saturating_sub(1);
        let left = w[this].m_virtualMinesRemaining;
        if !w[this].m_regenerates && left == 0 {
            TheGameLogic_destroyObject(w, me)
        } else if let Some(body) = Object::getActiveBody(w, me) {
            let desired = left as Real / data.m_numVirtualMines as Real * w[body].m_maxHealth;
            let desired = if desired < MIN_HEALTH { MIN_HEALTH } else { desired };
            let amount = w[body].m_currentHealth - desired;
            if amount > 0.0 {
                Self::loseHealth(w, this, me, amount)
            }
        }
        Self::showEmpty(w, me, left == 0);
        createForObject(w, data.m_ocl, me, Some(me), 0);
    }
    /// can't use internalChangeHealth, AutoHeal won't work unless we go thru normal damage stuff
    fn loseHealth(w: &mut Now, this: Idx<Self>, me: Obj, m_amount: Real) {
        w[this].m_ignoreDamage = true;
        let m_sourceID = w.getID(me);
        let in_ =
            DamageInfoInput { m_damageType: DamageType::DAMAGE_UNRESISTABLE, m_deathType: DeathType::DEATH_NONE, m_sourceID, m_amount, ..Default::default() };
        Object::attemptDamage(w, me, &mut DamageInfo { in_, ..Default::default() });
        w[this].m_ignoreDamage = false
    }
    fn showEmpty(w: &mut Now, me: Obj, isEmpty: bool) {
        w[me].m_modelCondition.set(ModelConditionFlagType::MODELCONDITION_RUBBLE, isEmpty);
        w[me].setStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED, isEmpty)
    }

    fn onCollide(w: &mut W, this: Mine<Self>, other: Obj) {
        if w[other].isEffectivelyDead() || w[this].m_virtualMinesRemaining == 0 {
            return;
        }
        let (me, now, id) = (w.me(), w.getFrame(), w.getID(other));
        let data = data::<MinefieldBehaviorModuleData>(w, this.idx());
        // is this guy in our immune list? must always do this check FIRST so that 'collideTime' is updated...
        if let Some(immune) = w[this].m_immunes.iter_mut().find(|immune| immune.id == id) {
            immune.collideTime = now;
            return;
        }
        // infantry+dozer=worker.
        if !data.m_workersDetonate && Object::isKindOf(w, other, KindOfType::KINDOF_INFANTRY) && Object::isKindOf(w, other, KindOfType::KINDOF_DOZER) {
            return;
        }
        // are we active?
        if data.m_detonatedBy & 1 << Object::getRelationship(w, me.idx(), other).0 == 0 || w[this].m_scootFramesLeft > 0 {
            return;
        }
        // things that are in the process of clearing mines are immune to mine detonation, even if we aren't the specific mine they are trying to clear. (however, they must have a real mine they area trying to clear... it's possible
        // they could be trying to clear a position where there is no mine, in which case we grant them no immunity, muwahahaha)
        if isClearingAMine(w, other) {
            // mine-clearers are granted immunity to us for as long as they continuously collide, even if no longer clearing mines.
            if let Some(immune) = w[this].m_immunes.iter_mut().find(|immune| immune.id == ObjectID::INVALID_ID) {
                (immune.id, immune.collideTime) = (id, now);
                // wake up
                let sleep = Self::calcSleepTime(w, this);
                setWakeFrame(w, this, sleep)
            }
            return;
        }
        // if we detonated another one nearby, we have to move a little bit to detonate another one.
        let at = *w[other].getPosition();
        let far = data.m_repeatDetonateMoveThresh * data.m_repeatDetonateMoveThresh;
        match w[this].m_detonators.iter_mut().find(|it| it.id == id) {
            // too close. punt for now.
            Some(it) if sqr(at.x - it.place.x) + sqr(at.y - it.place.y) + sqr(at.z - it.place.z) <= far => return,
            // far enough. update the loc, then break out and blow up.
            Some(it) => it.place = at,
            None => w[this].m_detonators.push(MinefieldBehavior_DetonatorInfo { id, place: at }),
        }
        let mut detPt = at;
        w[me].m_geometryInfo.clipPointToFootprint(w[me].getPosition(), &mut detPt);
        let it = this.idx();
        w.then(rank::DAMAGE, me.idx(), move |w| {
            // Others may have set off the last one in the same step.
            if w[it].m_virtualMinesRemaining > 0 {
                Self::detonateOnce(&mut w.be(me.idx()), it, &detPt)
            }
        })
    }

    /// detonate as many times as neccessary for our virtual mine count to match our health
    fn onDamage(w: &mut Now, this: Idx<Self>, damageInfo: &DamageInfo) {
        let data = data::<MinefieldBehaviorModuleData>(w, this);
        let Some(me) = w.owner::<_, Object>(this).filter(|_| !w[this].m_ignoreDamage) else { return };
        let Some(body) = Object::getActiveBody(w, me) else { return };
        let (isHealing, isOwn) = (
            damageInfo.in_.m_damageType == DamageType::DAMAGE_HEALING,
            damageInfo.in_.m_sourceID == w.getID(me) && damageInfo.in_.m_damageType == DamageType::DAMAGE_UNRESISTABLE,
        );
        loop {
            let expected = data.m_numVirtualMines as Real * w[body].m_currentHealth / w[body].m_maxHealth;
            let expected = if isHealing { REAL_TO_INT_FLOOR(expected) } else { REAL_TO_INT_CEIL(expected) } as u32;
            let expected = expected.min(data.m_numVirtualMines);
            let left = w[this].m_virtualMinesRemaining;
            if left < expected {
                w[this].m_virtualMinesRemaining = expected
            } else if left == expected {
                break;
            } else if w[this].m_draining && isOwn {
                // don't detonate.... just ditch a mine
                w[this].m_virtualMinesRemaining -= 1
            } else {
                let pos = *w[me].getPosition();
                Self::detonateOnce(w, this, &pos)
            }
        }
        let isEmpty = w[this].m_virtualMinesRemaining == 0;
        if isEmpty && w[this].m_regenerates && w[body].m_currentHealth < MIN_HEALTH {
            // oops, if someone did weapon damage they may have nuked our health to zero, which would be bad if we regen. prevent this. (srj)
            let missing = MIN_HEALTH - w[body].m_currentHealth;
            ActiveBody::internalChangeHealth(w, me, body, missing)
        }
        Self::showEmpty(w, me, isEmpty)
    }

    /// LandMineInterface: somebody has cleared it.
    pub fn disarm(w: &mut Now, this: Idx<Self>) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        if !w[this].m_regenerates {
            return TheGameLogic_destroyObject(w, me);
        }
        if let Some(body) = Object::getActiveBody(w, me) {
            let amount = w[body].m_currentHealth - MIN_HEALTH;
            Self::loseHealth(w, this, me, amount)
        }
        w[this].m_virtualMinesRemaining = 0;
        Self::showEmpty(w, me, true)
    }

    /// LandMineInterface: it flies or slides from where it is thrown to its place.
    pub fn setScootParms(w: &mut Now, this: Idx<Self>, start: &Coord3D, end: &Coord3D) {
        let Some(me) = w.owner::<_, Object>(this) else { return };
        let end = Coord3D { z: groundHeight(w, end.x, end.y), ..*end };
        let gravity = rules(w).TheGlobalData.m_gravity;
        let mut time = data::<MinefieldBehaviorModuleData>(w, this).m_scootFromStartingPointTime;
        if start.z > end.z {
            // figure out how long it will take to fall, and replace scoot time with that. we can scoot after we land, but don't want to stop scooting before we land
            let falling = REAL_TO_INT_CEIL(WWMath::Sqrt(2.0 * (start.z - end.z) / gravity.abs())) as u32;
            time = time.max(falling)
        }
        let (dx, dy, dz) = (end.x - start.x, end.y - start.y, end.z - start.z);
        let dist = WWMath::Sqrt(dx * dx + dy * dy);
        let isNear = dist <= 0.1;
        if time == 0 || isNear && dz.abs() <= 0.1 {
            w[this].m_scootFramesLeft = 0;
            return setPosition(&mut w.be(me), &end);
        }
        // x = x0 + vt + 0.5at^2, thus 2(dx - vt)/t^2 = a
        let t = time as Real;
        let speed = dist / t;
        let accel = (2.0 * (dist - speed * t) / (t * t)).abs();
        let (x, y) = if isNear { (0.0, 0.0) } else { (dx / dist, dy / dist) };
        let it = &mut w[this];
        (it.m_scootVel.x, it.m_scootVel.y) = (x * speed, y * speed);
        it.m_scootAccel = Coord3D { x: -x * accel, y: -y * accel, z: gravity };
        it.m_scootFramesLeft = time;
        setPosition(&mut w.be(me), start);
        // we need to wake ourselves up because we could be lying here sleeping forever
        wake(w, me, this, UPDATE_SLEEP_NONE)
    }
}
/// AIUpdateInterface::isClearingMines, and it has one
fn isClearingAMine(w: &W, who: Obj) -> bool {
    let Some(ai) = w[who].m_ai else { return false };
    // if we are attacking with an anti-mine weapon, we are clearing mines, regardless of our target.
    let weapon = w[who].getCurrentWeapon().map(|weapon| &rules(w).TheWeaponStore[w[weapon].m_template]);
    w[who].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING)
        && weapon.is_some_and(|weapon| weapon.m_antiMask & WeaponAntiMaskType::WEAPON_ANTI_MINE.0 as u32 != 0)
        && w.findObjectByID(w[ai].m_stateMachine.m_goalObjectID).is_some()
}

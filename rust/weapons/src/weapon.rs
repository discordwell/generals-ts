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

//! Translated to Rust and changed: Weapon.cpp: whether a weapon reaches somebody, when it may fire, and a shot: with a projectile, at once, or in a later frame. Whom a shot hits stands in weaponstore.rs.
//!
//! Whoever fires has his turn, or it is a deed: `w.me()` is the one who shoots. What the shot does to others is a deed.

use crate::*;
use damage::ObjectDamage;
use enums::*;
use math::basetype::{Coord3D, PI, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, REAL_TO_UNSIGNEDINT, RTS, sqr};
use math::matrix3d::Matrix3D;
use math::trig::{Cos, Sin, Sqrt};
use math::wwmath::WWMath;
use members::members;
use object::*;

pub const NO_MAX_SHOTS_LIMIT: i32 = 0x7fffffff;
const ATTACK_RANGE_CALC_TYPE: DistanceCalculationType = DistanceCalculationType::FROM_BOUNDINGSPHERE_2D;

/// A weapon that is fired: somebody's, or one that is made for a single shot (WeaponStore::createAndFireTempWeapon).
pub enum Gun<'a> {
    His(Mine<Weapon>),
    Temp(&'a mut Weapon),
}
impl Gun<'_> {
    fn get<'b>(&'b self, w: &'b W) -> &'b Weapon {
        match self {
            Gun::His(weapon) => &w[*weapon],
            Gun::Temp(weapon) => weapon,
        }
    }
    fn get_mut<'b>(&'b mut self, w: &'b mut W) -> &'b mut Weapon {
        match self {
            Gun::His(weapon) => &mut w[*weapon],
            Gun::Temp(weapon) => weapon,
        }
    }
}

/// How it is fired: what WeaponTemplate::fireWeaponTemplate is given beside the target.
#[derive(Clone, Copy, Default)]
pub struct Firing {
    pub isProjectileDetonation: bool,
    pub ignoreRanges: bool,
    pub extraBonusFlags: u32,
    /// A flare bursts without doing any damage.
    pub isHarmless: bool,
}

fn isOutOfReach(t: &WeaponTemplate, bonus: &WeaponBonus, distSqr: Real, how: &Firing) -> bool {
    // Only perform this check if the weapon isn't a leech range weapon (which can have unlimited range!)
    (!t.m_leechRangeWeapon && distSqr > sqr(t.getAttackRange(bonus))) || (distSqr < sqr(t.getMinimumAttackRange()) && !how.isProjectileDetonation)
}
/// BRIDGE: they have 2 target points at either end, the nearer one counts.
fn distanceSqrToTarget(w: &W, source: Obj, target: Obj) -> (Real, Coord3D) {
    if Object::isKindOf(w, target, KindOfType::KINDOF_BRIDGE)
        && let Some(points) = TerrainLogic_getBridgeAttackPoints(w, target)
    {
        let [one, two] = points.map(|pos| (getDistanceSquaredToPos(w, source, &pos, ATTACK_RANGE_CALC_TYPE), pos));
        return if one.0 > two.0 { two } else { one };
    }
    (getDistanceSquared(w, source, target, ATTACK_RANGE_CALC_TYPE), *w[target].getPosition())
}

#[members]
impl Weapon {
    /// Weapons start empty; you must reload before use. (however, there is no delay for reloading the first time.)
    pub fn new(w: &W, m_template: WeaponTemplateRef, m_wslot: WeaponSlotType) -> Weapon {
        let t = &rules(w).TheWeaponStore[m_template];
        Weapon {
            m_template,
            m_wslot,
            m_pitchLimited: t.m_minTargetPitch > -PI || t.m_maxTargetPitch < PI,
            m_numShotsForCurBarrel: t.m_shotsPerBarrel,
            m_suspendFXFrame: w.getFrame().wrapping_add(t.m_suspendFXDelay),
            ..Default::default()
        }
    }
    pub fn template<'a>(w: &W<'a>, this: Idx<Weapon>) -> &'a WeaponTemplate {
        &rules(w).TheWeaponStore[w[this].m_template]
    }
    pub fn isContactWeapon(w: &W, this: Idx<Weapon>) -> bool {
        Self::template(w, this).isContactWeapon()
    }

    /// The bonuses of who has it, with those of the container that hands on its own.
    pub fn computeBonus(w: &W, t: &WeaponTemplate, source: Obj, extraBonusFlags: u32) -> WeaponBonus {
        let mut bonus = WeaponBonus::default();
        let mut flags = w[source].m_weaponBonusCondition | extraBonusFlags;
        if let Some(container) = w[source].m_containedBy
            && let Some(theirContain) = w[container].m_contain
            && data::<OpenContainModuleData>(w, theirContain).m_weaponBonusPassedToPassengers
        {
            // Our entire weapon bonus flag set is passed on.
            flags |= w[container].m_weaponBonusCondition
        }
        if flags != 0 {
            rules(w).TheGlobalData.m_weaponBonusSet.appendBonuses(flags, &mut bonus);
            if let Some(extra) = &t.m_extraBonus {
                extra.appendBonuses(flags, &mut bonus)
            }
        }
        bonus
    }
    fn bonus(w: &W, this: Idx<Weapon>, source: Obj) -> WeaponBonus {
        Self::computeBonus(w, Self::template(w, this), source, 0)
    }
    /// we must pass the source object for these so that we can take the source's weapon bonuses, if any, into account. If what you want is to determine if you are within attack range, please call isWithinAttackRange instead.
    pub fn getAttackRange(w: &W, this: Idx<Weapon>, source: Obj) -> Real {
        Self::template(w, this).getAttackRange(&Self::bonus(w, this, source))
    }
    /// Returns the max distance between the centerpoints of source & victim for victim to be in range.
    pub fn getAttackDistance(w: &W, this: Idx<Weapon>, source: Obj, victimObj: Option<Obj>) -> Real {
        let range = Self::getAttackRange(w, this, source);
        let radius = |it: Obj| w[it].m_geometryInfo.getBoundingCircleRadius();
        victimObj.map_or(range, |victim| range + radius(source) + radius(victim))
    }
    pub fn getPrimaryDamageRadius(w: &W, this: Idx<Weapon>, source: Obj) -> Real {
        Self::template(w, this).getPrimaryDamageRadius(&Self::bonus(w, this, source))
    }
    fn isInRange(w: &W, this: Idx<Weapon>, source: Obj, distSqr: Real) -> bool {
        distSqr >= sqr(Self::template(w, this).getMinimumAttackRange()) && distSqr <= sqr(Self::getAttackRange(w, this, source))
    }
    pub fn isWithinAttackRange(w: &W, this: Idx<Weapon>, source: Obj, target: Obj) -> bool {
        // Note - only compare contact weapons with structures. If you do the collision check against vehicles, the attacker may get close enough to the vehicle to get crushed before it fires its weapon.  jba.
        // We're close enough to fire off ranged weapons -- but in the case of contact weapons we want to do a more detailed check to see if we're actually colliding with the target.
        Self::isInRange(w, this, source, Self::distanceSqrForRange(w, this, source, target))
            && (!Self::isContactWeapon(w, this)
                || !Object::isKindOf(w, target, KindOfType::KINDOF_STRUCTURE)
                || PartitionManager_doesCollide(w, source, target))
    }
    /// Of the two ends of a bridge the second one counts only where the first one is too far, and not where it is too near.
    fn distanceSqrForRange(w: &W, this: Idx<Weapon>, source: Obj, target: Obj) -> Real {
        let points = if Object::isKindOf(w, target, KindOfType::KINDOF_BRIDGE) { TerrainLogic_getBridgeAttackPoints(w, target) } else { None };
        let Some(points) = points else { return getDistanceSquared(w, source, target, ATTACK_RANGE_CALC_TYPE) };
        let [one, two] = points.map(|pos| getDistanceSquaredToPos(w, source, &pos, ATTACK_RANGE_CALC_TYPE));
        if one > sqr(Self::getAttackRange(w, this, source)) { two } else { one }
    }
    /// Is it made for somebody like him?
    pub fn isMadeFor(w: &W, this: Idx<Weapon>, victim: Obj) -> bool {
        Self::template(w, this).m_antiMask & getVictimAntiMask(w, victim) != 0
    }
    pub fn isPosWithinAttackRange(w: &W, this: Idx<Weapon>, source: Obj, pos: &Coord3D) -> bool {
        Self::isInRange(w, this, source, getDistanceSquaredToPos(w, source, pos, ATTACK_RANGE_CALC_TYPE))
    }
    pub fn isTargetWithinAttackRange(w: &W, this: Idx<Weapon>, source: Obj, target: Target) -> bool {
        match target {
            Target::Object(it) => Self::isWithinAttackRange(w, this, source, it),
            Target::Pos(pos) => Self::isPosWithinAttackRange(w, this, source, &pos),
        }
    }
    pub fn isTooClose(w: &W, this: Idx<Weapon>, source: Obj, target: Obj) -> bool {
        let minAttackRange = Self::template(w, this).getMinimumAttackRange();
        minAttackRange != 0.0 && getDistanceSquared(w, source, target, ATTACK_RANGE_CALC_TYPE) < sqr(minAttackRange)
    }
    /// Note - undersize by 1/4 of a pathfind cell, so that the goal is not teetering on the edge of firing range, and oversize where it is too close.  jba.
    pub fn isGoalPosWithinAttackRange(w: &W, this: Idx<Weapon>, source: Obj, goalPos: &Coord3D, target: Target) -> bool {
        let to = |pos: &Coord3D| getGoalDistanceSquaredToPos(w, source, goalPos, pos, ATTACK_RANGE_CALC_TYPE);
        let attackRangeSqr = sqr(Self::getAttackRange(w, this, source) - UNDERSIZE);
        let bridge = |it: Obj| Object::isKindOf(w, it, KindOfType::KINDOF_BRIDGE).then(|| TerrainLogic_getBridgeAttackPoints(w, it)).flatten();
        let distSqr = match target {
            Target::Pos(pos) => to(&pos),
            Target::Object(it) => match bridge(it) {
                Some([one, two]) => {
                    let distSqr = to(&one);
                    if distSqr > attackRangeSqr { to(&two) } else { distSqr }
                }
                None => getGoalDistanceSquared(w, source, goalPos, it, ATTACK_RANGE_CALC_TYPE),
            },
        };
        distSqr >= sqr(Self::template(w, this).getMinimumAttackRange() + UNDERSIZE) && distSqr <= attackRangeSqr
    }
    /// Used only by garrison contains that move objects around before doing the range check.
    pub fn isSourceObjectWithGoalPositionWithinAttackRange(w: &W, this: Idx<Weapon>, source: Obj, goalPos: &Coord3D, target: Target) -> bool {
        let distSqr = match target {
            Target::Object(it) => getGoalDistanceSquared(w, source, goalPos, it, ATTACK_RANGE_CALC_TYPE),
            Target::Pos(pos) => getGoalDistanceSquaredToPos(w, source, goalPos, &pos, ATTACK_RANGE_CALC_TYPE),
        };
        Self::isInRange(w, this, source, distSqr)
    }
    pub fn isWithinTargetPitch(w: &W, this: Idx<Weapon>, source: Obj, victim: Obj) -> bool {
        if Self::isContactWeapon(w, this) || !w[this].m_pitchLimited {
            return true;
        }
        let (src, dst) = (w[source].getPosition(), w[victim].getPosition());
        const ACCCEPTABLE_DZ: Real = 10.0;
        if (dst.z - src.z).abs() < ACCCEPTABLE_DZ {
            return true; // always good enough if dz is small, regardless of pitch
        }
        let (minPitch, maxPitch) = w[source].m_geometryInfo.calcPitches(src, &w[victim].m_geometryInfo, dst);
        // if there's any intersection between the the two pitch ranges, we're good to go.
        let t = Self::template(w, this);
        let isIn = |pitch: Real| pitch >= t.m_minTargetPitch && pitch <= t.m_maxTargetPitch;
        isIn(minPitch) || isIn(maxPitch) || (minPitch <= t.m_minTargetPitch && maxPitch >= t.m_maxTargetPitch)
    }
    /// Determine whether if source was at goalPos whether it would have clear line of sight.
    pub fn isClearGoalFiringLineOfSightTerrain(w: &W, source: Obj, goalPos: &Coord3D, target: Target) -> bool {
        // GS 1-6-03: Sorry, but we have to simplify this. If we take the actual projectile launch pos, then that point can change. Our height won't change.
        let origin = Coord3D { z: goalPos.z + w[source].m_geometryInfo.getMaxHeightAbovePosition(), ..*goalPos };
        let to = match target {
            Target::Object(victim) => w[victim].m_geometryInfo.getCenterPosition(w[victim].getPosition()),
            Target::Pos(pos) => pos,
        };
        TerrainLogic_isClearLineOfSight(w, &origin, &to)
    }

    /// Compute a target position from which 'source' can target 'target'. Note that this doesn't guarantee that source can actually move to the location, it just guarantees that the target position is plausibly within attack range.
    /// With `true` it is a place on the line between them, in range: an aircraft that can stop in the air then looks for one where nobody else is (Pathfinder_adjustTargetDestination).
    pub fn computeApproachTarget(w: &W, this: Idx<Weapon>, source: Obj, target: Target, angleOffset: Real) -> (Coord3D, bool) {
        // compute unit direction vector from us to our victim
        let targetPos = target.pos(w);
        let mut dir = match target {
            Target::Object(it) => getVectorTo(w, it, source, ATTACK_RANGE_CALC_TYPE),
            Target::Pos(pos) => {
                let to = getVectorToPos(w, source, &pos, ATTACK_RANGE_CALC_TYPE);
                Coord3D { x: -to.x, y: -to.y, z: -to.z }
            }
        };
        let turned = |dir: &Coord3D| {
            let angle = WWMath::Atan2(dir.y, dir.x);
            Coord3D { x: Cos(angle + angleOffset), y: Sin(angle + angleOffset), z: dir.z }
        };
        let along = |range: Real, dir: &Coord3D| Coord3D { x: range * dir.x + targetPos.x, y: range * dir.y + targetPos.y, z: range * dir.z + targetPos.z };
        let dist = dir.length();
        let minAttackRange = Self::template(w, this).getMinimumAttackRange();
        if minAttackRange > PATHFIND_CELL_SIZE_F && dist < minAttackRange {
            // We aret too close, so move away from the target. Recompute dir, cause if the bounding spheres touch, it will be 0.
            let srcPos = w[source].getPosition();
            dir = Coord3D { x: srcPos.x - targetPos.x, y: srcPos.y - targetPos.y, z: 0.0 };
            dir.normalize();
            // if we're airborne and too close, just head for the opposite side.
            if Object::isAboveTerrain(w, source) {
                // Don't do a 180 degree turn.
                let angle = WWMath::Atan2(-dir.y, -dir.x);
                let mut relAngle = w[source].getOrientation() - angle;
                if relAngle > 2.0 * PI {
                    relAngle -= 2.0 * PI
                }
                if relAngle < -2.0 * PI {
                    relAngle += 2.0 * PI
                }
                if relAngle.abs() < PI / 2.0 {
                    dir = Coord3D { x: -dir.x, y: -dir.y, z: -dir.z }
                }
            }
            if angleOffset != 0.0 {
                dir = turned(&dir)
            }
            // select a spot along the line between us, halfway between the min & max range.
            let mut attackRange = (Self::getAttackRange(w, this, source) + minAttackRange) / 2.0;
            if let Target::Object(it) = target {
                attackRange += w[it].m_geometryInfo.getBoundingCircleRadius()
            }
            attackRange += w[source].m_geometryInfo.getBoundingCircleRadius();
            return (clipToTerrainExtent(w, along(attackRange, &dir)), false);
        }
        if dist < 0.001 {
            return (*w[source].getPosition(), false); // he is close enough already
        }
        if Self::isContactWeapon(w, this) {
            // Weapon is basically a contact weapon, like a car bomb.  The approach target logic has been modified to let it approach the object, so just return the target position.	jba.
            return (targetPos, false);
        }
        dir = Coord3D { x: dir.x / dist, y: dir.y / dist, z: dir.z / dist };
        if angleOffset != 0.0 {
            dir = turned(&dir)
        }
        // select a spot along the line between us, in range of our weapon
        const ATTACK_RANGE_APPROACH_FUDGE: Real = 0.9;
        (along(Self::getAttackRange(w, this, source) * ATTACK_RANGE_APPROACH_FUDGE, &dir), true)
    }

    // ---- when

    /// The original also writes the state down when somebody asks for it. It follows from the frame, so here it is written only when it fires.
    pub fn getStatus(w: &W, this: Idx<Weapon>) -> WeaponStatus {
        w[this].statusAt(w.getFrame())
    }
    /// The same for whoever has it, and it notes that it has loaded, as in the original, where a saved game has that.
    pub fn askStatus(w: &mut W, this: Mine<Weapon>) -> WeaponStatus {
        let status = Self::getStatus(w, this.idx());
        if status != WeaponStatus::PRE_ATTACK && w[this].m_status != status {
            w[this].m_status = status
        }
        status
    }
    /// If we are "reloading", then m_ammoInClip is a lie.  It will say full.
    pub fn getRemainingAmmo(w: &W, this: Idx<Weapon>) -> u32 {
        if Self::getStatus(w, this) == WeaponStatus::RELOADING_CLIP { 0 } else { w[this].m_ammoInClip }
    }
    pub fn getPercentReadyToFire(w: &W, this: Idx<Weapon>) -> Real {
        match Self::getStatus(w, this) {
            WeaponStatus::OUT_OF_AMMO | WeaponStatus::PRE_ATTACK => 0.0,
            WeaponStatus::BETWEEN_FIRING_SHOTS | WeaponStatus::RELOADING_CLIP => {
                let (now, nextShot) = (w.getFrame(), w[this].m_whenWeCanFireAgain);
                let totalTime = nextShot.wrapping_sub(w[this].m_whenLastReloadStarted);
                let timeSoFar = totalTime.wrapping_sub(nextShot.wrapping_sub(now));
                if now >= nextShot || totalTime == 0 || timeSoFar >= totalTime { 1.0 } else { timeSoFar as Real / totalTime as Real }
            }
            _ => 1.0,
        }
    }
    /// Not in the C++: how long somebody has to rest until a clip from which he has fired is full again, 0 when it does not fill by itself or is full. The original does it only for a few weapons, whose files say so.
    pub(crate) fn getRestFrames(w: &W, this: Idx<Weapon>, source: Obj) -> u32 {
        let t = Self::template(w, this);
        if t.m_clipSize < 2 || w[this].m_ammoInClip as i32 == t.m_clipSize || !t.getAutoReloadsClip() {
            return 0;
        }
        // Who still waits for his next shot does not rest: before number 11 a gun that waits for it longer than it loads was full again behind each shot.
        let between = if w.repairs() >= 11 { w[this].m_whenWeCanFireAgain.saturating_sub(w[this].m_lastFireFrame) } else { 0 };
        between.max(t.getClipReloadTime(&Self::bonus(w, this, source)) as u32) + frames(w, 3)
    }
    fn getPreAttackDelay(w: &W, this: Idx<Weapon>, source: Obj, victim: Option<Obj>) -> i32 {
        // Look for a reason to return zero and have no delay.
        let t = Self::template(w, this);
        if t.m_prefireType == WeaponPrefireType::PREFIRE_PER_CLIP && t.m_clipSize > 0 && (w[this].m_ammoInClip as i32) < t.m_clipSize {
            return 0; // I only delay once a clip, and this is not the first shot
        }
        // A closed fault: who has shot at somebody needs no time to draw his knife.
        let hasShotWithAnother = || w[source].m_weaponSet.m_weapons.iter().flatten().any(|other| w[*other].m_lastFireFrame > w[this].m_lastFireFrame);
        if t.m_prefireType == WeaponPrefireType::PREFIRE_PER_ATTACK
            && FiringTracker::getNumConsecutiveShotsAtVictim(w, victim) > 0
            && !(w.isOptimized() && hasShotWithAnother())
        {
            return 0; // I only delay once an attack, and I have already shot this guy
        }
        // else it is per shot, so it always applies
        t.getPreAttackDelay(&Self::bonus(w, this, source))
    }
    pub fn preFireWeapon(w: &mut W, this: Mine<Weapon>, victim: Option<Obj>) {
        let delay = Self::getPreAttackDelay(w, this.idx(), w.me().idx(), victim);
        if delay > 0 {
            let (now, isLeech) = (w.getFrame(), Self::template(w, this.idx()).m_leechRangeWeapon);
            let weapon = &mut w[this];
            weapon.m_status = WeaponStatus::PRE_ATTACK;
            weapon.m_whenPreAttackFinished = now.wrapping_add(delay as u32);
            if isLeech {
                weapon.m_leechWeaponRangeActive = true
            }
        }
    }

    /// Our Object's weapon bonus changed, so we need to update to reflect that instead of waiting. We are concerned with our reload times being off if our ROF just changed.
    pub fn onWeaponBonusChange(w: &mut W, this: Mine<Weapon>) {
        let (me, t) = (w.me().idx(), Self::template(w, this.idx()));
        let bonus = Self::computeBonus(w, t, me, 0);
        let newDelay = match Self::getStatus(w, this.idx()) {
            WeaponStatus::RELOADING_CLIP => t.getClipReloadTime(&bonus),
            WeaponStatus::BETWEEN_FIRING_SHOTS => getDelayBetweenShots(w, t, &bonus),
            _ => return,
        };
        let (now, repairs) = (w.getFrame(), w.isOptimized());
        let weapon = &mut w[this];
        // A closed fault: the reload begins anew with each change. Now the part of it that is left stays the same part of the new one.
        let left = if repairs {
            let (left, whole) =
                (weapon.m_whenWeCanFireAgain.wrapping_sub(now) as i64, weapon.m_whenWeCanFireAgain.wrapping_sub(weapon.m_whenLastReloadStarted) as i64);
            if whole <= 0 { newDelay as u32 } else { ((newDelay as i64 * left + whole - 1) / whole) as u32 }
        } else {
            newDelay as u32
        };
        weapon.m_whenLastReloadStarted = now.wrapping_add(left).wrapping_sub(newDelay as u32);
        weapon.m_whenWeCanFireAgain = now.wrapping_add(left);
        let (when, status) = (weapon.m_whenWeCanFireAgain, weapon.m_status);
        // A closed fault: the reload of a clip takes no time for a weapon without one, so at the next change it is over at once.
        shareReloadTime(w, when, if repairs { status } else { WeaponStatus::RELOADING_CLIP })
    }

    /// note that "load" makes the ammo instantly available, while "reload" keeps the weapon in the RELOADING state until the clip-reload-time is up. Normally you should use "load" only for newly-created units, who presumably come into
    /// existence with fully loaded weapons.
    pub fn loadAmmoNow(w: &mut W, this: Mine<Weapon>) {
        reloadWithBonus(w, &mut Gun::His(this), true)
    }
    pub fn reloadAmmo(w: &mut W, this: Mine<Weapon>) {
        reloadWithBonus(w, &mut Gun::His(this), false)
    }
    /// special purpose call for jets in airfields: directly set the ammoinclip to a certain percentage full (note that percent=1.0 is full, NOT percent=100.0!). this will end up with status as READY_TO_FIRE or OUT_OF_AMMO, but never
    /// RELOADING_CLIP!
    pub fn setClipPercentFull(w: &mut W, this: Mine<Weapon>, percent: Real, allowReduction: bool) {
        let (now, t) = (w.getFrame(), Self::template(w, this.idx()));
        let ammo = REAL_TO_INT_FLOOR(t.m_clipSize as Real * percent) as u32;
        let weapon = &mut w[this];
        if t.m_clipSize != 0 && (ammo > weapon.m_ammoInClip || (allowReduction && ammo < weapon.m_ammoInClip)) {
            weapon.m_ammoInClip = ammo;
            // A fault of the original: the two are the wrong way round. getStatus puts it right.
            weapon.m_status = if ammo != 0 { WeaponStatus::OUT_OF_AMMO } else { WeaponStatus::READY_TO_FIRE };
            weapon.m_whenLastReloadStarted = now;
            weapon.m_whenWeCanFireAgain = now;
            rebuildScatterTargets(weapon, t)
        }
    }
    /// Kris: Patch 1.01 - November 10, 2003: to transfer key weapon stats to and from the bike for the sniper attack, so he can share the stats.
    pub fn transferNextShotStatsFrom(w: &mut Now, this: Idx<Weapon>, weapon: Idx<Weapon>) {
        let (again, started, status) = (w[weapon].m_whenWeCanFireAgain, w[weapon].m_whenLastReloadStarted, Self::getStatus(w, weapon));
        let it = &mut w[this];
        (it.m_whenWeCanFireAgain, it.m_whenLastReloadStarted, it.m_status) = (again, started, status)
    }

    // ---- what it would do

    pub fn isDamageWeapon(t: &WeaponTemplate) -> bool {
        // These damage types are special attacks that don't do damage directly, even if they can indirectly. These are here to prevent the UI from allowing the user to mouseover a target and think it can attack it using these types.
        match t.m_damageType {
            DamageType::DAMAGE_DEPLOY | DamageType::DAMAGE_DISARM => true,
            DamageType::DAMAGE_HACK => false,
            _ => t.m_primaryDamage > 0.0 || t.m_secondaryDamage > 0.0,
        }
    }
    pub fn estimateWeaponDamage(w: &W, this: Idx<Weapon>, source: Obj, victim: Obj) -> Real {
        // if the weapon is just reloading, it's ok. if it's out of ammo (and won't autoreload), then we aren't gonna do any damage.
        let t = Self::template(w, this);
        if Self::getStatus(w, this) == WeaponStatus::OUT_OF_AMMO && !t.getAutoReloadsClip() {
            return 0.0;
        }
        estimateWeaponTemplateDamage(w, t, source, victim, &Self::computeBonus(w, t, source, 0))
    }

    // ---- a shot

    /// return true if we auto-reloaded our clip after firing.
    pub fn fireWeapon(w: &mut W, this: Mine<Weapon>, target: Target) -> bool {
        privateFireWeapon(w, Gun::His(this), target, Firing::default())
    }
    /// Currently, this function was added to allow a script to force fire a weapon.
    pub fn forceFireWeapon(w: &mut W, this: Mine<Weapon>, pos: Coord3D) {
        privateFireWeapon(w, Gun::His(this), Target::Pos(pos), Firing { ignoreRanges: true, ..Default::default() });
    }

    /// From where a shot leaves: the bone of the muzzle, turned with the turret.
    pub fn calcProjectileLaunchPosition(w: &Now, launcher: Obj, wslot: WeaponSlotType, specificBarrelToUse: i32) -> Matrix3D {
        // If we are in an enclosing container, our launch position is our actual position.
        if let Some(contain) = w[launcher].m_containedBy.and_then(|it| w[it].m_contain)
            && ContainModuleInterface::isEnclosingContainerFor(w, contain, launcher)
        {
            return *w[launcher].getTransformMatrix();
        }
        let turret = w[launcher].m_ai.and_then(|ai| AIUpdateInterface::getWhichTurretForWeaponSlot(w, ai, wslot));
        let mut attachTransform = object::identity();
        let (mut turretRotPos, mut turretPitchPos) = (Coord3D::default(), Coord3D::default());
        // Without such a bone it starts where he stands.
        if let Some(offset) = Drawable_getProjectileLaunchOffset(w, launcher, wslot, specificBarrelToUse, turret) {
            (attachTransform, turretRotPos, turretPitchPos) = (offset.launchPos, offset.turretRotPos, offset.turretPitchPos)
        }
        if let Some(turret) = turret.and_then(|tur| w[w[launcher].m_ai.unwrap()].m_turretAI[tur.0 as usize]) {
            // The attach transform is the pristine front and center position of the fire point. We can't read from the client, so we need to reproduce the actual point that takes turn and pitch into account.
            // To rotate about a point, move that point to 0,0, rotate, then move it back. Pre rotate will keep the first twist from screwing the angle of the second pitch
            let mut pitchAdjustment = object::identity();
            pitchAdjustment.Translate(turretPitchPos.x, turretPitchPos.y, turretPitchPos.z);
            pitchAdjustment.In_Place_Pre_Rotate_Y(-w[turret].m_pitch);
            pitchAdjustment.Translate(-turretPitchPos.x, -turretPitchPos.y, -turretPitchPos.z);
            let mut turnAdjustment = object::identity();
            turnAdjustment.Translate(turretRotPos.x, turretRotPos.y, turretRotPos.z);
            turnAdjustment.In_Place_Pre_Rotate_Z(w[turret].m_angle);
            turnAdjustment.Translate(-turretRotPos.x, -turretRotPos.y, -turretRotPos.z);
            attachTransform = turnAdjustment * pitchAdjustment * attachTransform
        }
        // Thing::convertBonePosToWorldPos
        *w[launcher].getTransformMatrix() * attachTransform
    }

    /// The projectile stands at the muzzle, as fast as who has fired it.
    pub fn positionProjectileForLaunch(w: &mut Now, projectile: Obj, launcher: Option<Obj>, wslot: WeaponSlotType, specificBarrelToUse: i32) {
        // if our launch vehicle is gone, destroy ourselves
        let Some(launcher) = launcher else { return TheGameLogic_destroyObject(w, projectile) };
        let worldTransform = Self::calcProjectileLaunchPosition(w, launcher, wslot, specificBarrelToUse);
        setTransformMatrix(&mut w.be(projectile), &worldTransform);
        w[projectile].m_experienceTracker.m_experienceSink = w.getID(launcher);
        if let (Some(launcherPhys), Some(missilePhys)) = (w[launcher].m_physics, w[projectile].m_physics) {
            let (velocity, id) = (w[launcherPhys].m_vel, w.getID(launcher));
            let missile = &mut w[missilePhys];
            missile.m_vel += velocity;
            missile.m_velMag = INVALID_VEL_MAG;
            missile.m_ignoreCollisionsWith = id
        }
    }
}

fn clipToTerrainExtent(w: &W, at: Coord3D) -> Coord3D {
    let extent = TerrainLogic_getExtent(w);
    let clip = |x: Real, lo: Real, hi: Real| {
        let x = if x < lo + PATHFIND_CELL_SIZE_F { lo + PATHFIND_CELL_SIZE_F } else { x };
        if x > hi - PATHFIND_CELL_SIZE_F { hi - PATHFIND_CELL_SIZE_F } else { x }
    };
    Coord3D { x: clip(at.x, extent.lo.x, extent.hi.x), y: clip(at.y, extent.lo.y, extent.hi.y), z: at.z }
}

pub(crate) fn getDelayBetweenShots(w: &mut W, t: &WeaponTemplate, bonus: &WeaponBonus) -> i32 {
    // Random number thing doesn't like it when both are the same.
    let (lo, hi) = (t.m_minDelayBetweenShots, t.m_maxDelayBetweenShots);
    let delayToUse = if lo == hi { lo } else { w.int(lo, hi) };
    t.getDelay(delayToUse, bonus)
}

fn rebuildScatterTargets(weapon: &mut Weapon, t: &WeaponTemplate) {
    weapon.m_scatterTargetsUnused.clear();
    weapon.m_scatterTargetsUnused.extend(0..t.m_scatterTargets.len() as i32)
}

/// Not in the C++, a closed fault: some have one weapon twice, against the ground and against aircraft, and each time that they turn from the one to the other they shoot without a reload. What the arm needs until its next shot holds for
/// both.
fn passReload(w: &mut W, gun: &Gun) {
    let (me, Gun::His(weapon)) = (w.me().idx(), gun) else { return };
    let weapons = w[me].m_weaponSet.m_weapons;
    if !w.isOptimized() || w[*weapon].m_status == WeaponStatus::OUT_OF_AMMO || !weapons.contains(&Some(weapon.idx())) {
        return;
    }
    let t = Weapon::template(w, weapon.idx());
    let (status, started, again) = (w[*weapon].m_status, w[*weapon].m_whenLastReloadStarted, w[*weapon].m_whenWeCanFireAgain);
    for other in weapons.into_iter().flatten().filter(|other| *other != weapon.idx()) {
        let it = Weapon::template(w, other);
        let times = |t: &WeaponTemplate| (t.m_clipSize, t.m_clipReloadTime, t.m_minDelayBetweenShots);
        if t.m_antiMask & it.m_antiMask == 0 && times(t) == times(it) {
            let other = w.mine(other);
            (w[other].m_status, w[other].m_whenLastReloadStarted, w[other].m_whenWeCanFireAgain) = (status, started, again)
        }
    }
}

/// If we are sharing reload times go through other weapons in weapon set: set their m_whenWeCanFireAgain to this guy's delay, set their m_status to this guy's status.
fn shareReloadTime(w: &mut W, when: u32, status: WeaponStatus) {
    let me = w.me().idx();
    if Object::isReloadTimeShared(w, me) {
        for weapon in w[me].m_weaponSet.m_weapons.into_iter().flatten() {
            let weapon = w.mine(weapon);
            (w[weapon].m_whenWeCanFireAgain, w[weapon].m_status) = (when, status)
        }
    }
}

fn reloadWithBonus(w: &mut W, gun: &mut Gun, loadInstantly: bool) {
    let (now, me) = (w.getFrame(), w.me().idx());
    let t = &rules(w).TheWeaponStore[gun.get(w).m_template];
    // don't restart our reload delay.
    if t.m_clipSize > 0 && gun.get(w).m_ammoInClip as i32 == t.m_clipSize && !Object::isReloadTimeShared(w, me) {
        return;
    }
    let reloadTime = if loadInstantly { 0.0 } else { t.getClipReloadTime(&Weapon::computeBonus(w, t, me, 0)) as Real };
    let weapon = gun.get_mut(w);
    weapon.m_ammoInClip = if t.m_clipSize <= 0 { 0x7fffffff } else { t.m_clipSize as u32 };
    weapon.m_status = WeaponStatus::RELOADING_CLIP;
    weapon.m_whenLastReloadStarted = now;
    // The C++ adds as floats here.
    weapon.m_whenWeCanFireAgain = REAL_TO_UNSIGNEDINT(now as Real + reloadTime);
    rebuildScatterTargets(weapon, t);
    let when = weapon.m_whenWeCanFireAgain;
    shareReloadTime(w, when, WeaponStatus::RELOADING_CLIP)
}

/// WeaponTemplate::estimateWeaponTemplateDamage: the damage that would be done to the given target, taking bonuses, armor, etc into account. (this isn't guaranteed to be 100% accurate; it is intended to be used to decide which weapon
/// should be used when a unit has multiple weapons.) Note that it DOES NOT take weapon range into account -- it ASSUMES that the victim is within range!
fn estimateWeaponTemplateDamage(w: &W, t: &WeaponTemplate, source: Obj, victim: Obj, bonus: &WeaponBonus) -> Real {
    let is = |kind: KindOfType| Object::isKindOf(w, victim, kind);
    if is(KindOfType::KINDOF_SHRUBBERY) {
        // this is just a nonzero value, to ensure we can target shrubbery with flame weapons, regardless...
        return if t.m_deathType == DeathType::DEATH_BURNED { 1.0 } else { 0.0 };
    }
    let contain = w[victim].m_contain;
    // hmm.. must be shooting a firebase or such, if there is noone home to take the bullet, return 0!
    if !RTS::GENERALS()
        && is(KindOfType::KINDOF_STRUCTURE)
        && t.m_damageType == DamageType::DAMAGE_SNIPER
        && (contain.is_some_and(|it| ContainModuleInterface::getContainCount(w, it) == 0)
            // A closed fault: snipers shoot at the empty nest of a defence for ever.
            || w.isOptimized() && SpawnBehavior_getClosestSlave(w, victim, w[victim].getPosition()) == Some(None))
    {
        return 0.0;
    }
    if (t.m_damageType == DamageType::DAMAGE_SURRENDER || t.m_allowAttackGarrisonedBldgs)
        && contain.is_some_and(|it| {
            ContainModuleInterface::getContainCount(w, it) > 0
                && ContainModuleInterface::isGarrisonable(w, it)
                && !ContainModuleInterface::isImmuneToClearBuildingAttacks(w, it)
        })
    {
        return 1.0;
    }
    if t.m_damageType == DamageType::DAMAGE_DISARM {
        if is(KindOfType::KINDOF_MINE) || is(KindOfType::KINDOF_BOOBY_TRAP) || is(KindOfType::KINDOF_DEMOTRAP) {
            // this is just a nonzero value, to ensure we can target mines with disarm weapons, regardless...
            return 1.0;
        }
        if !RTS::GENERALS() {
            return 0.0;
        }
    }
    if t.m_damageType == DamageType::DAMAGE_DEPLOY && !w[victim].testStatus(ObjectStatusTypes::OBJECT_STATUS_AIRBORNE_TARGET) {
        return 1.0;
    }
    let blow = DamageInfoInput {
        m_damageType: t.m_damageType,
        m_deathType: t.m_deathType,
        m_sourceID: w.getID(source),
        m_amount: t.getPrimaryDamage(bonus),
        ..Default::default()
    };
    Object::estimateDamage(w, victim, &blow)
}

/// WeaponStore::createAndFireTempWeapon and handleProjectileDetonation: by the one whose turn it is.
pub fn fireTempWeapon(w: &mut W, template: WeaponTemplateRef, slot: WeaponSlotType, target: Target, how: Firing) {
    if template.is_none() {
        return;
    }
    let mut weapon = Weapon::new(w, template, slot);
    reloadWithBonus(w, &mut Gun::Temp(&mut weapon), true);
    privateFireWeapon(w, Gun::Temp(&mut weapon), target, how);
}

/// Macro mode: it can shoot again so long after this shot was due, and not after the step in which it was seen. So several shots are due in one step (`Object::fireOneWeapon`), and in a minute there are as many as at 30 steps a second.
fn keepTime(w: &mut W, t: &WeaponTemplate, gun: &mut Gun, bonus: &WeaponBonus, reloads: bool) {
    let Gun::His(weapon) = gun else { return };
    let step = 30.0 / stepsPerSecond(w) as Real;
    let (now, aims) = (w.getFrame() as Real * step, if t.m_prefireType == WeaponPrefireType::PREFIRE_PER_SHOT { t.m_preAttackDelay } else { 0 });
    let due = w[*weapon].m_macroReady + aims as Real;
    // Whoever has not been shooting all the time begins anew. To aim and to shoot takes two steps.
    let since = if due > now || now - due > 2.5 * step { now } else { due };
    let weapon = &mut w[*weapon];
    weapon.m_macroReady = since + t.macroPause(bonus, reloads) as Real;
    weapon.m_whenWeCanFireAgain = REAL_TO_INT_CEIL(weapon.m_macroReady / step) as u32;
    let (when, status) = (weapon.m_whenWeCanFireAgain, weapon.m_status);
    shareReloadTime(w, when, status)
}

/// Weapon::privateFireWeapon: return true if we auto-reloaded our clip after firing.
fn privateFireWeapon(w: &mut W, mut gun: Gun, target: Target, how: Firing) -> bool {
    let me = w.me().idx();
    let template = gun.get(w).m_template;
    let t = &rules(w).TheWeaponStore[template];

    // If we are a networked weapon, tell everyone nearby they might want to get in on this shot
    if t.m_requestAssistRange != 0.0
        && let Target::Object(victim) = target
    {
        w.then(rank::ORDER, me, move |w| processRequestAssistance(w, template, me, victim))
    }
    // For weapon templates that have the leech range weapon flag set, it essentially grants the weapon unlimited range for the remainder of the attack. While it's triggered here it's the AIAttackState machine that actually uses and
    // resets this value.
    if t.m_leechRangeWeapon {
        gun.get_mut(w).m_leechWeaponRangeActive = true
    }
    match t.m_damageType {
        // Lets the passengers of a transport out, who attack then
        DamageType::DAMAGE_DEPLOY => AssaultTransportAIUpdate_beginAssault(w, target.object()),
        DamageType::DAMAGE_DISARM => {
            if let Target::Object(victim) = target {
                w.then(rank::DAMAGE, victim, move |w| disarm(w, template, me, victim))
            }
            let weapon = gun.get_mut(w);
            weapon.m_maxShotCount = weapon.m_maxShotCount.wrapping_sub(1);
            weapon.m_ammoInClip = weapon.m_ammoInClip.wrapping_sub(1);
            let isEmpty = weapon.m_ammoInClip == 0;
            if isEmpty && t.getAutoReloadsClip() {
                reloadWithBonus(w, &mut gun, false);
                return true;
            }
            return false;
        }
        _ => {}
    }

    let bonus = Weapon::computeBonus(w, t, me, how.extraBonusFlags);
    let now = w.getFrame();
    if gun.get(w).statusAt(now) != WeaponStatus::READY_TO_FIRE {
        return false;
    }
    let slot = gun.get(w).m_wslot;
    if gun.get(w).m_curBarrel >= Drawable_getBarrelCount(w, me, slot) {
        let weapon = gun.get_mut(w);
        (weapon.m_curBarrel, weapon.m_numShotsForCurBarrel) = (0, t.m_shotsPerBarrel)
    }
    let (mut target, mut how) = (target, how);
    if !gun.get(w).m_scatterTargetsUnused.is_empty() {
        // What this strews beyond the range was not fired before number 11, though it counted. Who reaches the target itself fires all of it.
        if w.repairs() >= 11 {
            let distSqr = target
                .object()
                .map_or_else(|| getDistanceSquaredToPos(w, me, &target.pos(w), ATTACK_RANGE_CALC_TYPE), |victim| distanceSqrToTarget(w, me, victim).0);
            how.ignoreRanges |= !isOutOfReach(t, &bonus, distSqr, &how)
        }
        // If I have a set scatter pattern, I need to offset the target by a random pick from that pattern
        let mut pos = target.pos(w);
        let last = gun.get(w).m_scatterTargetsUnused.len() as i32 - 1;
        let randomPick = w.int(0, last) as usize;
        // To erase from a vector, put the last on the one we used and pop the back.
        let targetIndex = gun.get_mut(w).m_scatterTargetsUnused.swap_remove(randomPick);
        let scatterOffset = &t.m_scatterTargets[targetIndex as usize];
        pos.x += scatterOffset.x * t.m_scatterTargetScalar;
        pos.y += scatterOffset.y * t.m_scatterTargetScalar;
        pos.z = TerrainLogic_getLayerHeight(w, pos.x, pos.y, PathfindLayerEnum::LAYER_GROUND);
        target = Target::Pos(pos)
    }
    fireWeaponTemplate(w, template, &gun, target, &bonus, how);

    let weapon = gun.get_mut(w);
    weapon.m_lastFireFrame = now;
    weapon.m_ammoInClip = weapon.m_ammoInClip.wrapping_sub(1);
    weapon.m_maxShotCount = weapon.m_maxShotCount.wrapping_sub(1);
    weapon.m_numShotsForCurBarrel -= 1;
    if weapon.m_numShotsForCurBarrel <= 0 {
        weapon.m_curBarrel += 1;
        weapon.m_numShotsForCurBarrel = t.m_shotsPerBarrel
    }
    if weapon.m_ammoInClip == 0 {
        if t.getAutoReloadsClip() {
            reloadWithBonus(w, &mut gun, false);
            if w.isMacro() {
                keepTime(w, t, &mut gun, &bonus, true)
            }
            passReload(w, &gun);
            return true;
        }
        weapon.m_status = WeaponStatus::OUT_OF_AMMO;
        weapon.m_whenWeCanFireAgain = 0x7fffffff
    } else {
        weapon.m_status = WeaponStatus::BETWEEN_FIRING_SHOTS;
        let delay = getDelayBetweenShots(w, t, &bonus);
        let weapon = gun.get_mut(w);
        weapon.m_whenLastReloadStarted = now;
        weapon.m_whenWeCanFireAgain = now.wrapping_add(delay as u32);
        let when = weapon.m_whenWeCanFireAgain;
        shareReloadTime(w, when, WeaponStatus::BETWEEN_FIRING_SHOTS);
        if w.isMacro() {
            keepTime(w, t, &mut gun, &bonus, false)
        }
        passReload(w, &gun)
    }
    false
}

/// Part of fireWeaponTemplate in the C++: how far the shot goes astray, and where to.
fn scatter(w: &mut W, t: &WeaponTemplate, victim: Option<Obj>, at: Coord3D) -> (Real, Coord3D) {
    let isInfantry = t.m_infantryInaccuracyDist > 0.0 && victim.is_some_and(|it| Object::isKindOf(w, it, KindOfType::KINDOF_INFANTRY));
    if !(t.m_scatterRadius > 0.0 || isInfantry) {
        return (0.0, at);
    }
    // This weapon scatters, so find a random point within the radius to shoot at
    let mut to = at;
    let mut scatterRadius = t.m_scatterRadius;
    let mut targetLayer = PathfindLayerEnum::LAYER_GROUND;
    if let Some(victim) = victim {
        // if it's an object, aim at the center, not the ground part (srj)
        if Object::isKindOf(w, victim, KindOfType::KINDOF_STRUCTURE) {
            to = w[victim].m_geometryInfo.getCenterPosition(w[victim].getPosition())
        }
        if isInfantry {
            // If we are firing a weapon that is considered inaccurate against infantry, and we are targetting infantry, then increase the scatter radius!
            scatterRadius += t.m_infantryInaccuracyDist
        }
        targetLayer = w[victim].m_layer
    }
    // Randomize the scatter radius (sometimes it can be more accurate than others)
    let scatterRadius = w.real(0.0, scatterRadius);
    let scatterAngleRadian = w.real(0.0, 2.0 * PI);
    to.x += scatterRadius * Cos(scatterAngleRadian);
    to.y += scatterRadius * Sin(scatterAngleRadian);
    // What's suddenly become crucially important is to FIRE at the ground at this location!!! If we aim for the center point of our target and miss, the shot will go much farther than we expect!
    // srj sez: we should actually fire at the layer the victim is on, if possible, in case it is on a bridge...
    to.z = TerrainLogic_getLayerHeight(w, to.x, to.y, targetLayer);
    (scatterRadius, to)
}

/// WeaponTemplate::fireWeaponTemplate: a projectile starts, or the damage is done now or in a later frame.
fn fireWeaponTemplate(w: &mut W, template: WeaponTemplateRef, gun: &Gun, target: Target, bonus: &WeaponBonus, how: Firing) {
    let (me, now, t) = (w.me().idx(), w.getFrame(), &rules(w).TheWeaponStore[template]);
    let (mut victimObj, mut victimPos, mut distSqr) = (target.object(), target.pos(w), 0.0);
    match victimObj {
        // for a sneaky offset, we always target a position rather than an object
        Some(victim) if let Some(offset) = getSneakyTargetingOffset(w, victim) => (victimObj, victimPos) = (None, victimPos + offset),
        Some(victim) => (distSqr, victimPos) = distanceSqrToTarget(w, me, victim),
        None => {}
    }
    if victimObj.is_none() {
        distSqr = getDistanceSquaredToPos(w, me, &victimPos, ATTACK_RANGE_CALC_TYPE)
    }
    if !how.ignoreRanges && isOutOfReach(t, bonus, distSqr, &how) {
        return;
    }

    // What is seen of it, also stuff like Gun Barrel Recoil
    let id = w.getID(me);
    if how.isProjectileDetonation {
        seen::burst(w, id, template, victimPos)
    } else if now >= gun.get(w).m_suspendFXFrame {
        seen::shot(w, id, template, (gun.get(w).m_wslot, gun.get(w).m_curBarrel), victimObj, victimPos)
    } else {
        seen::silentShot(w, id, template, gun.get(w).m_wslot, victimObj, victimPos)
    }
    let ocls = if how.isProjectileDetonation { &t.m_projectileDetonationOCLs } else { &t.m_fireOCLs };
    let ocl = ocls[w[me].m_experienceTracker.m_currentLevel.0 as usize];
    if ocl.is_some() {
        w.then(rank::MAKE, me, move |w| {
            damage::createForObject(w, ocl, me, None, 0);
        })
    }

    let sourcePos = *w[me].getPosition();
    // In Generals only a projectile scatters, once it exists.
    let (scatterRadius, mut projectileDestination) = if RTS::GENERALS() { (0.0, victimPos) } else { scatter(w, t, victimObj, victimPos) };
    if !t.m_projectileName.is_empty() && !how.isProjectileDetonation {
        let shot = Launch {
            template,
            slot: gun.get(w).m_wslot,
            barrel: gun.get(w).m_curBarrel,
            victim: victimObj,
            victimPos,
            destination: projectileDestination,
            scatters: scatterRadius > 0.0,
        };
        let of = match gun {
            Gun::His(weapon) => Some(weapon.idx()),
            Gun::Temp(_) => None,
        };
        return w.then(rank::MAKE, me, move |w| launchProjectile(w, me, of, &shot));
    }

    // see if we need to be called back at a later point to deal the damage.
    let v = victimPos - sourcePos;
    // don't round the result; we WANT a fractional-frame-delay in this case.
    let delayInFrames = Sqrt(v.x * v.x + v.y * v.y + v.z * v.z) / t.m_weaponSpeed;
    let mut damageID = if t.m_damageDealtAtSelfPosition { ObjectID::INVALID_ID } else { victimObj.map_or(ObjectID::INVALID_ID, |it| w.getID(it)) };
    let mut damagePos = if t.m_damageDealtAtSelfPosition { sourcePos } else { victimPos };
    let mut isAtOnce = delayInFrames < 1.0;
    if !t.m_laserName.is_empty() {
        let mut laserVictim = victimObj;
        if !RTS::GENERALS() {
            if scatterRadius <= t.getPrimaryDamageRadius(bonus) || scatterRadius <= t.getSecondaryDamageRadius(bonus) {
                // The laser is close enough to damage the object, so just hit it directly.
                if let Some(victim) = victimObj {
                    projectileDestination = *w[victim].getPosition()
                }
            } else {
                // We are missing our intended target, so now we want to aim at the ground at the projectile offset.
                (damageID, laserVictim) = (ObjectID::INVALID_ID, None)
            }
            (damagePos, isAtOnce) = (projectileDestination, true)
        }
        // Handle a laser; the one of Generals goes where the shot was meant to go.
        let to = if RTS::GENERALS() { victimPos } else { projectileDestination };
        w.then(rank::MAKE, me, move |w| createLaser(w, template, me, laserVictim, to))
    }
    if how.isHarmless {
        return;
    }
    let bonus = *bonus;
    if isAtOnce {
        w.then(rank::DAMAGE, me, move |w| dealDamageInternal(w, template, id, damageID, &damagePos, &bonus, how.isProjectileDetonation))
    } else {
        let when = now.wrapping_add(REAL_TO_INT_CEIL(delayInFrames) as u32);
        w.then(rank::DAMAGE, me, move |w| {
            setDelayedDamage(
                w,
                WeaponDelayedDamageInfo {
                    m_delayedWeapon: template,
                    m_delayDamagePos: damagePos,
                    m_delayDamageFrame: when,
                    m_delaySourceID: id,
                    m_delayIntendedVictimID: damageID,
                    m_bonus: bonus.m_field,
                },
            )
        })
    }
}

/// AIUpdateInterface::getSneakyTargetingOffset: only jets have one.
pub(crate) fn getSneakyTargetingOffset(w: &W, victim: Obj) -> Option<Coord3D> {
    if !Object::isKindOf(w, victim, KindOfType::KINDOF_AIRCRAFT) {
        return None;
    }
    w[victim].m_ai.and_then(|ai| AIInterface::getSneakyTargetingOffset(w, ai))
}

/// A projectile on its way to the muzzle
struct Launch {
    template: WeaponTemplateRef,
    slot: WeaponSlotType,
    barrel: i32,
    victim: Option<Obj>,
    /// Where it was meant to go, and where it goes
    victimPos: Coord3D,
    destination: Coord3D,
    scatters: bool,
}
/// The part of fireWeaponTemplate that makes a projectile.
fn launchProjectile(w: &mut Now, source: Obj, weapon: Option<Idx<Weapon>>, shot: &Launch) {
    let t = &rules(w).TheWeaponStore[shot.template];
    if t.m_projectileTmpl.is_none() {
        // The files name a thing that they do not have: it bursts where it was meant to go.
        let (id, victimID) = (w.getID(source), shot.victim.map_or(ObjectID::INVALID_ID, |it| w.getID(it)));
        let bonus = Weapon::computeBonus(w, t, source, 0);
        seen::burst(&mut w.be(source), id, shot.template, shot.destination);
        return dealDamageInternal(w, shot.template, id, victimID, &shot.destination, &bonus, true);
    }
    // Need to know so missiles don't collide with firer
    let team = Object::getControllingPlayer(w, source).and_then(|player| w[player].m_defaultTeam).or(w[source].m_team);
    let projectile = TheThingFactory_newObject(w, t.m_projectileTmpl, team);
    w[projectile].m_producerID = w.getID(source);
    // When projectiles are created, weapon bonuses such as damage may get applied by battle plans: only now it has a producer, who has to be of the right kind.
    if let Some(player) = Object::getControllingPlayer(w, source).filter(|player| w[*player].getNumBattlePlansActive() > 0) {
        Player_joinBattlePlans(w, player, projectile, true)
    }
    damage::SpecialPowerCompletionDie::ofProjectile(w, source, projectile);

    // The actual logic weapon needs to know this was created.
    if weapon.is_some() && !t.m_projectileStreamName.is_empty() {
        newProjectileFired(w, t, source, weapon, projectile, shot)
    }
    let (mut destination, mut scatters) = (shot.destination, shot.scatters);
    if RTS::GENERALS() {
        let (_, to) = scatter(&mut w.be(source), t, shot.victim, destination);
        let isInfantry = shot.victim.is_some_and(|it| Object::isKindOf(w, it, KindOfType::KINDOF_INFANTRY));
        (destination, scatters) = (to, t.m_scatterRadius > 0.0 || (t.m_infantryInaccuracyDist > 0.0 && isInfantry))
    }
    // With a scatter radius, don't follow the victim (overriding the intent).
    let victim = if scatters { None } else { shot.victim };
    let exhaust = Object::getProjectileExhaust(w, source, shot.template);
    let launch = ProjectileLaunch { victim, victimPos: destination, launcher: source, slot: shot.slot, barrel: shot.barrel, detWeap: shot.template, exhaust };
    match Object::getProjectileUpdateInterface(w, projectile) {
        Some((module, pui)) => (pui.projectileLaunchAtObjectOrPosition)(w, module, &launch),
        // actually, this is ok, for things like Firestorm.... (srj)
        None => setPosition(&mut w.be(projectile), &destination),
    }
    // If we're launching a missile at a unit with valid countermeasures, then communicate it
    if let Some(victim) = shot.victim.filter(|_| Object::isKindOf(w, projectile, KindOfType::KINDOF_SMALL_MISSILE)) {
        CountermeasuresBehavior::reportMissile(w, victim, projectile)
    }
}

/// Weapon::createLaser: a thing that is only seen, and ends after a while by itself
fn createLaser(w: &mut Now, template: WeaponTemplateRef, source: Obj, victim: Option<Obj>, victimPos: Coord3D) {
    let t = &rules(w).TheWeaponStore[template];
    if t.m_laserTmpl.is_none() {
        return;
    }
    let team = Object::getControllingPlayer(w, source).and_then(|player| w[player].m_defaultTeam);
    let laser = TheThingFactory_newObject(w, t.m_laserTmpl, team);
    let start = *w[source].getPosition();
    let isOnGround = |it: Obj| !Object::isKindOf(w, it, KindOfType::KINDOF_PROJECTILE) && (RTS::GENERALS() || !w[it].isAirborneTarget());
    // Targets are positioned on the ground, so raise the beam up so we're not shooting their feet. Projectiles are a different story, target their exact position.
    let end = if victim.is_some_and(isOnGround) { Coord3D { z: victimPos.z + 10.0, ..victimPos } } else { victimPos };
    placeBeam(w, laser, &start, &end);
    let (from, to) = (w.getID(source), victim.map_or(ObjectID::INVALID_ID, |it| w.getID(it)));
    let seen = Seen::Laser { laser: w.getID(laser), from, to, start, end, bone: t.m_laserBoneName.clone() };
    show(&mut w.be(source), Audience::Thing, seen)
}
/// Give it a good basis in reality to ensure it can draw when on screen: where the beam begins. In the first game LaserUpdate::initLaser puts the thing between both ends, and whoever lies dead there is pushed aside by it.
pub(crate) fn placeBeam(w: &mut Now, laser: Obj, start: &Coord3D, end: &Coord3D) {
    let sum = *start + *end;
    let middle = Coord3D { x: sum.x * 0.5, y: sum.y * 0.5, z: sum.z * 0.5 };
    setPosition(&mut w.be(laser), if RTS::GENERALS() { &middle } else { start })
}
/// Weapon::newProjectileFired: If I have a stream, I need to tell it about this new guy
fn newProjectileFired(w: &mut Now, t: &WeaponTemplate, source: Obj, weapon: Option<Idx<Weapon>>, projectile: Obj, shot: &Launch) {
    let Some(weapon) = weapon else { return };
    let stream = w.findObjectByID(w[weapon].m_projectileStreamID).unwrap_or_else(|| {
        let team = Object::getControllingPlayer(w, source).and_then(|player| w[player].m_defaultTeam);
        let stream = TheThingFactory_newObject(w, t.m_projectileStreamTmpl, team);
        w[weapon].m_projectileStreamID = w.getID(stream);
        stream
    });
    // It needs to exist at the place where it is to be drawn.
    let pos = *w[source].getPosition();
    setPosition(&mut w.be(stream), &pos);
    ProjectileStreamUpdate::addProjectile(w, stream, source, projectile, shot.victim, &shot.victimPos)
}

/// DAMAGE_DISARM of privateFireWeapon
fn disarm(w: &mut Now, template: WeaponTemplateRef, source: Obj, victim: Obj) {
    let isMine = LandMineInterface_disarm(w, victim);
    // it's a mine, but doesn't have LandMineInterface... A fault of the original: whether it has one only counts for the first of the three.
    let isKind = |kind: KindOfType| Object::isKindOf(w, victim, kind);
    let isTrap = !isMine && isKind(KindOfType::KINDOF_MINE) || isKind(KindOfType::KINDOF_BOOBY_TRAP) || isKind(KindOfType::KINDOF_DEMOTRAP);
    if isMine || isTrap {
        let (fx, pos) = (rules(w).TheWeaponStore[template].m_fireFXs[w[source].m_experienceTracker.m_currentLevel.0 as usize], *w[victim].getPosition());
        effectAt(&mut w.be(source), fx, &pos);
        academyOf(w, source, |it| it.m_minesCleared += 1)
    }
    if isTrap {
        TheGameLogic_destroyObject(w, victim) // douse this thing before somebody gets hurt!
    }
}

/// Weapon::processRequestAssistance: tell everyone like us within our assistance range who is free to do so to assist us on this shot.
fn processRequestAssistance(w: &mut Now, template: WeaponTemplateRef, requestingObject: Obj, victim: Obj) {
    let range = rules(w).TheWeaponStore[template].m_requestAssistRange;
    let Some(ourPlayer) = Object::getControllingPlayer(w, requestingObject) else { return };
    let mine = w[requestingObject].m_template;
    let free: Vec<_> = Player::objects(w, ourPlayer)
        .filter(|it| {
            *it != requestingObject
                && rules(w).isEquivalentTo(w[*it].m_template, mine)
                && getDistanceSquared(w, *it, requestingObject, DistanceCalculationType::FROM_CENTER_2D) <= range * range
        })
        .collect();
    for it in free {
        AssistedTargetingUpdate::assist(w, it, requestingObject, victim)
    }
}
/// WeaponStore::allocateNewWeapon and loadAmmoNow or reloadAmmo: a weapon that a module of `owner` has for itself
pub fn newWeapon(w: &mut Now, template: WeaponTemplateRef, owner: Obj, isLoaded: bool) -> Option<Idx<Weapon>> {
    if template.is_none() {
        return None;
    }
    let weapon = Weapon::new(w, template, WeaponSlotType::PRIMARY_WEAPON);
    let weapon = w.add(weapon, owner);
    let mut w = w.be(owner);
    let mine = w.mine(weapon);
    reloadWithBonus(&mut w, &mut Gun::His(mine), isLoaded);
    Some(weapon)
}
pub fn newLoadedWeapon(w: &mut Now, template: WeaponTemplateRef, owner: Obj) -> Option<Idx<Weapon>> {
    newWeapon(w, template, owner, true)
}

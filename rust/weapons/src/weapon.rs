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

//! Translated to Rust and changed: of Weapon.cpp a shot without a projectile, and WeaponTemplate::dealDamageInternal: whom it hits and with what.

use enums::*;
use math::basetype::Coord3D;
use math::trig::Cos;
use math::vector3::Vector3;
use members::members;
use object::*;
use world::One;
use xfer::State;

const WWMATH_EPSILON: Real = 0.0001;
const PI: Real = 3.14159265359;

/// WeaponTemplate::m_historicDamage: the one thing that a template of the original remembers of a game. By the number of the template.
#[derive(Default)]
pub struct HistoricDamage(Vec<Vec<(u32, Coord3D)>>);
impl One for HistoricDamage {
    const NUMBER: usize = ones::HISTORIC_DAMAGE;
}
impl State for HistoricDamage {
    fn put(&self, to: &mut Vec<u8>) {
        self.0.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.0.take(from)
    }
}
impl HistoricDamage {
    fn of(&mut self, weapon: WeaponTemplateRef) -> &mut Vec<(u32, Coord3D)> {
        if self.0.len() <= weapon.index() {
            self.0.resize_with(weapon.index() + 1, Vec::new)
        }
        &mut self.0[weapon.index()]
    }
}

fn affects(mask: u32, what: WeaponAffectsMaskType) -> bool {
    mask & what.0 as u32 != 0
}

/// WeaponTemplate::trimOldHistoricDamage and processHistoricDamage
fn processHistoricDamage(w: &mut Now, this: WeaponTemplateRef, source: Option<Obj>, pos: &Coord3D) {
    let t = &rules(w).TheWeaponStore[this];
    let (frameNow, limit) = (w.getFrame(), rules(w).m_historicDamageLimit);
    let all = w.the_mut::<HistoricDamage>().of(this);
    // since they are in strict chronological order, stop as soon as we get to a nonexpired one. The date wraps around while the game is younger than the limit: then every entry counts as old.
    let expirationDate = frameNow.wrapping_sub(limit);
    let old = all.iter().take_while(|it| it.0 <= expirationDate).count();
    all.drain(..old);

    if t.m_historicBonusCount > 0 && t.m_historicBonusWeapon != this {
        let radSqr = t.m_historicBonusRadius * t.m_historicBonusRadius;
        let oldestThatWillCount = frameNow.wrapping_sub(t.m_historicBonusTime); // Anything before this frame is "more than two seconds ago" eg
        let near = |it: &&(u32, Coord3D)| {
            let (dx, dy) = (it.1.x - pos.x, it.1.y - pos.y);
            it.0 >= oldestThatWillCount && dx * dx + dy * dy <= radSqr
        };
        // This is tracked by template since it applies across units, so don't try to clear historicDamage on success in here. Minus 1 since we include ourselves implicitly
        if all.iter().filter(near).count() as i32 >= t.m_historicBonusCount - 1 {
            // WeaponStore::createAndFireTempWeapon
            dealDamageInternal(w, t.m_historicBonusWeapon, source, ObjectID::INVALID_ID, pos, false);
            w.the_mut::<HistoricDamage>().of(this).clear()
        } else {
            // add AFTER checking for historic stuff
            all.push((frameNow, *pos))
        }
    }
}

/// WeaponTemplate::dealDamageInternal
pub fn dealDamageInternal(w: &mut Now, this: WeaponTemplateRef, source: Option<Obj>, victimID: ObjectID, pos: &Coord3D, isProjectileDetonation: bool) {
    let t = &rules(w).TheWeaponStore[this];
    processHistoricDamage(w, this, source, pos);

    // if there's a specific victim, use it's pos (overriding the value passed in)
    let primaryVictim = w.findObjectByID(victimID); // might be null...
    let pos = primaryVictim.map_or(*pos, |victim| *w[victim].getPosition());

    if !t.m_projectileName.is_empty() && !isProjectileDetonation {
        return;
    }

    let blow = DamageInfoInput {
        m_damageType: t.m_damageType,
        m_deathType: t.m_deathType,
        m_damageStatusType: t.m_damageStatusType,
        m_sourceID: source.map_or(ObjectID::INVALID_ID, |it| w.getID(it)),
        ..Default::default()
    };
    let deal = |w: &mut Now, victim: Obj, m_amount: Real, blow: DamageInfoInput| {
        Object_attemptDamage(w, victim, &mut DamageInfo { in_: DamageInfoInput { m_amount, ..blow }, ..Default::default() })
    };
    let primaryRadiusSqr = t.m_primaryDamageRadius * t.m_primaryDamageRadius;
    let radius = if t.m_primaryDamageRadius > t.m_secondaryDamageRadius { t.m_primaryDamageRadius } else { t.m_secondaryDamageRadius };
    let victims = if radius > 0.0 {
        PartitionManager_objectsInRange(w, &pos, radius)
    } else {
        // check against victimID rather than primaryVictim, since we may have targeted a legitimate victim that got killed before the damage was dealt... (srj)
        if affects(t.m_affectsMask, WeaponAffectsMaskType::WEAPON_KILLS_SELF) {
            return source.into_iter().for_each(|source| deal(w, source, HUGE_DAMAGE_AMOUNT, blow));
        }
        primaryVictim.map(|victim| (victim, 0.0)).into_iter().collect()
    };

    for (curVictim, curVictimDistSqr) in victims {
        let mut killSelf = false;
        // anytime something is designated as the "primary victim" (ie, the direct target of the weapon), we ignore all the "affects" flags.
        if let Some(source) = source
            && Some(curVictim) != primaryVictim
        {
            if affects(t.m_affectsMask, WeaponAffectsMaskType::WEAPON_KILLS_SELF) && source == curVictim {
                killSelf = true
            } else {
                // should object ever be allowed to damage themselves? methinks not... exception: a few weapons allow this (eg, for suicide bombers).
                // Remember that source is a missile for some units, and they don't want to injure them'selves' either
                if !affects(t.m_affectsMask, WeaponAffectsMaskType::WEAPON_AFFECTS_SELF)
                    && (source == curVictim || w[source].m_producerID == w.getID(curVictim))
                {
                    continue;
                }
                let r = Object::getRelationship(w, curVictim, source);
                // This means we probably are affecting allies, but don't want to kill nearby members that are the same type as us.
                // A good example are a group of terrorists blowing themselves up. We don't want to cause a domino effect that kills all of them.
                if affects(t.m_affectsMask, WeaponAffectsMaskType::WEAPON_DOESNT_AFFECT_SIMILAR)
                    && w[source].m_template == w[curVictim].m_template
                    && r == Relationship::ALLIES
                {
                    continue;
                }
                if affects(t.m_affectsMask, WeaponAffectsMaskType::WEAPON_DOESNT_AFFECT_AIRBORNE) && Object::isSignificantlyAboveTerrain(w, curVictim) {
                    continue;
                }
                // The idea here is: if its our ally(/enemies), AND it's not the direct target, AND the weapon doesn't do radius-damage to allies(/enemies)... skip it.
                let requiredMask = match r {
                    Relationship::ALLIES => WeaponAffectsMaskType::WEAPON_AFFECTS_ALLIES,
                    Relationship::ENEMIES => WeaponAffectsMaskType::WEAPON_AFFECTS_ENEMIES,
                    _ => WeaponAffectsMaskType::WEAPON_AFFECTS_NEUTRALS,
                };
                if !affects(t.m_affectsMask, requiredMask) {
                    continue;
                }
            }
        }

        let mut blow = blow;
        let damageDirection = source.map_or(Coord3D::default(), |source| *w[curVictim].getPosition() - *w[source].getPosition());
        let allowedAngle = t.m_radiusDamageAngle;
        if allowedAngle < PI {
            // We are directional damage, but can't figure out our direction.  Just bail.
            let Some(source) = source else { continue };
            // People can only be hit in a cone oriented as the firer is oriented
            let mut sourceVector = w[source].getTransformMatrix().Get_X_Vector();
            let mut damageVector = vector(&damageDirection);
            sourceVector.Normalize();
            damageVector.Normalize();
            // These are now normalized, so the dot productis actually the Cos of the angle they form. A smaller Cos would mean a more obtuse angle
            if Vector3::Dot_Product(&sourceVector, &damageVector) < Cos(allowedAngle) {
                continue; // Too far to the side, can't hurt them.
            }
        }

        // Grab the vector between the source object causing the damage and the victim in order that we can simulate a shockwave pushing objects around
        blow.m_shockWaveAmount = t.m_shockWaveAmount;
        if blow.m_shockWaveAmount > 0.0 {
            blow.m_shockWaveVector = damageDirection;
            // Guard against zero vector. Make vector stright up if that is the case
            if damageDirection.x.abs() < WWMATH_EPSILON && damageDirection.y.abs() < WWMATH_EPSILON && damageDirection.z.abs() < WWMATH_EPSILON {
                blow.m_shockWaveVector.z = 1.0
            }
            blow.m_shockWaveRadius = t.m_shockWaveRadius;
            blow.m_shockWaveTaperOff = t.m_shockWaveTaperOff
        }
        if let Some(team) = source.and_then(|source| w[source].m_team) {
            blow.m_sourcePlayerMask = 1 << w[team].m_player
        }
        // note, don't bother with damage multipliers here... that's handled internally by the attemptDamage() method.
        let amount = if killSelf {
            HUGE_DAMAGE_AMOUNT
        } else if curVictimDistSqr <= primaryRadiusSqr {
            t.m_primaryDamage
        } else {
            t.m_secondaryDamage
        };
        deal(w, curVictim, amount, blow)
    }
}

#[members]
impl Weapon {
    pub fn new(m_template: WeaponTemplateRef, t: &WeaponTemplate) -> Weapon {
        Weapon {
            m_template,
            m_ammoInClip: if t.m_clipSize > 0 { t.m_clipSize as u32 } else { 0x7fffffff },
            m_status: WeaponStatus::READY_TO_FIRE,
            ..Default::default()
        }
    }
    pub fn template<'a>(w: &W<'a>, this: Idx<Weapon>) -> &'a WeaponTemplate {
        &rules(w).TheWeaponStore[w[this].m_template]
    }
    pub fn isContactWeapon(w: &W, this: Idx<Weapon>) -> bool {
        Self::template(w, this).m_attackRange < 10.0
    }
    /// From place to place, with so much more for the size of who stands there
    pub fn reaches(w: &W, this: Idx<Weapon>, from: &Coord3D, to: &Coord3D, radius: Real) -> bool {
        let t = Self::template(w, this);
        let (dx, dy) = (to.x - from.x, to.y - from.y);
        let (d2, most) = (dx * dx + dy * dy, t.m_attackRange + radius);
        d2 <= most * most && d2 >= t.m_minimumAttackRange * t.m_minimumAttackRange
    }
    pub fn isWithinAttackRange(w: &W, this: Idx<Weapon>, source: Obj, target: Obj) -> bool {
        Self::reaches(w, this, w[source].getPosition(), w[target].getPosition(), w[target].m_geometryInfo.m_boundingCircleRadius)
    }
    /// The original also writes the state down when somebody asks for it. It follows from the frame, so here it is written only when it fires.
    pub fn getStatus(w: &W, this: Idx<Weapon>) -> WeaponStatus {
        let (now, weapon) = (w.getFrame(), &w[this]);
        if now < weapon.m_whenPreAttackFinished {
            return WeaponStatus::PRE_ATTACK;
        }
        if now >= weapon.m_whenWeCanFireAgain {
            return if weapon.m_ammoInClip > 0 { WeaponStatus::READY_TO_FIRE } else { WeaponStatus::OUT_OF_AMMO };
        }
        weapon.m_status
    }
    /// Weapon::fireWeapon by the one whose turn it is. Whom it hits, and what becomes of him, is a deed: whoever has to know goes on in `w.again`.
    pub fn fireWeapon(w: &mut W, this: Mine<Weapon>, target: Obj) {
        let (victimID, pos) = (w.getID(target), *w[target].getPosition());
        Self::fire(w, this, victimID, pos)
    }
    pub fn fire(w: &mut W, this: Mine<Weapon>, victimID: ObjectID, pos: Coord3D) {
        let (now, t) = (w.getFrame(), Self::template(w, this.idx()));
        let delay = if t.m_minDelayBetweenShots == t.m_maxDelayBetweenShots {
            t.m_minDelayBetweenShots
        } else {
            w.int(t.m_minDelayBetweenShots, t.m_maxDelayBetweenShots)
        };
        let weapon = &mut w[this];
        weapon.m_lastFireFrame = now;
        weapon.m_maxShotCount -= 1;
        weapon.m_ammoInClip = weapon.m_ammoInClip.wrapping_sub(1);
        if weapon.m_ammoInClip == 0 {
            weapon.m_ammoInClip = if t.m_clipSize > 0 { t.m_clipSize as u32 } else { 0x7fffffff };
            weapon.m_whenLastReloadStarted = now;
            weapon.m_status = WeaponStatus::RELOADING_CLIP;
            weapon.m_whenWeCanFireAgain = now + t.m_clipReloadTime as u32
        } else {
            weapon.m_status = WeaponStatus::BETWEEN_FIRING_SHOTS;
            weapon.m_whenWeCanFireAgain = now + delay as u32
        }
        let (me, template, slot) = (w.me().idx(), w[this].m_template, w[this].m_wslot);
        let who = w.getID(me);
        show(w, Audience::Thing, Seen::Shot { who, weapon: template, slot, victim: victimID, pos });
        // Until something flies: it is there at once.
        let isProjectileDetonation = !t.m_projectileName.is_empty();
        if isProjectileDetonation {
            world::notYet("projectiles");
            show(w, Audience::Place, Seen::Burst { who, weapon: template, pos })
        }
        w.then(rank::DAMAGE, me, move |w| dealDamageInternal(w, template, Some(me), victimID, &pos, isProjectileDetonation))
    }
}

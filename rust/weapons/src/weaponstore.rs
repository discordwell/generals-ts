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

//! Translated to Rust and changed: of Weapon.cpp whom a shot hits and with what (WeaponTemplate::dealDamageInternal), and what the WeaponStore remembers of a game: damage that arrives in a later frame, and where weapons have hit that make something worse when
//! enough of them do.

use crate::*;
use bitflags::KindOfMaskType;
use enums::*;
use fields::fields;
use math::basetype::{Coord3D, PI, RTS, sqr};
use math::trig::Cos;
use math::vector3::Vector3;
use object::*;
use world::{One, World};
use xfer::State;

const WWMATH_EPSILON: Real = 0.0001;
/// damage is ALWAYS 3d
const DAMAGE_RANGE_CALC_TYPE: DistanceCalculationType = DistanceCalculationType::FROM_BOUNDINGSPHERE_3D;

fields! {
    /// WeaponStore_WeaponDelayedDamageInfo: damage that will need to be dealt in the future. It is never used for Projectile weaponry, but rather for weapons that do damage in the short-term future without instantiating full-fledged
    /// Objects as a bullet. (e.g., tank shells do this.)
    #[derive(Clone)]
    pub struct WeaponDelayedDamageInfo, state {
        m_delayedWeapon: WeaponTemplateRef, state;
        m_delayDamagePos: Coord3D, state;
        m_delayDamageFrame: u32, state;
        m_delaySourceID: ObjectID, state;
        m_delayIntendedVictimID: ObjectID, state;
        m_bonus: [Real; FIELD_COUNT], state;
    }
}
const FIELD_COUNT: usize = WeaponBonus_Field::FIELD_COUNT.0 as usize;

/// What TheWeaponStore has of a game.
#[derive(Default)]
pub struct WeaponStoreState {
    /// WeaponTemplate::m_historicDamage: the one thing that a template of the original remembers. By the number of the template.
    m_historicDamage: Vec<Vec<(u32, Coord3D)>>,
    m_weaponDDI: Vec<WeaponDelayedDamageInfo>,
}
impl One for WeaponStoreState {
    const NUMBER: usize = ones::WEAPON_STORE;
}
impl State for WeaponStoreState {
    fn put(&self, to: &mut Vec<u8>) {
        self.m_historicDamage.put(to);
        self.m_weaponDDI.put(to)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        self.m_historicDamage.take(from)?;
        self.m_weaponDDI.take(from)
    }
    fn retime(&mut self, _: xfer::Unit, to: xfer::Retime) {
        self.m_historicDamage.iter_mut().flatten().for_each(|(when, _)| when.retime(xfer::Unit::At, to));
        self.m_weaponDDI.retime(xfer::Unit::Nothing, to)
    }
}
impl WeaponStoreState {
    fn historic(&mut self, weapon: WeaponTemplateRef) -> &mut Vec<(u32, Coord3D)> {
        if self.m_historicDamage.len() <= weapon.index() {
            self.m_historicDamage.resize_with(weapon.index() + 1, Vec::new)
        }
        &mut self.m_historicDamage[weapon.index()]
    }
}
/// WeaponStore::setDelayedDamage
pub(crate) fn setDelayedDamage(w: &mut Now, info: WeaponDelayedDamageInfo) {
    w.the_mut::<WeaponStoreState>().m_weaponDDI.push(info)
}
/// WeaponStore::update: what arrives in this frame, in the order in which it was fired.
pub fn updateWeaponStore(w: &mut World) {
    let now = w.frame;
    let mut i = 0;
    while let Some(info) = w.the::<WeaponStoreState>().m_weaponDDI.get(i) {
        if now < info.m_delayDamageFrame {
            i += 1;
            continue;
        }
        // Whoever is hit may shoot at once: what he leaves comes behind.
        let info = w.the_mut::<WeaponStoreState>().m_weaponDDI.remove(i);
        // Nobody has his turn now; the random numbers are those of who has fired it, as long as he is there.
        let source: Obj = w.find(info.m_delaySourceID.0 as u32).unwrap_or_default();
        w.now(source, |w| {
            dealDamageInternal(
                w,
                info.m_delayedWeapon,
                info.m_delaySourceID,
                info.m_delayIntendedVictimID,
                &info.m_delayDamagePos,
                &WeaponBonus { m_field: info.m_bonus },
                false,
            )
        })
    }
}

/// WeaponStore::createAndFireTempWeapon, as `source`. Without one nothing is fired.
pub fn createAndFireTempWeapon(w: &mut Now, weapon: WeaponTemplateRef, source: Option<Obj>, pos: &Coord3D) {
    if let Some(source) = source {
        fireTempWeapon(&mut w.be(source), weapon, WeaponSlotType::PRIMARY_WEAPON, Target::Pos(*pos), Firing::default())
    }
}
/// WeaponStore::handleProjectileDetonation: `source` is the projectile.
pub fn handleProjectileDetonation(w: &mut Now, weapon: WeaponTemplateRef, source: Obj, pos: &Coord3D, extraBonusFlags: u32, inflictDamage: bool) {
    let how = Firing { isProjectileDetonation: true, extraBonusFlags, isHarmless: !inflictDamage, ..Default::default() };
    fireTempWeapon(&mut w.be(source), weapon, WeaponSlotType::PRIMARY_WEAPON, Target::Pos(*pos), how)
}

fn affects(mask: u32, what: WeaponAffectsMaskType) -> bool {
    mask & what.0 as u32 != 0
}

/// WeaponTemplate::trimOldHistoricDamage, and what dealDamageInternal makes of the rest
fn processHistoricDamage(w: &mut Now, this: WeaponTemplateRef, source: Option<Obj>, pos: &Coord3D) {
    let t = &rules(w).TheWeaponStore[this];
    let (frameNow, limit) = (w.getFrame(), rules(w).TheGlobalData.m_historicDamageLimit);
    let all = w.the_mut::<WeaponStoreState>().historic(this);
    // since they are in strict chronological order, stop as soon as we get to a nonexpired one. The date wraps around while the game is younger than the limit: then every entry counts as old.
    let expirationDate = frameNow.wrapping_sub(limit);
    let old = all.iter().take_while(|it| it.0 <= expirationDate).count();
    all.drain(..old);

    if t.m_historicBonusCount > 0 && t.m_historicBonusWeapon != this {
        let radSqr = t.m_historicBonusRadius * t.m_historicBonusRadius;
        let oldestThatWillCount = frameNow.wrapping_sub(t.m_historicBonusTime); // Anything before this frame is "more than two seconds ago" eg
        let near = |it: &&(u32, Coord3D)| it.0 >= oldestThatWillCount && sqr(pos.x - it.1.x) + sqr(pos.y - it.1.y) <= radSqr;
        // This is tracked by template since it applies across units, so don't try to clear historicDamage on success in here. Minus 1 since we include ourselves implicitly
        if all.iter().filter(near).count() as i32 >= t.m_historicBonusCount - 1 {
            createAndFireTempWeapon(w, t.m_historicBonusWeapon, source, pos);
            // A closed fault: one storm takes away what was on its way to become another one somewhere else. Only the hits that made this one are used up.
            let isRepaired = w.isOptimized();
            let mut used = t.m_historicBonusCount - 1;
            w.the_mut::<WeaponStoreState>().historic(this).retain(|it| {
                let isLeft = isRepaired && !(near(&it) && used > 0);
                used -= isRepaired as i32 - isLeft as i32;
                isLeft
            })
        } else {
            // add AFTER checking for historic stuff
            all.push((frameNow, *pos))
        }
    }
}

/// A closed fault: the full damage of a shell counts in a circle that is smaller than the shell, and the distance is measured to the ball around the victim. A round building does not fill it at the bottom and at the top, so there a rocket that has hit it
/// does what it does to whoever stands beside it. A building that such a shell touches is hit. For soldiers it stays as it is: a rocket may miss them by a little.
fn isHitByWideShell(w: &W, shell: Option<Obj>, victim: Obj, primaryRadius: Real) -> bool {
    let isHit = |it: &&Object| primaryRadius < it.m_geometryInfo.m_majorRadius && Object::isKindOf(w, victim, KindOfType::KINDOF_STRUCTURE);
    let Some(shell) = shell.map(|it| &w[it]).filter(isHit) else { return false };
    let him = &w[victim];
    PartitionManager_geomCollidesWithGeom(
        w,
        shell.getPosition(),
        &shell.m_geometryInfo,
        shell.getOrientation(),
        him.getPosition(),
        &him.m_geometryInfo,
        him.getOrientation(),
    )
}

/// WeaponTemplate::dealDamageInternal. Who has fired may be gone already.
pub fn dealDamageInternal(
    w: &mut Now,
    this: WeaponTemplateRef,
    sourceID: ObjectID,
    victimID: ObjectID,
    pos: &Coord3D,
    bonus: &WeaponBonus,
    isProjectileDetonation: bool,
) {
    if sourceID == ObjectID::INVALID_ID {
        return; // must have a source
    }
    let t = &rules(w).TheWeaponStore[this];
    let source = w.findObjectByID(sourceID); // might be null...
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
        m_sourceID: sourceID,
        ..Default::default()
    };
    let deal = |w: &mut Now, victim: Obj, m_amount: Real, blow: DamageInfoInput| {
        Object_attemptDamage(w, victim, &mut DamageInfo { in_: DamageInfoInput { m_amount, ..blow }, ..Default::default() })
    };
    let (primaryRadius, secondaryRadius) = (t.getPrimaryDamageRadius(bonus), t.getSecondaryDamageRadius(bonus));
    let (primaryDamage, secondaryDamage) = (t.getPrimaryDamage(bonus), t.getSecondaryDamage(bonus));
    let radius = if primaryRadius > secondaryRadius { primaryRadius } else { secondaryRadius };
    let mask = t.m_affectsMask;
    let killsSelf = affects(mask, WeaponAffectsMaskType::WEAPON_KILLS_SELF);
    let victims = if radius > 0.0 {
        iterateObjectsInRange(w, Around::Pos(pos), radius, DAMAGE_RANGE_CALC_TYPE, |_| true)
    } else {
        // check against victimID rather than primaryVictim, since we may have targeted a legitimate victim that got killed before the damage was dealt... (srj)
        if !RTS::GENERALS() && killsSelf {
            return source.into_iter().for_each(|source| deal(w, source, HUGE_DAMAGE_AMOUNT, blow));
        }
        primaryVictim.map(|victim| (victim, 0.0)).into_iter().collect()
    };
    // if the damage-dealer is a projectile, designate the damage as done by its launcher, not the projectile. this is much more useful for the AI...
    let dealer = source.filter(|it| Object::isKindOf(w, *it, KindOfType::KINDOF_PROJECTILE)).and_then(|it| Object::getProjectileUpdateInterface(w, it));
    let dealerID = dealer.map_or(sourceID, |(module, pui)| (pui.projectileGetLauncherID)(w, module));

    // A field clears away those that were at its place before it. In the original it shoots while it is made, and one that comes with it, out of the same bomb, is not on the map yet. In this order both are there when they shoot.
    let isField = w.isOptimized() && t.m_damageType == DamageType::DAMAGE_HAZARD_CLEANUP;
    let madeIn = |w: &Now, it: Obj| w[it].m_safeOcclusionFrame.wrapping_sub(Object::getTemplate(w, it).m_occlusionDelay);
    for (curVictim, curVictimDistSqr) in victims {
        if isField && source.is_some_and(|source| madeIn(w, curVictim) >= madeIn(w, source)) {
            continue;
        }
        let mut killSelf = false;
        // anytime something is designated as the "primary victim" (ie, the direct target of the weapon), we ignore all the "affects" flags.
        if let Some(source) = source
            && Some(curVictim) != primaryVictim
        {
            killSelf = killsSelf && source == curVictim;
            if !killSelf || RTS::GENERALS() {
                // should object ever be allowed to damage themselves? methinks not... exception: a few weapons allow this (eg, for suicide bombers).
                // Remember that source is a missile for some units, and they don't want to injure them'selves' either
                if !affects(mask, WeaponAffectsMaskType::WEAPON_AFFECTS_SELF) && (source == curVictim || w[source].m_producerID == w.getID(curVictim)) {
                    continue;
                }
                // This means we probably are affecting allies, but don't want to kill nearby members that are the same type as us.
                // A good example are a group of terrorists blowing themselves up. We don't want to cause a domino effect that kills all of them.
                if affects(mask, WeaponAffectsMaskType::WEAPON_DOESNT_AFFECT_SIMILAR)
                    && rules(w).isEquivalentTo(w[source].m_template, w[curVictim].m_template)
                    && Object::getRelationship(w, source, curVictim) == Relationship::ALLIES
                {
                    continue;
                }
                if affects(mask, WeaponAffectsMaskType::WEAPON_DOESNT_AFFECT_AIRBORNE) && Object::isSignificantlyAboveTerrain(w, curVictim) {
                    continue;
                }
                // The idea here is: if its our ally(/enemies), AND it's not the direct target, AND the weapon doesn't do radius-damage to allies(/enemies)... skip it.
                let requiredMask = match Object::getRelationship(w, curVictim, source) {
                    Relationship::ALLIES => WeaponAffectsMaskType::WEAPON_AFFECTS_ALLIES,
                    Relationship::ENEMIES => WeaponAffectsMaskType::WEAPON_AFFECTS_ENEMIES,
                    _ => WeaponAffectsMaskType::WEAPON_AFFECTS_NEUTRALS,
                };
                if !killSelf && !affects(mask, requiredMask) {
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
        if let Some(player) = source.and_then(|source| Object::getPlayerIndex(w, source)) {
            blow.m_sourcePlayerMask = Players::of(player)
        }
        // note, don't bother with damage multipliers here... that's handled internally by the attemptDamage() method.
        // To kill yourself: a very high value of the intended damage type, since there are different types of deaths and it is possible to resist certain damage types.
        let amount = if killSelf {
            HUGE_DAMAGE_AMOUNT
        } else if curVictimDistSqr <= sqr(primaryRadius)
            || w.repairs() >= 4 && isProjectileDetonation && primaryDamage > secondaryDamage && isHitByWideShell(w, source, curVictim, primaryRadius)
        {
            primaryDamage
        } else {
            secondaryDamage
        };
        blow.m_sourceID = dealerID;
        deal(w, curVictim, amount, blow)
    }
}

/// WeaponTemplate::shouldProjectileCollideWith
pub fn shouldProjectileCollideWith(
    w: &W,
    this: WeaponTemplateRef,
    projectileLauncher: Option<Obj>,
    projectile: Obj,
    thingWeCollidedWith: Obj,
    intendedVictimID: ObjectID,
) -> bool {
    let (t, thing) = (&rules(w).TheWeaponStore[this], thingWeCollidedWith);
    let is = |kind: KindOfType| Object::isKindOf(w, thing, kind);
    // if it's our intended victim, we want to collide with it, regardless of any other considerations.
    if intendedVictimID == w.getID(thing) {
        return true;
    }
    // Repaired: whoever begins a building puts up a shield against shots at everything behind it, and cancels it for the whole price.
    if w.isOptimized() && w[thing].testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION) {
        return false;
    }
    // If our launcher is inside something, and that something is 'thingWeCollidedWith' we won't collide
    if projectileLauncher.is_some_and(|it| it == thing || w[it].m_containedBy == Some(thing)) {
        return false;
    }
    // never bother burning already-burned things. (srj)
    if (t.m_damageType == DamageType::DAMAGE_FLAME || t.m_damageType == DamageType::DAMAGE_PARTICLE_BEAM)
        && w[thing].testStatus(ObjectStatusTypes::OBJECT_STATUS_BURNED)
    {
        return false;
    }
    // horrible special case for airplanes sitting on airfields: the projectile might "collide" with the airfield's (invisible) collision geometry when a resting plane is targeted. we don't want this.
    if is(KindOfType::KINDOF_FS_AIRFIELD) && ParkingPlaceBehavior_hasReservedSpace(w, thing, intendedVictimID) {
        return false;
    }
    // if something has a Sneaky Target offset, it is momentarily immune to being hit... normally this shouldn't happen, but occasionally can by accident. so avoid it. (srj)
    if getSneakyTargetingOffset(w, thing).is_some() {
        return false;
    }

    use WeaponCollideMaskType as M;
    let mut requiredMask = match Object::getRelationship(w, projectile, thing) {
        Relationship::ALLIES => M::WEAPON_COLLIDE_ALLIES.0,
        Relationship::ENEMIES => M::WEAPON_COLLIDE_ENEMIES.0,
        _ => 0,
    };
    let mut also = |is: bool, mask: M| {
        if is {
            requiredMask |= mask.0
        }
    };
    if is(KindOfType::KINDOF_STRUCTURE) {
        let isOurs = Object::getPlayerIndex(w, thing) == Object::getPlayerIndex(w, projectile);
        also(true, if isOurs { M::WEAPON_COLLIDE_CONTROLLED_STRUCTURES } else { M::WEAPON_COLLIDE_STRUCTURES })
    }
    also(is(KindOfType::KINDOF_SHRUBBERY), M::WEAPON_COLLIDE_SHRUBBERY);
    also(is(KindOfType::KINDOF_PROJECTILE), M::WEAPON_COLLIDE_PROJECTILE);
    also(Object::getTemplate(w, thing).m_fenceWidth > 0.0, M::WEAPON_COLLIDE_WALLS);
    also(is(KindOfType::KINDOF_SMALL_MISSILE), M::WEAPON_COLLIDE_SMALL_MISSILES); //All missiles are also projectiles!
    also(is(KindOfType::KINDOF_BALLISTIC_MISSILE), M::WEAPON_COLLIDE_BALLISTIC_MISSILES); //All missiles are also projectiles!
    t.m_collideMask & requiredMask as u32 != 0
}
/// Of the kinds that a projectile kills in a house
pub fn isKindOfMulti(w: &W, it: Obj, mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType) -> bool {
    Object::getTemplate(w, it).m_kindof.testSetAndClear(mustBeSet, mustBeClear)
}

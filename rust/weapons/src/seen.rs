//! What is seen and heard of a shot.

use enums::*;
use math::basetype::Coord3D;
use object::*;

/// `who` has fired one of his weapons. The picture has the flash, the recoil, the tracer and the sound from the weapon's own effects.
pub fn shot(w: &mut W, who: ObjectID, weapon: WeaponTemplateRef, (slot, barrel): (WeaponSlotType, i32), victim: Option<Obj>, pos: Coord3D) {
    let victim = victim.map_or(ObjectID::INVALID_ID, |it| w.getID(it));
    show(w, Audience::Thing, Seen::Shot { who, weapon, slot, barrel, victim, pos })
}
/// The same while its effect is held back
pub fn silentShot(w: &mut W, who: ObjectID, weapon: WeaponTemplateRef, slot: WeaponSlotType, victim: Option<Obj>, pos: Coord3D) {
    let victim = victim.map_or(ObjectID::INVALID_ID, |it| w.getID(it));
    show(w, Audience::Thing, Seen::SilentShot { who, weapon, slot, victim, pos })
}
/// What a weapon has at the place where it bursts: its ProjectileDetonationFX.
pub fn burst(w: &mut W, who: ObjectID, weapon: WeaponTemplateRef, pos: Coord3D) {
    show(w, Audience::Place, Seen::Burst { who, weapon, pos })
}

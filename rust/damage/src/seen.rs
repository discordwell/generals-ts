//! What is seen and heard of damage, death and merit.

use enums::*;
use math::basetype::Coord3D;
use math::unitrandom::mix;
use object::*;
use std::ops::Range;

/// He has got this much damage of this kind.
pub fn hit(w: &mut Now, victim: Obj, damageInfo: &DamageInfo) {
    let (id, hit, amount) = (w.getID(victim), damageInfo.in_, damageInfo.out.m_actualDamageDealt);
    let isOwn = Object::getPlayerIndex(w, victim).is_some_and(|player| hit.m_sourcePlayerMask.has(player));
    show(&mut w.be(victim), Audience::Thing, Seen::Hit { victim: id, source: hit.m_sourceID, damageType: hit.m_damageType, amount, isOwn })
}
/// He has just died. What is left of him goes later, or at once.
pub fn died(w: &mut Now, who: Obj, damageInfo: &DamageInfo) {
    let (id, hit) = (w.getID(who), damageInfo.in_);
    show(&mut w.be(who), Audience::Thing, Seen::Died { who: id, killer: hit.m_sourceID, damageType: hit.m_damageType, deathType: hit.m_deathType })
}
/// He has another rank. Only a higher one is seen.
pub fn promoted(w: &mut Now, who: Obj, oldLevel: VeterancyLevel, newLevel: VeterancyLevel) {
    if newLevel > oldLevel {
        let done = Seen::Done { what: Done::Veteran, who: w.getID(who), by: ObjectID::INVALID_ID, number: newLevel.0 };
        show(&mut w.be(who), Audience::Thing, done)
    }
}
/// Which of the particle systems of a thing: those of a module that dies, of its bones, of the state of its body, and of where it burns
pub const BONES: Range<u32> = 16..32;
pub const TRANSITION: Range<u32> = 32..48;
pub const ALL: Range<u32> = 0..u32::MAX;
/// A particle system of the files in the model of whose turn it is, until it ends or the thing is gone
pub fn smoke(w: &mut W, system: ParticleSystemTemplateRef, pos: &Coord3D, slot: u32) {
    if system.is_some() {
        let who = w.getID(w.me().idx());
        show(w, Audience::Thing, Seen::Smoke { system: rules(w).TheParticleSystemManager.keyOf(system), who, pos: *pos, slot, isEndless: isEndless(w, system) })
    }
}
/// Whether it smokes until something ends it. An explosion does not.
pub fn isEndless(w: &W, system: ParticleSystemTemplateRef) -> bool {
    system.is_some() && rules(w).TheParticleSystemManager[system].m_systemLifetime == 0
}
pub fn endSmoke(w: &mut W, slots: Range<u32>) {
    let who = w.getID(w.me().idx());
    show(w, Audience::Thing, Seen::SmokeEnds { who, slots })
}
/// The ground is burnt.
pub fn scorch(w: &mut W, pos: &Coord3D, size: Real) {
    show(w, Audience::Place, Seen::Scorch { pos: *pos, size })
}
/// setTintStatus and clearTintStatus of whose turn it is
pub fn tint(w: &mut W, tint: TintStatus, isOn: bool) {
    let who = w.getID(w.me().idx());
    show(w, Audience::Thing, Seen::Tint { who, tint, isOn })
}
/// A building that collapses shakes, and is seen so much lower than it stands: setInstanceMatrix.
pub fn shudder(w: &mut W, most: Real, height: Real) {
    let me = w.me().idx();
    let part = |turn: u32| (mix(w.number(me) ^ w.getFrame().wrapping_mul(0x9e3779b9) ^ turn) % 2001) as Real / 1000.0 - 1.0;
    let offset = Coord3D { x: part(1) * most, y: part(2) * most, z: height };
    let who = w.getID(me);
    show(w, Audience::Thing, Seen::Offset { who, offset })
}
/// GameClientRandomValue, for when something is seen that the state knows of: the same number on all machines, which takes none of the logic's.
pub fn chance(w: &W, of: Obj, lo: i32, hi: i32) -> i32 {
    lo + (mix(w.number(of) ^ w.getFrame().wrapping_mul(0x9e3779b9)) % (hi - lo).unsigned_abs().saturating_add(1)) as i32
}

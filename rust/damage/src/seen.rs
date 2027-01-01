//! What is seen and heard of damage, death and merit.

use object::*;

/// He has got this much damage of this kind.
pub fn hit(w: &mut Now, victim: Obj, damageInfo: &DamageInfo) {
    let (id, hit) = (w.getID(victim), damageInfo.in_);
    show(
        &mut w.be(victim),
        Audience::Thing,
        Seen::Hit { victim: id, source: hit.m_sourceID, damageType: hit.m_damageType, amount: damageInfo.out.m_actualDamageDealt },
    )
}
/// An effect of the files on him
pub fn effect(w: &mut Now, who: Obj, fx: FXListRef) {
    if fx.is_some() {
        let (id, pos, fx) = (w.getID(who), *w[who].getPosition(), rules(w).TheFXListStore.keyOf(fx));
        show(&mut w.be(who), Audience::Thing, Seen::Effect { fx, who: id, pos })
    }
}
/// He has just died. What is left of him goes later, or at once.
pub fn died(w: &mut Now, who: Obj, damageInfo: &DamageInfo) {
    let (id, hit) = (w.getID(who), damageInfo.in_);
    show(&mut w.be(who), Audience::Thing, Seen::Died { who: id, killer: hit.m_sourceID, damageType: hit.m_damageType, deathType: hit.m_deathType })
}
/// He has a rank more.
pub fn promoted(_: &mut Now, _who: Obj) {
    notYet("what is seen of a promotion")
}

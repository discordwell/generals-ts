//! What others see of large battles: the crate `large` has the rest.

use crate::*;
use bitflags::KindOfMaskType;
use enums::*;
use fields::fields;

/// What comes of looking for a place from which one can shoot
pub enum LargeAttackWay {
    Way(Path),
    /// None is nearer than where he is: he should ask again after a while.
    Stays,
    /// No way leads nearer to the victim.
    NoWay,
}

/// What somebody is for the crowd, as bits
pub mod inCrowd {
    /// He walks or drives on the ground. All others are none of its business.
    pub const MEMBER: u8 = 1;
    pub const INFANTRY: u8 = 2;
    pub const SQUISHABLE: u8 = 4;
    /// Something happens when it touches another: it carries a bomb, it can take a vehicle.
    pub const TOUCHES: u8 = 8;
    /// One of a mob, whose members swarm through each other
    pub const SWARMS: u8 = 16;
    /// A builder, or who carries supplies: he has work where he is.
    pub const WORKS: u8 = 32;
}
/// Whether the crowd keeps him and the others apart
pub fn isInCrowd(w: &W, it: Obj) -> bool {
    let elsewhere = [KindOfType::KINDOF_IMMOBILE, KindOfType::KINDOF_PROJECTILE, KindOfType::KINDOF_AIRCRAFT, KindOfType::KINDOF_NO_COLLIDE];
    w[it].m_ai.is_some() && w[it].m_physics.is_some() && !Object::isAnyKindOf(w, it, KindOfMaskType::of(elsewhere))
}
pub fn crowdKindOf(w: &W, it: Obj) -> u8 {
    let is = |kind| Object::isKindOf(w, it, kind);
    if !isInCrowd(w, it) {
        return 0;
    }
    let mut kind = inCrowd::MEMBER;
    if is(KindOfType::KINDOF_INFANTRY) {
        kind |= inCrowd::INFANTRY
    }
    if is(KindOfType::KINDOF_DOZER) || is(KindOfType::KINDOF_HARVESTER) {
        kind |= inCrowd::WORKS
    }
    for module in w[it].m_behaviors.iter() {
        match module.class() {
            classes::SQUISH_COLLIDE => kind |= inCrowd::SQUISHABLE,
            classes::MOB_MEMBER_SLAVED_UPDATE => kind |= inCrowd::SWARMS,
            // Whoever comes to get in has the vehicle for his target, and that is asked when they touch.
            classes::PHYSICS_BEHAVIOR => {}
            _ if w.is::<OpenContain>(*module) => {}
            _ if moduleClass(w, *module).onCollide.is_some() => kind |= inCrowd::TOUCHES,
            _ => {}
        }
    }
    kind
}

/// Who stands in the way of somebody and lets him pass
#[derive(Clone, Copy, PartialEq, Eq, Default, Debug)]
pub enum Aside {
    #[default]
    Stands,
    Goes,
    Returns,
}
impl xfer::State for Aside {
    fn put(&self, to: &mut Vec<u8>) {
        to.push(*self as u8)
    }
    fn take(&mut self, from: &mut &[u8]) -> xfer::Result<()> {
        let mut number = 0u8;
        number.take(from)?;
        *self = [Aside::Stands, Aside::Goes, Aside::Returns].into_iter().find(|it| *it as u8 == number).unwrap_or_default();
        Ok(())
    }
}

fields! {
    /// What somebody in the crowd remembers of his way through it. Speeds are for one of thirty steps in a second, and frames those of the game.
    #[derive(Clone)]
    pub struct InCrowd, state {
        /// When he was on his way last, how near he has come, and since when he has not come nearer
        onWay: u32, state;
        nearest: Real, state;
        nearestIn: u32, state;
        /// Where he wants to go and how fast
        wishX: Real, state;
        wishY: Real, state;
        /// Until when he goes through others
        through: u32, state;
        /// The same for those who stand
        past: u32, state;
        /// The direction that he took last, of those that he thinks about
        turn: u8, state;
        /// What he has decided last: from his place, how fast, and until when it holds
        aimX: Real, state;
        aimY: Real, state;
        aimSpeed: Real, state;
        aimUntil: u32, state;
        /// At the last look: somebody who has no way to go bars the straight way.
        isBehind: bool, state;
        // Who stands and lets somebody pass: the place to which he moves aside or back again, the place where he stood, when he was asked last
        aside: Aside, state;
        asideX: Real, state;
        asideY: Real, state;
        homeX: Real, state;
        homeY: Real, state;
        askedIn: u32, state;
    }
}

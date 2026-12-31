//! What is to be seen or heard and is no thing: a shot, a burst, a cry. A rule writes it down with [`show`], the picture reads it behind the frame, and no rule ever asks for it.

use crate::*;
use enums::*;
use math::basetype::Coord3D;
use world::One;
use xfer::State;

/// For whom it is. The place and the thing are in the row itself.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Audience {
    /// All who see the place
    Place,
    /// All who see the thing
    Thing,
    /// A player alone, by his number
    Player(u8),
    All,
}

#[derive(Clone, PartialEq, Debug)]
pub enum Seen {
    /// `who` has fired one of his weapons at `victim`, or at the place alone. The picture has the flash, the recoil, the tracer and the sound from the weapon's own effects.
    Shot { who: ObjectID, weapon: WeaponTemplateRef, slot: WeaponSlotType, victim: ObjectID, pos: Coord3D },
    /// What a weapon has at the place where it bursts: its ProjectileDetonationFX.
    Burst { who: ObjectID, weapon: WeaponTemplateRef, pos: Coord3D },
    /// `victim` has got this much damage of this kind.
    Hit { victim: ObjectID, source: ObjectID, damageType: DamageType, amount: Real },
    /// He has just died. What is left of him goes later, or at once.
    Died { who: ObjectID, killer: ObjectID, damageType: DamageType, deathType: DeathType },
    /// An FXList by its name, on a thing or at a place
    Effect { fx: NameKeyType, who: ObjectID, pos: Coord3D },
    /// A sound by its name, from a thing or from a place
    Sound { name: AsciiString, who: ObjectID, pos: Coord3D },
    /// A line for a player by its label in the texts of the game
    Message { label: AsciiString },
    /// The voice of the headquarters, EvaMessage
    Eva { message: i32 },
}

#[derive(Default)]
pub struct Shown(pub Vec<(Audience, Seen)>);
impl One for Shown {
    const NUMBER: usize = ones::SHOWN;
}
/// It is no part of the state.
impl State for Shown {
    fn put(&self, _: &mut Vec<u8>) {}
    fn take(&mut self, _: &mut &[u8]) -> xfer::Result<()> {
        Ok(())
    }
}

/// From a turn or a deed. It changes nothing for any rule, so it comes behind all else that the batch has left.
pub fn show(w: &mut W, audience: Audience, seen: Seen) {
    let me = w.me().idx();
    w.then(rank::SHOWN, me, move |w| w.the_mut::<Shown>().0.push((audience, seen)))
}

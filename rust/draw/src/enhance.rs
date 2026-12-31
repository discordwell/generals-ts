//! What of the choice "Graphics: Enhanced" is on. With all at 0 the picture is the original's, to the point.

/// A step for each part, from 0 to 15. A higher one has all of the lower ones and costs more; whoever does not know a step takes the highest that he knows.
///
/// It may change between any two pictures, also in the middle of a fight, when a card gets too slow. So a step only chooses among what is there already.
#[derive(Clone, Copy, Default, PartialEq, Eq, Debug)]
pub struct Enhance {
    pub pictures: u32,
    pub shapes: u32,
    pub light: u32,
}

impl Enhance {
    /// The number has a hexadecimal digit for each part, in their order: src/rust/enhance.ts.
    pub fn of(number: u32) -> Enhance {
        Enhance { pictures: number >> 8 & 15, shapes: number >> 4 & 15, light: number & 15 }
    }
}

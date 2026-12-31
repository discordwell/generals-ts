//! What of the choice "Graphics: Upscaled" is on. With all at 0 the picture is the original's, to the point.

/// A step for each part, from 0 to 15. A higher one has all of the lower ones and costs more; whoever does not know a step takes the highest that he knows.
///
/// It may change between any two pictures, also in the middle of a fight, when a card gets too slow (src/browser/stepdown.ts). So a step only chooses among what is there already.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Enhance {
    pub pictures: u32,
    pub shapes: u32,
    pub light: u32,
    /// How much of the highest step of the light is there, from 0 to 1: it goes and comes slowly.
    pub strength: f32,
}

impl Enhance {
    /// The number has a hexadecimal digit for each part, in their order: src/rust/enhance.ts.
    pub fn of(number: u32, strength: f32) -> Enhance {
        Enhance { pictures: number >> 8 & 15, shapes: number >> 4 & 15, light: number & 15, strength }
    }
}
impl Default for Enhance {
    fn default() -> Enhance {
        Enhance::of(0, 1.0)
    }
}

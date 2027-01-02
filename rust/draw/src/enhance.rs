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
    /// What is left out of the light: the bits of `Without`.
    pub without: u32,
    /// How lively the ground is, 1 to 3 (`LIVELY` in enhance_ground.rs), for whoever compares. 0, as players have it, is the usual way.
    pub lively: u32,
}

/// Parts of the light that can be left out one by one, for whoever looks where its time goes: tools/draw/light.ts
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u32)]
pub enum Without {
    /// The light for each point of the ground
    Ground = 1,
    /// The same for units
    Units = 2,
    /// More than one sample for a point. The one part that a player's picture may be without: src/browser/stepdown.ts
    Samples = 8,
    /// Shadows that are soft, and all that needs to know how far away things are
    Soft = 16,
    Glare = 32,
    /// The shade where things touch
    Around = 64,
    Glow = 128,
    /// The light of explosions on each point of a unit
    Lamps = 256,
    /// Form and light of snow, what lies on things and what is thrown up: enhance_snow.rs
    Snow = 512,
    /// What trees, rain, lit windows, the morning and many vehicles do to the ground: enhance_green.rs
    Green = 1024,
    /// All of our own ground that costs more than the game's: `LEAN_COLOUR` in enhance_ground.rs is what stays
    Rich = 2048,
    /// Of models of our own, for whoever counts what they take the card (tools/draw/light.ts --of models): the game's own stand there
    Ours = 1 << 12,
    /// The picture of their normals, and what they throw back of suns and explosions
    Gloss = 1 << 13,
    /// Points of them that something else of ours covers in the end: their depth is drawn first
    Hidden = 1 << 14,
    /// Their light, and all of their pictures but the colour
    Lit = 1 << 15,
    /// All but their corners: the card works these out and draws nothing with them.
    Points = 1 << 16,
}

impl Enhance {
    /// The number has a hexadecimal digit for each part, in their order, and above them what is left out: src/rust/enhance.ts.
    pub fn of(number: u32, strength: f32) -> Enhance {
        Enhance {
            pictures: number >> 8 & 15,
            shapes: number >> 4 & 15,
            light: number & 15,
            strength,
            without: number >> 12 & 0x1ff | (number >> 23 & 0xff) << 9,
            lively: number >> 21 & 3,
        }
    }
    /// Nothing of the better graphics is on.
    pub fn is_original(&self) -> bool {
        self.pictures == 0 && self.shapes == 0 && self.light == 0
    }
    /// Whether the light has this step, and this part of it.
    pub fn has(&self, step: u32, part: Without) -> bool {
        self.light >= step && self.without & part as u32 == 0
    }
}
impl Default for Enhance {
    fn default() -> Enhance {
        Enhance::of(0, 1.0)
    }
}

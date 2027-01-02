//! What the logic hands over for a picture: one block of memory for each of its frames, in one thread's memory, as a message or shared.
//!
//! `Head`, then `Unit`s, then `Control`s, then `Light`s, one behind the other, little-endian. A unit takes 80 bytes and 8 for each bone that is not where its animation has it: some 210 KB for 2,000 tanks with a
//! turret, a barrel and a recoil, 830 KB for 8,000. The rows of the units go to the graphics card as they are.
//!
//! What a unit looks like (a model with its animations, by which condition) is a number here. Whoever turns names into numbers has done so while the game loads.

/// "draw", and the number of this format.
pub const MAGIC: u32 = 0x6472_6102;

#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Head {
    pub magic: u32,
    /// Of the logic. Two that do not follow each other have nothing between them.
    pub frame: u32,
    pub units: u32,
    pub controls: u32,
    pub lights: u32,
    /// Milliseconds of the game, for what moves by itself from frame to frame: our own men. 0: nobody says.
    pub clock: u32,
    /// Frames that the logic has run, 30 a second, or 0: nobody says. `frame` counts only those that were shown.
    pub logic: u32,
    pub spare: u32,
}

#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Unit {
    pub place: [f32; 3],
    /// Of the animation. A whole number is a pose of the file.
    pub frame: f32,

    /// A quaternion, 32767 for 1.
    pub turn: [i16; 4],
    pub look: u16,
    /// Of the model, 0 for its pose of rest.
    pub animation: u16,
    /// A bit for each mesh that is not to be seen, by its number in the model. For those behind the first 32 there is a control.
    pub hidden: u32,

    /// What is added to the light on it, 8192 for 1: damage, a choice, what is switched off.
    pub tint: [i16; 3],
    /// 65535 for what nobody sees through.
    pub opacity: u16,
    /// How far the texture of the left and the right track has moved, 65536 for its whole length.
    pub treads: [i16; 2],
    /// The colour of its player: a place in the palette.
    pub house: u8,
    /// `SET_...`
    pub lights: u8,
    /// Heat that is seen through its skin, 255 for 1.
    pub glow: u8,
    /// `CASTS`, `SHROUDED`, `LIT`, `GLOWS_ONLY`, `HIDES`, `SHINES_THROUGH`, `STANDS`, `CLEAN`
    pub marks: u8,

    /// Whoever comes into its place in the logic's list has another one.
    pub id: u32,
    /// Rows stand in the order of these: its place in the logic's list.
    pub slot: u32,
    /// The first of its controls in the upper 24 bits, how many they are in the lower 8. On the card: how much snow lies on it (enhance_lain.rs)
    pub controls: u32,
    pub scale: f32,

    /// How far below its place its shadow ends: a little below the feet, and for who flies below the lowest ground.
    pub reach: f32,
    /// The tangent of the least height of the sun for its shadow, which must not get too long. Below 0 for who throws none and is darkened twice by the shroud, as the props of a map are in the original: once by themselves and once with the ground.
    pub sun: f32,
    /// The crate's own: which lights fall on it, and what they add to the light from everywhere (`Frames::shine`). As it comes, the first one is its outfit, by which it differs from others of its kind (traits.rs), and above that its rank;
    /// and the second one answers what its model asks of the match, a bit for each question (`asksOf` of src/formats/conditions.ts)
    pub shine: [u32; 2],
}

/// `looksOf` of src/engine/outfit.ts
const OUTFIT_BITS: u32 = 20;

impl Unit {
    /// The bits of all meshes that are not to be seen. The shader wants them where a unit has its name before it goes to the card.
    pub fn set_hidden(&mut self, [first, second, third]: Hidden) {
        (self.hidden, self.id, self.slot) = (first, second, third);
    }
    /// For one of our own men, who throws no volume of a shadow, other numbers stand in the places of `treads`, `reach` and `sun`: enhance_men.rs.
    pub fn did(&self) -> Did {
        let [counts, lasts] = self.treads.map(|k| k as u16);
        let [shots, hit] = counts.to_le_bytes();
        Did { shots, hit, lasts: lasts as f32 / 100.0, states: self.reach.to_bits(), number: self.sun.to_bits() }
    }
    pub fn all_hidden(&self) -> Hidden {
        [self.hidden, self.id, self.slot]
    }
    /// Only of a row as it came
    pub fn outfit(&self) -> u32 {
        self.shine[0] & ((1 << OUTFIT_BITS) - 1)
    }
    pub fn rank(&self) -> u8 {
        (self.shine[0] >> OUTFIT_BITS & 3) as u8
    }
    pub fn answers(&self) -> u32 {
        self.shine[1]
    }
    /// It has nothing rare: `PLAIN` there
    pub fn is_plain(&self) -> bool {
        self.shine[0] >> (OUTFIT_BITS + 2) & 1 != 0
    }
}
/// What a man does: `Doing` of men_play.rs
pub struct Did {
    pub states: u32,
    /// Goes up with each shot
    pub shots: u8,
    /// Goes up with each blow that he gets
    pub hit: u8,
    /// How many seconds the logic wants it to last, or 0
    pub lasts: f32,
    /// Of the thing
    pub number: u32,
}
/// A bit for each of the first 96 meshes of a model
pub type Hidden = [u32; 3];

pub const SET_MAP: u8 = 0;
pub const SET_INFANTRY: u8 = 1;
/// As a player remembers it who no longer sees it.
pub const SET_REMEMBERED: u8 = 2;
/// Throws a shadow: that of its meshes, or the dark spot that its model has in its place.
pub const CASTS: u8 = 1;
pub const SHROUDED: u8 = 2;
/// The lights of shots and explosions fall on it.
pub const LIT: u8 = 4;
/// Nothing is seen of it but its heat: an enemy who hides and was detected.
pub const GLOWS_ONLY: u8 = 8;
/// A building. Whoever stands behind it with `SHINES_THROUGH` is seen on it in the colour of his player.
pub const HIDES: u8 = 16;
pub const SHINES_THROUGH: u8 = 32;
/// A building that is done
pub const STANDS: u8 = 64;
/// A soldier, a mine, a crate with money, which are small and one has to find them, or an aircraft: no snow stays on it.
pub const CLEAN: u8 = 128;

/// Moves a bone from where its animation has it. Several for one bone follow each other, and those of a unit stand in the order of its bones.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Control {
    /// Or, with `HIDE_MESH`, the number of a mesh
    pub bone: u16,
    /// `TURN` or `MOVE` and the axis, 0 to 2, or `HIDE`. Those with `HIDE_MESH` come behind all others.
    pub kind: u16,
    pub amount: f32,
}
pub const TURN: u16 = 0;
pub const MOVE: u16 = 3;
pub const HIDE: u16 = 6;
/// For the meshes that have no bit in `Unit::hidden`, from number 32 on
pub const HIDE_MESH: u16 = 7;

/// A light of an explosion or a shot, as `LightEnvironmentClass` takes one that shines to all sides.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Light {
    pub place: [f32; 3],
    /// Behind it there is nothing of the light.
    pub outer: f32,
    pub diffuse: [f32; 3],
    pub inner: f32,
    pub ambient: [f32; 3],
    /// The same from frame to frame, from 1 on, or 0: nobody knows which one it is.
    pub number: f32,
}

/// Made of numbers alone, without gaps, so that any bits are one.
pub trait Plain: Copy + Default {}
impl Plain for Head {}
impl Plain for Unit {}
impl Plain for Control {}
impl Plain for Light {}
impl Plain for f32 {}
impl Plain for [u8; 4] {}
impl Plain for [f32; 2] {}
impl Plain for [f32; 3] {}
impl Plain for [f32; 4] {}

/// The first `count` rows of these words, and the words behind them. None if there are not so many.
pub fn rows<T: Plain>(words: &[u32], count: usize) -> Option<(&[T], &[u32])> {
    let (from, rest) = words.split_at_checked(count.checked_mul(size_of::<T>() / 4)?)?;
    // SAFETY: T is Plain, not aligned more strictly than words, and `from` has as many bytes.
    Some((unsafe { std::slice::from_raw_parts(from.as_ptr().cast(), count) }, rest))
}

pub fn words<T: Plain>(rows: &[T]) -> &[u32] {
    // SAFETY: as above, the other way round.
    unsafe { std::slice::from_raw_parts(rows.as_ptr().cast(), size_of_val(rows) / 4) }
}

pub struct Frame<'a> {
    pub head: Head,
    pub units: &'a [Unit],
    pub controls: &'a [Control],
    pub lights: &'a [Light],
}

impl Frame<'_> {
    /// None if the block is not one of these or breaks off.
    pub fn read(block: &[u32]) -> Option<Frame<'_>> {
        let (head, rest) = rows::<Head>(block, 1)?;
        let head = *head.first().filter(|head| head.magic == MAGIC)?;
        let (units, rest) = rows(rest, head.units as usize)?;
        let (controls, rest) = rows(rest, head.controls as usize)?;
        let (lights, _) = rows(rest, head.lights as usize)?;
        Some(Frame { head, units, controls, lights })
    }
}

/// The block of a frame, for whoever has it in lists.
pub fn write(frame: u32, units: &[Unit], controls: &[Control], lights: &[Light]) -> Vec<u32> {
    let head =
        Head { magic: MAGIC, frame, units: units.len() as u32, controls: controls.len() as u32, lights: lights.len() as u32, clock: 0, logic: 0, spare: 0 };
    [words(&[head]), words(units), words(controls), words(lights)].concat()
}

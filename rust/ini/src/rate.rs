//! The files say how long something takes and how fast it is in seconds, and the original keeps both in frames of its 30 a second. A game of 60 steps a second has twice the durations and half the speeds: all numbers of all rules are turned
//! over in this one place, when everything has been read. What a number counts stands in its table: the function that reads it.

/// Turned from 30 frames a second into `steps`.
pub trait Rated {
    /// `parse` is the function of the table that reads it, as it is written there.
    fn rate(&mut self, steps: u32, parse: &str);
}

enum Unit {
    Duration,
    /// Way or angle, for each frame
    Speed,
    /// For each frame squared
    Acceleration,
    /// What is lost of a speed in each frame
    Friction,
}
fn unitOf(parse: &str) -> Option<Unit> {
    let one = |names: &[&str]| names.iter().any(|name| parse.contains(name));
    if one(&["asRead"]) {
        None
    } else if one(&["parseDuration", "inFrames"]) {
        Some(Unit::Duration)
    } else if one(&["parseVelocity", "parseAngularVelocity", "parseHeightToSpeed", "perFrame"]) {
        Some(Unit::Speed)
    } else if one(&["parseAcceleration"]) {
        Some(Unit::Acceleration)
    } else if one(&["parseFrictionPerSec"]) {
        Some(Unit::Friction)
    } else {
        None
    }
}
/// For a table: the file says so many frames of 30 a second, and not milliseconds.
pub fn inFrames<F>(parse: F) -> F {
    parse
}
/// For a table: the file says how much for each frame of 30 a second, and not for each second.
pub fn perFrame<F>(parse: F) -> F {
    parse
}

/// For a table: a duration that stays in the original's frames, and is turned into steps where it is used.
pub fn asRead<F>(parse: F) -> F {
    parse
}

/// What stands for "for ever", "at once" or "as the other one" is no number.
const ENDLESS: u32 = 0x3fff_ffff;
const AT_ONCE: f32 = 99999.0;

/// So many frames of 30 a second in steps. At 60 twice what is there: a duration that the original has rounded up to a frame stays as long as it was. In macro mode, whose steps are longer than a frame, the nearest, and a step at least.
pub fn framesToSteps(frames: u32, steps: u32) -> u32 {
    // The files of some missions say months.
    if frames >= ENDLESS || frames == 0 { frames } else { ((frames as u64 * steps as u64 + 15) / 30).clamp(1, ENDLESS as u64) as u32 }
}
impl Rated for u32 {
    fn rate(&mut self, steps: u32, parse: &str) {
        if let Some(Unit::Duration) = unitOf(parse) {
            *self = framesToSteps(*self, steps)
        }
    }
}
impl Rated for i32 {
    fn rate(&mut self, steps: u32, parse: &str) {
        if *self > 0 {
            let mut frames = *self as u32;
            frames.rate(steps, parse);
            *self = frames as i32
        }
    }
}
impl Rated for u16 {
    fn rate(&mut self, steps: u32, parse: &str) {
        let mut frames = *self as u32;
        frames.rate(steps, parse);
        *self = frames.min(u16::MAX as u32) as u16
    }
}
impl Rated for f32 {
    fn rate(&mut self, steps: u32, parse: &str) {
        if *self == -1.0 || *self >= AT_ONCE {
            return;
        }
        let more = steps as f32 / 30.0;
        *self = match unitOf(parse) {
            Some(Unit::Duration) => *self * more,
            Some(Unit::Speed) => *self / more,
            Some(Unit::Acceleration) => *self / (more * more),
            // Two steps leave as much as one frame.
            Some(Unit::Friction) if steps == 60 && *self < 1.0 => 1.0 - (1.0 - *self).sqrt(),
            // And a longer step as much as its frames.
            Some(Unit::Friction) if steps < 30 && *self < 1.0 => 1.0 - (0..30 / steps).fold(1.0, |left, _| left * (1.0 - *self)),
            _ => *self,
        }
    }
}
impl<T: Rated, const N: usize> Rated for [T; N] {
    fn rate(&mut self, steps: u32, parse: &str) {
        self.iter_mut().for_each(|it| it.rate(steps, parse))
    }
}
impl<T: Rated> Rated for Vec<T> {
    fn rate(&mut self, steps: u32, parse: &str) {
        self.iter_mut().for_each(|it| it.rate(steps, parse))
    }
}
impl<T: Rated> Rated for Option<T> {
    fn rate(&mut self, steps: u32, parse: &str) {
        self.iter_mut().for_each(|it| it.rate(steps, parse))
    }
}
impl<T: Rated + ?Sized> Rated for Box<T> {
    fn rate(&mut self, steps: u32, parse: &str) {
        (**self).rate(steps, parse)
    }
}

/// For the macro `fields!`: a field of any type. One that is not `Rated` stays as it is: the function of the impl comes before that of the trait wherever its bound holds.
pub struct Field<'a, T>(pub &'a mut T);
impl<T: Rated> Field<'_, T> {
    pub fn rate(self, steps: u32, parse: &str) {
        self.0.rate(steps, parse)
    }
}
pub trait Unrated: Sized {
    fn rate(self, _steps: u32, _parse: &str) {}
}
impl<T> Unrated for Field<'_, T> {}

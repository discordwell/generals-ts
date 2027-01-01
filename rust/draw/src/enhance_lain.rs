//! "Upscaled", light from step 1 on: the snow that lies on whoever has stood for long, and in the desert a thin film of sand. It grows on what faces the sky, falls off when he starts or is hit or shoots, and is worked out here from
//! what the rows say of him from one frame to the next: the logic knows nothing of it. Houses and wrecks of the map have stood there for ever. On soldiers, mines and crates with money nothing stays lying, for one has to find them, nor on what flies.

use std::collections::BTreeMap;

use crate::format::{CLEAN, STANDS, Unit};

/// What lies on things on this map
#[derive(Clone, Copy, PartialEq, Eq, Default, Debug)]
pub enum Lying {
    #[default]
    Nothing,
    Snow,
    Sand,
}

/// Seconds until the first of it lies, and until it is all there
const BEGINS: f32 = 14.0;
const GROWS: f32 = 80.0;
/// Sand takes so many times as long.
const SLOWER: f32 = 2.0;
/// Seconds in which it falls off
const FALLS: f32 = 1.3;
/// Who belongs to an army never gets more, or one would not know whose he is, and not what: units, and houses
const MOST: [f32; 2] = [0.5, 0.76];
/// The same of sand, with which a unit looks like the ground on which it stands
const MOST_SAND: [f32; 2] = [0.3, 0.9];
/// So much is the shader told, and in the 16 bits above it a number that is its own, so that no two beside each other have the same patches.
const WHOLE: f32 = 65535.0;
/// So many it remembers while nobody sees them.
const ABSENT: usize = 20_000;

/// How long somebody has stood, in seconds: below `BEGINS` nothing lies on him. And whether that is only a guess, since he has just come into sight: then the next frame says whether he stands at all.
#[derive(Clone, Copy, Default)]
pub struct Stood(f32, bool);

struct Absent {
    place: [f32; 3],
    clock: u32,
    stood: Stood,
}

#[derive(Default)]
pub struct Lain {
    pub what: Lying,
    /// Beside the rows of this frame, and of the one before
    now: Vec<Stood>,
    old: Vec<Stood>,
    clock: u32,
    begun: u32,
    absent: BTreeMap<(u32, u32), Absent>,
}

/// How much snow lies on him whose row says this
pub fn much(controls: u32) -> f32 {
    (controls & 0xffff) as f32 / WHOLE
}

/// For the shader: the colour of snow, or that of this map's sand, a little paler than on the ground
pub fn colour(what: Lying, sand: Option<[f32; 3]>) -> [f32; 4] {
    match (what, sand) {
        (Lying::Sand, Some([r, g, b])) => [1.05 * r, 1.05 * g, 1.05 * b, 1.0],
        _ => [0.99, 1.02, 1.06, 0.0],
    }
}

type Names<'a> = &'a [(u32, u32)];

impl Lain {
    /// `before` has for each row the one that it had in the frame before, or none. `comes_here`: what lies on things on this map comes to this place.
    pub fn go_on(
        &mut self,
        clock: u32,
        (units, names): (&mut [Unit], Names),
        (old_units, old_names): (&[Unit], Names),
        before: &[u32],
        comes_here: impl Fn([f32; 3]) -> bool,
    ) {
        if self.what == Lying::Nothing || clock < self.clock {
            self.absent.clear();
            self.begun = clock;
        }
        std::mem::swap(&mut self.now, &mut self.old);
        self.now.clear();
        let slower = if self.what == Lying::Sand { SLOWER } else { 1.0 };
        let seconds = (clock.saturating_sub(self.clock) as f32 * 0.001).min(30.0);
        self.clock = clock;
        if self.what == Lying::Nothing {
            // So nobody has an old one when it begins, and all are looked at as at the start of the game.
            units.iter_mut().for_each(|unit| unit.controls = 0);
            return;
        }
        let is_begin = clock - self.begun < 4000;
        for ((unit, name), &row) in units.iter_mut().zip(names).zip(before) {
            let is_same = |place: [f32; 3]| (0..3).all(|k| (place[k] - unit.place[k]).abs() < 0.1);
            // A hull on its springs is never quite still: below a degree and a half it counts as that, and a shot shakes it more. The same turn has two signs.
            let is_turned = |turn: [i16; 4]| (0..4).map(|k| turn[k] as f32 * unit.turn[k] as f32).sum::<f32>().abs() < 0.999_91 * 32767.0 * 32767.0;
            let stood = match (old_units.get(row as usize), self.old.get(row as usize)) {
                (Some(old), Some(&Stood(stood, is_guess))) => {
                    let is_hit = unit.tint.iter().zip(old.tint).any(|(now, old)| now.abs_diff(old) > 1200);
                    if !is_same(old.place) || is_turned(old.turn) {
                        if is_guess { 0.0 } else { stood.min(BEGINS + GROWS) - seconds * (BEGINS + GROWS) / FALLS }
                    } else if is_hit {
                        stood.min(BEGINS + 0.35 * GROWS)
                    } else {
                        stood + seconds / slower
                    }
                }
                _ => match self.absent.remove(name).filter(|absent| is_same(absent.place)) {
                    Some(absent) => absent.stood.0 + clock.saturating_sub(absent.clock) as f32 * 0.001 / slower,
                    // A house that nobody has seen being built was there before, and so was what belongs to nobody.
                    None if unit.marks & STANDS != 0 || (is_begin && unit.house == 0) => BEGINS + GROWS,
                    None if clock - self.begun > 90_000 => BEGINS + 0.6 * GROWS,
                    None => 0.0,
                },
            };
            let stood = stood.max(0.0);
            self.now.push(Stood(stood, self.old.get(row as usize).is_none()));
            let most = match unit {
                _ if unit.marks & CLEAN != 0 || !comes_here(unit.place) => 0.0,
                _ if unit.house == 0 && (self.what == Lying::Snow || unit.marks & STANDS != 0) => 1.0,
                _ => [MOST, MOST_SAND][(self.what == Lying::Sand) as usize][(unit.marks & STANDS != 0) as usize],
            };
            let much = ((stood - BEGINS) / GROWS).clamp(0.0, 1.0) * most;
            unit.controls = (much * WHOLE) as u32 | name.1.wrapping_mul(40503) << 16;
        }
        // Both lists stand in the same order.
        let mut row = 0;
        for ((unit, name), &stood) in old_units.iter().zip(old_names).zip(&self.old) {
            while names.get(row).is_some_and(|new| new < name) {
                row += 1;
            }
            if names.get(row) != Some(name) && stood.0 > 0.0 {
                self.absent.insert(*name, Absent { place: unit.place, clock, stood });
            }
        }
        if self.absent.len() > ABSENT {
            self.absent.clear();
        }
    }
}

/// `lain` in the vertex shader: below 0 on what has the player's colour. Nothing lies on what shines of its own, lamps and lit panes.
pub const VERTEX: &str = "
#ifdef BARE
  lain = 0.;
  lainAt = vec2(0.);
#else
  uint lies = row(unit.x, 3u).z;
  lain = isVeiled || max(emissive.r, max(emissive.g, emissive.b)) > .5 ? 0. : float(lies & 65535u) / 65535. * (isHouse ? -1. : 1.);
  // Its patches go with the part on which they lie, when that turns or drives off.
  vec3 there = (marks & 128u) != 0u ? spot - uintBitsToFloat(row(unit.x, 0u).xyz) : place * size;
  lainAt = there.xy + .5 * there.z + vec2(lies >> 24, lies >> 16 & 255u);
#endif
";

/// How much of a point that looks towards `n` is covered. `his`: how much of it is the player's colour
pub const PIXEL: &str = "
float chanceAt(vec2 p) { p = fract(p * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float wildAt(vec2 p) {
  vec2 whole = floor(p), part = p - whole;
  part *= part * (3. - 2. * part);
  return mix(mix(chanceAt(whole), chanceAt(whole + vec2(1., 0.)), part.x), mix(chanceAt(whole + vec2(0., 1.)), chanceAt(whole + 1.), part.x), part.y);
}
vec3 snow; // or sand: `lying` in shader.rs, where the fourth number is 1 for sand
/// In this light it is as bright as on the ground (enhance_snow.rs), and where it is brightest it keeps its form.
vec3 snowIn(vec3 light) {
  vec3 c = snow * light;
  return mix(c, .8 + .12 * (1. - exp((.8 - c) / .12)), step(.8, c));
}
float coverAt(vec3 n, float his) {
  snow = lying.rgb;
  if (lain == 0. || n.z < .25) return 0.;
  float wide = wildAt(lainAt * .13), wild = .45 * wide + .35 * wildAt(lainAt * .5) + .2 * wildAt(lainAt * 2.1);
  snow *= .9 + .2 * wide + .08 * wild;
  // Sand is a film that lets one see what is below, a little thicker here than there. Leaves, nets and fences hold none.
#ifdef ALPHA_TEST
  if (lying.w > 0.) return 0.;
#endif
  if (lying.w > 0.) return abs(lain) * .78 * smoothstep(.35, .85, n.z) * smoothstep(.1, .75, wild) * mix(1., .35, lain < 0. ? 1. : his);
  // It lies thick where it lies, and its edge is soft.
  // From what is flat the wind takes some of it again.
  float cover = smoothstep(.0, .2, 1.15 * abs(lain) * smoothstep(.45 - .2 * abs(lain), .95 - .25 * abs(lain), n.z) - .3 * abs(lain) * smoothstep(.93, .99, n.z) - .95 * wild - .06);
  return cover * (.8 + .2 * wildAt(lainAt * 5.3)) * mix(1., .3, lain < 0. ? 1. : his);
}
";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snow_grows_on_who_stands_and_falls_off_when_he_goes() {
        let mut lain = Lain { what: Lying::Snow, ..Lain::default() };
        let tank = Unit { house: 3, place: [5.0, 5.0, 0.0], turn: [0, 0, 0, 32767], ..Unit::default() };
        let mut before = tank;
        let mut much = |clock: u32, place: [f32; 3], is_new: bool| {
            let mut units = [Unit { place, ..tank }];
            lain.go_on(clock, (&mut units, &[(1, 1)]), (&[before], &[(1, 1)]), &[if is_new { u32::MAX } else { 0 }], |_| true);
            before = units[0];
            super::much(units[0].controls)
        };
        assert_eq!(much(10_000, tank.place, true), 0.0);
        (1..100).for_each(|second| _ = much(10_000 + 1000 * second, tank.place, false));
        assert!((much(110_000, tank.place, false) - MOST[0]).abs() < 0.01);
        (1..5).for_each(|half| _ = much(110_000 + 500 * half, [5.0 + half as f32, 5.0, 0.0], false));
        assert_eq!(much(113_000, [10.0, 5.0, 0.0], false), 0.0);
    }

    #[test]
    fn none_stays_on_a_soldier_however_long_he_stands() {
        let mut lain = Lain { what: Lying::Snow, ..Lain::default() };
        let man = Unit { house: 3, marks: CLEAN, turn: [0, 0, 0, 32767], ..Unit::default() };
        for second in 0..200 {
            let mut units = [man];
            lain.go_on(10_000 + 1000 * second, (&mut units, &[(1, 1)]), (&[man], &[(1, 1)]), &[if second == 0 { u32::MAX } else { 0 }], |_| true);
            assert_eq!(super::much(units[0].controls), 0.0);
        }
    }
}

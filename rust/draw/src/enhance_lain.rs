//! "Upscaled", light from step 1 on: the snow that lies on whoever has stood for long, and in the desert a thin film of sand. It grows on what faces the sky, falls off when he starts or is hit or shoots, and is worked out here from
//! what the rows say of him from one frame to the next: the logic knows nothing of it. Houses and wrecks of the map have stood there for ever. The ground around each says which of the two lies on him, and how much: a map may have a green
//! valley below white mountains. On soldiers, mines and crates with money nothing stays lying, for one has to find them, nor on what flies, hangs in the air or has just burnt.

use std::collections::BTreeMap;

use crate::format::{CLEAN, SET_REMEMBERED, STANDS, Unit};

/// What is known of the place where a thing is
#[derive(Clone, Copy, PartialEq, Default, Debug)]
pub struct Here {
    /// How much of what lies there on the ground lies on things too, from 0 to 1. Where there is snow there is no sand.
    pub snow: f32,
    pub sand: f32,
    /// It is in the air.
    pub flies: bool,
    /// Something has burnt here a short while ago.
    pub is_burnt: bool,
}

/// Seconds until the first of it lies, and until it is all there
const BEGINS: f32 = 14.0;
const GROWS: f32 = 80.0;
/// Sand takes so many times as long.
const SLOWER: f32 = 2.0;
/// Seconds in which it falls off
const FALLS: f32 = 1.3;
/// So many seconds nothing begins to lie on whoever has been in the air.
const LANDED: f32 = 60.0;
/// Who belongs to an army never gets more, or one would not know whose he is, and not what: units, and houses
const MOST: [f32; 2] = [0.5, 0.76];
/// The same of sand, with which a unit looks like the ground on which it stands
const MOST_SAND: [f32; 2] = [0.3, 0.5];
/// So much is the shader told, in the bit above it whether it is snow on something that is no house, then whether it is sand, and in the 16 bits above that a number that is its own, so that no two beside each other have the same patches.
const WHOLE: f32 = 16383.0;
const IS_THIN: u32 = 1 << 14;
const IS_SAND: u32 = 1 << 15;
/// So many it remembers while nobody sees them.
const ABSENT: usize = 20_000;

/// How long somebody has stood, in seconds: below `BEGINS` nothing lies on him, and below 0 he has been in the air. And whether that is only a guess, since he has just come into sight: then the next frame says whether he stands at all.
#[derive(Clone, Copy, Default)]
pub struct Stood(f32, bool);

struct Absent {
    place: [f32; 3],
    clock: u32,
    stood: Stood,
}

#[derive(Default)]
pub struct Lain {
    /// Beside the rows of this frame, and of the one before
    now: Vec<Stood>,
    old: Vec<Stood>,
    clock: u32,
    begun: u32,
    absent: BTreeMap<(u32, u32), Absent>,
    /// By `Unit::look`: whether a house that stands has looked like this. Of what a player remembers below the fog nobody says what it is.
    houses: Vec<bool>,
}

/// How much lies on him whose row says this
pub fn much(controls: u32) -> f32 {
    (controls & (IS_THIN - 1)) as f32 / WHOLE
}

/// For the shader: the colour of this map's sand, a little paler than on the ground
pub fn colour(sand: Option<[f32; 3]>) -> [f32; 4] {
    sand.map_or([0.0; 4], |[r, g, b]| [1.05 * r, 1.05 * g, 1.05 * b, 0.0])
}

type Names<'a> = &'a [(u32, u32)];

impl Lain {
    /// `before` has for each row the one that it had in the frame before, or none. `at` says where a thing is, and is none where nothing lies on a whole map.
    pub fn go_on(
        &mut self,
        clock: u32,
        (units, names): (&mut [Unit], Names),
        (old_units, old_names): (&[Unit], Names),
        before: &[u32],
        at: Option<impl Fn(&Unit) -> Here>,
    ) {
        if at.is_none() || clock < self.clock {
            self.absent.clear();
            self.houses.clear();
            self.begun = clock;
        }
        std::mem::swap(&mut self.now, &mut self.old);
        self.now.clear();
        let seconds = (clock.saturating_sub(self.clock) as f32 * 0.001).min(30.0);
        self.clock = clock;
        let Some(at) = at else {
            // So nobody has an old one when it begins, and all are looked at as at the start of the game.
            units.iter_mut().for_each(|unit| unit.controls = 0);
            return;
        };
        let is_begin = clock - self.begun < 4000;
        for ((unit, name), &row) in units.iter_mut().zip(names).zip(before) {
            // A house is too heavy to be shaken, and what burns beside it or within does not clear its roof: in a fight it stays as white as all around it.
            let look = unit.look as usize;
            if unit.marks & STANDS != 0 {
                self.houses.resize(self.houses.len().max(look + 1), false);
                self.houses[look] = true;
            }
            let is_house = unit.marks & STANDS != 0 || unit.lights == SET_REMEMBERED && self.houses.get(look) == Some(&true);
            let place = at(unit);
            let here = Here { is_burnt: place.is_burnt && !is_house, ..place };
            let (is_sand, stays) = if here.snow > 0.0 { (false, here.snow) } else { (true, here.sand) };
            let slower = if is_sand { SLOWER } else { 1.0 };
            let is_same = |place: [f32; 3]| (0..3).all(|k| (place[k] - unit.place[k]).abs() < 0.1);
            // A hull on its springs is never quite still: below a degree and a half it counts as that, and a shot shakes it more. The same turn has two signs.
            let is_turned = |turn: [i16; 4]| (0..4).map(|k| turn[k] as f32 * unit.turn[k] as f32).sum::<f32>().abs() < 0.999_91 * 32767.0 * 32767.0;
            let stood = match (old_units.get(row as usize), self.old.get(row as usize)) {
                _ if here.flies => -LANDED,
                (Some(old), Some(&Stood(stood, is_guess))) => {
                    let is_hit = !is_house && unit.tint.iter().zip(old.tint).any(|(now, old)| now.abs_diff(old) > 1200);
                    if stood < 0.0 {
                        (stood + seconds).min(0.0)
                    } else if !is_same(old.place) || is_turned(old.turn) || here.is_burnt {
                        if is_guess { 0.0 } else { (stood.min(BEGINS + GROWS) - seconds * (BEGINS + GROWS) / FALLS).max(0.0) }
                    } else if is_hit {
                        stood.min(BEGINS + 0.35 * GROWS)
                    } else {
                        stood + seconds / slower
                    }
                }
                _ => match self.absent.remove(name).filter(|absent| is_same(absent.place)) {
                    Some(absent) => absent.stood.0 + clock.saturating_sub(absent.clock) as f32 * 0.001 / slower,
                    None if here.is_burnt => 0.0,
                    // A house that nobody has seen being built was there before, and so was what belongs to nobody.
                    None if is_house || (is_begin && unit.house == 0) => BEGINS + GROWS,
                    None if clock - self.begun > 90_000 => BEGINS + 0.6 * GROWS,
                    None => 0.0,
                },
            };
            let is_guess = self.old.get(row as usize).is_none();
            self.now.push(Stood(stood, is_guess));
            let most = match unit {
                // Who comes driving into sight, or out of a factory, would be white for a single picture.
                _ if unit.marks & CLEAN != 0 || (is_guess && !is_house && !is_begin) => 0.0,
                _ if unit.house == 0 && !is_sand => 1.0,
                _ => [MOST, MOST_SAND][is_sand as usize][is_house as usize],
            };
            let much = ((stood - BEGINS) / GROWS).clamp(0.0, 1.0) * most * stays;
            let kind = if is_sand {
                IS_SAND
            } else if is_house {
                0
            } else {
                IS_THIN
            };
            unit.controls = (much * WHOLE) as u32 | kind | name.1.wrapping_mul(40503) << 16;
        }
        // Both lists stand in the same order.
        let mut row = 0;
        for ((unit, name), &stood) in old_units.iter().zip(old_names).zip(&self.old) {
            while names.get(row).is_some_and(|new| new < name) {
                row += 1;
            }
            if names.get(row) != Some(name) && stood.0 != 0.0 {
                self.absent.insert(*name, Absent { place: unit.place, clock, stood });
            }
        }
        if self.absent.len() > ABSENT {
            self.absent.clear();
        }
    }
}

/// `lain` in the vertex shader: below 0 on what has the player's colour, and farther from 0 by 2 if it is sand, by 4 if it is snow on what is no house. Nothing lies on what shines of its own, lamps and lit panes.
pub const VERTEX: &str = "
#ifdef BARE
  lain = 0.;
  lainAt = vec2(0.);
#else
  uint lies = row(unit.x, 3u).z;
  lain = isVeiled || max(emissive.r, max(emissive.g, emissive.b)) > .5 ? 0. : float(lies & 16383u) / 16383.;
  if (lain > 0.) lain = (lain + float(lies >> 15 & 1u) * 2. + float(lies >> 14 & 1u) * 4.) * (isHouse ? -1. : 1.);
  // Its patches go with the part on which they lie, when that turns or drives off.
  vec3 there = (marks & 128u) != 0u ? spot - uintBitsToFloat(row(unit.x, 0u).xyz) : place * size;
  lainAt = there.xy + .5 * there.z + vec2(lies >> 24, lies >> 16 & 255u);
#endif
";

/// Written once, for the shader and for a test
macro_rules! in_both {
    ($text:ident = $name:ident($first:ident $(, $more:ident)*) $value:expr) => {
        #[cfg(test)]
        fn $name($first: f32 $(, $more: f32)*) -> f32 {
            $value
        }
        const $text: &str = concat!("float ", stringify!($name), "(float ", stringify!($first), $(", float ", stringify!($more),)* ") { return ", stringify!($value), "; }\n");
    };
}
// Snow where the painter of a model has said where it stays: closed or not at all, with an edge that frays into grains, and a frost where he wants little. He says it with the thin film of a desert in mind, where a third is much. Taken for
// how thick it lies here too, that left whole bases brown on white ground.
in_both!(COVERED = covered(ready, told, wild, grain)
    smoothstep(0.0, 0.6, ready * smoothstep(0.0, 0.5, told + 0.22 * (grain - 0.5) * smoothstep(0.0, 0.1, told)) - 0.32 * wild) * (0.6 + 0.4 * smoothstep(0.2, 0.5, told)));
// On all else it is a frost, however much is painted: what stands in the snow as it was left there, a container, a car, a train or a tank, is known by its colour, and closed snow in patches was the hide of a cow on it.
in_both!(FROSTED = frosted(ready, told, wild, grain) smoothstep(0.0, 0.6, ready - 0.32 * wild + 0.4 * (grain - 0.5)) * (1.15 - 0.9 * wild) * (0.5 + grain) * min(told, 0.3));
#[cfg(test)]
fn min(a: f32, b: f32) -> f32 {
    a.min(b)
}
#[cfg(test)]
fn smoothstep(from: f32, to: f32, at: f32) -> f32 {
    let part = ((at - from) / (to - from)).clamp(0.0, 1.0);
    part * part * (3.0 - 2.0 * part)
}

pub fn pixel() -> String {
    format!("{COVERED}{FROSTED}{PIXEL}")
}
/// How much of a point that looks towards `n` is covered. `his`: how much of it is the player's colour
const PIXEL: &str = "
float chanceAt(vec2 p) { p = fract(p * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float wildAt(vec2 p) {
  vec2 whole = floor(p), part = p - whole;
  part *= part * (3. - 2. * part);
  return mix(mix(chanceAt(whole), chanceAt(whole + vec2(1., 0.)), part.x), mix(chanceAt(whole + vec2(0., 1.)), chanceAt(whole + 1.), part.x), part.y);
}
vec3 snow; // or sand: `lying` in shader.rs
/// In this light it is as bright as on the ground (enhance_snow.rs), and where it is brightest it keeps its form.
vec3 snowIn(vec3 light) {
  vec3 c = snow * light;
  return mix(c, .8 + .12 * (1. - exp((.8 - c) / .12)), step(.8, c));
}
/// `told`: where something stays by the word of the model itself, and how much if it is sand; below 0 if it says nothing. `below`: the colour that is there
float coverAt(vec3 n, float his, float told, vec3 below) {
  float much = abs(lain);
  bool isThin = much > 3.5;
  if (isThin) much -= 4.;
  bool isSand = much > 1.5;
  snow = isSand ? lying.rgb : vec3(.99, 1.02, 1.06);
  if (much == 0.) return 0.;
  if (dot(n, world - eye.xyz) > .3 * distance(world, eye.xyz)) n = -n; // A thin thing from below
  if (n.z < .25) return 0.;
  float edge = smoothstep(.45 - .2 * much, .95 - .25 * much, n.z);
  float wide = wildAt(lainAt * .13), wild = .45 * wide + .35 * wildAt(lainAt * .5) + .2 * wildAt(lainAt * 2.1);
  snow *= .9 + .2 * wide + .08 * wild;
  float grain = wildAt(lainAt * 5.3);
  float shown = mix(1., isSand ? .35 : .3, lain < 0. ? 1. : his) * (isSand && told >= 0. ? told : 1.);
  // Sand is a film that lets one see what is below, a little thicker here than there. Leaves, nets and fences hold none.
#ifdef ALPHA_TEST
  if (isSand) return 0.;
#endif
  // Neither does what is green or blue, as the lawn around a house and the water in a well.
  float most = max(below.g, below.b);
  if (isSand) return (much - 2.) * .78 * smoothstep(.35, .85, n.z) * smoothstep(.1, .75, wild) * shown * smoothstep(.22, .1, (most - below.r) / max(most, .01));
  // On models that say nothing it lies thick where it lies, its edge is soft, and from what is flat the wind takes some of it again.
  float cover = told < 0. ? smoothstep(.0, .2, 1.15 * much * edge - .3 * much * smoothstep(.93, .99, n.z) - .95 * wild - .06) : 0.;
  if (told >= 0.) {
    float ready = 1.15 * much * edge, frays = .5 * wildAt(lainAt * 2.7) + .5 * grain;
    cover = isThin ? frosted(ready, told, wild, frays) : covered(ready, told, wild, frays);
  }
  return cover * (.8 + .2 * grain) * shown;
}
";

#[cfg(test)]
mod tests {
    use super::*;

    /// China's bases and the old town stood dry in the snow: on most of their roofs a third was painted, for the desert.
    #[test]
    fn a_roof_on_which_a_third_stays_is_white_in_the_snow() {
        let roof = |told: f32| covered(1.15 * MOST[1], told, 0.5, 0.5);
        assert!(roof(0.33) > 0.6 && roof(0.5) > 0.95 && roof(1.0) == 1.0);
        assert_eq!(covered(1.15, 0.0, 0.0, 1.0), 0.0);
    }

    /// Containers, trains and cars had closed white patches with a hard edge.
    #[test]
    fn a_house_has_closed_snow_and_a_container_a_frost_however_much_is_painted() {
        let said = |unit: Unit, lain: &mut Lain| {
            let mut units = [unit];
            lain.go_on(10_000, (&mut units, &[(1, 1)]), (&[], &[]), &[u32::MAX], Some(|_: &Unit| SNOW));
            units[0].controls & (IS_THIN | IS_SAND)
        };
        let (mut lain, remembered) = (Lain::default(), |look: u16| Unit { look, lights: SET_REMEMBERED, ..Unit::default() });
        assert_eq!([said(house(), &mut lain), said(Unit { look: 7, house: 0, ..tank() }, &mut lain)], [0, IS_THIN]);
        // Below the fog both stay what they are.
        assert_eq!([said(remembered(house().look), &mut lain), said(remembered(7), &mut lain)], [0, IS_THIN]);
        let most = (0..=100).map(|wild| frosted(1.15, 1.0, wild as f32 / 100.0, 1.0)).fold(0.0, f32::max);
        assert!(most < 0.53 && frosted(1.15, 1.0, 0.5, 0.5) > 0.15 && frosted(1.15, 1.0, 0.5, 0.5) < 0.33, "{most}");
    }

    const SNOW: Here = Here { snow: 1.0, sand: 0.0, flies: false, is_burnt: false };

    /// What lies on a thing, asked again and again
    struct Watched {
        lain: Lain,
        before: Option<Unit>,
    }
    impl Watched {
        fn new() -> Watched {
            Watched { lain: Lain::default(), before: None }
        }
        fn much(&mut self, second: f32, unit: Unit, here: Here) -> f32 {
            let (mut units, old) = ([unit], self.before.unwrap_or_default());
            let row = if self.before.is_some() { 0 } else { u32::MAX };
            self.lain.go_on(10_000 + (1000.0 * second) as u32, (&mut units, &[(1, 1)]), (&[old], &[(1, 1)]), &[row], Some(|_: &Unit| here));
            self.before = Some(unit);
            super::much(units[0].controls)
        }
        /// Somebody else is in sight, and he is not.
        fn leaves(&mut self, second: f32) -> f32 {
            self.lain.go_on(10_000 + (1000.0 * second) as u32, (&mut [], &[]), (&[], &[]), &[], Some(|_: &Unit| SNOW));
            self.before = None;
            0.0
        }
        /// So many seconds later, looked at once in each
        fn after(&mut self, from: u32, seconds: u32, unit: Unit, here: Here) -> f32 {
            (from..=from + seconds).map(|second| self.much(second as f32, unit, here)).last().unwrap()
        }
    }
    fn tank() -> Unit {
        Unit { house: 3, place: [5.0, 5.0, 0.0], turn: [0, 0, 0, 32767], ..Unit::default() }
    }
    fn house() -> Unit {
        Unit { marks: STANDS, ..tank() }
    }

    #[test]
    fn snow_grows_on_who_stands_and_falls_off_when_he_goes() {
        let mut he = Watched::new();
        assert_eq!(he.much(0.0, tank(), SNOW), 0.0);
        assert!((he.after(1, 99, tank(), SNOW) - MOST[0]).abs() < 0.01);
        let last = (1..5).map(|half| he.much(100.0 + 0.5 * half as f32, Unit { place: [5.0 + half as f32, 5.0, 0.0], ..tank() }, SNOW)).last();
        assert_eq!(last, Some(0.0));
    }

    #[test]
    fn who_drives_into_sight_has_none_and_who_stood_there_has() {
        let here = |x: f32| Unit { place: [x, 0.0, 0.0], ..tank() };
        let (mut drives, mut stands) = (Watched::new(), Watched::new());
        let all: Vec<f32> =
            [drives.after(0, 1, tank(), SNOW), drives.leaves(200.0), drives.much(201.0, here(0.0), SNOW), drives.much(201.1, here(3.0), SNOW)].to_vec();
        assert_eq!(all, [0.0; 4]);
        stands.leaves(200.0);
        stands.much(201.0, tank(), SNOW);
        assert!(stands.much(201.1, tank(), SNOW) > 0.25);
    }

    #[test]
    fn none_stays_on_a_soldier_however_long_he_stands() {
        assert_eq!(Watched::new().after(0, 200, Unit { marks: CLEAN, ..tank() }, SNOW), 0.0);
    }

    /// A bomber of a film was a house to the crate and had been there for ever, and flew past the camera white.
    #[test]
    fn nothing_lies_on_what_flies_nor_for_a_minute_behind_that() {
        let mut bomber = Watched::new();
        assert_eq!(bomber.after(0, 30, house(), Here { flies: true, ..SNOW }), 0.0);
        assert_eq!(bomber.after(31, 60, house(), SNOW), 0.0);
        assert!(bomber.after(92, 100, house(), SNOW) > 0.7);
    }

    /// All roofs of a village in autumn were white, since there was snow on a mountain of the same map.
    #[test]
    fn a_house_has_what_lies_around_it() {
        let much = |snow: f32, sand: f32| Watched::new().much(0.0, house(), Here { snow, sand, ..SNOW });
        assert!((much(1.0, 0.0) - MOST[1]).abs() < 0.01 && (much(0.0, 1.0) - MOST_SAND[1]).abs() < 0.01);
        assert_eq!(much(0.0, 0.0), 0.0);
    }

    #[test]
    fn what_has_burnt_is_bare_until_the_place_has_cooled_down() {
        let mut it = Watched::new();
        assert!(it.after(0, 99, tank(), SNOW) > 0.45);
        assert_eq!(it.after(100, 60, tank(), Here { is_burnt: true, ..SNOW }), 0.0);
        assert!(it.after(161, 100, tank(), SNOW) > 0.45);
    }

    /// In a battle the GLA's domes were all gold and its roofs bare on white ground: one shell beside a house took the snow off all of it, for two and a half minutes.
    #[test]
    fn a_house_keeps_its_snow_in_a_fight() {
        let burns = Here { is_burnt: true, ..SNOW };
        let (mut seen, mut comes) = (Watched::new(), Watched::new());
        assert!(seen.after(0, 2, house(), SNOW) > 0.7);
        assert!(seen.after(3, 60, Unit { tint: [9000; 3], ..house() }, burns) > 0.7);
        assert!(comes.after(0, 2, house(), burns) > 0.7);
    }
}

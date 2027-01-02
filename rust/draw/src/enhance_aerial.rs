//! The aerials of vehicles that we have modelled ourselves (docs/own-models.md): a mesh whose name ends in `_aerial` bends by itself when its vehicle starts, stops, turns, shoots or climbs, and quivers a little while it drives. A spring holds
//! its tip, and what pulls at it is nothing but the way that the hull goes from frame to frame: no bone, and nothing that the logic knows of.

use crate::enhance_drive::KIND;
use crate::pose::{Vector, add, rotate};

/// `Corner::side` in its lowest two bits
pub const AERIAL: u32 = 3;
/// Above them stands how high the corner is over the foot of its aerial, and above that how long this one is, in so many parts of a step of the world. src/formats/ownmodel.ts writes it.
const PARTS: f32 = 64.0;

/// Of its length from the foot on: the point whose way pulls at the tip
const MIDDLE: f32 = 0.7;
/// What its tip does with a push, in a frame of 30 a second: two and a half swings a second, which are over after one second and a half
const PULL: f32 = 1.5;
const STIFF: f32 = 0.24;
const DAMP: f32 = 0.12;
/// So far the air bends it back, for each step of the world in a frame
const AIR: f32 = 0.035;
/// How much an engine and the ground shake it
const ROUGH: f32 = 0.012;
/// Its tip is never farther aside than this part of its length.
const MOST: f32 = 0.8;
/// Who has gone farther than this in a frame has not driven there.
const LEAP: f32 = 12.0;
/// A shorter one, such as a stump, is as stiff as one of this length.
const SHORT: f32 = 4.0;

/// The aerials of a model, which all bend alike
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Aerial {
    /// In the model at rest
    middle: Vector,
    long: f32,
}

/// None if the model has none
pub fn aerial(places: &[Vector], side_of: impl Fn(usize) -> u32) -> Option<Aerial> {
    let corners = || places.iter().enumerate().filter(|(corner, _)| side_of(*corner) & KIND == AERIAL);
    let count = corners().count() as f32;
    let long = corners().map(|(corner, _)| (side_of(corner) >> 17) as f32 / PARTS).fold(0.0, f32::max);
    let [x, y, _] = corners().fold([0.0; 3], |sum, (_, &place)| add(sum, place)).map(|sum| sum / count);
    let foot = corners().map(|(_, place)| place[2]).fold(f32::MAX, f32::min);
    (long > 0.0).then_some(Aerial { middle: [x, y, foot + MIDDLE * long], long })
}

/// How the aerials of a vehicle stand
#[derive(Clone, Copy, Default, Debug)]
pub struct Whip {
    /// Where their middle would be if they were stiff, and its step in the last frame. None: nobody has seen it yet.
    was: Option<(Vector, Option<[f32; 2]>)>,
    /// Along the ground: how far the tip is beside where it would stand, as a part of its length, and how fast it goes
    bend: [f32; 2],
    pace: [f32; 2],
    way: f32,
}

impl Whip {
    /// The row for the card: how far the tips are aside now, and how far they were. `frames`: so many frames of the logic have passed, and none when the game stands still.
    pub fn go_on(&mut self, aerial: &Aerial, place: Vector, turn: [f32; 4], scale: f32, frames: u32) -> [f32; 4] {
        let before = self.shown();
        let middle = add(place, rotate(turn, aerial.middle.map(|k| k * scale)));
        let Some((was, last)) = self.was else {
            self.was = Some((middle, None));
            return [0.0; 4];
        };
        if frames == 0 {
            return [before[0], before[1], before[0], before[1]];
        }
        let step = [0, 1].map(|k| (middle[k] - was[k]) / frames as f32);
        let speed = step[0].hypot(step[1]);
        if speed > LEAP {
            *self = Whip { was: Some((middle, None)), ..Whip::default() };
            return [0.0; 4];
        }
        let (last, long) = (last.unwrap_or(step), (aerial.long * scale).max(SHORT));
        for k in 0..2 {
            self.pace[k] -= PULL * (step[k] - last[k]) / long;
        }
        for _ in 0..frames.min(8) {
            self.way += speed;
            for k in 0..2 {
                let shaken = ROUGH * speed.min(2.0) * (self.way * [1.9, 2.7][k]).sin();
                self.pace[k] += shaken - STIFF * (self.bend[k] + AIR * step[k]) - DAMP * self.pace[k];
                self.bend[k] += self.pace[k];
            }
        }
        self.was = Some((middle, Some(step)));
        let now = self.shown();
        [now[0], now[1], before[0], before[1]]
    }
    fn shown(&self) -> [f32; 2] {
        let far = self.bend[0].hypot(self.bend[1]) / MOST;
        self.bend.map(|k| k / (1.0 + far * far).sqrt())
    }
}

/// At the end of `find` of shader.rs: a corner goes aside by the square of its height over the foot, and as much lower as keeps the aerial as long as it is. In a room a picture may show what comes after the newest frame, and there too the tip stays within `MOST`.
pub const BENT: &str = "
  if ((side & 3u) == 3u) {
    vec4 bends = uintBitsToFloat(texelFetch(men, ivec2((unit.x & 255u) * 3u + 1u, unit.x >> 8), 0));
    vec2 bend = mix(bends.zw, bends.xy, eye.w);
    bend *= .8 / max(length(bend), .8);
    float high = float((side >> 2) & 32767u) / 64., part = high * 64. / float(side >> 17);
    vec3 lower = rotate(turn, vec3(0., 0., 2. / 3. * part * part * dot(bend, bend)));
    spot += high * uintBitsToFloat(row(unit.x, 3u).w) * (vec3(bend * part, 0.) - lower);
  }
";

#[cfg(test)]
mod tests {
    use super::*;

    const LEVEL: [f32; 4] = [0.0, 0.0, 0.0, 1.0];
    const HIGH: Aerial = Aerial { middle: [-10.0, 6.0, 12.0], long: 5.0 };

    /// The tip in each of so many frames, while the hull goes as `place_of` says
    fn driven(whip: &mut Whip, frames: std::ops::Range<u32>, place_of: impl Fn(u32) -> f32) -> Vec<[f32; 4]> {
        frames.map(|frame| whip.go_on(&HIGH, [place_of(frame), 0.0, 0.0], LEVEL, 1.0, 1)).collect()
    }

    #[test]
    fn an_aerial_lags_behind_who_starts_goes_on_ahead_of_who_stops_and_comes_to_rest() {
        let mut whip = Whip::default();
        assert!(driven(&mut whip, 0..30, |_| 0.0).iter().all(|row| *row == [0.0; 4]), "nothing moves it while it stands");
        let starts = driven(&mut whip, 30..90, |frame| 1.5 * (frame - 29) as f32);
        let least = starts.iter().map(|row| row[0]).fold(0.0, f32::min);
        assert!((-MOST..-0.25).contains(&least), "{least}");
        assert!(starts.windows(2).all(|two| two[0][..2] == two[1][2..]), "each picture begins where the last one ended");
        let stops = driven(&mut whip, 90..240, |_| 90.0);
        let most = stops.iter().map(|row| row[0]).fold(0.0, f32::max);
        assert!((0.25..MOST).contains(&most), "{most}");
        assert!(stops[120..].iter().all(|row| row[0].abs() < 0.01 && row[1].abs() < 0.01), "{:?}", stops[149]);
    }

    #[test]
    fn the_hull_that_rocks_back_or_turns_on_the_spot_whips_it() {
        let (sine, cosine) = 0.05f32.sin_cos();
        let mut rocks = Whip::default();
        rocks.go_on(&HIGH, [0.0; 3], LEVEL, 1.0, 1);
        rocks.go_on(&HIGH, [0.0; 3], LEVEL, 1.0, 1);
        // Its nose goes up, so the top of the hull goes back.
        assert!(rocks.go_on(&HIGH, [0.0; 3], [0.0, -sine, 0.0, cosine], 1.0, 1)[0] > 0.1);
        let mut turns = Whip::default();
        turns.go_on(&HIGH, [0.0; 3], LEVEL, 1.0, 1);
        turns.go_on(&HIGH, [0.0; 3], LEVEL, 1.0, 1);
        // To the left: what stands behind the middle goes to the right.
        assert!(turns.go_on(&HIGH, [0.0; 3], [0.0, 0.0, sine, cosine], 1.0, 1)[1] > 0.1);
    }

    #[test]
    fn who_comes_into_sight_is_set_down_or_waits_has_it_upright_or_as_it_was() {
        let mut whip = Whip::default();
        let comes = driven(&mut whip, 0..20, |frame| 2.0 * frame as f32);
        assert!(comes.iter().all(|row| row[0].abs() < 0.2), "{comes:?}");
        let row = whip.go_on(&HIGH, [50.0, 0.0, 0.0], LEVEL, 1.0, 1);
        let waits = whip.go_on(&HIGH, [50.0, 0.0, 0.0], LEVEL, 1.0, 0);
        assert_eq!(waits, [row[0], row[1], row[0], row[1]]);
        assert_eq!(whip.go_on(&HIGH, [500.0, 0.0, 0.0], LEVEL, 1.0, 1), [0.0; 4]);
    }

    #[test]
    fn however_it_is_shaken_and_however_slow_the_pictures_are_it_stays_in_its_bounds_and_comes_to_rest() {
        let mut dice = paint::field::Dice::new(7);
        for scale in [0.0, 0.2, 1.0, 3.0] {
            let (mut whip, mut x) = (Whip::default(), 0.0);
            for _ in 0..3000 {
                x += dice.between(-11.0, 11.0);
                let angle = dice.between(-3.0, 3.0);
                let row = whip.go_on(&HIGH, [x, -x, 0.0], [0.0, 0.0, angle.sin(), angle.cos()], scale, dice.between(0.0, 20.0) as u32);
                assert!(row.chunks(2).all(|tip| tip[0].hypot(tip[1]) <= MOST), "{row:?}");
            }
            let rests = (0..200).map(|_| whip.go_on(&HIGH, [x, -x, 0.0], LEVEL, scale, 1)).last().unwrap();
            assert!(rests.iter().all(|k| k.abs() < 0.01), "{rests:?}");
        }
    }

    #[test]
    fn the_foot_and_the_length_come_out_of_the_corners() {
        let side = |high: f32| AERIAL | ((high * PARTS) as u32) << 2 | ((5.0 * PARTS) as u32) << 17;
        let (places, sides) = ([[-10.0, 6.0, 8.5], [-10.0, 6.0, 13.5], [90.0, 0.0, 0.0]], [side(0.0), side(5.0), 1]);
        assert_eq!(aerial(&places, |corner| sides[corner]), Some(HIGH));
        assert_eq!(aerial(&places, |_| 2), None);
    }
}

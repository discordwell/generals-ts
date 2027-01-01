//! Where the bones of each picture of each animation are: two million poses for two armies and all that they may build, before the first of it stands. So each has 16 bytes, and once the card has them they are there alone.

use crate::gl;
use crate::pose::Pose;
use crate::store::Table;

/// A pose in the 128 bits of a texel. Of a turn the three smaller parts, each to a hundred-thousandth, and which one the largest is: that one is never below 0, since a turn and its opposite are the same. A place goes 2,048 steps
/// of the world in each direction, to the 256th part of one. In scenes of missions something hangs on a bone that is far away: 8,192, 32,768 and 131,072 steps, each time four times as coarse. Of our men some parts are seen in
/// another size: that goes to 2.
#[repr(C)]
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Packed([u32; 4]);

const TURN: f32 = ((1 << 17) - 1) as f32;
const PLACE: f32 = ((1 << 20) - 1) as f32;

impl Packed {
    fn of(pose: &Pose) -> Packed {
        let largest = (1..4).fold(0, |most, k| if pose.turn[k].abs() > pose.turn[most].abs() { k } else { most });
        let sign = if pose.turn[largest] < 0.0 { -1.0 } else { 1.0 };
        let whole = |number: f32, most: f32| if number > 0.0 { if number < most { (number + 0.5) as u32 } else { most as u32 } } else { 0 };
        let mut others = (0..4).filter(|&k| k != largest).map(|k| whole((pose.turn[k] * sign * std::f32::consts::FRAC_1_SQRT_2 + 0.5) * TURN, TURN));
        let [a, b, c] = std::array::from_fn(|_| others.next().unwrap());
        let far = (0..3).find(|far| pose.place.iter().all(|at| at.abs() < (2048 << (2 * far)) as f32)).unwrap_or(3);
        let [x, y, z] = pose.place.map(|at| whole((at / (1 << (2 * far)) as f32 + 2048.0) * 256.0, PLACE));
        let seen = whole(pose.seen * 4096.0, 8191.0);
        Packed([a | b << 17, b >> 15 | c << 2 | (largest as u32) << 19 | seen << 21, x | y << 20, y >> 12 | z << 8 | (seen >> 11) << 28 | far << 30])
    }
}

/// The same the other way round, in a shader that has `Bone`. `poses` is the table.
pub const UNPACKED: &str = "
uniform usampler2D poses;
Bone poseAt(uint at) {
  uvec4 p = texelFetch(poses, ivec2(at & 2047u, at >> 11), 0);
  vec3 three = (vec3(p.x & 0x1ffffu, p.x >> 17 | (p.y & 3u) << 15, p.y >> 2 & 0x1ffffu) / 131071. - .5) * 1.41421356;
  float rest = sqrt(max(1. - dot(three, three), 0.));
  uint largest = p.y >> 19 & 3u;
  vec4 turn = largest == 0u ? vec4(rest, three) : largest == 1u ? vec4(three.x, rest, three.yz) : largest == 2u ? vec4(three.xy, rest, three.z) : vec4(three, rest);
  vec3 place = (vec3(p.z & 0xfffffu, p.z >> 20 | (p.w & 0xffu) << 12, p.w >> 8 & 0xfffffu) / 256. - 2048.) * float(1u << (p.w >> 30 << 1));
  return Bone(turn, vec4(place, float(p.y >> 21 | (p.w >> 28 & 3u) << 11) / 4096.));
}
";

const A_ROW: usize = 2048;
/// So many go to the card at once.
const AT_ONCE: usize = 1 << 16;

pub struct Poses {
    table: Table,
    /// Those that the card has not got yet, from the last row on that is not full
    new: Vec<Packed>,
    /// Those before them
    sent: usize,
    is_new: bool,
}

impl Default for Poses {
    fn default() -> Poses {
        Poses { table: Table::new(A_ROW as u32, gl::RGBA32UI), new: Vec::new(), sent: 0, is_new: false }
    }
}

impl Poses {
    /// The number of the first one
    pub fn add<'a>(&mut self, poses: impl IntoIterator<Item = &'a Pose>) -> u32 {
        let first = self.sent + self.new.len();
        self.new.extend(poses.into_iter().map(Packed::of));
        self.is_new = true;
        if self.new.len() > AT_ONCE {
            self.send();
        }
        first as u32
    }

    pub fn send(&mut self) {
        if !std::mem::take(&mut self.is_new) {
            return;
        }
        let (count, row) = (self.new.len(), self.sent / A_ROW);
        self.new.resize(count.next_multiple_of(A_ROW), Packed::default());
        self.table.grow_on((row + self.new.len() / A_ROW) as u32);
        self.table.put(row as u32, &self.new);
        let whole = count / A_ROW * A_ROW;
        self.new = self.new[whole..count].to_vec();
        self.sent += whole;
    }

    pub fn texture(&self) -> u32 {
        self.table.texture
    }
    pub fn bytes(&self) -> [usize; 2] {
        [self.new.capacity(), self.new.len()].map(|count| count * size_of::<Packed>())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// What the shader does
    fn unpacked(Packed([x, y, z, w]): Packed) -> Pose {
        let three = [x & 0x1ffff, x >> 17 | (y & 3) << 15, y >> 2 & 0x1ffff].map(|k| (k as f32 / 131071.0 - 0.5) * std::f32::consts::SQRT_2);
        let mut turn = three.to_vec();
        turn.insert((y >> 19 & 3) as usize, (1.0 - three.iter().map(|k| k * k).sum::<f32>()).sqrt());
        let place = [z & 0xfffff, z >> 20 | (w & 0xff) << 12, w >> 8 & 0xfffff].map(|k| (k as f32 / 256.0 - 2048.0) * (1 << (w >> 30 << 1)) as f32);
        Pose { turn: turn.try_into().unwrap(), place, seen: (y >> 21 | (w >> 28 & 3) << 11) as f32 / 4096.0 }
    }

    #[test]
    fn a_pose_comes_back_out_of_half_the_bytes() {
        let mut seed = 5u32;
        let mut number = || {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (seed >> 8) as f32 / 8_388_608.0 - 1.0
        };
        for i in 0..4000 {
            let turn = [0; 4].map(|_| number());
            let length = turn.iter().map(|k| k * k).sum::<f32>().sqrt();
            let pose = Pose { turn: turn.map(|k| k / length), place: [0; 3].map(|_| number() * 2000.0), seen: [0.0, 1.0, 0.25, 1.5][i % 4] };
            let back = unpacked(Packed::of(&pose));
            let alike = pose.turn.iter().zip(back.turn).map(|(a, b)| a * b).sum::<f32>().abs();
            assert!(alike > 0.999_999 && back.seen == pose.seen, "{pose:?} {back:?}");
            assert!(pose.place.iter().zip(back.place).all(|(a, b)| (a - b).abs() <= 0.0022), "{pose:?} {back:?}");
        }
        assert_eq!(unpacked(Packed::of(&Pose::default())).place, [0.0; 3], "what does not move does not tremble");
        let far = unpacked(Packed::of(&Pose { place: [-1e6, 1e6, 0.0], ..Pose::default() }));
        assert!(far.place[0] == -131_072.0 && far.place[1] > 131_000.0);
    }

    /// In the third mission of the USA of Zero Hour a large dark box hangs 13,000 away on the mountain. At 2,048 it covered the sky.
    #[test]
    fn what_hangs_far_away_stays_there() {
        for (place, off) in [([-12_980.3, -17_049.7, 156.7], 0.032), ([2100.2, 0.0, -3.1], 0.0079), ([0.0, 90_000.0, 5.0], 0.13)] {
            let back = unpacked(Packed::of(&Pose { place, ..Pose::default() }));
            assert!(place.iter().zip(back.place).all(|(a, b)| (a - b).abs() <= off) && back.seen == 1.0, "{place:?} {back:?}");
        }
    }

    #[test]
    fn what_the_card_has_is_not_kept_here() {
        let mut all = Poses::default();
        let some = vec![Pose::default(); 3000];
        for i in 0..400 {
            assert_eq!(all.add(&some), 3000 * i);
        }
        assert!(all.bytes()[0] < 4 << 20);
        all.send();
        assert!(all.bytes()[0] < A_ROW * 16);
        assert_eq!(all.add(&some[..1]), 1_200_000);
    }
}

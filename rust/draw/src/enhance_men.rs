//! Men of our own (docs/men.md): they all have one skeleton, and movements that are ours. The game only says what a man does (`Unit::did`), and `men_play.rs` which movement that is, at which second, and how far it has taken over from the
//! one before.
//!
//! A movement is worked out the first time that somebody makes it, 30 times a second, all bones where they are in the model, and stays on the card beside the movements of the game (`Scene::baked`). For each man and frame of the logic
//! the card gets three rows of four numbers, and the vertex shader mixes the two movements. So a thousand men cost the processor no more than a look at what each of them does.

use std::collections::BTreeMap;

use crate::enhance_drive::Drives;
use crate::format::{Did, Unit, rows};
use crate::gl;
use crate::men_play::{Doing, Movement, Playing, Repertoire};
use crate::pose::Pose;
use crate::store::{Table, round_up};

/// Poses of a second
const RATE: f32 = 30.0;
/// Milliseconds from one frame of the logic to the next, where nobody says it
const STEP: u32 = 33;
/// Who was not in sight for so long begins anew.
const GONE: f32 = 2.0;
/// Units in a row of the table, as in that of the units, and how many numbers each has
const UNITS_A_ROW: usize = 256;
const WORDS: usize = 12;
/// In the second word of a part: it goes round.
const ROUND: u32 = 1 << 31;

const TURN: u32 = 0;
const PLACE: u32 = 1;

struct Track {
    bone: usize,
    what: u32,
    times: Vec<f32>,
    values: Vec<f32>,
}
impl Track {
    /// Its two nearest keys and how far it is from the first to the second
    fn keys(&self, second: f32) -> (usize, usize, f32) {
        let next = self.times.partition_point(|&time| time <= second);
        if next == 0 {
            return (0, 0, 0.0);
        }
        if next == self.times.len() {
            return (next - 1, next - 1, 0.0);
        }
        let (from, to) = (self.times[next - 1], self.times[next]);
        (next - 1, next, if to > from { (second - from) / (to - from) } else { 0.0 })
    }
    fn at<const N: usize>(&self, second: f32) -> [f32; N] {
        let (from, to, part) = self.keys(second);
        let value = |key: usize, k: usize| self.values[N * key + k];
        // A turn and its opposite are the same one.
        let same: f32 = (0..N).map(|k| value(from, k) * value(to, k)).sum();
        let sign = if N == 4 && same < 0.0 { -1.0 } else { 1.0 };
        std::array::from_fn(|k| value(from, k) + (sign * value(to, k) - value(from, k)) * part)
    }
}

struct Known {
    name: String,
    movement: Movement,
    tracks: Vec<Track>,
}

/// The skeleton and the movements of all our men
pub struct Men {
    parents: Vec<Option<usize>>,
    known: Vec<Known>,
    /// `other`, in which only some movements put something
    other: Option<usize>,
}

fn text(words: &[u32]) -> Option<(String, &[u32])> {
    let (&letters, rest) = words.split_first()?;
    let (from, rest) = rest.split_at_checked((letters as usize).div_ceil(4))?;
    let bytes: Vec<u8> = from.iter().flat_map(|word| word.to_le_bytes()).take(letters as usize).collect();
    Some((String::from_utf8(bytes).ok()?, rest))
}

impl Men {
    /// From what `wordsOfMen` of src/formats/movements.ts writes
    pub fn read(words: &[u32]) -> Option<Men> {
        let (&[bones, movements, other], mut rest) = words.split_first_chunk()?;
        let mut parents = Vec::new();
        for bone in 0..bones {
            let (&[parent, ..], next) = rest.split_first_chunk::<9>()?;
            (parent == u32::MAX || parent < bone).then_some(())?;
            parents.push((parent != u32::MAX).then_some(parent as usize));
            rest = next;
        }
        let mut known = Vec::new();
        for _ in 0..movements {
            let (name, next) = text(rest)?;
            let (&[seconds, round, way, tracks], mut next) = next.split_first_chunk()?;
            let mut own = Vec::new();
            for _ in 0..tracks {
                let (&[bone, what, keys], behind) = next.split_first_chunk()?;
                let wide = *[4, 3, 1].get(what as usize)?;
                let (times, behind) = rows::<f32>(behind, keys as usize)?;
                let (values, behind) = rows::<f32>(behind, keys as usize * wide)?;
                (bone < bones && keys > 0).then_some(())?;
                own.push(Track { bone: bone as usize, what, times: times.to_vec(), values: values.to_vec() });
                next = behind;
            }
            let movement = Movement { seconds: f32::from_bits(seconds), is_round: round != 0, way: f32::from_bits(way) };
            (movement.seconds > 0.0 && movement.seconds < 60.0).then_some(())?;
            known.push(Known { name, movement, tracks: own });
            rest = next;
        }
        let has_one = known.iter().any(|known: &Known| known.name.ends_with("/stand"));
        has_one.then_some(Men { parents, known, other: (other < bones).then_some(other as usize) })
    }

    /// All bones in each picture of a movement, in the model
    fn work_out(&self, number: usize, size: f32, rest: &[Pose]) -> (Vec<Pose>, u32) {
        let Known { movement, tracks, .. } = &self.known[number];
        let steps = (movement.seconds * RATE).round().max(1.0) as u32;
        // The last picture of a round is the first one again.
        let frames = if movement.is_round { steps } else { steps + 1 };
        let mut all: Vec<Pose> = Vec::with_capacity(frames as usize * self.parents.len());
        let mut own = rest.to_vec();
        if let Some(other) = self.other.filter(|&other| !tracks.iter().any(|track| track.bone == other)) {
            own[other].seen = 0.0;
        }
        for frame in 0..frames {
            let second = movement.seconds * frame as f32 / steps as f32;
            for track in tracks {
                let pose = &mut own[track.bone];
                match track.what {
                    TURN => pose.turn = unit(track.at(second)),
                    PLACE => pose.place = track.at::<3>(second),
                    _ => pose.seen = track.at::<1>(second)[0],
                }
            }
            let first = all.len();
            for (bone, parent) in self.parents.iter().enumerate() {
                let pose = own[bone];
                let pose = match parent {
                    Some(parent) => all[first + parent].of(&pose),
                    None => pose,
                };
                all.push(pose);
            }
        }
        all.iter_mut().for_each(|pose| pose.place = pose.place.map(|k| k * size));
        (all, frames)
    }
}

fn unit(turn: [f32; 4]) -> [f32; 4] {
    let length = turn.iter().map(|k| k * k).sum::<f32>().sqrt();
    turn.map(|k| k / length)
}

/// A part of the game's model that hangs at the end of his barrel: its number, and where it lies there
pub struct Hung {
    pub part: u32,
    pub pose: Pose,
}

/// One of our men as his file has him
pub struct Man {
    /// What he can do, by its name, in the order of the names: what is made for his way to carry something, and else what all can. Each man asks for a dozen of them in each frame.
    can: Vec<(String, usize)>,
    size: f32,
    /// At rest, in the model
    pub rest: Vec<Pose>,
    on_parents: Vec<Pose>,
    pub muzzle: u32,
    pub hung: Vec<Hung>,
    /// Of each movement the first pose on the card, and how many pictures it has. None until he has made it.
    made: Vec<Option<(u32, u32)>>,
}

impl Man {
    /// From what `wordsOfMan` of src/formats/ownmodel.ts writes
    pub fn read(words: &[u32], men: &Men) -> Option<Man> {
        let (carries, rest) = text(words)?;
        let (&[bones, muzzle, hung], rest) = rest.split_first_chunk()?;
        let (parts, rest) = rest.split_at_checked(hung as usize)?;
        let (&size, rest) = rest.split_first()?;
        let (rest, hung) = rows::<Pose>(rest, bones as usize)?;
        let (hung, _) = rows::<Pose>(hung, parts.len())?;
        (rest.len() == men.parents.len() && muzzle < bones).then_some(())?;
        let size = f32::from_bits(size);
        let on_parents = rest.iter().zip(&men.parents).map(|(pose, parent)| parent.map_or(*pose, |parent| rest[parent].back().of(pose))).collect();
        let mut can = BTreeMap::new();
        for way in ["all", &carries] {
            let own = men
                .known
                .iter()
                .enumerate()
                .filter_map(|(number, known)| known.name.split_once('/').filter(|(own, _)| *own == way).map(|(_, what)| (what.to_string(), number)));
            // Of two with one name the first one counts.
            can.extend(own.collect::<Vec<_>>().into_iter().rev());
        }
        Some(Man {
            can: can.into_iter().collect(),
            size,
            rest: rest.iter().map(|pose| Pose { place: pose.place.map(|k| k * size), ..*pose }).collect(),
            on_parents,
            muzzle,
            hung: parts.iter().zip(hung).map(|(&part, &pose)| Hung { part, pose }).collect(),
            made: vec![None; men.known.len()],
        })
    }
}

struct Own<'a> {
    men: &'a Men,
    can: &'a [(String, usize)],
}
impl Repertoire for Own<'_> {
    fn find(&self, name: &str) -> Option<usize> {
        self.can.binary_search_by(|(own, _)| own.as_str().cmp(name)).ok().map(|at| self.can[at].1)
    }
    fn of(&self, movement: usize) -> Movement {
        self.men.known[movement].movement
    }
}

/// Who does what
#[derive(Default)]
pub struct Plays {
    playing: BTreeMap<u32, (Playing, u32)>,
    drives: Drives,
    pub table: Option<Table>,
    rows: Vec<[u32; WORDS]>,
    clock: u32,
}

impl Plays {
    /// Before the men of a frame. `clock` is that of the game, in milliseconds, or 0; `frame` the number of the frame.
    pub fn begin(&mut self, clock: u32, frame: u32) {
        self.clock = if clock == 0 { frame.wrapping_mul(STEP) } else { clock };
        self.rows.clear();
        if self.playing.len() > 64 {
            let now = self.clock;
            self.playing.retain(|_, (_, seen)| now.wrapping_sub(*seen) as f32 <= GONE * 1000.0);
        }
    }

    /// Goes on with a man and says it to the card, in the row that his unit has in the table of the units. `way`: how far he has gone since the frame before. True if he makes a movement that nobody has made before him, and that is now
    /// behind the others in `baked`.
    pub fn go_on(&mut self, men: &Men, man: &mut Man, unit: &Unit, row: usize, way: f32, baked: &mut Vec<Pose>) -> bool {
        let Did { states, shots, hit, lasts, number } = unit.did();
        let all = Own { men, can: &man.can };
        let before =
            self.playing.remove(&number).map(|(playing, seen)| (playing, self.clock.wrapping_sub(seen) as f32 / 1000.0)).filter(|&(_, step)| step <= GONE);
        let step = before.as_ref().map_or(0.0, |&(_, step)| step);
        let speed = way / if step > 0.0 { step } else { STEP as f32 / 1000.0 } / man.size;
        let doing = Doing { states, shots, hit, speed, lasts, number };
        let playing = match before {
            Some((mut playing, _)) => {
                if step > 0.0 {
                    playing.go_on(&doing, &all, step);
                }
                playing
            }
            None => Playing::begin(&doing, &all),
        };
        let count = baked.len();
        let mut said = [0; WORDS];
        for (part, to) in [&playing.now, &playing.before].into_iter().zip(said.chunks_exact_mut(4)) {
            let Movement { seconds, is_round, .. } = men.known[part.movement].movement;
            let (base, frames) = *man.made[part.movement].get_or_insert_with(|| {
                let (poses, frames) = men.work_out(part.movement, man.size, &man.on_parents);
                baked.extend(poses);
                ((baked.len() - frames as usize * men.parents.len()) as u32, frames)
            });
            let steps = (if is_round { frames } else { frames - 1 }) as f32 / seconds;
            to.copy_from_slice(&[base, frames | if is_round { ROUND } else { 0 }, (part.second * steps).to_bits(), (part.pace * step * steps).to_bits()]);
        }
        said[8..].copy_from_slice(&[playing.over.to_bits(), (playing.over_pace * step).to_bits(), number, men.parents.len() as u32]);
        self.say(row, said);
        self.playing.insert(number, (playing, self.clock));
        baked.len() > count
    }

    /// The same for a vehicle whose tracks or tyres are ours. `number` is that of its row, and `half` how far its sides lie from its middle.
    pub fn drive(&mut self, number: u32, unit: &Unit, row: usize, half: f32) {
        let ahead = crate::pose::rotate(unit.turn.map(|k| k as f32 / 32767.0), [1.0, 0.0, 0.0]);
        let mut said = [0; WORDS];
        said[..4].copy_from_slice(&self.drives.go_on(number, unit.place, ahead, half * unit.scale).map(f32::to_bits));
        self.say(row, said);
    }
    /// Vehicles that are not among these any more are forgotten.
    pub fn forget(&mut self, is_there: impl Fn(u32) -> bool) {
        self.drives.forget(is_there);
    }
    fn say(&mut self, row: usize, said: [u32; WORDS]) {
        if self.rows.len() <= row {
            self.rows.resize(row + 1, [0; WORDS]);
        }
        self.rows[row] = said;
    }

    /// The card gets the rows, from this row of the table on, which has room for so many.
    pub fn send(&mut self, first: u32, room: u32) {
        if self.rows.is_empty() {
            return;
        }
        let table = self.table.get_or_insert_with(|| Table::new((UNITS_A_ROW * WORDS / 4) as u32, gl::RGBA32UI));
        table.grow(room);
        round_up(&mut self.rows, UNITS_A_ROW);
        table.put(first, &self.rows);
    }
}

/// `hang` of shader.rs for one of our men: where the bone is in the movement that he makes now, and in the one before as far as it is not over. And which of several things he wears.
pub const MOVED: &str = "
uniform usampler2D men;
struct Made { uvec4 now; uvec4 before; uvec4 how; };
Made made;
void look() {
  ivec2 at = ivec2((unit.x & 255u) * 3u, unit.x >> 8);
  made = Made(texelFetch(men, at, 0), texelFetch(men, at + ivec2(1, 0), 0), texelFetch(men, at + ivec2(2, 0), 0));
}
Bone poseAt(uint at) {
  ivec2 texel = ivec2((at & 1023u) << 1, at >> 10);
  return Bone(texelFetch(poses, texel, 0), texelFetch(poses, texel + ivec2(1, 0), 0));
}
// What is there in only one of the two (an empty tube that is thrown away) does not grow or shrink on its way: it is where it is in that one, or it is not there.
Bone mixed(Bone a, Bone b, float part) {
  if ((a.place.w > .01) != (b.place.w > .01)) {
    if (part < .5) return a;
    return b;
  }
  return Bone(between(a.turn, b.turn, part), mix(a.place, b.place, part));
}
Bone madeBy(uvec4 part, uint bone) {
  uint frames = part.y & 0x7fffffffu;
  bool isRound = part.y != frames;
  float count = float(frames), at = uintBitsToFloat(part.z) - (1. - eye.w) * uintBitsToFloat(part.w);
  at = isRound ? at - count * floor(at / count) : clamp(at, 0., count - 1.);
  float whole = min(floor(at), count - 1.);
  uint one = uint(whole), next = one + 1u < frames ? one + 1u : isRound ? 0u : one;
  return mixed(poseAt(part.x + one * made.how.w + bone), poseAt(part.x + next * made.how.w + bone), at - whole);
}
bool hang(uint bone, uvec4 now0, uvec4 old0, inout vec3 spot, inout vec3 normal) {
  Bone is = madeBy(made.now, bone);
  float over = uintBitsToFloat(made.how.x) - (1. - eye.w) * uintBitsToFloat(made.how.y);
  if (over < 1.) is = mixed(madeBy(made.before, bone), is, max(over, 0.));
  spot = rotate(is.turn, spot * is.place.w) + is.place.xyz;
  normal = rotate(is.turn, normal);
  return is.place.w > 0.;
}
/// Of each letter he wears one: `Corner::choice`
bool wears(uint choice) {
  uint of = (choice >> 16) & 255u;
  return of == 0u || ((made.how.z * 2654435761u + (choice & 255u) * 40503u) >> 16) % of == ((choice >> 8) & 255u);
}
";

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pose::rotate;

    /// A root and an arm that hangs on it, 2 above; in `all/stand` the arm turns from rest to a quarter about X in a second, and the root goes 3 along.
    fn men() -> Vec<u32> {
        let f = f32::to_bits;
        let quarter = std::f32::consts::FRAC_1_SQRT_2;
        let mut words = vec![2, 1, u32::MAX];
        words.extend([u32::MAX, f(0.0), f(0.0), f(0.0), f(1.0), f(0.0), f(0.0), f(0.0), f(1.0)]);
        words.extend([0, f(0.0), f(0.0), f(0.0), f(1.0), f(0.0), f(0.0), f(2.0), f(1.0)]);
        words.extend([9, u32::from_le_bytes(*b"all/"), u32::from_le_bytes(*b"stan"), u32::from_le_bytes(*b"d\0\0\0"), f(1.0), 0, f(0.0), 2]);
        words.extend([1, TURN, 2, f(0.0), f(1.0), f(0.0), f(0.0), f(0.0), f(1.0), f(quarter), f(0.0), f(0.0), f(quarter)]);
        words.extend([0, PLACE, 2, f(0.0), f(1.0), f(0.0), f(0.0), f(0.0), f(3.0), f(0.0), f(0.0)]);
        words
    }

    #[test]
    fn an_arm_goes_with_its_root_and_a_larger_man_goes_farther() {
        let men = Men::read(&men()).unwrap();
        let (poses, frames) = men.work_out(0, 2.0, &[Pose::default(), Pose { place: [0.0, 0.0, 2.0], ..Pose::default() }]);
        assert_eq!((frames, poses.len()), (31, 62));
        let last = poses[61];
        assert!((0..3).all(|k| (last.place[k] - [6.0, 0.0, 4.0][k]).abs() < 1e-4), "{last:?}");
        assert!((0..3).all(|k| (rotate(last.turn, [0.0, 1.0, 0.0])[k] - [0.0, 0.0, 1.0][k]).abs() < 1e-4), "{last:?}");
    }

    #[test]
    fn words_that_break_off_are_no_men() {
        let words = men();
        assert!((0..words.len()).all(|end| Men::read(&words[..end]).is_none()));
    }
}

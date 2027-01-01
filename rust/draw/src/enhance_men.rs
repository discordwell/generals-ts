//! Men of our own (docs/men.md): they all have one skeleton, and movements that are ours. The game only says what a man does (`Unit::did`), and `men_play.rs` which movement that is, at which second, and how far it has taken over from the
//! one before.
//!
//! A movement is worked out the first time that somebody makes it, 30 times a second, all bones where they are in the model, and stays on the card beside the movements of the game (`Scene::poses`). For each man and frame of the logic
//! the card gets three rows of four numbers, and the vertex shader mixes the two movements. So a thousand men cost the processor no more than a look at what each of them does.

use std::collections::BTreeMap;

use crate::enhance_drive::Drives;
use crate::format::{Did, Unit, rows};
use crate::gl;
use crate::men_play::{Doing, Movement, Part, Playing, Repertoire};
use crate::pose::Pose;
use crate::poses::Poses;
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
const SIZE: u32 = 2;

/// In `id` of what somebody has left behind, and its slot: behind all others.
const LEFT: u32 = 1 << 31;
pub const LEFT_SLOT: u32 = u32::MAX;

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

    /// How large a bone is there. None if the movement says nothing of it.
    fn size_at(&self, Part { movement, second, .. }: Part, bone: usize) -> Option<f32> {
        self.known[movement].tracks.iter().find(|track| track.bone == bone && track.what == SIZE).map(|track| track.at::<1>(second)[0])
    }
    fn loads(&self, part: Part) -> bool {
        self.known[part.movement].name.ends_with("/load")
    }
    /// While he loads: what he has thrown away, if it is there now
    fn thrown_away(&self, part: Part) -> Option<usize> {
        self.other.filter(|&other| self.loads(part) && self.size_at(part, other).is_some_and(|size| size > 0.5))
    }
    /// While he loads: what he has taken off his back by now, and has no more when he is done
    fn used_up(&self, part: Part) -> Option<usize> {
        let tracks = self.loads(part).then_some(&self.known[part.movement].tracks)?;
        let taken = tracks.iter().find(|track| track.what == SIZE && track.values[0] > 0.5 && track.values[track.values.len() - 1] < 0.5)?;
        (taken.at::<1>(part.second)[0] < 0.5).then_some(taken.bone)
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

    /// The row for one of the two movements between which he is. `step`: seconds since the frame before. A movement that nobody has made before him is now behind the others in `poses`.
    fn says(&mut self, men: &Men, part: Part, step: f32, poses: &mut Poses) -> [u32; 4] {
        let Movement { seconds, is_round, .. } = men.known[part.movement].movement;
        let (base, frames) = *self.made[part.movement].get_or_insert_with(|| {
            let (made, frames) = men.work_out(part.movement, self.size, &self.on_parents);
            (poses.add(&made), frames)
        });
        let steps = (if is_round { frames } else { frames - 1 }) as f32 / seconds;
        [base, frames | if is_round { ROUND } else { 0 }, (part.second * steps).to_bits(), (part.pace * step * steps).to_bits()]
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

struct Mine {
    playing: Playing,
    /// When he was seen last
    seen: u32,
    /// The spare one that he has loaded. With his next shot he has it again: then nobody looks at his back.
    used_up: Option<usize>,
    /// What he threw away lies where he stood, and goes with him no more.
    left: Option<usize>,
}

/// What somebody threw away before an order took him away from there: it goes on by itself.
struct Left {
    id: u32,
    unit: Unit,
    part: Part,
    bone: usize,
}

/// Who does what
#[derive(Default)]
pub struct Plays {
    playing: BTreeMap<u32, Mine>,
    left: Vec<Left>,
    lefts: u32,
    drives: Drives,
    pub table: Option<Table>,
    rows: Vec<[u32; WORDS]>,
    clock: u32,
}

impl Plays {
    /// Before the men of a frame. `clock` is that of the game, in milliseconds, or 0; `frame` the number of the frame.
    pub fn begin(&mut self, clock: u32, frame: u32) {
        let was = std::mem::replace(&mut self.clock, if clock == 0 { frame.wrapping_mul(STEP) } else { clock });
        let step = self.clock.wrapping_sub(was) as f32 / 1000.0;
        self.left.iter_mut().for_each(|left| left.part.second += if step <= GONE { step } else { f32::INFINITY });
        self.rows.clear();
        if self.playing.len() > 64 {
            let now = self.clock;
            self.playing.retain(|_, mine| now.wrapping_sub(mine.seen) as f32 <= GONE * 1000.0);
        }
    }

    /// What lies about, for the frame that comes: each as a man of whom one sees nothing else
    pub fn left(&mut self, men: Option<&Men>) -> Vec<Unit> {
        self.left.retain(|left| men.is_some_and(|men| men.thrown_away(left.part).is_some()));
        self.left.iter().map(|left| left.unit).collect()
    }
    /// Says it to the card in the same way.
    pub fn lie(&mut self, men: &Men, man: &mut Man, id: u32, row: usize, poses: &mut Poses) {
        let Some(&Left { part, bone, .. }) = self.left.iter().find(|left| left.id == id) else { return };
        let mut said = [0; WORDS];
        said[..4].copy_from_slice(&man.says(men, part, 0.0, poses));
        said[8] = 1f32.to_bits();
        said[11] = u32::from_le_bytes([men.parents.len() as u8, 0, 0, bone as u8 + 1]);
        self.say(row, said);
    }

    /// Goes on with a man and says it to the card, in the row that his unit has in the table of the units. `way`: how far he has gone since the frame before. A movement that nobody has made before him comes behind the others in `poses`.
    pub fn go_on(&mut self, men: &Men, man: &mut Man, unit: &Unit, row: usize, way: f32, poses: &mut Poses) {
        let Did { states, shots, hit, lasts, number } = unit.did();
        let all = Own { men, can: &man.can };
        let before = self.playing.remove(&number).map(|mine| (self.clock.wrapping_sub(mine.seen) as f32 / 1000.0, mine)).filter(|&(step, _)| step <= GONE);
        let step = before.as_ref().map_or(0.0, |&(step, _)| step);
        let speed = way / if step > 0.0 { step } else { STEP as f32 / 1000.0 } / man.size;
        let doing = Doing { states, shots, hit, speed, lasts, number };
        let mut mine = match before {
            Some((_, mine)) => mine,
            None => Mine { playing: Playing::begin(&doing, &all), seen: self.clock, used_up: None, left: None },
        };
        let gone = [mine.used_up, mine.left];
        if step > 0.0 {
            let was = mine.playing.now;
            mine.playing.go_on(&doing, &all, step);
            let now = mine.playing.now;
            mine.used_up = men.used_up(now).or(mine.used_up).filter(|_| !mine.playing.has_just_shot());
            mine.left = mine.left.filter(|_| !men.loads(now));
            if let Some(bone) = men.thrown_away(was).filter(|_| was.movement != now.movement) {
                let id = LEFT | self.lefts;
                self.lefts = (self.lefts + 1) % LEFT;
                self.left.push(Left {
                    id,
                    unit: Unit { id, slot: LEFT_SLOT, controls: 0, ..*unit },
                    part: Part { second: was.second + was.pace * step, ..was },
                    bone,
                });
                mine.left = Some(bone);
            }
        }
        let playing = &mine.playing;
        let mut said = [0; WORDS];
        for (part, to) in [&playing.now, &playing.before].into_iter().zip(said.chunks_exact_mut(4)) {
            to.copy_from_slice(&man.says(men, *part, step, poses));
        }
        // Until the next frame what he leaves behind is still with him.
        let [used_up, left] = [mine.used_up, gone[1].and(mine.left)].map(|bone| bone.map_or(0, |bone| bone as u8 + 1));
        said[8..].copy_from_slice(&[
            playing.over.to_bits(),
            (playing.over_pace * step).to_bits(),
            number,
            u32::from_le_bytes([men.parents.len() as u8, used_up, left, 0]),
        ]);
        self.say(row, said);
        self.playing.insert(number, Mine { seen: self.clock, ..mine });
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
  uint bones = made.how.w & 255u;
  return mixed(poseAt(part.x + one * bones + bone), poseAt(part.x + next * bones + bone), at - whole);
}
bool hang(uint bone, uvec4 now0, uvec4 old0, inout vec3 spot, inout vec3 normal) {
  // Two bones of which nothing is there now, and one beside which there is nothing else: each its number and 1
  uvec3 away = (uvec3(made.how.w) >> uvec3(8, 16, 24)) & 255u;
  if (bone + 1u == away.x || bone + 1u == away.y || away.z != 0u && bone + 1u != away.z) return false;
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

    /// A root with `other` and a spare one; in `load` the first is there from the second 2 to 5, and the second is gone from 2 on.
    fn loader() -> (Men, Man) {
        let f = f32::to_bits;
        let pose = [f(0.0), f(0.0), f(0.0), f(1.0), f(0.0), f(0.0), f(0.0), f(1.0)];
        let text = |name: &str| {
            let mut bytes = name.as_bytes().to_vec();
            bytes.resize(name.len().next_multiple_of(4), 0);
            [vec![name.len() as u32], bytes.chunks(4).map(|four| u32::from_le_bytes(four.try_into().unwrap())).collect()].concat()
        };
        let mut words = vec![3, 5, 1];
        for parent in [u32::MAX, 0, 0] {
            words.push(parent);
            words.extend(pose);
        }
        for (name, seconds, is_round, way) in [("tube/stand", 1.0, 1, 0.0), ("tube/aim", 1.0, 1, 0.0), ("tube/fire", 0.5, 0, 0.0), ("tube/run", 1.0, 1, 20.0)] {
            words.extend(text(name));
            words.extend([f(seconds), is_round, f(way), 0]);
        }
        words.extend(text("tube/load"));
        words.extend([f(6.0), 1, f(0.0), 2, 1, SIZE, 4]);
        words.extend([0.0, 2.0, 4.9, 5.1, 0.0, 1.0, 1.0, 0.0].map(f));
        words.extend([2, SIZE, 3]);
        words.extend([0.0, 2.0, 6.0, 1.0, 0.0, 0.0].map(f));
        let men = Men::read(&words).unwrap();
        let man = [text("tube"), vec![3, 0, 0, f(1.0)], pose.repeat(3)].concat();
        let man = Man::read(&man, &men).unwrap();
        (men, man)
    }
    /// Somebody who has shot once and then waits, until he has loaded for so many seconds. None if he does not want to load.
    fn loads_until(second: f32, number: u32) -> Option<(Men, Man, Plays, Unit)> {
        let (men, mut man) = loader();
        let mut plays = Plays::default();
        let mut unit = Unit { place: [70.0, 30.0, 5.0], sun: f32::from_bits(number), ..Unit::default() };
        for frame in 1..300 {
            unit.treads[0] = (frame > 1) as i16;
            plays.begin(0, frame);
            plays.go_on(&men, &mut man, &unit, 0, 0.0, &mut Poses::default());
            let now = plays.playing[&number].playing.now;
            if men.loads(now) && now.second >= second {
                return Some((men, man, plays, unit));
            }
        }
        None
    }
    /// Bones that are away from him, and the one beside which there is nothing, as the shader gets them
    fn away(plays: &Plays, row: usize) -> [u8; 3] {
        let [bones, away @ ..] = plays.rows[row][11].to_le_bytes();
        assert_eq!(bones, 3);
        away
    }

    #[test]
    fn what_he_threw_away_lies_where_he_stood_when_an_order_comes_and_his_spare_one_is_used_up_until_he_shoots() {
        let (men, mut man, mut plays, stood) = (1..9).find_map(|number| loads_until(3.0, number)).unwrap();
        let first = plays.clock / STEP + 1;
        let mut unit = Unit { reach: f32::from_bits(crate::men_play::state::MOVING), ..stood };
        let mut lay = 0;
        for frame in first..first + 90 {
            let left = plays.left(Some(&men));
            plays.begin(0, frame);
            unit.place[0] += 0.7;
            plays.go_on(&men, &mut man, &unit, 0, 0.7, &mut Poses::default());
            if frame == first {
                assert!(left.is_empty());
                assert_eq!(away(&plays, 0), [3, 0, 0], "in this frame it is still with him");
                continue;
            }
            assert_eq!(away(&plays, 0), [3, 2, 0]);
            for it in &left {
                assert_eq!((it.place[0] - stood.place[0]).round(), 1.0, "where he was in the frame in which the order came");
                plays.lie(&men, &mut man, it.id, 1, &mut Poses::default());
                assert_eq!(away(&plays, 1), [0, 0, 2]);
                lay += 1;
            }
        }
        assert!((57..63).contains(&lay), "once, and until it has sunk into the ground, two seconds later: {lay} frames");
        unit.treads[0] = 2;
        plays.begin(0, first + 90);
        plays.go_on(&men, &mut man, &unit, 0, 0.0, &mut Poses::default());
        assert_eq!(away(&plays, 0), [0, 2, 0]);
    }

    #[test]
    fn while_the_game_is_held_nobody_changes_what_he_does_and_who_comes_into_sight_then_is_on_his_way() {
        let (men, mut man) = loader();
        let mut plays = Plays::default();
        let unit = Unit { reach: f32::from_bits(crate::men_play::state::MOVING), sun: f32::from_bits(4), ..Unit::default() };
        let mut at = |clock: u32, way: f32| {
            plays.begin(clock, 1);
            plays.go_on(&men, &mut man, &unit, 0, way, &mut Poses::default());
            assert_eq!(men.known[plays.playing[&4].playing.now.movement].name, "tube/run", "{clock}");
            plays.rows[0]
        };
        let first = at(1000, 0.0);
        assert_eq!([at(1000, 0.0), at(1000, 0.0)], [first; 2]);
        (1..20).for_each(|frame| _ = at(1000 + 33 * frame, 0.66));
        let held = at(1627, 0.0);
        assert_eq!([at(1627, 0.0), at(1627, 0.0)], [held; 2]);
    }

    #[test]
    fn who_has_not_taken_it_yet_when_an_order_comes_keeps_his_spare_one() {
        let (men, mut man, mut plays, unit) = (1..9).find_map(|number| loads_until(0.5, number)).unwrap();
        let unit = Unit { reach: f32::from_bits(crate::men_play::state::MOVING), ..unit };
        for frame in 1..30 {
            let next = plays.clock / STEP + 1;
            assert!(plays.left(Some(&men)).is_empty(), "{frame}");
            plays.begin(0, next);
            plays.go_on(&men, &mut man, &unit, 0, 0.7, &mut Poses::default());
            assert_eq!(away(&plays, 0), [0; 3]);
        }
    }

    #[test]
    fn words_that_break_off_are_no_men() {
        let words = men();
        assert!((0..words.len()).all(|end| Men::read(&words[..end]).is_none()));
    }
}

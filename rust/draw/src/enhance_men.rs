//! Men of our own (docs/men.md): they all have one skeleton, and movements that are ours. The game only says what a man does (`Unit::did`), and `men_play.rs` which movement that is, at which second, and how far it has taken over from the
//! one before.
//!
//! A movement is worked out the first time that somebody makes it, 30 times a second, all bones where they are in the model, and stays on the card beside the movements of the game (`Scene::poses`). For each man and frame of the logic
//! the card gets three rows of four numbers, and the vertex shader mixes the two movements. So a thousand men cost the processor no more than a look at what each of them does.

use std::collections::{BTreeMap, BTreeSet};

use crate::enhance_drive::{Drives, Exhaust, Moved};
use crate::enhance_stride::{KINDS, LONGEST, Leg, lengthen};
use crate::format::{Did, Unit, rows};
use crate::gl;
use crate::men_play::{
    Doing, Movement, Part, Playing, Repertoire,
    state::{ARMED, NIGHT},
};
use crate::pose::Pose;
use crate::poses::Poses;
use crate::store::{Table, round_up};

/// Poses of a second
const RATE: f32 = 30.0;
/// Milliseconds from one frame of the logic to the next, where nobody says it
const STEP: u32 = 33;
/// Who was not in sight for so long begins anew.
const GONE: f32 = 2.0;
/// But who dies does not die twice: as long as he can lie there he is remembered, and has gone on with it when one sees him again. The longest burns for some ten seconds before he sinks.
const LIES: f32 = 20.0;
/// Units in a row of the table, as in that of the units, and how many numbers each has
const UNITS_A_ROW: usize = 256;
const WORDS: usize = 16;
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
    movement: Movement,
    /// In `Men::tracks`
    tracks: Vec<usize>,
    /// One of its names is `load`.
    loads: bool,
}

/// The skeleton and the movements of all our men. What several have in common is here once: a way to carry something may have all movements of another one, and other arms in some of them.
pub struct Men {
    parents: Vec<Option<usize>>,
    tracks: Vec<Track>,
    known: Vec<Known>,
    /// The names of the movements: the way to carry something and what he does
    names: Vec<(String, usize)>,
    /// `other`, in which only some movements put something
    other: Option<usize>,
    /// The left and the right one
    legs: [Leg; 2],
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
        let (&[bones, tracks, movements, names, other], mut rest) = words.split_first_chunk()?;
        let mut men = Men {
            parents: Vec::new(),
            tracks: Vec::new(),
            known: Vec::new(),
            names: Vec::new(),
            other: (other < bones).then_some(other as usize),
            legs: Default::default(),
        };
        for bone in 0..bones {
            let (&[parent, ..], next) = rest.split_first_chunk::<9>()?;
            (parent == u32::MAX || parent < bone).then_some(())?;
            men.parents.push((parent != u32::MAX).then_some(parent as usize));
            rest = next;
        }
        for _ in 0..tracks {
            let (&[bone, what, keys], next) = rest.split_first_chunk()?;
            let wide = *[4, 3, 1].get(what as usize)?;
            let (times, next) = rows::<f32>(next, keys as usize)?;
            let (values, next) = rows::<f32>(next, keys as usize * wide)?;
            (bone < bones && keys > 0).then_some(())?;
            men.tracks.push(Track { bone: bone as usize, what, times: times.to_vec(), values: values.to_vec() });
            rest = next;
        }
        for _ in 0..movements {
            let (&[seconds, round, way, count], next) = rest.split_first_chunk()?;
            let (own, next) = next.split_at_checked(count as usize)?;
            let movement = Movement { seconds: f32::from_bits(seconds), is_round: round != 0, way: f32::from_bits(way) };
            (movement.seconds > 0.0 && movement.seconds < 60.0 && own.iter().all(|&track| track < tracks)).then_some(())?;
            men.known.push(Known { movement, tracks: own.iter().map(|&track| track as usize).collect(), loads: false });
            rest = next;
        }
        for _ in 0..names {
            let (name, next) = text(rest)?;
            let (&number, next) = next.split_first()?;
            men.known.get_mut(number as usize)?.loads |= name.ends_with("/load");
            men.names.push((name, number as usize));
            rest = next;
        }
        let legs = rest.first_chunk::<8>()?.map(|bone| bone as usize);
        legs.iter().all(|&bone| bone < bones as usize).then_some(())?;
        men.legs.as_flattened_mut().copy_from_slice(&legs);
        men.names.iter().any(|(name, _)| name.ends_with("/stand")).then_some(men)
    }

    /// The movements of this way to carry something. Of two with one name the first one counts.
    fn of_way<'a>(&'a self, way: &'a str) -> impl Iterator<Item = (&'a str, usize)> {
        self.names.iter().rev().filter_map(move |(name, number)| name.split_once('/').filter(|&(own, _)| own == way).map(|(_, what)| (what, *number)))
    }
    /// What somebody can do whom something brings these ways to carry, beside his usual one: each movement is that of the first way that has it. But what belongs together (`goes_with`) comes out of one.
    fn can(&self, usual: &str, brought: &[&str]) -> Vec<(String, usize)> {
        let mut can: BTreeMap<&str, usize> = self.of_way("all").chain(self.of_way(usual)).collect();
        for way in brought.iter().rev() {
            let whole: BTreeSet<&str> =
                self.of_way(way).filter(|&(name, _)| name == goes_with(name) || name == "strike").map(|(name, _)| goes_with(name)).collect();
            can.retain(|name, _| !whole.contains(goes_with(name)));
            can.extend(self.of_way(way));
        }
        can.into_iter().map(|(name, number)| (name.to_string(), number)).collect()
    }
    fn tracks_of(&self, movement: usize) -> impl Iterator<Item = &Track> {
        self.known[movement].tracks.iter().map(|&track| &self.tracks[track])
    }
    /// How large a bone is there. None if the movement says nothing of it.
    fn size_at(&self, Part { movement, second, .. }: Part, bone: usize) -> Option<f32> {
        self.tracks_of(movement).find(|track| track.bone == bone && track.what == SIZE).map(|track| track.at::<1>(second)[0])
    }
    fn loads(&self, part: Part) -> bool {
        self.known[part.movement].loads
    }
    /// While he loads: what he has thrown away, if it is there now. What was there from the start is what he holds.
    fn thrown_away(&self, part: Part) -> Option<usize> {
        let is_there = |other: usize, second: f32| self.size_at(Part { second, ..part }, other).is_some_and(|size| size > 0.5);
        self.other.filter(|&other| self.loads(part) && is_there(other, part.second) && !is_there(other, 0.0))
    }
    /// While he loads: what he has taken off his back by now, and has no more when he is done
    fn used_up(&self, part: Part) -> Option<usize> {
        let mut tracks = self.loads(part).then(|| self.tracks_of(part.movement))?;
        let taken = tracks.find(|track| track.what == SIZE && track.values[0] > 0.5 && track.values[track.values.len() - 1] < 0.5)?;
        (taken.at::<1>(part.second)[0] < 0.5).then_some(taken.bone)
    }

    /// All bones in each picture of a movement, in the model, with steps so many times as long as in the file
    fn work_out(&self, number: usize, stride: f32, size: f32, rest: &[Pose]) -> (Vec<Pose>, u32) {
        let (movement, tracks) = (&self.known[number].movement, self.tracks_of(number).collect::<Vec<_>>());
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
            for track in &tracks {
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
            if stride != 1.0 {
                lengthen(&mut all[first..], &own, &self.parents, &self.legs, stride);
            }
        }
        all.iter_mut().for_each(|pose| pose.place = pose.place.map(|k| k * size));
        (all, frames)
    }
}

/// All that he does with his weapon
const WITH_WEAPON: [&str; 18] = [
    "aim",
    "fire",
    "ready",
    "strike",
    "reload",
    "load",
    "busy",
    "raise",
    "lower",
    "take_aim",
    "brace",
    "recover",
    "walk_fire",
    "hurt_aim",
    "hurt_brace",
    "set_off",
    "dash_off",
    "halt",
];
/// The movement to which this one belongs. All that he does with his weapon goes with `aim`: who throws stones does not throw the rifle that he has got, as he would by a `strike` of his usual way. And the kinds of one movement go together, as does all that one does while one waits: nobody has the rifle in his hands in one round and the stone in the next.
fn goes_with(name: &str) -> &str {
    let first = ["_empty", "_2", "_3", "_low", "_b", "_on"].iter().fold(name, |name, end| name.strip_suffix(end).unwrap_or(name));
    match first {
        "look_about" | "shift_weight" | "helmet" => "stand",
        _ if WITH_WEAPON.contains(&first) => "aim",
        _ => first,
    }
}

/// The movement of this name in such a list
fn numbered(can: &[(String, usize)], name: &str) -> Option<usize> {
    can.binary_search_by(|(own, _)| own.as_str().cmp(name)).ok().map(|at| can[at].1)
}

fn unit(turn: [f32; 4]) -> [f32; 4] {
    let length = turn.iter().map(|k| k * k).sum::<f32>().sqrt();
    turn.map(|k| k / length)
}

/// A part of the game's model that hangs at the end of his barrel: its number, where it lies there, and the bone that it has in the game, as `Model::seen` counts them
pub struct Hung {
    pub part: u32,
    pub pose: Pose,
    pub bone: u16,
}

/// What brings somebody another way to carry something
#[derive(Clone, Copy, PartialEq)]
enum When {
    /// He has the weapon that an upgrade gives him (`state::ARMED`).
    Armed,
    /// He wears one of his choices: its bit in `worn`
    Wears(u32),
    /// The same, and only while it is night on the map (`state::NIGHT`).
    WearsByNight(u32),
}
/// Behind the bits of `worn`, and in the same order: what somebody wears has its way only by night.
const BY_NIGHT: u32 = u64::BITS;

/// One of our men as his file has him
pub struct Man {
    carries: String,
    /// Those first that count first
    brings: Vec<(When, String)>,
    /// What he can do, by its name, in the order of the names, for each set of `brings` (a bit for each) in which anybody has been. Each man asks for a dozen of them in each frame.
    can: BTreeMap<u32, Vec<(String, usize)>>,
    /// All of his kind go in step.
    together: bool,
    /// What he wears (its bit in `worn`) that leaves him so many steps behind them
    behind: Vec<(u32, f32)>,
    size: f32,
    /// At rest, in the model
    pub rest: Vec<Pose>,
    on_parents: Vec<Pose>,
    pub muzzle: u32,
    pub hung: Vec<Hung>,
    /// Of each movement that he has made, and the length of his steps in it (`KINDS`), the first pose on the card, and how many pictures it has
    made: BTreeMap<(usize, u32), (u32, u32)>,
}

impl Man {
    /// From what `wordsOfMan` of src/formats/ownmodel.ts writes
    pub fn read(words: &[u32], men: &Men) -> Option<Man> {
        let (carries, rest) = text(words)?;
        let (&count, mut rest) = rest.split_first()?;
        let mut brings = Vec::new();
        for _ in 0..count.min(u32::BITS) {
            let (&when, next) = rest.split_first()?;
            let (way, next) = text(next)?;
            let when = match when {
                u32::MAX => When::Armed,
                _ if when < BY_NIGHT => When::Wears(when),
                _ if when < 2 * BY_NIGHT => When::WearsByNight(when - BY_NIGHT),
                _ => return None,
            };
            brings.push((when, way));
            rest = next;
        }
        // One that names nothing brings nothing.
        brings.retain(|(_, way)| men.of_way(way).next().is_some());
        let (&[together, lags], rest) = rest.split_first_chunk()?;
        let (behind, rest) = rest.split_at_checked((lags as usize).checked_mul(2)?)?;
        let (&[bones, muzzle, hung], rest) = rest.split_first_chunk()?;
        let (parts, rest) = rest.split_at_checked(hung as usize)?;
        let (&size, rest) = rest.split_first()?;
        let (rest, hung) = rows::<Pose>(rest, bones as usize)?;
        let (hung, _) = rows::<Pose>(hung, parts.len())?;
        (rest.len() == men.parents.len() && muzzle < bones && parts.len() <= u32::BITS as usize).then_some(())?;
        let size = f32::from_bits(size);
        let on_parents = rest.iter().zip(&men.parents).map(|(pose, parent)| parent.map_or(*pose, |parent| rest[parent].back().of(pose))).collect();
        Some(Man {
            carries,
            brings,
            can: BTreeMap::new(),
            together: together != 0,
            behind: behind.as_chunks().0.iter().map(|&[bit, steps]| (bit, f32::from_bits(steps))).collect(),
            size,
            rest: rest.iter().map(|pose| Pose { place: pose.place.map(|k| k * size), ..*pose }).collect(),
            on_parents,
            muzzle,
            hung: parts.iter().zip(hung).map(|(&part, &pose)| Hung { part, pose, bone: 0 }).collect(),
            made: BTreeMap::new(),
        })
    }

    /// Which of `brings` hold for somebody, a bit for each
    fn way(&self, states: u32, worn: u64) -> u32 {
        let wears = |bit: u32| worn >> bit & 1 != 0;
        let holds = |when| match when {
            When::Armed => states & ARMED != 0,
            When::Wears(bit) => wears(bit),
            When::WearsByNight(bit) => states & NIGHT != 0 && wears(bit),
        };
        self.brings.iter().enumerate().map(|(at, &(when, _))| (holds(when) as u32) << at).sum()
    }
    fn can(&mut self, men: &Men, way: u32) -> &[(String, usize)] {
        let Man { carries, brings, can, .. } = self;
        can.entry(way).or_insert_with(|| {
            let brought: Vec<&str> = brings.iter().enumerate().filter(|(at, _)| way >> at & 1 != 0).map(|(_, (_, way))| way.as_str()).collect();
            men.can(carries, &brought)
        })
    }

    /// How many steps he is behind the others
    fn behind(&self, worn: u64) -> f32 {
        self.behind.iter().filter(|(bit, _)| worn.checked_shr(*bit).unwrap_or(0) & 1 != 0).map(|(_, steps)| steps).sum()
    }

    /// The row for one of the two movements between which he is. `step`: seconds since the frame before. A movement that nobody has made before him is now behind the others in `poses`.
    fn says(&mut self, men: &Men, part: Part, step: f32, poses: &mut Poses) -> [u32; 4] {
        let Movement { seconds, is_round, .. } = men.known[part.movement].movement;
        let kind = (part.stride.clamp(0.0, LONGEST) * KINDS).round();
        let (base, frames) = *self.made.entry((part.movement, kind as u32)).or_insert_with(|| {
            let (made, frames) = men.work_out(part.movement, kind / KINDS, self.size, &self.on_parents);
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
        numbered(self.can, name)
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
    dies: bool,
}

impl Mine {
    /// Seconds since he was seen. None if he begins anew.
    fn away(&self, clock: u32) -> Option<f32> {
        Some(clock.wrapping_sub(self.seen) as f32 / 1000.0).filter(|&away| away <= if self.dies { LIES } else { GONE })
    }
}

/// Whose steps are longer than one kind of his movement has them and shorter than the next: these two, and how far he is from the second to the first. The card mixes them, as it does where he passes over from one thing to another.
fn between_strides(part: Part) -> Option<([Part; 2], f32)> {
    let at = part.stride.clamp(0.0, LONGEST) * KINDS;
    let of = |kind: f32| Part { stride: kind / KINDS, ..part };
    (at.fract() != 0.0).then(|| ([of(at.floor() + 1.0), of(at.floor())], at.fract()))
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
    /// So many frames of the logic have passed since the one before.
    frames: u32,
    /// Of this frame: whose engine smokes
    pub exhausts: Vec<Exhaust>,
    /// The same of the match, for who goes in step: each player's page has begun at another time, and a game that was saved goes on where it was.
    beat: u32,
}

impl Plays {
    /// Before the men of a frame. `clock` is that of the game, in milliseconds, or 0; `frame` the number of the frame, and `logic` how many the match has had, or 0.
    pub fn begin(&mut self, clock: u32, frame: u32, logic: u32) {
        let was = std::mem::replace(&mut self.clock, if clock == 0 { frame.wrapping_mul(STEP) } else { clock });
        self.beat = if logic == 0 { self.clock } else { logic.wrapping_mul(STEP) };
        let step = self.clock.wrapping_sub(was) as f32 / 1000.0;
        self.left.iter_mut().for_each(|left| left.part.second += if step <= GONE { step } else { f32::INFINITY });
        self.rows.clear();
        self.exhausts.clear();
        self.frames = (30.0 * step).round() as u32;
        if self.playing.len() > 64 {
            let now = self.clock;
            self.playing.retain(|_, mine| mine.away(now).is_some());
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

    /// Goes on with a man and says it to the card, in the row that his unit has in the table of the units. `way`: how far he has gone since the frame before. `worn`: a bit for each of his choices that he wears. `away`: a bit for each bone on which the game shows nothing now (`Model::away`). A movement that nobody has made before him comes behind the others in `poses`.
    pub fn go_on(&mut self, men: &Men, man: &mut Man, unit: &Unit, row: usize, way: f32, worn: u64, away: u64, poses: &mut Poses) {
        let Did { states, shots, hit, lasts, number } = unit.did();
        let size = man.size;
        let carries = man.way(states, worn);
        let (together, behind) = (man.together, man.behind(worn));
        let all = Own { men, can: man.can(men, carries) };
        let before = self.playing.remove(&number).and_then(|mine| Some((mine.away(self.clock)?, mine)));
        let step = before.as_ref().map_or(0.0, |&(step, _)| step);
        let speed = way / if step > 0.0 { step } else { STEP as f32 / 1000.0 } / size;
        let doing = Doing { states: states & !ARMED, shots, hit, speed, lasts, number, carries, clock: self.beat, together, behind };
        let mut mine = match before {
            Some((_, mine)) => mine,
            None => Mine { playing: Playing::begin(&doing, &all), seen: self.clock, used_up: None, left: None, dies: false },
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
        mine.dies = mine.playing.dies(&all);
        let Playing { now, before, over, over_pace, .. } = mine.playing;
        let (parts, over, over_pace) =
            between_strides(now).filter(|_| over >= 1.0 && over_pace == 0.0).map_or(([now, before], over, over_pace), |(two, over)| (two, over, 0.0));
        let mut said = [0; WORDS];
        for (part, to) in parts.into_iter().zip(said.as_chunks_mut::<4>().0) {
            *to = man.says(men, part, step, poses);
        }
        // Until the next frame what he leaves behind is still with him.
        let [used_up, left] = [mine.used_up, gone[1].and(mine.left)].map(|bone| bone.map_or(0, |bone| bone as u8 + 1));
        said[8..12].copy_from_slice(&[
            over.to_bits(),
            (over_pace * step).to_bits(),
            man.hung.iter().enumerate().map(|(at, hung)| (away.checked_shr(hung.bone as u32).unwrap_or(0) as u32 & 1) << at).sum(),
            u32::from_le_bytes([men.parents.len() as u8, used_up, left, 0]),
        ]);
        self.say(row, said);
        self.playing.insert(number, Mine { seen: self.clock, ..mine });
    }

    /// The same for a vehicle whose tracks, tyres or aerials are ours. `number` is that of its row.
    pub fn drive(&mut self, number: u32, unit: &Unit, row: usize, moved: &Moved) {
        let (rows, exhaust) = self.drives.go_on(number, unit, moved, self.frames);
        let mut said = [0; WORDS];
        said.iter_mut().zip(rows.as_flattened()).for_each(|(to, k)| *to = k.to_bits());
        self.exhausts.extend(exhaust);
        self.say(row, said);
    }
    /// Vehicles that are not among these any more are forgotten.
    pub fn forget(&mut self, is_there: impl Fn(u32) -> bool) {
        self.drives.forget(is_there);
    }
    /// And what paint the things have that he wears: `Traits::paint`
    pub fn paint(&mut self, row: usize, said: [u32; 4]) {
        self.rows.get_mut(row).into_iter().for_each(|row| row[12..].copy_from_slice(&said));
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

/// `hang` of shader.rs for one of our men: where the bone is in the movement that he makes now, and in the one before as far as it is not over.
pub const MOVED: &str = "
struct Made { uvec4 now; uvec4 before; uvec4 how; };
Made made;
void look() {
  made = Made(playOf(0u), playOf(1u), playOf(2u));
}
// How far on the picture lies of one of the shapes that several choices share: `Traits::shift_table`
vec2 shiftOf(uint shape) {
  uvec4 his = playOf(3u);
  uint which = (his[shape >> 3] >> ((shape & 7u) * 4u)) & 15u, at = his.w + shape * 4u + (which >> 2);
  uint both = texelFetch(poses, ivec2(at & 2047u, at >> 11), 0)[which & 3u];
  return vec2(ivec2(both << 16, both) >> 16) / 4096.;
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
  // Behind the number of the bone stands which of `Man::hung` it is, from 1 on. What the game does not show now is not seen at the end of his barrel either.
  if (bone > 255u && ((made.how.z >> ((bone >> 8) - 1u)) & 1u) != 0u) return false;
  bone &= 255u;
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
";

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pose::rotate;

    /// As `text` reads it
    fn said(name: &str) -> Vec<u32> {
        let mut bytes = name.as_bytes().to_vec();
        bytes.resize(name.len().next_multiple_of(4), 0);
        [vec![name.len() as u32], bytes.chunks(4).map(|four| u32::from_le_bytes(four.try_into().unwrap())).collect()].concat()
    }
    const REST: [f32; 8] = [0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0];
    /// A movement: its names, seconds, whether it is a round, how far it carries him, and its tracks by their numbers
    type Made<'a> = (&'a [&'a str], f32, bool, f32, &'a [u32]);
    /// The words of bones (on which each hangs), tracks (bone, what, times, values) and movements
    fn words_of(bones: &[(u32, [f32; 8])], tracks: &[(u32, u32, &[f32], &[f32])], movements: &[Made], other: u32) -> Vec<u32> {
        let bits = |values: &[f32]| values.iter().map(|value| value.to_bits()).collect::<Vec<_>>();
        let names = movements.iter().map(|(names, ..)| names.len()).sum::<usize>();
        let mut words = vec![bones.len() as u32, tracks.len() as u32, movements.len() as u32, names as u32, other];
        bones.iter().for_each(|(parent, pose)| words.extend([vec![*parent], bits(pose)].concat()));
        tracks.iter().for_each(|(bone, what, times, values)| words.extend([vec![*bone, *what, times.len() as u32], bits(times), bits(values)].concat()));
        movements
            .iter()
            .for_each(|(_, seconds, round, way, own)| words.extend([&[seconds.to_bits(), *round as u32, way.to_bits(), own.len() as u32], *own].concat()));
        for (number, (names, ..)) in movements.iter().enumerate() {
            names.iter().for_each(|name| words.extend([said(name), vec![number as u32]].concat()));
        }
        words.extend([0; 8]);
        words
    }
    /// The words of a man with so many bones
    fn man_of(carries: &str, brings: &[(u32, &str)], bones: usize) -> Vec<u32> {
        let ways = brings.iter().flat_map(|(when, way)| [vec![*when], said(way)].concat()).collect();
        let rest = REST.repeat(bones).iter().map(|k| k.to_bits()).collect();
        [said(carries), vec![brings.len() as u32], ways, vec![0, 0], vec![bones as u32, 0, 0, 1f32.to_bits()], rest].concat()
    }

    /// A root and an arm that hangs on it, 2 above; in `all/stand` the arm turns from rest to a quarter about X in a second, and the root goes 3 along.
    fn men() -> Vec<u32> {
        let quarter = std::f32::consts::FRAC_1_SQRT_2;
        let turns = (1, TURN, &[0.0, 1.0][..], &[0.0, 0.0, 0.0, 1.0, quarter, 0.0, 0.0, quarter][..]);
        let goes = (0, PLACE, &[0.0, 1.0][..], &[0.0, 0.0, 0.0, 3.0, 0.0, 0.0][..]);
        words_of(&[(u32::MAX, REST), (0, [0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 2.0, 1.0])], &[turns, goes], &[(&["all/stand"], 1.0, false, 0.0, &[0, 1])], u32::MAX)
    }

    #[test]
    fn an_arm_goes_with_its_root_and_a_larger_man_goes_farther() {
        let men = Men::read(&men()).unwrap();
        let (poses, frames) = men.work_out(0, 1.0, 2.0, &[Pose::default(), Pose { place: [0.0, 0.0, 2.0], ..Pose::default() }]);
        assert_eq!((frames, poses.len()), (31, 62));
        let last = poses[61];
        assert!((0..3).all(|k| (last.place[k] - [6.0, 0.0, 4.0][k]).abs() < 1e-4), "{last:?}");
        assert!((0..3).all(|k| (rotate(last.turn, [0.0, 1.0, 0.0])[k] - [0.0, 0.0, 1.0][k]).abs() < 1e-4), "{last:?}");
    }

    /// A root with `other` and a spare one; in `load` the first is there from the second 2 to 5, and the second is gone from 2 on.
    fn loader() -> (Men, Man) {
        let (waits, loads) = ([0.0, 2.0, 4.9, 5.1], [0.0, 2.0, 6.0]);
        let tracks = [(1, SIZE, &waits[..], &[0.0, 1.0, 1.0, 0.0][..]), (2, SIZE, &loads[..], &[1.0, 0.0, 0.0][..])];
        let movements: [Made; 5] = [
            (&["tube/stand"], 1.0, true, 0.0, &[]),
            (&["tube/aim"], 1.0, true, 0.0, &[]),
            (&["tube/fire"], 0.5, false, 0.0, &[]),
            (&["tube/run"], 1.0, true, 20.0, &[]),
            (&["tube/load"], 6.0, true, 0.0, &[0, 1]),
        ];
        let men = Men::read(&words_of(&[(u32::MAX, REST), (0, REST), (0, REST)], &tracks, &movements, 1)).unwrap();
        let man = Man::read(&man_of("tube", &[], 3), &men).unwrap();
        (men, man)
    }
    /// Somebody who has shot once and then waits, until he has loaded for so many seconds. None if he does not want to load.
    fn loads_until(second: f32, number: u32) -> Option<(Men, Man, Plays, Unit)> {
        let (men, mut man) = loader();
        let mut plays = Plays::default();
        let mut unit = Unit { place: [70.0, 30.0, 5.0], sun: f32::from_bits(number), ..Unit::default() };
        for frame in 1..300 {
            unit.treads[0] = (frame > 1) as i16;
            plays.begin(0, frame, 0);
            plays.go_on(&men, &mut man, &unit, 0, 0.0, 0, 0, &mut Poses::default());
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
            plays.begin(0, frame, 0);
            unit.place[0] += 0.7;
            plays.go_on(&men, &mut man, &unit, 0, 0.7, 0, 0, &mut Poses::default());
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
        plays.begin(0, first + 90, 0);
        plays.go_on(&men, &mut man, &unit, 0, 0.0, 0, 0, &mut Poses::default());
        assert_eq!(away(&plays, 0), [0, 2, 0]);
    }

    #[test]
    fn while_the_game_is_held_nobody_changes_what_he_does_and_who_comes_into_sight_then_is_on_his_way() {
        let (men, mut man) = loader();
        let mut plays = Plays::default();
        let unit = Unit { reach: f32::from_bits(crate::men_play::state::MOVING), sun: f32::from_bits(4), ..Unit::default() };
        let mut at = |clock: u32, way: f32| {
            plays.begin(clock, 1, 0);
            plays.go_on(&men, &mut man, &unit, 0, way, 0, 0, &mut Poses::default());
            assert_eq!(name_of(&men, plays.playing[&4].playing.now.movement), "tube/run", "{clock}");
            plays.rows[0]
        };
        let first = at(1000, 0.0);
        assert_eq!([at(1000, 0.0), at(1000, 0.0)], [first; 2]);
        (1..20).for_each(|frame| _ = at(1000 + 33 * frame, 0.66));
        let held = at(1627, 0.0);
        assert_eq!([at(1627, 0.0), at(1627, 0.0)], [held; 2]);
    }

    fn name_of(men: &Men, movement: usize) -> &str {
        &men.names.iter().find(|(_, number)| *number == movement).unwrap().0
    }

    /// The poisoned stood up and choked once more when they had not been drawn for two seconds, where the original's lay. For the game each of them is a new thing with a model of its own, which only ever stands: he dies in the one movement that he has.
    #[test]
    fn who_dies_goes_on_with_it_while_nobody_looks_and_who_is_poisoned_in_sight_dies_from_the_beginning() {
        let movements: [Made; 4] = [
            (&["gas/stand"], 6.0, false, 0.0, &[]),
            (&["burning/stand"], 1.5, true, 30.0, &[]),
            (&["burning/die_back"], 9.8, false, 0.0, &[]),
            (&["stones/stand"], 5.0, true, 0.0, &[]),
        ];
        let men = Men::read(&words_of(&[(u32::MAX, REST)], &[], &movements, u32::MAX)).unwrap();
        // Seen for a second, and once more after `away` seconds; in the second before he came others were there, and more than are remembered come meanwhile. What he does in his first picture and in his last
        let seen = |way: &str, states: u32, away: u32| {
            let (mut man, mut other) = (Man::read(&man_of(way, &[], 1), &men).unwrap(), Man::read(&man_of("stones", &[], 1), &men).unwrap());
            let mut plays = Plays::default();
            let mut did = Vec::new();
            for picture in 0..=60 {
                let clock = 10_000 + 1000 * picture / 30 + if picture == 60 { 1000 * away } else { 0 };
                plays.begin(clock, 0, 0);
                let is_busy = picture > 40;
                for number in 100..if is_busy { 180 } else { 110 } {
                    plays.go_on(&men, &mut other, &Unit { sun: f32::from_bits(number), ..Unit::default() }, 0, 0.0, 0, 0, &mut Poses::default());
                }
                if picture >= 30 {
                    let unit = Unit { reach: f32::from_bits(states), sun: f32::from_bits(4), ..Unit::default() };
                    plays.go_on(&men, &mut man, &unit, 0, 0.0, 0, 0, &mut Poses::default());
                    let now = plays.playing[&4].playing.now;
                    did.push((name_of(&men, now.movement).to_string(), now.second));
                }
            }
            [did[0].clone(), did[did.len() - 1].clone()]
        };
        for away in [1, 3, 9] {
            let [first, last] = seen("gas", 0, away);
            assert_eq!(first, ("gas/stand".to_string(), 0.0), "in sight he dies from the beginning");
            // He chokes as slowly as he stands: each has a pace of his own there.
            let goes_on = (1.0 + away as f32) * 0.9..=(1.0 + away as f32) * 1.1 + 0.1;
            assert!(last.0 == "gas/stand" && (goes_on.contains(&last.1) || last.1 == 6.0 && away > 4), "after {away} s out of sight: {last:?}");
        }
        let [_, last] = seen("burning", 0, 3);
        assert_eq!(last.0, "burning/stand", "who runs about in flames runs on");
    }

    #[test]
    fn who_is_armed_or_wears_something_has_the_movements_that_it_brings_him_and_nobody_else_hears_of_it() {
        let names = ["stones/stand", "stones/strike", "rifle/stand", "rifle/aim", "hat/stand"].map(|name| [name]);
        let movements: Vec<Made> = names.iter().map(|names| (&names[..], 1.0, true, 0.0, &[][..])).collect();
        let men = Men::read(&words_of(&[(u32::MAX, REST)], &[], &movements, u32::MAX)).unwrap();
        // What he does in three seconds, in which his state is another one each time
        let plays = |brings: &[(u32, &str)], states: [u32; 3], worn: u64| {
            let (mut man, mut plays) = (Man::read(&man_of("stones", brings, 1), &men).unwrap(), Plays::default());
            let all = (0..90).map(|frame| {
                let unit = Unit { reach: f32::from_bits(states[frame as usize / 30]), sun: f32::from_bits(4), ..Unit::default() };
                plays.begin(0, frame + 1, 0);
                plays.go_on(&men, &mut man, &unit, 0, 0.0, worn, 0, &mut Poses::default());
                (name_of(&men, plays.playing[&4].playing.now.movement), plays.rows[0])
            });
            all.collect::<Vec<_>>()
        };
        fn seen<'a>(all: &[(&'a str, [u32; WORDS])]) -> Vec<&'a str> {
            all.iter().map(|(name, _)| *name).collect::<BTreeSet<_>>().into_iter().collect()
        }
        let fights = crate::men_play::state::ATTACKING | crate::men_play::state::FIRING;
        let armed = [(u32::MAX, "rifle")];
        let all = plays(&armed, [0, 0, ARMED], 0);
        assert_eq!([seen(&all[..60]), seen(&all[60..])], [["stones/stand"], ["rifle/stand"]]);
        assert_eq!(seen(&plays(&armed, [ARMED | fights; 3], 0)), ["rifle/aim"], "who comes into sight armed, or out of a saved game");
        assert_eq!([0, 1 << 2, 1 << 3].map(|worn| seen(&plays(&[(3, "hat")], [0; 3], worn))), [["stones/stand"], ["stones/stand"], ["hat/stand"]]);
        // What he folds down by night only, and what he wears beside it that leaves him as usual
        let nightly = [(5, "stones"), (BY_NIGHT + 3, "hat")];
        let all = plays(&nightly, [0, 0, NIGHT], 1 << 3);
        assert_eq!([seen(&all[..60]), seen(&all[60..])], [["stones/stand"], ["hat/stand"]]);
        assert_eq!([0, 1 << 2, 1 << 3 | 1 << 5].map(|worn| seen(&plays(&nightly, [NIGHT; 3], worn))), [["stones/stand"]; 3]);
        // Who has no such word, or one that names nothing
        for none in [&[][..], &[(u32::MAX, "nothing")]] {
            for states in [0, fights] {
                assert_eq!(plays(none, [states, states | ARMED, states], 0), plays(none, [states; 3], 0), "{none:?}");
            }
        }
    }

    /// The boy of the mob had a flame at the tip of his rifle while he ran: the flash of the pistol that he had before, which the game keeps alight, and far below the ground.
    #[test]
    fn what_the_game_does_not_show_is_not_seen_at_the_end_of_his_barrel_either() {
        let (men, _) = loader();
        let mut words = man_of("tube", &[], 3);
        // Two flashes: their numbers stand behind how many bones he has, which is the muzzle, and how many hang there.
        let at = words.len() - 3 * REST.len() - 4;
        words[at + 2] = 2;
        words.splice(at + 3..at + 3, [7, 8]);
        words.extend(REST.repeat(2).iter().map(|k| k.to_bits()));
        let mut man = Man::read(&words, &men).unwrap();
        (man.hung[0].bone, man.hung[1].bone) = (70, 5);
        let mut plays = Plays::default();
        let mut says = |away: u64| {
            plays.begin(0, 1, 0);
            plays.go_on(&men, &mut man, &Unit::default(), 0, 0.0, 0, away, &mut Poses::default());
            plays.rows[0][10]
        };
        assert_eq!([0, 1 << 5, 1 << 4, u64::MAX].map(&mut says), [0, 2, 0, 2]);
    }

    #[test]
    fn what_a_way_lacks_is_as_usual_but_nobody_throws_a_rifle() {
        let names = [
            "stones/stand",
            "stones/stand_2",
            "stones/look_about",
            "stones/ready",
            "stones/strike",
            "stones/cheer",
            "stones/run",
            "rifle/stand",
            "rifle/aim",
            "rifle/fire",
            "hat/run",
            "hat/cheer",
        ];
        let one = names.map(|name| [name]);
        let mut movements: Vec<Made> = one.iter().map(|names| (&names[..], 1.0, true, 0.0, &[][..])).collect();
        // The hat and the rifle have the same one.
        movements.push((&["rifle/die_back", "hat/die_back"], 1.0, false, 0.0, &[]));
        let men = Men::read(&words_of(&[(u32::MAX, REST)], &[], &movements, u32::MAX)).unwrap();
        let can = |brought: &[&str]| men.can("stones", brought).into_iter().map(|(_, number)| name_of(&men, number)).collect::<Vec<_>>();
        assert_eq!(can(&[]), ["stones/cheer", "stones/look_about", "stones/ready", "stones/run", "stones/stand", "stones/stand_2", "stones/strike"]);
        assert_eq!(can(&["rifle"]), ["rifle/aim", "stones/cheer", "rifle/die_back", "rifle/fire", "stones/run", "rifle/stand"]);
        assert_eq!(
            can(&["hat"]),
            ["hat/cheer", "rifle/die_back", "stones/look_about", "stones/ready", "hat/run", "stones/stand", "stones/stand_2", "stones/strike"]
        );
        assert_eq!(can(&["rifle", "hat"]), ["rifle/aim", "hat/cheer", "rifle/die_back", "rifle/fire", "hat/run", "rifle/stand"]);
        assert_eq!(men.known.len(), names.len() + 1);
    }

    #[test]
    fn who_has_not_taken_it_yet_when_an_order_comes_keeps_his_spare_one() {
        let (men, mut man, mut plays, unit) = (1..9).find_map(|number| loads_until(0.5, number)).unwrap();
        let unit = Unit { reach: f32::from_bits(crate::men_play::state::MOVING), ..unit };
        for frame in 1..30 {
            let next = plays.clock / STEP + 1;
            assert!(plays.left(Some(&men)).is_empty(), "{frame}");
            plays.begin(0, next, 0);
            plays.go_on(&men, &mut man, &unit, 0, 0.7, 0, 0, &mut Poses::default());
            assert_eq!(away(&plays, 0), [0; 3]);
        }
    }

    #[test]
    fn words_that_break_off_are_no_men() {
        let words = men();
        assert!((0..words.len()).all(|end| Men::read(&words[..end]).is_none()));
    }
}

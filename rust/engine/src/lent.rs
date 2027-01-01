//! Whom this engine draws by itself. The page has drawn him once, with all that its client says of him, and lends the rows that it has written for the crate that draws, one for each of his models. From then on only what goes on by itself is
//! another in each picture: where he stands, how he turns, how far his movement is. As soon as anything else becomes of him the page takes him back (src/rust/lent.ts), and nothing has changed for who looks.
//!
//! What moves here is the client's: no rule reads it, and no state has it. It lives on the page's thread, and has of the world only what `Stand` says, so a picture is made while the rules are at work on the next frame.

use crate::lean::{Chance, Drive, Joint, Stand, Sway};
use draw::format::{Control, HIDE_MESH, Plain, Unit, rows, words};
use math::matrix3d::Matrix3D;
use math::wwmath::WWMath;

/// 30 of them are a second: what the files say of a movement is for the frames of the page
const MSEC_PER_LOGICFRAME_REAL: f32 = 1000.0 / 30.0;

/// The movement that he is at: `ModeAnim` of src/engine/animobj.ts
#[repr(C)]
#[derive(Clone, Copy, Default, Debug)]
pub struct Motion {
    pub frame: f32,
    /// At this moment of the page's clock it was there.
    pub since: u32,
    /// How many frames it has: 0 for somebody who has none
    pub frames: f32,
    /// A second, by its file
    pub rate: f32,
    pub pace: f32,
    /// 1, or -1 backwards
    pub direction: f32,
    /// `RenderObjClass_AnimMode`
    pub mode: u32,
    /// So far he goes while it plays once, or 0: then it does not go by his speed.
    pub distance: f32,
}
impl Plain for Motion {}
mod mode {
    pub const MANUAL: u32 = 0;
    pub const LOOP: u32 = 1;
    pub const ONCE: u32 = 2;
    pub const LOOP_PINGPONG: u32 = 3;
    pub const LOOP_BACKWARDS: u32 = 4;
    pub const ONCE_BACKWARDS: u32 = 5;
}
impl Motion {
    /// W3DModelDraw::adjustAnimSpeedToMovementSpeed: his feet keep to the ground. `speed`: of a frame of the page
    fn keep_step(&mut self, speed: f32) {
        if self.distance > 0.0 && speed > 0.0 {
            let wanted = self.distance / speed * MSEC_PER_LOGICFRAME_REAL;
            let natural = self.frames * 1000.0 / self.rate;
            if natural > 0.0 && wanted > 0.0 {
                self.pace = natural / wanted
            }
        }
    }
    /// Animatable3DObjClass::Single_Anim_Progress
    fn go_on(&mut self, now: u32) {
        if self.frames == 0.0 || self.mode == mode::MANUAL {
            return;
        }
        let gone = now.wrapping_sub(self.since) as f32;
        let mut frame = self.frame + self.rate * self.pace * self.direction * gone * 0.001;
        let last = self.frames - 1.0;
        match self.mode {
            mode::ONCE if frame >= last => frame = last,
            mode::LOOP if frame >= last => {
                frame -= last;
                if frame >= last {
                    frame = 0.0
                }
            }
            mode::ONCE_BACKWARDS if frame < 0.0 => frame = 0.0,
            mode::LOOP_BACKWARDS if frame < 0.0 => {
                frame += last;
                if frame < 0.0 {
                    frame = last
                }
            }
            mode::LOOP_PINGPONG if self.direction >= 1.0 && frame >= last => {
                frame = last * 2.0 - frame;
                if frame >= last {
                    frame = last
                }
                self.direction = -self.direction
            }
            mode::LOOP_PINGPONG if self.direction < 1.0 && frame < 0.0 => {
                frame = if -frame >= last { 0.0 } else { -frame };
                self.direction = -self.direction
            }
            _ => {}
        }
        (self.frame, self.since) = (frame, now)
    }
}

/// A model of somebody whom this engine draws
struct Lease {
    number: u32,
    /// As it was told last
    stand: Stand,
    unit: Unit,
    /// As they were in the last picture: the bones that are moved, and behind them the meshes that are hidden behind the first 32
    controls: Vec<Control>,
    motion: Motion,
    /// One of our own men: he wants to know how long his movement lasts.
    isMan: bool,
    /// A house or a rock: its row has where it stands.
    stands: bool,
    /// He has other models too.
    isOneOfMany: bool,
    /// Of a vehicle, and the bones that it moves
    drive: Option<Drive>,
    joints: Vec<Joint>,
}

pub struct Lent {
    /// In the order of `Unit::id`
    leases: Vec<Lease>,
    /// All who may be lent, by their numbers
    stands: Vec<Stand>,
    chance: Chance,
    /// The moment of the last picture
    drawn: u32,
}
impl Default for Lent {
    fn default() -> Lent {
        Lent { leases: Vec::new(), stands: Vec::new(), chance: Chance(1), drawn: 0 }
    }
}

/// What stands before the row of somebody who is lent: his number, and these bits
const HEAD: usize = 2;
const IS_MAN: u32 = 1;
pub const STANDS: u32 = 2;
const DRIVES: u32 = 4;
const IS_ONE_OF_MANY: u32 = 8;
/// Words of his matrix
pub const MATRIX: usize = 12;

/// Build_Quaternion in numbers of 16 bits, as `writeTurn` of src/browser/cratelook.ts
fn turn(row: &[f32; MATRIX], scale: f64) -> [i16; 4] {
    let m = |at: usize| row[at] as f64;
    let k = 32767.0 / scale;
    let (a, e, i) = (m(0) * k, m(5) * k, m(10) * k);
    let squares = [32767.0 + a - e - i, 32767.0 - a + e - i, 32767.0 - a - e + i, 32767.0 + a + e + i];
    let most = squares.iter().copied().fold(f64::MIN, |a, b| if b > a { b } else { a });
    let all = if most == squares[3] {
        [(m(9) - m(6)) * k, (m(2) - m(8)) * k, (m(4) - m(1)) * k, squares[3]]
    } else if most == squares[0] {
        [squares[0], (m(1) + m(4)) * k, (m(2) + m(8)) * k, (m(9) - m(6)) * k]
    } else if most == squares[1] {
        [(m(1) + m(4)) * k, squares[1], (m(6) + m(9)) * k, (m(2) - m(8)) * k]
    } else {
        [(m(2) + m(8)) * k, (m(6) + m(9)) * k, squares[2], (m(4) - m(1)) * k]
    };
    let s = 0.5 * WWMath::Sqrt_double(32767.0 / most);
    all.map(|part| (part * s) as i16)
}
fn flat(m: &Matrix3D) -> [f32; MATRIX] {
    std::array::from_fn(|at| m[at / 4][at % 4])
}

impl Lent {
    /// From now on this engine draws this model of him: his number and what he is, its row as the page has written it, his movement, of a vehicle how it drives, how many joints
    /// it has and these, and the controls of the row.
    pub fn lend(&mut self, from: &[u32]) -> bool {
        let Some((&[number, kind], from)) = from.split_first_chunk::<HEAD>() else { return false };
        let Some((unit, from)) = rows::<Unit>(from, 1) else { return false };
        let Some((motion, from)) = rows::<Motion>(from, 1) else { return false };
        let (drive, joints, from) = if kind & DRIVES == 0 {
            (None, Vec::new(), from)
        } else {
            let Some((drive, from)) = rows::<Drive>(from, 1) else { return false };
            let Some((count, from)) = from.split_first() else { return false };
            let Some((joints, from)) = rows::<Joint>(from, *count as usize) else { return false };
            (Some(drive[0]), joints.to_vec(), from)
        };
        let Some((controls, _)) = rows::<Control>(from, from.len() / 2) else { return false };
        let (Some(stand), unit) = (self.stand_of(number).cloned(), unit[0]) else { return false };
        let at = self.leases.partition_point(|it| it.unit.id < unit.id);
        self.leases.insert(
            at,
            Lease {
                number,
                stand,
                unit,
                controls: controls.to_vec(),
                motion: motion[0],
                isMan: kind & IS_MAN != 0,
                stands: kind & STANDS != 0,
                isOneOfMany: kind & IS_ONE_OF_MANY != 0,
                drive,
                joints,
            },
        );
        true
    }
    /// Something is another about a model that goes on being drawn here: for each such one the number of its row, its movement, its row, and of how many joints the art is another, and these: their places and their arts. Where it stands
    /// and how far its treads have gone is not the page's to say.
    pub fn patch(&mut self, mut from: &[u32]) {
        while let Some((&[id], rest)) = from.split_first_chunk::<1>() {
            let Some((motion, rest)) = rows::<Motion>(rest, 1) else { return };
            let Some((unit, rest)) = rows::<Unit>(rest, 1) else { return };
            let Some((&[count], rest)) = rest.split_first_chunk::<1>() else { return };
            let Some((arts, rest)) = rows::<[f32; 2]>(rest, count as usize) else { return };
            from = rest;
            let Ok(at) = self.leases.binary_search_by_key(&id, |it| it.unit.id) else { continue };
            let it = &mut self.leases[at];
            let Unit { place, turn, scale, reach, treads, .. } = it.unit;
            (it.unit, it.motion) = (unit[0], motion[0]);
            if !it.stands {
                (it.unit.place, it.unit.turn, it.unit.scale) = (place, turn, scale);
                if it.drive.is_some() {
                    (it.unit.reach, it.unit.treads) = (reach, treads)
                }
            }
            for [place, art] in arts {
                if let Some(joint) = it.joints.get_mut(place.to_bits() as usize) {
                    joint.art = *art
                }
            }
        }
    }
    /// The page draws him again. Of a vehicle: how it leans and how far its wheels have turned by now, for each of its models in the order of their numbers, for the page to go on from there
    pub fn back(&mut self, number: u32, to: &mut Vec<u32>) {
        for drive in self.leases.iter().filter(|it| it.number == number).filter_map(|it| it.drive) {
            to.extend_from_slice(words(&[drive]))
        }
        self.leases.retain(|it| it.number != number)
    }
    fn stand_of(&self, number: u32) -> Option<&Stand> {
        self.stands.binary_search_by_key(&number, |it| it.number).ok().map(|at| &self.stands[at])
    }

    /// Behind a frame: how all of them stand now. Who has gone stays where he was until the page says that he is none of these any more: it may still have something to show of him.
    pub fn hear(&mut self, stands: Vec<Stand>) {
        self.stands = stands;
        for it in &mut self.leases {
            if let Ok(at) = self.stands.binary_search_by_key(&it.number, |it| it.number) {
                it.stand.clone_from(&self.stands[at])
            }
        }
    }
    /// For the page, behind what it has heard of all things: where each of those stands who go. How many, and of each his number, his matrix, and for how many frames he was in the air when he came down with the last one. Whoever was still taken for lent when
    /// the frame was told is among them, or nobody would say where he is.
    pub fn tell(&self, to: &mut Vec<u32>) {
        let count = to.len();
        to.push(0);
        let mut put = |number: u32, matrix: &Matrix3D, airborne: u32| {
            to[count] += 1;
            to.push(number);
            to.extend(flat(matrix).map(f32::to_bits));
            to.push(airborne)
        };
        for it in self.leases.iter().filter(|it| !it.stands) {
            put(it.number, &it.stand.matrix, it.drive.map_or(0, |it| it.sway.frames_airborne))
        }
        let mut here: Vec<u32> = self.leases.iter().map(|it| it.number).collect();
        here.sort_unstable();
        for it in self.stands.iter().filter(|it| it.isLent && here.binary_search(&it.number).is_err()) {
            put(it.number, &it.matrix, 0)
        }
    }

    /// For a picture at this moment of the page's clock: how many rows, and how many controls, the rows, and the controls. They go to the card as they are. As long as the clock stands still nothing goes on,
    /// and while the last seconds are played again (`isHealing`) all stand where they were: the world is one of some seconds ago, in which they are elsewhere, or not born yet.
    pub fn draw(&mut self, now: u32, isHealing: bool, to: &mut Vec<u32>) {
        let goesOn = !isHealing && std::mem::replace(&mut self.drawn, now) != now;
        if goesOn {
            let (chance, leases) = (&mut self.chance, &mut self.leases);
            // Who has several models leans with all of them alike: the first one says how.
            let mut leaning: Vec<(u32, Matrix3D, Sway)> = Vec::new();
            leases.iter_mut().for_each(|it| it.lean(chance, &mut leaning));
            self.leases.iter_mut().for_each(|it| it.go_on(now))
        }
        let count = to.len() + 1;
        to.extend([self.leases.len() as u32, 0]);
        for it in &mut self.leases {
            it.unit.controls = to[count] << 8 | it.controls.len() as u32;
            to[count] += it.controls.len() as u32;
            to.extend_from_slice(words(std::slice::from_ref(&it.unit)))
        }
        for it in &self.leases {
            to.extend_from_slice(words(&it.controls))
        }
    }
}

impl Lease {
    fn lean(&mut self, chance: &mut Chance, leaning: &mut Vec<(u32, Matrix3D, Sway)>) {
        if self.stands {
            return;
        }
        let (unit, stand, mut stands) = (&mut self.unit, &self.stand, self.stand.matrix);
        if let Some(drive) = &mut self.drive {
            if self.isOneOfMany
                && let Some((_, place, sway)) = leaning.iter().find(|(number, ..)| *number == self.number)
            {
                (stands, drive.sway) = (*place, *sway)
            } else {
                drive.sway.lean(stand, chance, &mut stands);
                if self.isOneOfMany {
                    leaning.push((self.number, stands, drive.sway))
                }
            }
            drive.go_on(stand, &mut stands);
            unit.treads = drive.tread_at.map(|at| (at as f64 * 65536.0 + 0.5) as i32 as i16)
        }
        let row = flat(&stands);
        unit.place = [row[3], row[7], row[11]];
        let length = WWMath::Sqrt_double([0, 4, 8].map(|at| row[at] as f64 * row[at] as f64).iter().sum());
        let scale = if length == 0.0 { 1.0 } else { length };
        (unit.turn, unit.scale) = (turn(&row, scale), scale as f32)
    }
    fn go_on(&mut self, now: u32) {
        let unit = &mut self.unit;
        if let Some(drive) = &self.drive {
            self.controls.retain(|control| control.kind == HIDE_MESH);
            let hidden = std::mem::take(&mut self.controls);
            drive.joints(&self.stand, &self.joints, &mut self.controls);
            self.controls.extend(hidden);
            if !self.stands {
                unit.reach = drive.shadow(&self.stand, &unit.place)
            }
        }
        let motion = &mut self.motion;
        if motion.distance > 0.0 {
            motion.keep_step(self.stand.speed())
        }
        motion.go_on(now);
        unit.frame = motion.frame;
        if self.isMan && motion.frames > 0.0 {
            // `did` of src/browser/cratelook.ts
            // Into a u16 a number that is too large goes as the largest.
            let lasts = 100.0 * motion.frames as f64 / (motion.rate as f64 * motion.pace as f64);
            unit.treads[1] = if motion.pace == 1.0 { 0 } else { (lasts + 0.5) as u16 as i16 }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn motion(mode: u32, direction: f32) -> Motion {
        Motion { frames: 11.0, rate: 30.0, pace: 1.0, mode, direction, ..Default::default() }
    }

    #[test]
    fn a_movement_goes_on_as_in_the_page() {
        let after = |mut it: Motion, times: &[u32], frame: f32| {
            times.iter().for_each(|now| it.go_on(*now));
            assert!((it.frame - frame).abs() < 1e-5, "{} and not {frame}", it.frame)
        };
        after(motion(mode::LOOP, 1.0), &[100, 200], 6.0);
        after(motion(mode::LOOP, 1.0), &[400], 2.0);
        after(motion(mode::LOOP, 1.0), &[10_000], 0.0);
        after(motion(mode::ONCE, 1.0), &[400, 500], 10.0);
        after(motion(mode::MANUAL, 1.0), &[400], 0.0);
        after(motion(mode::ONCE_BACKWARDS, -1.0), &[400], 0.0);
        after(Motion { frame: 1.0, ..motion(mode::LOOP_BACKWARDS, -1.0) }, &[100], 8.0);
        // There and back
        after(motion(mode::LOOP_PINGPONG, 1.0), &[400, 500], 5.0)
    }

    #[test]
    fn feet_keep_to_the_ground() {
        let mut it = Motion { distance: 22.0, ..motion(mode::LOOP, 1.0) };
        it.keep_step(0.0);
        assert_eq!(it.pace, 1.0);
        // 22 in 11 frames are 2 in each.
        it.keep_step(2.0);
        assert!((it.pace - 1.0).abs() < 1e-6);
        it.keep_step(4.0);
        assert!((it.pace - 2.0).abs() < 1e-6)
    }

    #[test]
    fn a_turn_is_four_numbers() {
        let none = [1.0, 0.0, 0.0, 5.0, 0.0, 1.0, 0.0, 6.0, 0.0, 0.0, 1.0, 7.0];
        assert_eq!(turn(&none, 1.0), [0, 0, 0, 32767]);
        let half = [-1.0, 0.0, 0.0, 5.0, 0.0, -1.0, 0.0, 6.0, 0.0, 0.0, 1.0, 7.0];
        assert_eq!(turn(&half, 1.0), [0, 0, 32767, 0]);
        let larger = none.map(|it| it * 3.0);
        assert_eq!(turn(&larger, 3.0), [0, 0, 0, 32767])
    }
}

//! Bones. Each one is a turn and a place: nothing in the game's files stretches a bone, and a whole object is made larger by one number.

use crate::format::{Control, HIDE, MOVE, Plain};

pub type Vector = [f32; 3];
pub type Quaternion = [f32; 4];

/// As it lies in the pose texture: two texels.
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pose {
    pub turn: Quaternion,
    pub place: Vector,
    /// 0 if nothing that hangs on the bone is seen.
    pub seen: f32,
}
impl Plain for Pose {}

impl Default for Pose {
    fn default() -> Pose {
        Pose { turn: [0.0, 0.0, 0.0, 1.0], place: [0.0; 3], seen: 1.0 }
    }
}

pub fn times([ax, ay, az, aw]: Quaternion, [bx, by, bz, bw]: Quaternion) -> Quaternion {
    [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]
}

pub fn cross(a: Vector, b: Vector) -> Vector {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

pub fn dot(a: Vector, b: Vector) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

pub fn add(a: Vector, b: Vector) -> Vector {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

pub fn rotate([x, y, z, w]: Quaternion, v: Vector) -> Vector {
    let axis = [x, y, z];
    let t = cross(axis, v).map(|k| 2.0 * k);
    let u = cross(axis, t);
    [v[0] + w * t[0] + u[0], v[1] + w * t[1] + u[1], v[2] + w * t[2] + u[2]]
}

impl Pose {
    /// What hangs on this one, seen from outside.
    pub fn of(&self, inner: &Pose) -> Pose {
        Pose { turn: times(self.turn, inner.turn), place: add(self.place, rotate(self.turn, inner.place)), seen: inner.seen }
    }

    /// What lies here seen from there
    pub fn back(&self) -> Pose {
        let [x, y, z, w] = self.turn;
        let turn = [-x, -y, -z, w];
        Pose { turn, place: rotate(turn, self.place).map(|k| -k), seen: 1.0 }
    }

    /// `HTreeClass::Control_Bone`
    fn control(&mut self, control: &Control) {
        let axis = (control.kind % 3) as usize;
        self.seen = if control.kind >= HIDE { 0.0 } else { 1.0 };
        if control.kind >= HIDE {
            // It stays where it is, for whoever hangs on it.
        } else if control.kind >= MOVE {
            let mut way = [0.0; 3];
            way[axis] = control.amount;
            self.place = add(self.place, rotate(self.turn, way));
        } else {
            let (sine, cosine) = sine_cosine(control.amount * 0.5);
            let mut turn = [0.0, 0.0, 0.0, cosine];
            turn[axis] = sine;
            self.turn = times(self.turn, turn);
        }
    }
}

/// Exact to a ten-thousandth of a degree, which is all that a picture needs.
fn sine_cosine(angle: f32) -> (f32, f32) {
    const QUARTER: f32 = std::f32::consts::FRAC_PI_2;
    let quarters = (angle / QUARTER).round_ties_even();
    let x = angle - quarters * QUARTER;
    let s = x * x;
    let sine = x * (1.0 - s * (0.166_666_55 - s * (0.008_332_16 - s * 0.000_195_152_96)));
    let cosine = 1.0 - s * (0.5 - s * (0.041_666_646 - s * (0.001_388_731_6 - s * 0.000_024_433_157)));
    match quarters as i32 & 3 {
        0 => (sine, cosine),
        1 => (cosine, -sine),
        2 => (-sine, -cosine),
        _ => (-cosine, sine),
    }
}

pub const NO_BONE: u16 = u16::MAX;

/// Which bone each one hangs on. That one always stands before it.
pub struct Skeleton {
    pub parents: Vec<u16>,
}

impl Skeleton {
    /// All bones as the controls leave them. `from` is a pose of the model, whose bones are where they are in the model and not on their parents. `moved` is only room for this function.
    pub fn control(&self, from: &[Pose], controls: &[Control], to: &mut Vec<Pose>, moved: &mut Vec<bool>) {
        to.clear();
        to.extend_from_slice(from);
        moved.clear();
        moved.resize(from.len(), false);
        let mut next = controls.iter().peekable();
        for bone in 0..from.len() {
            let parent = self.parents[bone] as usize;
            if parent < bone && moved[parent] {
                to[bone] = to[parent].of(&from[parent].back().of(&from[bone]));
                moved[bone] = true;
            }
            while let Some(control) = next.next_if(|control| control.bone as usize <= bone) {
                to[bone].control(control);
                moved[bone] = true;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::format::TURN;

    fn near(a: Vector, b: Vector) -> bool {
        (0..3).all(|k| (a[k] - b[k]).abs() < 1e-4)
    }

    #[test]
    fn a_barrel_goes_with_its_turret() {
        let parents = vec![NO_BONE, 0, 1, 2];
        let at = |x: f32, z: f32| Pose { place: [x, 0.0, z], ..Pose::default() };
        let rest = [at(0.0, 0.0), at(0.0, 10.0), at(5.0, 10.0), at(20.0, 10.0)];
        let quarter = std::f32::consts::FRAC_PI_2;
        let controls = [
            Control { bone: 1, kind: TURN + 2, amount: quarter },
            Control { bone: 2, kind: TURN + 1, amount: -quarter },
            Control { bone: 2, kind: MOVE, amount: -2.0 },
        ];
        let (mut to, mut moved) = (Vec::new(), Vec::new());
        Skeleton { parents }.control(&rest, &controls, &mut to, &mut moved);
        assert!(near(to[1].place, [0.0, 0.0, 10.0]));
        assert!(near(to[2].place, [0.0, 5.0, 8.0]), "{:?}", to[2]);
        // The barrel points up, and has gone back by 2.
        assert!(near(to[3].place, [0.0, 5.0, 23.0]), "{:?}", to[3]);
    }

    #[test]
    fn sines() {
        for i in -2000..2000 {
            let angle = i as f32 * 0.01;
            let (sine, cosine) = sine_cosine(angle);
            assert!(
                (sine as f64 - libm(angle as f64)).abs() < 2e-6 && (cosine as f64 - libm(angle as f64 + std::f64::consts::FRAC_PI_2)).abs() < 2e-6,
                "{angle}"
            );
        }
    }
    #[allow(clippy::disallowed_methods)] // The library's is only what ours is held against.
    fn libm(angle: f64) -> f64 {
        angle.sin()
    }
}

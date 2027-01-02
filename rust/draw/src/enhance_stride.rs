//! Who goes in step with others (`Doing::together`, men_play.rs) sets his feet down when they do, whatever his pace: what differs from man to man is how long his steps are. So a round of steps is worked out once more with longer and shorter
//! ones. Each leg is laid anew between the hip and the foot, and all above it stays as it is.

use crate::pose::{Pose, Quaternion, Vector, add, cross, dot, times};

/// Bones from the hip down: thigh, shin, foot, and the toes, over which he rolls
pub type Leg = [usize; 4];

/// So many kinds of a round are there for the length of a step as it is in the file, evenly apart. Between two of them the card mixes.
pub const KINDS: f32 = 4.0;
/// Nobody makes steps that are longer than this, beside those of the file.
pub const LONGEST: f32 = 1.5;
/// A leg is never quite straight.
const STRAIGHT: f32 = 0.998;

fn scaled(v: Vector, by: f32) -> Vector {
    v.map(|k| k * by)
}
fn from(a: Vector, b: Vector) -> Vector {
    add(b, scaled(a, -1.0))
}
fn length(v: Vector) -> f32 {
    dot(v, v).sqrt()
}
/// What is left of `v` beside this direction
fn aside(v: Vector, along: Vector) -> Vector {
    from(scaled(along, dot(v, along)), v)
}
/// The shortest turn that lays one on the other
fn onto(a: Vector, b: Vector) -> Quaternion {
    let [x, y, z] = cross(a, b);
    let turn = [x, y, z, dot(a, b) + length(a) * length(b)];
    let size = turn.iter().map(|k| k * k).sum::<f32>().sqrt().max(1e-6);
    turn.map(|k| k / size)
}

/// All bones of one picture, in the model, with steps so many times as long. `own`: each on its parent.
pub fn lengthen(bones: &mut [Pose], own: &[Pose], parents: &[Option<usize>], legs: &[Leg], stride: f32) {
    let mut moved = vec![false; bones.len()];
    for &[thigh, shin, foot, toes] in legs {
        let (hip, knee, ankle) = (bones[thigh].place, bones[shin].place, bones[foot].place);
        let (upper, lower) = (from(hip, knee), from(knee, ankle));
        // What stands on the ground goes back below him as fast as he goes ahead, and that are his toes until they leave it.
        let way = [(stride - 1.0) * (bones[toes].place[0] - hip[0]), 0.0, 0.0];
        let to = add(from(hip, ankle), way);
        let (most, least) = (STRAIGHT * (length(upper) + length(lower)), 1.1 * (length(upper) - length(lower)).abs() + 0.1);
        // Where he does not reach he comes down later and leaves it earlier.
        let far = length(to).min(most).max(least);
        let along = scaled(to, 1.0 / length(to).max(1e-6));
        // The knee stays on the side on which it was: ahead, where the leg was straight.
        let bend = aside(add(aside(upper, scaled(add(upper, lower), 1.0 / length(add(upper, lower)).max(1e-6))), [0.05, 0.0, 0.0]), along);
        let down = (dot(upper, upper) - dot(lower, lower) + far * far) / (2.0 * far);
        let out = (dot(upper, upper) - down * down).max(0.0).sqrt();
        let (new_upper, new_foot) = (add(scaled(along, down), scaled(bend, out / length(bend).max(1e-6))), scaled(along, far));
        bones[thigh].turn = times(onto(upper, new_upper), bones[thigh].turn);
        bones[shin].turn = times(onto(lower, from(new_upper, new_foot)), bones[shin].turn);
        bones[shin].place = add(hip, new_upper);
        bones[foot].place = add(hip, new_foot);
        for bone in [thigh, shin, foot] {
            moved[bone] = true;
        }
    }
    for (bone, parent) in parents.iter().enumerate() {
        if let Some(parent) = parent.filter(|&parent| moved[parent] && !moved[bone]) {
            bones[bone] = bones[parent].of(&own[bone]);
            moved[bone] = true;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A hip 7 above the ground, and a bent leg with a foot of 1
    fn stands(at: f32) -> (Vec<Pose>, Vec<Pose>, Vec<Option<usize>>) {
        let pose = |place: Vector| Pose { place, ..Pose::default() };
        let all = vec![pose([0.0, 0.0, 7.0]), pose([1.0 + at / 2.0, 0.0, 3.8]), pose([at, 0.0, 0.6]), pose([at + 1.0, 0.0, 0.3])];
        let own = (0..4).map(|bone| if bone == 0 { all[0] } else { pose(from(all[bone - 1].place, all[bone].place)) }).collect();
        (all, own, vec![None, Some(0), Some(1), Some(2)])
    }

    #[test]
    fn what_stands_on_the_ground_goes_by_the_length_of_the_step_and_the_leg_stays_as_long_as_it_is() {
        for stride in [0.0, 0.5, 1.0, 1.25] {
            for at in [-1.5, -1.0, 0.0, 0.5] {
                let (mut bones, own, parents) = stands(at);
                let before = bones.clone();
                lengthen(&mut bones, &own, &parents, &[[0, 1, 2, 3]], stride);
                assert!(
                    (bones[3].place[0] - stride * (at + 1.0)).abs() < 1e-3 && (bones[3].place[2] - 0.3).abs() < 1e-3,
                    "{stride} at {at}: {:?}",
                    bones[3].place
                );
                for (a, b) in [(0, 1), (1, 2)] {
                    let long = |bones: &[Pose]| length(from(bones[a].place, bones[b].place));
                    assert!((long(&bones) - long(&before)).abs() < 1e-3, "{stride} at {at}");
                    // Each turns with what hangs on it.
                    let hangs = bones[a].of(&own[b]).place;
                    assert!(length(from(hangs, bones[b].place)) < 1e-3, "{stride} at {at}: {hangs:?} and not {:?}", bones[b].place);
                }
                assert!(bones[1].place[0] > (bones[0].place[0] + bones[2].place[0]) / 2.0, "the knee bends ahead");
            }
        }
    }

    #[test]
    fn where_he_does_not_reach_his_foot_leaves_the_ground() {
        let (mut bones, own, parents) = stands(-2.5);
        lengthen(&mut bones, &own, &parents, &[[0, 1, 2, 3]], 2.0);
        assert!(bones[3].place[2] > 0.5 && bones[3].place[0] < -2.5, "{:?}", bones[3].place);
    }
}

/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

//! Where the bones of a model are, at rest and in the frames of an animation. Translated to Rust and changed: htree.cpp, hrawanim.cpp, hcanim.cpp and motchan.cpp, as far as they compute.

use crate::Bone;
use formats::hanim::*;
use formats::w3d_file::*;
use math::matrix3d::Matrix3D;
use math::quat::{Build_Matrix3D, Fast_Slerp, Quaternion};
use math::vector3::Vector3;

/// HTreeClass::Anim_Update: `moved` gives for each bone its way, its turn and whether it is seen.
fn update(tree: &W3dHTree, mut moved: impl FnMut(usize) -> Option<(Vector3, Option<Quaternion>, bool)>) -> Vec<Bone> {
    let mut bones: Vec<Bone> = Vec::with_capacity(tree.Pivot.len());
    for (at, pivot) in tree.Pivot.iter().enumerate() {
        // The root stays where the model is, whatever the file says.
        if at == 0 {
            bones.push((Matrix3D::Identity, true));
            continue;
        }
        let parent = bones[pivot.Parent.unwrap_or(0) as usize].0;
        let mut bone = (parent * pivot.BaseTransform(), true);
        if let Some((way, turn, is_seen)) = moved(at) {
            bone.0.Translate_Vector3(&way);
            if let Some(turn) = turn {
                bone.0.postMul(&Build_Matrix3D(&turn));
            }
            bone.1 = is_seen;
        }
        bones.push(bone);
    }
    bones
}

pub fn at_rest(tree: &W3dHTree) -> Vec<Bone> {
    update(tree, |_| None)
}

/// Anim_Update_Without_Interpolation
pub fn in_raw(tree: &W3dHTree, animation: &W3dRawAnim, frame: i32) -> Vec<Bone> {
    let values = |channel: &Option<MotionChannel>| -> Option<Vec<f32>> {
        let channel = channel.as_ref()?;
        let length = channel.VectorLen as usize;
        let first = usize::try_from(frame - channel.FirstFrame).ok().filter(|_| frame <= channel.LastFrame)? * length;
        Some(channel.Data[first..first + length].to_vec())
    };
    update(tree, |at| {
        let node = animation.NodeMotion.get(at)?;
        let way = |channel| values(channel).map_or(0.0, |values| values[0]);
        let turn = node.Q.as_ref().map(|_| values(&node.Q).map_or(Quaternion::new(0.0, 0.0, 0.0, 1.0), |q| Quaternion::new(q[0], q[1], q[2], q[3])));
        Some((Vector3::new(way(&node.X), way(&node.Y), way(&node.Z)), turn, node.Vis.as_ref().is_none_or(|bits| bits.Get_Bit(frame) == 1)))
    })
}

const TIME: u32 = !W3D_TIMECODED_BINARY_MOVEMENT_FLAG;

/// The packets before and behind this time, and how far it is between them. The second is None where the value jumps, or behind the last one.
fn packets(channel: &TimeCodedMotionChannel, frame: i32) -> (&[u32], Option<(&[u32], f32)>) {
    let size = channel.VectorLen as usize + 1;
    let mut packets = channel.Data.chunks_exact(size).take(channel.NumTimeCodes as usize);
    let mut before = packets.next().unwrap_or(&[0; 5]);
    for next in packets {
        if (frame as u32) < next[0] & TIME {
            let [from, to] = [before[0], next[0]].map(|time| (time & TIME) as f32);
            let jumps = next[0] & W3D_TIMECODED_BINARY_MOVEMENT_FLAG != 0;
            return (before, (!jumps).then(|| (next, (frame as f32 - from) / (to - from))));
        }
        before = next;
    }
    (before, None)
}

pub fn in_compressed(tree: &W3dHTree, animation: &W3dCompressedAnim, frame: i32) -> Vec<Bone> {
    let number = |packet: &[u32], k: usize| f32::from_bits(packet[1 + k]);
    // The game's files have no packed animation of the other kind.
    let coded = |channel: &'_ Option<CompressedChannel>| match channel {
        Some(CompressedChannel::TimeCoded(channel)) => Some(channel.clone()),
        _ => None,
    };
    update(tree, |at| {
        let node = animation.NodeMotion.get(at)?;
        let way = |channel| {
            coded(channel).map_or(0.0, |channel| match packets(&channel, frame) {
                (before, Some((next, ratio))) => number(before, 0) + (number(next, 0) - number(before, 0)) * ratio,
                (before, None) => number(before, 0),
            })
        };
        let turn = coded(&node.Q).map(|channel| {
            let quaternion = |packet: &[u32]| Quaternion::new(number(packet, 0), number(packet, 1), number(packet, 2), number(packet, 3));
            match packets(&channel, frame) {
                (before, Some((next, ratio))) => Fast_Slerp(&quaternion(before), &quaternion(next), ratio),
                (before, None) => quaternion(before),
            }
        });
        let is_seen = node.Vis.as_ref().is_none_or(|bits| {
            let last = bits.Bits.iter().rposition(|&bit| bit & TIME <= frame as u32).unwrap_or(0);
            bits.Bits[last] >> 31 == 1
        });
        Some((Vector3::new(way(&node.X), way(&node.Y), way(&node.Z)), turn, is_seen))
    })
}

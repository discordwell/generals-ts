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

//! Where an animation has a bone. Translated to Rust and changed: hanim.h, hrawanim.cpp, hcanim.cpp and motchan.cpp, as far as they are asked.
//!
//! An animation does not change when it is asked, with one exception: see [`PoseCache`]. No file of the game has a morph animation, so these are only read.

use crate::chunkio::Chunk;
use crate::hanim::*;
use crate::w3d_file::*;
use math::matrix3d::Matrix3D;
use math::quat::{Build_Matrix3D, Fast_Slerp, Quaternion};
use math::vector3::Vector3;
use math::wwmath::{DEG_TO_RAD, WWMath};
use std::sync::LazyLock;
use text::AsciiString;

const IDENTITY: Quaternion = Quaternion::new(0.0, 0.0, 0.0, 1.0);

/// What an animation of the kind with steps was asked for last, for each of its channels. A fault of the original makes it a part of the answer: who asks for a frame three or more behind the last one gets one step
/// twice. So a pose depends on the frames that were asked for before, by any object that plays this animation. Who does not have to be the same as the original takes a new one each time, and has the right pose.
#[derive(Clone, Default, Debug)]
pub struct PoseCache {
    /// X, Y, Z and Q of each bone.
    channels: Vec<[AdaptiveCache; 4]>,
}
#[derive(Clone, Debug)]
struct AdaptiveCache {
    CacheFrame: u32,
    /// The values of CacheFrame, then those of the frame after it.
    CacheData: [[f32; 4]; 2],
}
impl Default for AdaptiveCache {
    fn default() -> Self {
        AdaptiveCache { CacheFrame: 0x7fffffff, CacheData: [[0.0; 4]; 2] }
    }
}
impl PoseCache {
    fn of(&mut self, pividx: usize) -> &mut [AdaptiveCache; 4] {
        if self.channels.len() <= pividx {
            self.channels.resize(pividx + 1, Default::default())
        }
        &mut self.channels[pividx]
    }
}

/// `x >>> 0` of a float: cut off, and the lower 32 bits.
fn toUnsigned(frame: f32) -> u32 {
    frame as i64 as u32
}

impl MotionChannel {
    /// None outside of its frames.
    fn values(&self, frame: i32) -> Option<&[f32]> {
        let length = self.VectorLen as usize;
        let at = usize::try_from(frame - self.FirstFrame).ok().filter(|_| frame <= self.LastFrame)? * length;
        self.Data.get(at..at + length)
    }
}
impl NodeMotion {
    /// The translation in one frame. A bone that does not move stays where it is.
    fn Get_Vector(&self, frame: i32) -> Vector3 {
        let one = |channel: &Option<MotionChannel>| channel.as_ref().and_then(|channel| channel.values(frame)).map_or(0.0, |values| values[0]);
        Vector3::new(one(&self.X), one(&self.Y), one(&self.Z))
    }
    fn Get_Quat(&self, frame: i32) -> Quaternion {
        match self.Q.as_ref().and_then(|channel| channel.values(frame)) {
            Some(&[x, y, z, w]) => Quaternion::new(x, y, z, w),
            _ => IDENTITY,
        }
    }
}

const TIME: u32 = !W3D_TIMECODED_BINARY_MOVEMENT_FLAG;

/// Of times that only grow the last one that is not later.
fn lastBefore(count: usize, time: impl Fn(usize) -> u32, frame: u32) -> usize {
    let (mut low, mut high) = (0, count);
    while low < high {
        let middle = (low + high) / 2;
        if time(middle) <= frame { low = middle + 1 } else { high = middle }
    }
    low.saturating_sub(1)
}

impl TimeCodedMotionChannel {
    /// The packet before the frame, and the one behind it with how far one is on the way there. Without a second one the value stands still.
    fn packets(&self, frame: f32) -> (usize, Option<(usize, f32)>) {
        let (size, count) = (self.VectorLen as usize + 1, self.NumTimeCodes as usize);
        let time = |i: usize| self.word(i * size) & TIME;
        let at = lastBefore(count, time, toUnsigned(frame));
        if at + 1 >= count || self.word((at + 1) * size) & W3D_TIMECODED_BINARY_MOVEMENT_FLAG != 0 {
            return (at * size, None);
        }
        let (time1, time2) = (time(at) as f32, time(at + 1) as f32);
        (at * size, Some(((at + 1) * size, (frame - time1) / (time2 - time1))))
    }
    /// A damaged file says that there are more, or wants four numbers of packets with one. The C++ then takes what lies behind them.
    fn word(&self, at: usize) -> u32 {
        self.Data.get(at).copied().unwrap_or(0)
    }
    fn Get_Vector(&self, frame: f32) -> f32 {
        let value = |packet: usize| f32::from_bits(self.word(packet + 1));
        match self.packets(frame) {
            (first, None) => value(first),
            (first, Some((second, ratio))) => WWMath::Lerp(value(first), value(second), ratio),
        }
    }
    fn Get_QuatVector(&self, frame: f32) -> Quaternion {
        let value = |packet: usize| {
            let [x, y, z, w] = [1, 2, 3, 4].map(|i| f32::from_bits(self.word(packet + i)));
            Quaternion::new(x, y, z, w)
        };
        match self.packets(frame) {
            (first, None) => value(first),
            (first, Some((second, ratio))) => Fast_Slerp(&value(first), &value(second), ratio),
        }
    }
}

impl TimeCodedBitChannel {
    pub fn Get_Bit(&self, frame: i32) -> u8 {
        let at = if frame < 0 { 0 } else { lastBefore(self.Bits.len(), |i| self.Bits[i] & TIME, frame as u32) };
        (self.Bits[at] >> 31) as u8
    }
}

/// How large a step is, by the first byte of a packet: sixteen powers of ten, then steps along a sine.
static filtertable: LazyLock<[f32; 256]> = LazyLock::new(|| {
    const POWERS: [f32; 16] = [1e-8, 1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1.0, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7];
    std::array::from_fn(|i| match i.checked_sub(POWERS.len()) {
        None => POWERS[i],
        // DEG_TO_RAD is a macro without brackets around its x, so the product with 90 is a double.
        Some(i) => 1.0 - WWMath::Sinf(DEG_TO_RAD(90.0 * (i as f32 / 240.0) as f64) as f32),
    })
});

impl AdaptiveDeltaMotionChannel {
    const PACKET_SIZE: usize = 9;

    /// Adds the steps behind frame src_idx up to frame_idx. A fault of the C++: `done` stays true after the first number, so all others stop where the packet ends that they began with, and keep that value.
    fn steps(&self, vi: usize, src_idx: u32, mut last_value: f32, frame_idx: u32) -> f32 {
        let length = self.VectorLen as usize;
        let packets = length * 4 + Self::PACKET_SIZE * vi;
        let mut step = src_idx;
        while step < frame_idx {
            let Some(packet) = self.Data.get(packets + Self::PACKET_SIZE * length * (step as usize >> 4)..).and_then(|rest| rest.get(..Self::PACKET_SIZE))
            else {
                break;
            };
            let filter = filtertable[packet[0] as usize] * self.Scale;
            loop {
                let fi = step as usize & 0xf;
                let factor = packet[1 + (fi >> 1)] >> if fi & 1 != 0 { 4 } else { 0 };
                // Four bits with a sign.
                let factor = ((factor << 4) as i8 >> 4) as f32;
                last_value += factor * filter;
                step += 1;
                if step >= frame_idx || step & 0xf == 0 {
                    break;
                }
            }
            if vi > 0 {
                break;
            }
        }
        last_value
    }
    /// All numbers of a frame, on from those of an earlier one.
    fn from(&self, src_idx: u32, src: [f32; 4], frame_idx: u32) -> [f32; 4] {
        std::array::from_fn(|vi| if vi < self.VectorLen as usize { self.steps(vi, src_idx, src[vi], frame_idx) } else { 0.0 })
    }
    fn first(&self) -> [f32; 4] {
        std::array::from_fn(|vi| {
            self.Data.get(vi * 4..vi * 4 + 4).filter(|_| vi < self.VectorLen as usize).map_or(0.0, |bytes| f32::from_le_bytes(bytes.try_into().unwrap()))
        })
    }

    fn getframe(&self, frame_idx: u32, cache: &mut AdaptiveCache) -> [f32; 4] {
        let last = self.NumFrames.wrapping_sub(1);
        let frame_idx = if frame_idx >= self.NumFrames { last } else { frame_idx };
        let AdaptiveCache { CacheFrame, CacheData } = cache;
        if *CacheFrame == frame_idx {
            return CacheData[0];
        }
        if *CacheFrame + 1 == frame_idx {
            return CacheData[1];
        }
        if *CacheFrame + 2 == frame_idx {
            // Sliding window
            CacheData[0] = CacheData[1];
            *CacheFrame += 1;
            CacheData[1] = self.from(*CacheFrame, CacheData[0], frame_idx);
            return CacheData[1];
        }
        CacheData[0] = if frame_idx < *CacheFrame {
            self.from(0, self.first(), frame_idx)
        } else {
            // Else just use last known frame to decompress forwards. A fault of the C++: these are the values of CacheFrame + 1, but it goes on from CacheFrame, so one step is added twice.
            self.from(*CacheFrame, CacheData[1], frame_idx)
        };
        *CacheFrame = frame_idx;
        if frame_idx != last {
            CacheData[1] = self.from(frame_idx, CacheData[0], frame_idx + 1)
        }
        CacheData[0]
    }

    fn Get_Vector(&self, frame: f32, cache: &mut AdaptiveCache) -> f32 {
        let frame1 = toUnsigned(frame);
        let ratio = frame - frame1 as f32;
        let value1 = self.getframe(frame1, cache)[0];
        let value2 = self.getframe(frame1.wrapping_add(1), cache)[0];
        WWMath::Lerp(value1, value2, ratio)
    }
    fn Get_QuatVector(&self, frame: f32, cache: &mut AdaptiveCache) -> Quaternion {
        let frame1 = toUnsigned(frame);
        let ratio = frame - frame1 as f32;
        let quat = |[x, y, z, w]: [f32; 4]| Quaternion::new(x, y, z, w);
        let q1 = quat(self.getframe(frame1, cache));
        let q2 = quat(self.getframe(frame1.wrapping_add(1), cache));
        Fast_Slerp(&q1, &q2, ratio)
    }
}
impl CompressedChannel {
    fn Get_Vector(&self, frame: f32, cache: &mut AdaptiveCache) -> f32 {
        match self {
            CompressedChannel::TimeCoded(channel) => channel.Get_Vector(frame),
            CompressedChannel::AdaptiveDelta(channel) => channel.Get_Vector(frame, cache),
        }
    }
    fn Get_QuatVector(&self, frame: f32, cache: &mut AdaptiveCache) -> Quaternion {
        match self {
            CompressedChannel::TimeCoded(channel) => channel.Get_QuatVector(frame),
            CompressedChannel::AdaptiveDelta(channel) => channel.Get_QuatVector(frame, cache),
        }
    }
}

/// HAnimClass: an animation of the bones of one hierarchy.
#[derive(Clone, Debug)]
pub enum W3dAnim {
    Raw(W3dRawAnim),
    Compressed(W3dCompressedAnim),
    Morph(W3dMorphAnim),
}
use W3dAnim::*;

impl W3dAnim {
    /// None for a chunk that is no animation, or a broken one.
    pub fn Load_W3D(chunk: &Chunk, numPivots: NumPivots) -> Option<W3dAnim> {
        match chunk.id {
            W3D_CHUNK_ANIMATION => W3dRawAnim::Load_W3D(chunk, numPivots).map(Raw),
            W3D_CHUNK_COMPRESSED_ANIMATION => W3dCompressedAnim::Load_W3D(chunk, numPivots).map(Compressed),
            W3D_CHUNK_MORPH_ANIMATION => W3dMorphAnim::Load_W3D(chunk, numPivots).map(Morph),
            _ => None,
        }
    }

    pub fn Get_Name(&self) -> &AsciiString {
        match self {
            Raw(it) => &it.Name,
            Compressed(it) => &it.Name,
            Morph(it) => &it.Name,
        }
    }
    /// That of its hierarchy.
    pub fn Get_HName(&self) -> &AsciiString {
        match self {
            Raw(it) => &it.HierarchyName,
            Compressed(it) => &it.HierarchyName,
            Morph(it) => &it.HierarchyName,
        }
    }
    pub fn Get_Num_Frames(&self) -> i32 {
        match self {
            Raw(it) => it.NumFrames,
            Compressed(it) => it.NumFrames,
            Morph(it) => it.FrameCount,
        }
    }
    pub fn Get_Frame_Rate(&self) -> f32 {
        match self {
            Raw(it) => it.FrameRate,
            Compressed(it) => it.FrameRate,
            Morph(it) => it.FrameRate,
        }
    }
    /// In seconds.
    pub fn Get_Total_Time(&self) -> f32 {
        self.Get_Num_Frames() as f32 / self.Get_Frame_Rate()
    }
    pub fn Get_Num_Pivots(&self) -> usize {
        match self {
            Raw(it) => it.NodeMotion.len(),
            Compressed(it) => it.NodeMotion.len(),
            Morph(it) => it.PivotChannel.len(),
        }
    }

    pub fn Get_Translation(&self, pividx: usize, frame: f32, cache: &mut PoseCache) -> Vector3 {
        match self {
            Raw(it) => {
                let motion = &it.NodeMotion[pividx];
                if motion.X.is_none() && motion.Y.is_none() && motion.Z.is_none() {
                    return Vector3::new(0.0, 0.0, 0.0);
                }
                let (frame0, frame1, ratio) = it.between(frame);
                let trans0 = motion.Get_Vector(frame0);
                if ratio == 0.0 { trans0 } else { Vector3::Lerp(&trans0, &motion.Get_Vector(frame1), ratio) }
            }
            Compressed(it) => {
                let motion = &it.NodeMotion[pividx];
                let [x, y, z, _] = cache.of(pividx);
                let one = |channel: &Option<CompressedChannel>, cache| channel.as_ref().map_or(0.0, |channel| channel.Get_Vector(frame, cache));
                Vector3::new(one(&motion.X, x), one(&motion.Y, y), one(&motion.Z, z))
            }
            Morph(_) => Vector3::new(0.0, 0.0, 0.0),
        }
    }

    pub fn Get_Orientation(&self, pividx: usize, frame: f32, cache: &mut PoseCache) -> Quaternion {
        match self {
            Raw(it) => {
                let motion = &it.NodeMotion[pividx];
                let (frame0, frame1, ratio) = it.between(frame);
                let (q0, q1) = (motion.Get_Quat(frame0), motion.Get_Quat(frame1));
                match ratio {
                    0.0 => q0,
                    1.0 => q1,
                    _ => Fast_Slerp(&q0, &q1, ratio),
                }
            }
            Compressed(it) => it.NodeMotion[pividx].Q.as_ref().map_or(IDENTITY, |channel| channel.Get_QuatVector(frame, &mut cache.of(pividx)[3])),
            Morph(_) => IDENTITY,
        }
    }

    pub fn Get_Transform(&self, pividx: usize, frame: f32, cache: &mut PoseCache) -> Matrix3D {
        match self {
            Raw(it) => {
                let motion = &it.NodeMotion[pividx];
                let (frame0, frame1, ratio) = it.between(frame);
                let (q0, trans0) = (motion.Get_Quat(frame0), motion.Get_Vector(frame0));
                let (rotation, translation) = if ratio == 0.0 {
                    (q0, trans0)
                } else {
                    (Fast_Slerp(&q0, &motion.Get_Quat(frame1), ratio), Vector3::Lerp(&trans0, &motion.Get_Vector(frame1), ratio))
                };
                let mut mtx = Build_Matrix3D(&rotation);
                mtx.Set_Translation(&translation);
                mtx
            }
            Compressed(it) => {
                let mut mtx = if it.NodeMotion[pividx].Q.is_some() { Build_Matrix3D(&self.Get_Orientation(pividx, frame, cache)) } else { Matrix3D::Identity };
                mtx.Set_Translation(&self.Get_Translation(pividx, frame, cache));
                mtx
            }
            Morph(_) => Matrix3D::Identity,
        }
    }

    pub fn Get_Visibility(&self, pividx: usize, frame: f32) -> bool {
        match self {
            Raw(it) => it.NodeMotion[pividx].Vis.as_ref().is_none_or(|vis| vis.Get_Bit(frame as i32) == 1),
            Compressed(it) => it.NodeMotion[pividx].Vis.as_ref().is_none_or(|vis| vis.Get_Bit(frame as i32) == 1),
            Morph(_) => true,
        }
    }

    pub fn Is_Node_Motion_Present(&self, pividx: usize) -> bool {
        match self {
            Raw(it) => {
                let m = &it.NodeMotion[pividx];
                [&m.X, &m.Y, &m.Z, &m.XR, &m.YR, &m.ZR, &m.Q].iter().any(|channel| channel.is_some()) || m.Vis.is_some()
            }
            Compressed(it) => {
                let m = &it.NodeMotion[pividx];
                [&m.X, &m.Y, &m.Z, &m.Q].iter().any(|channel| channel.is_some()) || m.Vis.is_some()
            }
            Morph(_) => true,
        }
    }
}

impl W3dRawAnim {
    /// The whole frames before and behind, and how far one is between them. Behind the last comes the first.
    fn between(&self, frame: f32) -> (i32, i32, f32) {
        let frame0 = WWMath::Float_To_Long(frame - 0.499999);
        let frame1 = if frame0 + 1 >= self.NumFrames { 0 } else { frame0 + 1 };
        (frame0, frame1, frame - frame0 as f32)
    }
}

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

//! What files say of bones and how they move. Translated to Rust and changed: htree.cpp, hrawanim.cpp, hcanim.cpp, hmorphanim.cpp and motchan.cpp, as far as they read.

use crate::canon::{Canon, Sink, canon};
use crate::chunkio::*;
use crate::structs::FromBytes;
use crate::w3d_file::*;
use math::matrix3d::Matrix3D;
use math::quat::{Build_Matrix3D, Quaternion};
use text::AsciiString;

/// A bone in its place at rest, as it lies in the file.
#[derive(Clone, Default, Debug)]
pub struct W3dPivot {
    pub Name: AsciiString,
    /// None for the root.
    pub Parent: Option<u32>,
    pub Translation: [f32; 3],
    /// X, Y, Z and W.
    pub Rotation: [f32; 4],
}
impl W3dPivot {
    /// Its place in that of its parent.
    pub fn BaseTransform(&self) -> Matrix3D {
        let mut transform = Matrix3D::Identity;
        let [x, y, z] = self.Translation;
        transform.Translate(x, y, z);
        let [x, y, z, w] = self.Rotation;
        transform.postMul(&Build_Matrix3D(&Quaternion::new(x, y, z, w)));
        transform
    }
}

/// HTreeClass: a hierarchy of coordinate systems in an initial configuration. Motion is stored as deltas from that.
#[derive(Clone, Default, Debug)]
pub struct W3dHTree {
    pub Name: AsciiString,
    pub Pivot: Vec<W3dPivot>,
}
impl W3dHTree {
    pub fn Load_W3D(chunk: &Chunk) -> Option<W3dHTree> {
        let mut chunks = chunk.chunks();
        let header: W3dHierarchyStruct = chunks.expect(W3D_CHUNK_HIERARCHY_HEADER)?.one()?;
        // Files older than version 3 have no root for everything to attach to. They get one.
        let pre30 = header.Version < 0x30000;
        let NumPivots = (header.NumPivots.wrapping_add(pre30 as u32)) as i32;
        if !(1..1 << 16).contains(&NumPivots) {
            return None;
        }
        let mut tree = W3dHTree { Name: header.Name, Pivot: vec![W3dPivot { Rotation: [0.0, 0.0, 0.0, 1.0], ..Default::default() }; NumPivots as usize] };
        for chunk in chunks.filter(|chunk| chunk.id == W3D_CHUNK_PIVOTS) {
            let mut read = chunk.read();
            if pre30 {
                tree.Pivot[0].Name = "RootTransform".into()
            }
            for pivot in tree.Pivot.iter_mut().skip(pre30 as usize) {
                let piv: W3dPivotStruct = read.one()?;
                // The first pivot has the parent -1.
                let Parent = Some(piv.ParentIdx.wrapping_add(pre30 as u32)).filter(|&parent| parent < NumPivots as u32);
                *pivot = W3dPivot { Name: piv.Name, Parent, Translation: [piv.Translation.X, piv.Translation.Y, piv.Translation.Z], Rotation: piv.Rotation.Q };
            }
        }
        Some(tree)
    }
}

/// An animation's full name is that of its HTree, a point and its own, in 31 characters.
fn animName(hierarchy: &AsciiString, name: &AsciiString) -> AsciiString {
    let mut full = hierarchy.clone();
    full.push(b'.');
    full.append(name);
    full.truncate(2 * W3D_NAME_LEN as usize - 1);
    full
}

/// One value or one quaternion for each frame from the first to the last.
#[derive(Clone, Default, Debug)]
pub struct MotionChannel {
    pub PivotIdx: u32,
    pub Type: u32,
    pub VectorLen: u32,
    pub FirstFrame: i32,
    pub LastFrame: i32,
    pub Data: Vec<f32>,
}
impl MotionChannel {
    fn Load_W3D(chunk: &Chunk) -> Option<Self> {
        let chan: W3dAnimChannelStruct = chunk.one()?;
        let (FirstFrame, LastFrame) = (chan.FirstFrame as i32, chan.LastFrame as i32);
        let floats = usize::try_from((LastFrame - FirstFrame + 1) * chan.VectorLen as i32).ok().filter(|&floats| floats > 0)?;
        // The structure holds the first one. What an error in the exporter saved behind the last one is gone over.
        let Data = Read(&chunk.data[W3dAnimChannelStruct::SIZE - 4..]).all(floats)?;
        Some(MotionChannel { PivotIdx: chan.Pivot as u32, Type: chan.Flags as u32, VectorLen: chan.VectorLen as u32, FirstFrame, LastFrame, Data })
    }
}

/// One bit for each frame.
#[derive(Clone, Default, Debug)]
pub struct BitChannel {
    pub PivotIdx: u32,
    pub Type: u32,
    pub DefaultVal: u8,
    pub FirstFrame: i32,
    pub LastFrame: i32,
    pub Bits: Vec<u8>,
}
impl BitChannel {
    fn Load_W3D(chunk: &Chunk) -> Option<Self> {
        let chan: W3dBitChannelStruct = chunk.one()?;
        let (FirstFrame, LastFrame) = (chan.FirstFrame as i32, chan.LastFrame as i32);
        let bytes = usize::try_from((LastFrame - FirstFrame + 1 + 7) / 8).ok().filter(|&bytes| bytes > 0)?;
        let Bits = Read(&chunk.data[W3dBitChannelStruct::SIZE - 1..]).all(bytes)?;
        Some(BitChannel { PivotIdx: chan.Pivot as u32, Type: chan.Flags as u32, DefaultVal: chan.DefaultVal, FirstFrame, LastFrame, Bits })
    }
    pub fn Get_Bit(&self, frame: i32) -> u8 {
        if frame < self.FirstFrame || frame > self.LastFrame {
            return self.DefaultVal;
        }
        let bit = (frame - self.FirstFrame) as usize;
        self.Bits[bit >> 3] >> (bit & 7) & 1
    }
}

/// Values at certain times, with a straight line between them.
#[derive(Clone, Default, Debug)]
pub struct TimeCodedMotionChannel {
    pub PivotIdx: u32,
    pub Type: u32,
    pub VectorLen: u32,
    pub NumTimeCodes: u32,
    /// Each packet is a time, whose highest bit says that the value jumps, and VectorLen floats as their bits.
    pub Data: Vec<u32>,
}
impl TimeCodedMotionChannel {
    fn Load_W3D(chunk: &Chunk) -> Option<Self> {
        let chan: W3dTimeCodedAnimChannelStruct = chunk.one()?;
        let Data = words(&chunk.data[W3dTimeCodedAnimChannelStruct::SIZE - 4..]);
        Some(TimeCodedMotionChannel {
            PivotIdx: chan.Pivot as u32,
            Type: chan.Flags as u32,
            VectorLen: chan.VectorLen as u32,
            NumTimeCodes: chan.NumTimeCodes,
            Data,
        })
    }
}
/// With zeros for what is missing in the last one.
fn words(bytes: &[u8]) -> Vec<u32> {
    let mut words = Read(bytes).many(bytes.len() / 4).0;
    if let rest @ [_, ..] = &bytes[bytes.len() & !3..] {
        words.push(rest.iter().rev().fold(0, |word, &b| word << 8 | b as u32))
    }
    words
}

/// The times at which a bit changes. The bit is the highest of each time.
#[derive(Clone, Default, Debug)]
pub struct TimeCodedBitChannel {
    pub PivotIdx: u32,
    pub Type: u32,
    pub DefaultVal: u8,
    pub Bits: Vec<u32>,
}
impl TimeCodedBitChannel {
    fn Load_W3D(chunk: &Chunk) -> Option<Self> {
        let chan: W3dTimeCodedBitChannelStruct = chunk.one()?;
        let count = Some(chan.NumTimeCodes as usize).filter(|&count| count > 0)?;
        let Bits = Read(&chunk.data[W3dTimeCodedBitChannelStruct::SIZE - 4..]).all(count)?;
        Some(TimeCodedBitChannel { PivotIdx: chan.Pivot as u32, Type: chan.Flags as u32, DefaultVal: chan.DefaultVal, Bits })
    }
}

/// A value for each frame, as steps from the frame before in four bits each. Sixteen steps make a packet, whose first byte says how large they are.
#[derive(Clone, Default, Debug)]
pub struct AdaptiveDeltaMotionChannel {
    pub PivotIdx: u32,
    pub Type: u32,
    pub VectorLen: u32,
    pub NumFrames: u32,
    pub Scale: f32,
    /// The first values as they are, then the packets, one after the other for each number of the vector.
    pub Data: Vec<u8>,
}
impl AdaptiveDeltaMotionChannel {
    fn Load_W3D(chunk: &Chunk) -> Option<Self> {
        let chan: W3dAdaptiveDeltaAnimChannelStruct = chunk.one()?;
        let mut Data = chunk.data[W3dAdaptiveDeltaAnimChannelStruct::SIZE - 4..].to_vec();
        Data.resize(Data.len().next_multiple_of(4), 0);
        Some(AdaptiveDeltaMotionChannel {
            PivotIdx: chan.Pivot as u32,
            Type: chan.Flags as u32,
            VectorLen: chan.VectorLen as u32,
            NumFrames: chan.NumFrames,
            Scale: chan.Scale,
            Data,
        })
    }
}

/// What moves one bone in a raw animation.
#[derive(Clone, Default, Debug)]
pub struct NodeMotion {
    pub X: Option<MotionChannel>,
    pub Y: Option<MotionChannel>,
    pub Z: Option<MotionChannel>,
    pub XR: Option<MotionChannel>,
    pub YR: Option<MotionChannel>,
    pub ZR: Option<MotionChannel>,
    pub Q: Option<MotionChannel>,
    pub Vis: Option<BitChannel>,
}
/// HRawAnimClass: an animation with a value for each frame.
#[derive(Clone, Default, Debug)]
pub struct W3dRawAnim {
    pub Name: AsciiString,
    pub HierarchyName: AsciiString,
    pub NumFrames: i32,
    pub FrameRate: f32,
    /// One for each bone.
    pub NodeMotion: Vec<NodeMotion>,
}

#[derive(Clone, Debug)]
pub enum CompressedChannel {
    TimeCoded(TimeCodedMotionChannel),
    AdaptiveDelta(AdaptiveDeltaMotionChannel),
}
#[derive(Clone, Default, Debug)]
pub struct NodeCompressedMotion {
    pub X: Option<CompressedChannel>,
    pub Y: Option<CompressedChannel>,
    pub Z: Option<CompressedChannel>,
    pub Q: Option<CompressedChannel>,
    pub Vis: Option<TimeCodedBitChannel>,
}
/// HCompressedAnimClass: an animation that is packed in one of two ways.
#[derive(Clone, Default, Debug)]
pub struct W3dCompressedAnim {
    pub Name: AsciiString,
    pub HierarchyName: AsciiString,
    pub NumFrames: i32,
    pub Flavor: u32,
    pub FrameRate: f32,
    pub NodeMotion: Vec<NodeCompressedMotion>,
}

#[derive(Clone, Default, Debug)]
pub struct MorphChannel {
    /// The animation whose poses these are.
    pub PoseName: AsciiString,
    pub Keys: Vec<W3dMorphAnimKeyStruct>,
}
/// HMorphAnimClass: an animation that goes from one pose of other animations to the next, for faces.
#[derive(Clone, Default, Debug)]
pub struct W3dMorphAnim {
    pub Name: AsciiString,
    pub HierarchyName: AsciiString,
    pub FrameCount: i32,
    pub FrameRate: f32,
    pub Channels: Vec<MorphChannel>,
    /// The channel that moves each bone.
    pub PivotChannel: Vec<u32>,
}

/// How many bones the hierarchy of this name has, if there is one. It may come from another file.
pub type NumPivots<'a> = &'a dyn Fn(&AsciiString) -> Option<usize>;

impl W3dRawAnim {
    pub fn Load_W3D(chunk: &Chunk, numPivots: NumPivots) -> Option<W3dRawAnim> {
        let mut chunks = chunk.chunks();
        let header: W3dAnimHeaderStruct = chunks.expect(W3D_CHUNK_ANIMATION_HEADER)?.one()?;
        // From version 3 on all hierarchies have the bone 0 as their root.
        let pre30 = (header.Version < 0x30000) as u32;
        let mut anim = W3dRawAnim {
            Name: animName(&header.HierarchyName, &header.Name),
            NumFrames: header.NumFrames as i32,
            FrameRate: header.FrameRate as f32,
            NodeMotion: vec![NodeMotion::default(); numPivots(&header.HierarchyName)?],
            HierarchyName: header.HierarchyName,
        };
        for chunk in chunks {
            match chunk.id {
                W3D_CHUNK_ANIMATION_CHANNEL => {
                    let mut channel = MotionChannel::Load_W3D(&chunk)?;
                    channel.PivotIdx += pre30;
                    // (gth) if the channel is referring to a node which is outside the range, just throw away the channel.
                    let Some(motion) = anim.NodeMotion.get_mut(channel.PivotIdx as usize) else { continue };
                    let slot = match channel.Type {
                        ANIM_CHANNEL_X => &mut motion.X,
                        ANIM_CHANNEL_Y => &mut motion.Y,
                        ANIM_CHANNEL_Z => &mut motion.Z,
                        ANIM_CHANNEL_XR => &mut motion.XR,
                        ANIM_CHANNEL_YR => &mut motion.YR,
                        ANIM_CHANNEL_ZR => &mut motion.ZR,
                        ANIM_CHANNEL_Q => &mut motion.Q,
                        _ => continue,
                    };
                    *slot = Some(channel);
                }
                W3D_CHUNK_BIT_CHANNEL => {
                    let mut channel = BitChannel::Load_W3D(&chunk)?;
                    channel.PivotIdx += pre30;
                    if channel.Type == BIT_CHANNEL_VIS {
                        if let Some(motion) = anim.NodeMotion.get_mut(channel.PivotIdx as usize) {
                            motion.Vis = Some(channel)
                        }
                    }
                }
                _ => {}
            }
        }
        Some(anim)
    }
}

impl W3dCompressedAnim {
    pub fn Load_W3D(chunk: &Chunk, numPivots: NumPivots) -> Option<W3dCompressedAnim> {
        let mut chunks = chunk.chunks();
        let header: W3dCompressedAnimHeaderStruct = chunks.expect(W3D_CHUNK_COMPRESSED_ANIMATION_HEADER)?.one()?;
        let mut anim = W3dCompressedAnim {
            Name: animName(&header.HierarchyName, &header.Name),
            NumFrames: header.NumFrames as i32,
            Flavor: header.Flavor as u32,
            FrameRate: header.FrameRate as f32,
            NodeMotion: vec![NodeCompressedMotion::default(); numPivots(&header.HierarchyName)?],
            HierarchyName: header.HierarchyName,
        };
        for chunk in chunks {
            match chunk.id {
                W3D_CHUNK_COMPRESSED_ANIMATION_CHANNEL => {
                    let (pivot, kind, channel) = match anim.Flavor {
                        ANIM_FLAVOR_TIMECODED => {
                            let channel = TimeCodedMotionChannel::Load_W3D(&chunk)?;
                            (channel.PivotIdx, channel.Type, CompressedChannel::TimeCoded(channel))
                        }
                        ANIM_FLAVOR_ADAPTIVE_DELTA => {
                            let channel = AdaptiveDeltaMotionChannel::Load_W3D(&chunk)?;
                            (channel.PivotIdx, channel.Type, CompressedChannel::AdaptiveDelta(channel))
                        }
                        _ => continue,
                    };
                    // GTH 09-25-2000: print a warning and survive this error
                    let Some(motion) = anim.NodeMotion.get_mut(pivot as usize) else { continue };
                    let slot = match kind {
                        ANIM_CHANNEL_X => &mut motion.X,
                        ANIM_CHANNEL_Y => &mut motion.Y,
                        ANIM_CHANNEL_Z => &mut motion.Z,
                        ANIM_CHANNEL_Q => &mut motion.Q,
                        _ => continue,
                    };
                    *slot = Some(channel);
                }
                W3D_CHUNK_COMPRESSED_BIT_CHANNEL => {
                    let channel = TimeCodedBitChannel::Load_W3D(&chunk)?;
                    if channel.Type == BIT_CHANNEL_VIS {
                        if let Some(motion) = anim.NodeMotion.get_mut(channel.PivotIdx as usize) {
                            motion.Vis = Some(channel)
                        }
                    }
                }
                _ => {}
            }
        }
        Some(anim)
    }
}

impl W3dMorphAnim {
    pub fn Load_W3D(chunk: &Chunk, numPivots: NumPivots) -> Option<W3dMorphAnim> {
        let mut chunks = chunk.chunks();
        let header: W3dMorphAnimHeaderStruct = chunks.next().and_then(|chunk| chunk.one()).unwrap_or_default();
        let mut anim = W3dMorphAnim {
            Name: animName(&header.HierarchyName, &header.Name),
            FrameCount: header.FrameCount as i32,
            FrameRate: header.FrameRate,
            Channels: Vec::new(),
            PivotChannel: vec![0; numPivots(&header.HierarchyName)?],
            HierarchyName: header.HierarchyName,
        };
        for chunk in chunks {
            match chunk.id {
                W3D_CHUNK_MORPHANIM_CHANNEL => {
                    let mut chunks = chunk.chunks();
                    let PoseName = chunks.next().map(|chunk| chunk.string()).unwrap_or_default();
                    let Keys = chunks.next().map(|chunk| chunk.read().many(chunk.data.len() / W3dMorphAnimKeyStruct::SIZE).0).unwrap_or_default();
                    anim.Channels.push(MorphChannel { PoseName, Keys });
                }
                W3D_CHUNK_MORPHANIM_PIVOTCHANNELDATA => {
                    let count = anim.PivotChannel.len().min(chunk.data.len() / 4);
                    anim.PivotChannel[..count].copy_from_slice(&chunk.read().many(count).0);
                }
                _ => {}
            }
        }
        Some(anim)
    }
}

canon! {
    MotionChannel { PivotIdx, Type, VectorLen, FirstFrame, LastFrame, Data }
    BitChannel { PivotIdx, Type, DefaultVal, FirstFrame, LastFrame, Bits }
    TimeCodedMotionChannel { PivotIdx, Type, VectorLen, NumTimeCodes, Data }
    TimeCodedBitChannel { PivotIdx, Type, DefaultVal, Bits }
    AdaptiveDeltaMotionChannel { PivotIdx, Type, VectorLen, NumFrames, Scale, Data }
    NodeMotion { X, Y, Z, XR, YR, ZR, Q, Vis }
    NodeCompressedMotion { X, Y, Z, Q, Vis }
    W3dRawAnim { Name, HierarchyName, NumFrames, FrameRate, NodeMotion }
    W3dCompressedAnim { Name, HierarchyName, NumFrames, Flavor, FrameRate, NodeMotion }
    MorphChannel { PoseName, Keys }
    W3dMorphAnim { Name, HierarchyName, FrameCount, FrameRate, Channels, PivotChannel }
}
impl Canon for CompressedChannel {
    fn canon(&self, sink: &mut Sink) {
        match self {
            CompressedChannel::TimeCoded(channel) => channel.canon(sink),
            CompressedChannel::AdaptiveDelta(channel) => channel.canon(sink),
        }
    }
}

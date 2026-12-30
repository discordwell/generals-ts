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

// Translated to TypeScript and changed: hmorphanim.cpp and hmorphanim.h. What only the tools call to make and save such an animation is left out.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { numbers, readStruct, text } from '../formats/struct.ts'
import * as F from '../formats/w3d_file.ts'
import { HAnimClass } from './hanim.ts'
import { animName, type Get_HTree } from './hrawanim.ts'
import type { Matrix3D } from './matrix3d.ts'
import { Build_Matrix3D, Fast_Slerp, Quaternion } from './quat.ts'
import { ref } from './ref.ts'
import { Vector3 } from './vector3.ts'

const fround = Math.fround

/** Which pose frame belongs to which morph frame. */
class TimeCodedMorphKeysClass {
  private Keys: F.W3dMorphAnimKeyStruct[] = []
  private CachedIdx = 0

  Load_W3D(cload: ChunkLoadClass): boolean {
    this.Keys = []
    const key_count = Math.trunc(cload.Cur_Chunk_Length() / F.W3dMorphAnimKeyStruct.size)
    for (let i = 0; i < key_count; i++) this.Keys.push(cload.Read_Struct(F.W3dMorphAnimKeyStruct)!)
    this.CachedIdx = 0
    return true
  }

  private MorphFrame(index: number): number {
    return fround(this.Keys[index]!.MorphFrame)
  }

  Get_Morph_Info(morph_frame: number, pose_frame0: { value: number }, pose_frame1: { value: number }, fraction: { value: number }): void {
    const last = this.Keys.length - 1
    if (morph_frame < 0 || morph_frame >= this.MorphFrame(last)) {
      pose_frame0.value = pose_frame1.value = this.Keys[morph_frame < 0 ? 0 : last]!.PoseFrame | 0
      fraction.value = 0
      return
    }
    const key_index = this.get_index(morph_frame)
    const key0 = this.Keys[key_index]!
    const key1 = this.Keys[key_index + 1]!
    pose_frame0.value = key0.PoseFrame | 0
    pose_frame1.value = key1.PoseFrame | 0
    fraction.value = fround(fround(morph_frame - fround(key0.MorphFrame)) / fround((key1.MorphFrame - key0.MorphFrame) >>> 0))
  }

  private get_index(frame: number): number {
    const last = this.Keys.length - 1
    // check if the requested time is in the cached interval or the following one
    if (frame >= this.MorphFrame(this.CachedIdx)) {
      if (this.CachedIdx === last) return this.CachedIdx
      if (frame < this.MorphFrame(this.CachedIdx + 1)) return this.CachedIdx
      // do one time look-ahead before reverting to a search
      this.CachedIdx++
      if (this.CachedIdx === last) return this.CachedIdx
      if (frame < this.MorphFrame(this.CachedIdx + 1)) return this.CachedIdx
    }
    this.CachedIdx = this.binary_search_index(frame)
    return this.CachedIdx
  }

  private binary_search_index(req_frame: number): number {
    if (req_frame < this.MorphFrame(0)) return 0
    if (req_frame >= this.MorphFrame(this.Keys.length - 1)) return this.Keys.length - 1
    let leftIdx = 0
    let rightIdx = this.Keys.length
    for (;;) {
      const dx = rightIdx - leftIdx
      if (dx === 1) return leftIdx
      const idx = leftIdx + (dx >> 1)
      if (req_frame < this.MorphFrame(idx)) rightIdx = idx
      else leftIdx = idx
    }
  }
}

/** An animation that goes from one pose of other animations to the next, for faces. */
export class HMorphAnimClass extends HAnimClass {
  static readonly OK = 0
  static readonly LOAD_ERROR = 1

  private Name = ''
  private HierarchyName = ''
  private FrameCount = 0
  private FrameRate = 0
  private NumNodes = 0
  private PoseData: (HAnimClass | null)[] = []
  private MorphKeyData: TimeCodedMorphKeysClass[] = []
  /** The channel that moves each bone. */
  private PivotChannel = new Uint32Array(0)

  Load_W3D(cload: ChunkLoadClass, Get_HTree: Get_HTree, Get_HAnim: (name: string) => HAnimClass | null): number {
    cload.Open_Chunk()
    const header = cload.Read_Struct(F.W3dMorphAnimHeaderStruct) ?? readStruct(F.W3dMorphAnimHeaderStruct, new Uint8Array(F.W3dMorphAnimHeaderStruct.size))
    cload.Close_Chunk()
    this.HierarchyName = header.HierarchyName
    this.Name = animName(header.HierarchyName, header.Name)
    const base_pose = Get_HTree(this.HierarchyName)
    if (!base_pose) return HMorphAnimClass.LOAD_ERROR
    this.NumNodes = base_pose.Num_Pivots()
    this.FrameCount = header.FrameCount | 0
    this.FrameRate = header.FrameRate
    this.PoseData = []
    this.MorphKeyData = Array.from({ length: header.ChannelCount }, () => new TimeCodedMorphKeysClass())
    this.PivotChannel = new Uint32Array(this.NumNodes)

    let cur_channel = 0
    while (cload.Open_Chunk()) {
      switch (cload.Cur_Chunk_ID()) {
        case F.W3D_CHUNK_MORPHANIM_CHANNEL:
          this.read_channel(cload, cur_channel++, Get_HAnim)
          break
        case F.W3D_CHUNK_MORPHANIM_PIVOTCHANNELDATA: {
          const channels = cload.Read(cload.Cur_Chunk_Length())
          if (channels) this.PivotChannel.set(numbers('u32', channels).subarray(0, this.NumNodes))
          break
        }
      }
      cload.Close_Chunk()
    }
    return HMorphAnimClass.OK
  }

  private read_channel(cload: ChunkLoadClass, channel: number, Get_HAnim: (name: string) => HAnimClass | null): void {
    cload.Open_Chunk()
    const anim_name = text(cload.Read(cload.Cur_Chunk_Length()) ?? new Uint8Array(0))
    cload.Close_Chunk()
    this.PoseData[channel] = Get_HAnim(anim_name)
    cload.Open_Chunk()
    this.MorphKeyData[channel]!.Load_W3D(cload)
    cload.Close_Chunk()
  }

  Get_Name(): string { return this.Name }
  Get_HName(): string { return this.HierarchyName }
  Get_Num_Frames(): number { return this.FrameCount }
  Get_Frame_Rate(): number { return this.FrameRate }
  Get_Total_Time(): number { return fround(fround(this.FrameCount) / this.FrameRate) }
  Get_Num_Pivots(): number { return this.NumNodes }
  Get_Visibility(_pividx: number, _frame: number): boolean { return true }
  Is_Node_Motion_Present(_pividx: number): boolean { return true }

  /** The pose that a bone follows, between which two of its frames, and how far. */
  private pose(pividx: number, frame: number): { pose: HAnimClass; frame0: number; frame1: number; fraction: number } {
    const channel = this.PivotChannel[pividx]!
    const pose_frame0 = ref(0)
    const pose_frame1 = ref(0)
    const fraction = ref(0)
    this.MorphKeyData[channel]!.Get_Morph_Info(frame, pose_frame0, pose_frame1, fraction)
    return { pose: this.PoseData[channel]!, frame0: fround(pose_frame0.value), frame1: fround(pose_frame1.value), fraction: fraction.value }
  }

  // A pose may be such an animation itself, so nothing here is kept in variables of the file.
  Get_Translation(trans: Vector3, pividx: number, frame: number): void {
    const { pose, frame0, frame1, fraction } = this.pose(pividx, frame)
    const t0 = new Vector3()
    pose.Get_Translation(t0, pividx, frame0)
    const t1 = new Vector3()
    pose.Get_Translation(t1, pividx, frame1)
    Vector3.Lerp(t0, t1, fraction, trans)
  }

  Get_Orientation(q: Quaternion, pividx: number, frame: number): void {
    const { pose, frame0, frame1, fraction } = this.pose(pividx, frame)
    const q0 = new Quaternion()
    pose.Get_Orientation(q0, pividx, frame0)
    const q1 = new Quaternion()
    pose.Get_Orientation(q1, pividx, frame1)
    Fast_Slerp(q, q0, q1, fraction)
  }

  Get_Transform(mtx: Matrix3D, pividx: number, frame: number): void {
    const q = new Quaternion()
    this.Get_Orientation(q, pividx, frame)
    Build_Matrix3D(q, mtx)
    const trans = new Vector3()
    this.Get_Translation(trans, pividx, frame)
    mtx.Set_Translation(trans)
  }
}

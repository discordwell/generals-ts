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

// Translated to TypeScript and changed: hcanim.cpp and hcanim.h. The flavor says which class all channels of an animation have. Both answer to the same calls, so
// the C++'s questions for the flavor are left out.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import * as F from '../formats/w3d_file.ts'
import { HAnimClass } from './hanim.ts'
import { animName, type Get_HTree } from './hrawanim.ts'
import type { Matrix3D } from './matrix3d.ts'
import { AdaptiveDeltaMotionChannelClass, TimeCodedBitChannelClass, TimeCodedMotionChannelClass } from './motchan.ts'
import { Build_Matrix3D, Quaternion } from './quat.ts'
import type { Vector3 } from './vector3.ts'

const fround = Math.fround
const vals = new Float32Array(8)
const quat = new Quaternion()

type Channel = TimeCodedMotionChannelClass | AdaptiveDeltaMotionChannelClass

/** What moves one bone. */
class NodeCompressedMotionStruct {
  X: Channel | null = null
  Y: Channel | null = null
  Z: Channel | null = null
  Q: Channel | null = null
  Vis: TimeCodedBitChannelClass | null = null
}

/** An animation that is packed in one of two ways. */
export class HCompressedAnimClass extends HAnimClass {
  static readonly OK = 0
  static readonly LOAD_ERROR = 1

  private Name = ''
  private HierarchyName = ''
  private NumFrames = 0
  private NumNodes = 0
  private Flavor = 0
  private FrameRate = 0
  private NodeMotion: NodeCompressedMotionStruct[] = []

  Load_W3D(cload: ChunkLoadClass, Get_HTree: Get_HTree): number {
    this.Free()
    if (!cload.Open_Chunk()) return HCompressedAnimClass.LOAD_ERROR
    if (cload.Cur_Chunk_ID() !== F.W3D_CHUNK_COMPRESSED_ANIMATION_HEADER) return HCompressedAnimClass.LOAD_ERROR
    const aheader = cload.Read_Struct(F.W3dCompressedAnimHeaderStruct)
    if (!aheader) return HCompressedAnimClass.LOAD_ERROR
    cload.Close_Chunk()

    this.Name = animName(aheader.HierarchyName, aheader.Name)
    this.HierarchyName = aheader.HierarchyName
    const base_pose = Get_HTree(this.HierarchyName)
    if (!base_pose) return this.Error()
    this.NumNodes = base_pose.Num_Pivots()
    this.NumFrames = aheader.NumFrames | 0
    this.FrameRate = aheader.FrameRate
    this.Flavor = aheader.Flavor
    this.NodeMotion = Array.from({ length: this.NumNodes }, () => new NodeCompressedMotionStruct())

    while (cload.Open_Chunk()) {
      switch (cload.Cur_Chunk_ID()) {
        case F.W3D_CHUNK_COMPRESSED_ANIMATION_CHANNEL: {
          const chan = this.Flavor === F.ANIM_FLAVOR_TIMECODED ? new TimeCodedMotionChannelClass()
            : this.Flavor === F.ANIM_FLAVOR_ADAPTIVE_DELTA ? new AdaptiveDeltaMotionChannelClass() : null
          if (!chan) break
          if (!chan.Load_W3D(cload)) return this.Error()
          // GTH 09-25-2000: print a warning and survive this error
          if (chan.Get_Pivot() < this.NumNodes) this.add_channel(chan)
          break
        }
        case F.W3D_CHUNK_COMPRESSED_BIT_CHANNEL: {
          const newbitchan = new TimeCodedBitChannelClass()
          if (!newbitchan.Load_W3D(cload)) return this.Error()
          if (newbitchan.Get_Pivot() < this.NumNodes) this.add_bit_channel(newbitchan)
          break
        }
      }
      cload.Close_Chunk()
    }
    return HCompressedAnimClass.OK
  }
  private Error(): number {
    this.Free()
    return HCompressedAnimClass.LOAD_ERROR
  }
  private Free(): void {
    this.NodeMotion = []
  }

  private add_channel(newchan: Channel): void {
    const motion = this.NodeMotion[newchan.Get_Pivot()]!
    switch (newchan.Get_Type()) {
      case F.ANIM_CHANNEL_X: motion.X = newchan; break
      case F.ANIM_CHANNEL_Y: motion.Y = newchan; break
      case F.ANIM_CHANNEL_Z: motion.Z = newchan; break
      case F.ANIM_CHANNEL_Q: motion.Q = newchan; break
    }
  }
  private add_bit_channel(newchan: TimeCodedBitChannelClass): void {
    if (newchan.Get_Type() === F.BIT_CHANNEL_VIS) this.NodeMotion[newchan.Get_Pivot()]!.Vis = newchan
  }

  Get_Name(): string { return this.Name }
  Get_HName(): string { return this.HierarchyName }
  Get_Num_Frames(): number { return this.NumFrames }
  Get_Frame_Rate(): number { return this.FrameRate }
  Get_Total_Time(): number { return fround(fround(this.NumFrames) / this.FrameRate) }
  Get_Flavor(): number { return this.Flavor }
  Get_Num_Pivots(): number { return this.NumNodes }

  Get_Translation(trans: Vector3, pividx: number, frame: number): void {
    const motion = this.NodeMotion[pividx]!
    vals[0] = vals[1] = vals[2] = 0
    motion.X?.Get_Vector(frame, vals, 0)
    motion.Y?.Get_Vector(frame, vals, 1)
    motion.Z?.Get_Vector(frame, vals, 2)
    trans.Set(vals[0], vals[1], vals[2])
  }

  Get_Orientation(q: Quaternion, pividx: number, frame: number): void {
    const channel = this.NodeMotion[pividx]!.Q
    if (channel) channel.Get_QuatVector(frame, q)
    else q.Make_Identity()
  }

  Get_Transform(mtx: Matrix3D, pividx: number, frame: number): void {
    const motion = this.NodeMotion[pividx]!
    if (motion.Q) {
      motion.Q.Get_QuatVector(frame, quat)
      Build_Matrix3D(quat, mtx)
    } else mtx.Make_Identity()
    motion.X?.Get_Vector(frame, mtx.Row, 3)
    motion.Y?.Get_Vector(frame, mtx.Row, 7)
    motion.Z?.Get_Vector(frame, mtx.Row, 11)
  }

  Get_Visibility(pividx: number, frame: number): boolean {
    const vis = this.NodeMotion[pividx]!.Vis
    return vis ? vis.Get_Bit(frame | 0) === 1 : true
  }

  Is_Node_Motion_Present(pividx: number): boolean {
    const m = this.NodeMotion[pividx]!
    return (m.X ?? m.Y ?? m.Z ?? m.Q ?? m.Vis) !== null
  }
  override Has_X_Translation(pividx: number): boolean { return this.NodeMotion[pividx]!.X !== null }
  override Has_Y_Translation(pividx: number): boolean { return this.NodeMotion[pividx]!.Y !== null }
  override Has_Z_Translation(pividx: number): boolean { return this.NodeMotion[pividx]!.Z !== null }
  override Has_Rotation(pividx: number): boolean { return this.NodeMotion[pividx]!.Q !== null }
  override Has_Visibility(pividx: number): boolean { return this.NodeMotion[pividx]!.Vis !== null }
}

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

// Translated to TypeScript and changed: hrawanim.cpp and hrawanim.h.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import * as F from '../formats/w3d_file.ts'
import { HAnimClass } from './hanim.ts'
import type { HTreeClass } from './htree.ts'
import type { Matrix3D } from './matrix3d.ts'
import { BitChannelClass, MotionChannelClass } from './motchan.ts'
import { Build_Matrix3D, Fast_Slerp, Quaternion } from './quat.ts'
import { Vector3 } from './vector3.ts'
import { WWMath } from './wwmath.ts'

const fround = Math.fround
const vals = new Float32Array(8)
const trans0 = new Vector3()
const trans1 = new Vector3()
const q = new Quaternion()
const q0 = new Quaternion()
const q1 = new Quaternion()

/** WW3DAssetManager::Get_HTree. */
export type Get_HTree = (name: string) => HTreeClass | null

/** An animation's full name is that of its HTree, a point and its own, in 31 characters. */
export const animName = (hierarchy: string, name: string): string => `${hierarchy}.${name}`.slice(0, 2 * F.W3D_NAME_LEN - 1)

/** What moves one bone. */
export class NodeMotionStruct {
  X: MotionChannelClass | null = null
  Y: MotionChannelClass | null = null
  Z: MotionChannelClass | null = null
  XR: MotionChannelClass | null = null
  YR: MotionChannelClass | null = null
  ZR: MotionChannelClass | null = null
  Q: MotionChannelClass | null = null
  Vis: BitChannelClass | null = null

  /** The translation in one frame. A bone that does not move stays where it is. */
  Get_Vector(frame: number, trans: Vector3): void {
    vals[0] = vals[1] = vals[2] = 0
    this.X?.Get_Vector(frame, vals, 0)
    this.Y?.Get_Vector(frame, vals, 1)
    this.Z?.Get_Vector(frame, vals, 2)
    trans.Set(vals[0], vals[1], vals[2])
  }
  Get_Quat(frame: number, quat: Quaternion): void {
    if (this.Q) this.Q.Get_Vector_As_Quat(frame, quat)
    else quat.Set()
  }
}

/** An animation with a value for each frame. */
export class HRawAnimClass extends HAnimClass {
  static readonly OK = 0
  static readonly LOAD_ERROR = 1

  private Name = ''
  private HierarchyName = ''
  private NumFrames = 0
  private NumNodes = 0
  private FrameRate = 0
  private NodeMotion: NodeMotionStruct[] = []

  Load_W3D(cload: ChunkLoadClass, Get_HTree: Get_HTree): number {
    this.Free()
    if (!cload.Open_Chunk()) return HRawAnimClass.LOAD_ERROR
    if (cload.Cur_Chunk_ID() !== F.W3D_CHUNK_ANIMATION_HEADER) return HRawAnimClass.LOAD_ERROR
    const aheader = cload.Read_Struct(F.W3dAnimHeaderStruct)
    if (!aheader) return HRawAnimClass.LOAD_ERROR
    cload.Close_Chunk()

    // In version 3.0 onward, all htree's use bone 0 as the root node.
    const pre30 = aheader.Version < 0x30000

    this.Name = animName(aheader.HierarchyName, aheader.Name)
    this.HierarchyName = aheader.HierarchyName
    const base_pose = Get_HTree(this.HierarchyName)
    if (!base_pose) return this.Error()
    this.NumNodes = base_pose.Num_Pivots()
    this.NumFrames = aheader.NumFrames | 0
    this.FrameRate = fround(aheader.FrameRate)
    this.NodeMotion = Array.from({ length: this.NumNodes }, () => new NodeMotionStruct())

    while (cload.Open_Chunk()) {
      switch (cload.Cur_Chunk_ID()) {
        case F.W3D_CHUNK_ANIMATION_CHANNEL: {
          const newchan = new MotionChannelClass()
          if (!newchan.Load_W3D(cload)) return this.Error()
          if (pre30) newchan.Set_Pivot(newchan.Get_Pivot() + 1)
          // (gth) if the channel is referring to a node which is outside the range, just throw away the channel.
          if (newchan.Get_Pivot() < this.NumNodes) this.add_channel(newchan)
          break
        }
        case F.W3D_CHUNK_BIT_CHANNEL: {
          const newbitchan = new BitChannelClass()
          if (!newbitchan.Load_W3D(cload)) return this.Error()
          if (pre30) newbitchan.PivotIdx += 1
          if (newbitchan.Get_Pivot() < this.NumNodes) this.add_bit_channel(newbitchan)
          break
        }
      }
      cload.Close_Chunk()
    }
    return HRawAnimClass.OK
  }
  private Error(): number {
    this.Free()
    return HRawAnimClass.LOAD_ERROR
  }
  private Free(): void {
    this.NodeMotion = []
  }

  private add_channel(newchan: MotionChannelClass): void {
    const motion = this.NodeMotion[newchan.Get_Pivot()]!
    switch (newchan.Get_Type()) {
      case F.ANIM_CHANNEL_X: motion.X = newchan; break
      case F.ANIM_CHANNEL_Y: motion.Y = newchan; break
      case F.ANIM_CHANNEL_Z: motion.Z = newchan; break
      case F.ANIM_CHANNEL_XR: motion.XR = newchan; break
      case F.ANIM_CHANNEL_YR: motion.YR = newchan; break
      case F.ANIM_CHANNEL_ZR: motion.ZR = newchan; break
      case F.ANIM_CHANNEL_Q: motion.Q = newchan; break
    }
  }
  private add_bit_channel(newchan: BitChannelClass): void {
    if (newchan.Get_Type() === F.BIT_CHANNEL_VIS) this.NodeMotion[newchan.Get_Pivot()]!.Vis = newchan
  }

  Get_Name(): string { return this.Name }
  Get_HName(): string { return this.HierarchyName }
  Get_Num_Frames(): number { return this.NumFrames }
  Get_Frame_Rate(): number { return this.FrameRate }
  Get_Total_Time(): number { return fround(fround(this.NumFrames) / this.FrameRate) }
  Get_Num_Pivots(): number { return this.NumNodes }
  Get_Node_Motion_Array(): NodeMotionStruct[] { return this.NodeMotion }
  override Class_ID(): number { return HAnimClass.CLASSID_HRAWANIM }

  Get_Translation(trans: Vector3, pividx: number, frame: number): void {
    const motion = this.NodeMotion[pividx]!
    if (!motion.X && !motion.Y && !motion.Z) return trans.Set(0, 0, 0)
    const frame0 = WWMath.Float_To_Long(fround(frame - fround(0.499999)))
    let frame1 = frame0 + 1
    const ratio = fround(frame - fround(frame0))
    if (frame1 >= this.NumFrames) frame1 = 0
    motion.Get_Vector(frame0, trans0)
    if (ratio === 0) {
      trans.set(trans0)
      return
    }
    motion.Get_Vector(frame1, trans1)
    Vector3.Lerp(trans0, trans1, ratio, trans)
  }

  Get_Orientation(q: Quaternion, pividx: number, frame: number): void {
    const motion = this.NodeMotion[pividx]!
    const frame0 = WWMath.Float_To_Long(fround(frame - fround(0.499999)))
    let frame1 = frame0 + 1
    const ratio = fround(frame - fround(frame0))
    if (frame1 >= this.NumFrames) frame1 = 0
    motion.Get_Quat(frame0, q0)
    motion.Get_Quat(frame1, q1)
    if (ratio === 0) q.set(q0)
    else if (ratio === 1) q.set(q1)
    else Fast_Slerp(q, q0, q1, ratio)
  }

  Get_Transform(mtx: Matrix3D, pividx: number, frame: number): void {
    const motion = this.NodeMotion[pividx]!
    const frame0 = WWMath.Float_To_Long(fround(frame - fround(0.499999)))
    let frame1 = frame0 + 1
    const ratio = fround(frame - fround(frame0))
    if (frame1 >= this.NumFrames) frame1 = 0
    motion.Get_Quat(frame0, q0)
    if (ratio === 0) {
      Build_Matrix3D(q0, mtx)
      motion.X?.Get_Vector(frame0, mtx.Row, 3)
      motion.Y?.Get_Vector(frame0, mtx.Row, 7)
      motion.Z?.Get_Vector(frame0, mtx.Row, 11)
      return
    }
    motion.Get_Quat(frame1, q1)
    Fast_Slerp(q, q0, q1, ratio)
    Build_Matrix3D(q, mtx)
    motion.Get_Vector(frame0, trans0)
    motion.Get_Vector(frame1, trans1)
    Vector3.Lerp(trans0, trans1, ratio, trans0)
    mtx.Set_Translation(trans0)
  }

  Get_Visibility(pividx: number, frame: number): boolean {
    const vis = this.NodeMotion[pividx]!.Vis
    return vis ? vis.Get_Bit(frame | 0) === 1 : true
  }

  Is_Node_Motion_Present(pividx: number): boolean {
    const m = this.NodeMotion[pividx]!
    return (m.X ?? m.Y ?? m.Z ?? m.XR ?? m.YR ?? m.ZR ?? m.Q ?? m.Vis) !== null
  }
  override Has_X_Translation(pividx: number): boolean { return this.NodeMotion[pividx]!.X !== null }
  override Has_Y_Translation(pividx: number): boolean { return this.NodeMotion[pividx]!.Y !== null }
  override Has_Z_Translation(pividx: number): boolean { return this.NodeMotion[pividx]!.Z !== null }
  override Has_Rotation(pividx: number): boolean { return this.NodeMotion[pividx]!.Q !== null }
  override Has_Visibility(pividx: number): boolean { return this.NodeMotion[pividx]!.Vis !== null }
}

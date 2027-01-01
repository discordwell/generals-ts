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

// Translated to TypeScript and changed: motchan.cpp and motchan.h. MotionChannelClass::Do_Data_Compression returns before it does anything and is left out.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { lasting, numbers } from '../formats/struct.ts'
import * as F from '../formats/w3d_file.ts'
import { Fast_Slerp, Quaternion } from './quat.ts'
import { DEG_TO_RAD, WWMath } from './wwmath.ts'

const fround = Math.fround
const TIME = ~F.W3D_TIMECODED_BINARY_MOVEMENT_FLAG
const q1 = new Quaternion()
const q2 = new Quaternion()

/** Table for the adaptive delta decompressor: sixteen powers of ten, then steps along a sine. */
const FILTER_TABLE_GEN_START = 16
const FILTER_TABLE_GEN_SIZE = 240
export const filtertable = new Float32Array(FILTER_TABLE_GEN_START + FILTER_TABLE_GEN_SIZE)
for (let i = 0; i < FILTER_TABLE_GEN_START; i++) filtertable[i] = Number(`1e${i - 8}`)
for (let i = 0; i < FILTER_TABLE_GEN_SIZE; i++) {
  const ratio = fround(i / FILTER_TABLE_GEN_SIZE)
  // DEG_TO_RAD is a macro without brackets around its x, so the product with 90 is a double.
  // The reference calls the C library's sinf here, which gives another last bit for ten of these. Electronic Arts' code calls WWMath::Sin.
  filtertable[i + FILTER_TABLE_GEN_START] = 1 - WWMath.Sinf(fround(DEG_TO_RAD(90 * ratio)))
}

/** Reads the rest of a channel behind the first element of its data, which its header holds. null if the chunk ends before. */
function rest(cload: ChunkLoadClass, first: ArrayLike<number>, size: number, length: number): Uint8Array | null {
  const more = cload.Read(length)
  if (!more) return null
  const data = new Uint8Array(Math.ceil((size + length) / 4) * 4)
  if (size === 1) data[0] = first[0]!
  else new Uint32Array(data.buffer, 0, 1)[0] = first[0]!
  data.set(more, size)
  return data
}

/** One value or one quaternion for each frame. */
export class MotionChannelClass {
  PivotIdx = 0
  Type = 0
  VectorLen = 0
  Data = new Float32Array(0)
  FirstFrame = -1
  LastFrame = -1

  Load_W3D(cload: ChunkLoadClass): boolean {
    const size = cload.Cur_Chunk_Length()
    const saved_datasize = size - F.W3dAnimChannelStruct.size
    const chan = cload.Read_Struct(F.W3dAnimChannelStruct)
    if (!chan) return false
    this.FirstFrame = chan.FirstFrame
    this.LastFrame = chan.LastFrame
    this.VectorLen = chan.VectorLen
    this.Type = chan.Flags
    this.PivotIdx = chan.Pivot
    const num_floats = (this.LastFrame - this.FirstFrame + 1) * this.VectorLen
    const datasize = (num_floats - 1) * 4
    const data = cload.Read(datasize)
    if (!data) return false
    this.Data = lasting('f32', num_floats)
    this.Data[0] = chan.Data[0]!
    this.Data.set(numbers('f32', data), 1)
    // Skip over the extra data at the end of the chunk (saved by an error in the exporter)
    if (saved_datasize - datasize > 0) cload.Seek(saved_datasize - datasize)
    return true
  }
  Get_Type(): number { return this.Type }
  Get_Pivot(): number { return this.PivotIdx }
  Set_Pivot(idx: number): void { this.PivotIdx = idx }

  /** Writes VectorLen numbers from setvec[at] on. */
  Get_Vector(frame: number, setvec: Float32Array, at = 0): void {
    if (frame < this.FirstFrame || frame > this.LastFrame) {
      this.set_identity(setvec, at)
    } else {
      const vframe = frame - this.FirstFrame
      for (let i = 0; i < this.VectorLen; i++) setvec[at + i] = this.Data[vframe * this.VectorLen + i]!
    }
  }

  Get_Vector_As_Quat(frame: number, quat: Quaternion): void {
    if (frame < this.FirstFrame || frame > this.LastFrame) {
      quat.Set(0, 0, 0, 1)
    } else {
      const d = (frame - this.FirstFrame) * this.VectorLen
      quat.Set(this.Data[d]!, this.Data[d + 1]!, this.Data[d + 2]!, this.Data[d + 3]!)
    }
  }

  set_identity(setvec: Float32Array, at: number): void {
    if (this.Type === F.ANIM_CHANNEL_Q) {
      setvec[at] = 0
      setvec[at + 1] = 0
      setvec[at + 2] = 0
      setvec[at + 3] = 1
    } else {
      setvec[at] = 0
    }
  }
}

/** One bit for each frame. */
export class BitChannelClass {
  PivotIdx = 0
  Type = 0
  DefaultVal = 0
  FirstFrame = -1
  LastFrame = -1
  Bits = new Uint8Array(0)

  Load_W3D(cload: ChunkLoadClass): boolean {
    const chan = cload.Read_Struct(F.W3dBitChannelStruct)
    if (!chan) return false
    this.FirstFrame = chan.FirstFrame
    this.LastFrame = chan.LastFrame
    this.Type = chan.Flags
    this.PivotIdx = chan.Pivot
    this.DefaultVal = chan.DefaultVal
    const numbits = this.LastFrame - this.FirstFrame + 1
    const numbytes = Math.trunc((numbits + 7) / 8)
    const bits = numbytes > 0 && rest(cload, chan.Data, 1, numbytes - 1)
    if (!bits) return false
    this.Bits = bits
    return true
  }
  Get_Type(): number { return this.Type }
  Get_Pivot(): number { return this.PivotIdx }

  Get_Bit(frame: number): number {
    if (frame < this.FirstFrame || frame > this.LastFrame) return this.DefaultVal
    const bit = frame - this.FirstFrame
    return (this.Bits[bit >> 3]! >> (bit & 7)) & 1
  }
}

/** Values at certain times, with a straight line between them. */
export class TimeCodedMotionChannelClass {
  PivotIdx = 0
  Type = 0
  VectorLen = 0
  PacketSize = 0
  NumTimeCodes = 0
  LastTimeCodeIdx = 0
  CachedIdx = 0
  /** Each packet is a time, whose highest bit says that the value jumps, and VectorLen floats: the same bytes twice. */
  Data = new Uint32Array(0)
  private Floats = new Float32Array(0)

  Load_W3D(cload: ChunkLoadClass): boolean {
    const size = cload.Cur_Chunk_Length()
    const datasize = size - F.W3dTimeCodedAnimChannelStruct.size
    const chan = cload.Read_Struct(F.W3dTimeCodedAnimChannelStruct)
    if (!chan) return false
    this.NumTimeCodes = chan.NumTimeCodes
    this.VectorLen = chan.VectorLen
    this.Type = chan.Flags
    this.PivotIdx = chan.Pivot
    this.PacketSize = this.VectorLen + 1
    this.CachedIdx = 0
    this.LastTimeCodeIdx = (this.NumTimeCodes - 1) * this.PacketSize
    const data = rest(cload, chan.Data, 4, datasize)
    if (!data) return false
    this.Data = new Uint32Array(data.buffer)
    this.Floats = new Float32Array(data.buffer)
    return true
  }
  Get_Type(): number { return this.Type }
  Get_Pivot(): number { return this.PivotIdx }

  /** Writes VectorLen numbers from setvec[at] on. */
  Get_Vector(frame: number, setvec: Float32Array, at = 0): void {
    const pidx = this.get_index(frame >>> 0)
    if (pidx === (this.NumTimeCodes - 1) * this.PacketSize) return this.copy(pidx, setvec, at)
    const p2idx = pidx + this.PacketSize
    if (this.Data[p2idx]! & F.W3D_TIMECODED_BINARY_MOVEMENT_FLAG) return this.copy(pidx, setvec, at)
    const ratio = this.ratio(frame, pidx, p2idx)
    for (let i = 0; i < this.VectorLen; i++) setvec[at + i] = WWMath.Lerp(this.Floats[pidx + 1 + i]!, this.Floats[p2idx + 1 + i]!, ratio)
  }
  private copy(pidx: number, setvec: Float32Array, at: number): void {
    for (let i = 0; i < this.VectorLen; i++) setvec[at + i] = this.Floats[pidx + 1 + i]!
  }

  Get_QuatVector(frame: number, q: Quaternion): void {
    const pidx = this.get_index(frame >>> 0)
    if (pidx === (this.NumTimeCodes - 1) * this.PacketSize) return this.Set_Quaternion_From_Packet(q, pidx + 1)
    const p2idx = pidx + this.PacketSize
    if (this.Data[p2idx]! & F.W3D_TIMECODED_BINARY_MOVEMENT_FLAG) return this.Set_Quaternion_From_Packet(q, pidx + 1)
    const ratio = this.ratio(frame, pidx, p2idx)
    this.Set_Quaternion_From_Packet(q1, pidx + 1)
    this.Set_Quaternion_From_Packet(q2, p2idx + 1)
    Fast_Slerp(q, q1, q2, ratio)
  }
  private Set_Quaternion_From_Packet(q: Quaternion, packet: number): void {
    q.Set(this.Floats[packet]!, this.Floats[packet + 1]!, this.Floats[packet + 2]!, this.Floats[packet + 3]!)
  }

  private ratio(frame: number, pidx: number, p2idx: number): number {
    const time1 = fround((this.Data[pidx]! & TIME) >>> 0)
    const time2 = fround((this.Data[p2idx]! & TIME) >>> 0)
    return fround(fround(frame - time1) / fround(time2 - time1))
  }

  private time(idx: number): number {
    return (this.Data[idx]! & TIME) >>> 0
  }

  private binary_search_index(timecode: number): number {
    let leftIdx = 0
    let rightIdx = this.NumTimeCodes - 2
    // special case last packet
    if (timecode >= this.time(this.LastTimeCodeIdx)) return this.LastTimeCodeIdx
    for (;;) {
      const dx = ((rightIdx - leftIdx) >> 1) + leftIdx
      const idx = dx * this.PacketSize
      if (timecode < this.time(idx)) {
        if (rightIdx === dx) return idx // Only in a damaged file, whose times do not grow: there the C++ goes on for ever.
        rightIdx = dx
        continue
      }
      if (timecode < this.time(idx + this.PacketSize)) return idx
      if (leftIdx !== dx) {
        leftIdx = dx
        continue
      }
      // if leftIdx == dx prior to assignment, then leftIdx is stuck.
      leftIdx++
    }
  }

  private get_index(timecode: number): number {
    if (timecode >= this.time(this.CachedIdx)) {
      // special case for end packets
      if (this.CachedIdx === this.LastTimeCodeIdx) return this.CachedIdx
      if (timecode < this.time(this.CachedIdx + this.PacketSize)) return this.CachedIdx
      // Do one time look-ahead before reverting to a search
      this.CachedIdx += this.PacketSize
      if (this.CachedIdx === this.LastTimeCodeIdx) return this.CachedIdx
      if (timecode < this.time(this.CachedIdx + this.PacketSize)) return this.CachedIdx
    }
    this.CachedIdx = this.binary_search_index(timecode)
    return this.CachedIdx
  }
}

/** The times at which a bit changes. The bit is the highest of each time. */
export class TimeCodedBitChannelClass {
  PivotIdx = 0
  Type = 0
  DefaultVal = 0
  NumTimeCodes = 0
  CachedIdx = 0
  Bits = new Uint32Array(0)

  Load_W3D(cload: ChunkLoadClass): boolean {
    const chan = cload.Read_Struct(F.W3dTimeCodedBitChannelStruct)
    if (!chan) return false
    this.NumTimeCodes = chan.NumTimeCodes
    this.Type = chan.Flags
    this.PivotIdx = chan.Pivot
    this.DefaultVal = chan.DefaultVal
    this.CachedIdx = 0
    const bits = this.NumTimeCodes > 0 && rest(cload, chan.Data, 4, (this.NumTimeCodes - 1) * 4)
    if (!bits) return false
    this.Bits = new Uint32Array(bits.buffer)
    return true
  }
  Get_Type(): number { return this.Type }
  Get_Pivot(): number { return this.PivotIdx }

  Get_Bit(frame: number): number {
    let idx = 0
    if (frame >= (this.Bits[this.CachedIdx]! & TIME)) idx = this.CachedIdx + 1 // start from here
    for (; idx < this.NumTimeCodes; idx++) if (frame < (this.Bits[idx]! & TIME)) break
    idx--
    if (idx < 0) idx = 0
    this.CachedIdx = idx
    return this.Bits[idx]! >>> 31
  }
}

const PACKET_SIZE = 9
const temp = new Float32Array(4)

/** A value for each frame, as steps from the frame before in four bits each. Sixteen steps make a packet, whose first byte says how large they are. */
export class AdaptiveDeltaMotionChannelClass {
  PivotIdx = 0
  Type = 0
  VectorLen = 0
  NumFrames = 0
  Scale = 0
  Data = new Uint8Array(0)
  private First = new Float32Array(0)
  CacheFrame = 0
  /** The values of CacheFrame, then those of the frame after it. */
  CacheData = new Float32Array(0)

  Load_W3D(cload: ChunkLoadClass): boolean {
    const size = cload.Cur_Chunk_Length()
    const datasize = size - F.W3dAdaptiveDeltaAnimChannelStruct.size
    const chan = cload.Read_Struct(F.W3dAdaptiveDeltaAnimChannelStruct)
    if (!chan) return false
    this.VectorLen = chan.VectorLen
    this.Type = chan.Flags
    this.PivotIdx = chan.Pivot
    this.NumFrames = chan.NumFrames
    this.Scale = chan.Scale
    this.CacheFrame = 0x7fffffff
    this.CacheData = new Float32Array(this.VectorLen * 2)
    const data = rest(cload, chan.Data, 4, datasize)
    if (!data || data.length < this.VectorLen * 4) return false // The C++ reads on behind it.
    this.Data = data
    this.First = new Float32Array(data.buffer, 0, this.VectorLen)
    return true
  }
  Get_Type(): number { return this.Type }
  Get_Pivot(): number { return this.PivotIdx }

  /** decompress(frame_idx, outdata): from the first frame on. */
  private decompress(frame_idx: number, outdata: Float32Array, out: number): void {
    for (let vi = 0; vi < this.VectorLen; vi++) outdata[out + vi] = this.steps(vi, 0, this.First[vi]!, frame_idx)
  }

  /** decompress(src_idx, srcdata, frame_idx, outdata): on from src_idx. */
  private decompress_from(src_idx: number, srcdata: Float32Array, frame_idx: number, outdata: Float32Array, out: number): void {
    for (let vi = 0; vi < this.VectorLen; vi++) outdata[out + vi] = this.steps(vi, src_idx, srcdata[vi]!, frame_idx)
  }

  /**
   * What the loops of both have in common: adds the steps behind frame src_idx up to frame_idx.
   * A fault of the C++: `done` stays true after the first number, so all others stop where the packet ends that they began with, and keep that value.
   */
  private steps(vi: number, src_idx: number, last_value: number, frame_idx: number): number {
    const packets = this.VectorLen * 4 + PACKET_SIZE * vi
    for (let step = src_idx; step < frame_idx;) {
      const pPacket = packets + PACKET_SIZE * this.VectorLen * (step >> 4)
      const filter = fround(filtertable[this.Data[pPacket]!]! * this.Scale)
      do {
        const fi = step & 0xf
        const factor = this.Data[pPacket + 1 + (fi >> 1)]! >> (fi & 1 ? 4 : 0)
        const delta = fround(((factor << 28) >> 28) * filter)
        last_value = fround(last_value + delta)
        step++
      } while (step < frame_idx && step & 0xf)
      if (vi > 0) break
    }
    return last_value
  }

  private getframe(frame_idx: number, vector_idx = 0): number {
    if (frame_idx >= this.NumFrames) frame_idx = this.NumFrames - 1
    const { CacheData, VectorLen } = this
    if (this.CacheFrame === frame_idx) return CacheData[vector_idx]!
    if (this.CacheFrame + 1 === frame_idx) return CacheData[vector_idx + VectorLen]!

    if (frame_idx < this.CacheFrame) {
      this.decompress(frame_idx, CacheData, 0)
      if (frame_idx !== this.NumFrames - 1) this.decompress_from(frame_idx, CacheData, frame_idx + 1, CacheData, VectorLen)
      this.CacheFrame = frame_idx
      return CacheData[vector_idx]!
    }

    if (frame_idx === this.CacheFrame + 2) {
      // Sliding window
      CacheData.copyWithin(0, VectorLen, 2 * VectorLen)
      this.CacheFrame++
      this.decompress_from(this.CacheFrame, CacheData, frame_idx, CacheData, VectorLen)
      return CacheData[VectorLen + vector_idx]!
    }

    // Else just use last known frame to decompress forwards.
    // A fault of the C++: these are the values of CacheFrame + 1, but it goes on from CacheFrame, so one step is added twice. The pose thus depends on the
    // frames that were asked for before, by any object that plays this animation.
    temp.set(CacheData.subarray(VectorLen, 2 * VectorLen))
    this.decompress_from(this.CacheFrame, temp, frame_idx, CacheData, 0)
    this.CacheFrame = frame_idx
    if (frame_idx !== this.NumFrames - 1) this.decompress_from(this.CacheFrame, CacheData, frame_idx + 1, CacheData, VectorLen)
    return CacheData[vector_idx]!
  }

  /** Writes one number to setvec[at]. */
  Get_Vector(frame: number, setvec: Float32Array, at = 0): void {
    const frame1 = frame >>> 0
    const ratio = fround(frame - fround(frame1))
    const value1 = this.getframe(frame1)
    const value2 = this.getframe(frame1 + 1)
    setvec[at] = WWMath.Lerp(value1, value2, ratio)
  }

  Get_QuatVector(frame: number, q: Quaternion): void {
    const frame1 = frame >>> 0
    const frame2 = frame1 + 1
    const ratio = fround(frame - fround(frame1))
    q1.Set(this.getframe(frame1, 0), this.getframe(frame1, 1), this.getframe(frame1, 2), this.getframe(frame1, 3))
    q2.Set(this.getframe(frame2, 0), this.getframe(frame2, 1), this.getframe(frame2, 2), this.getframe(frame2, 3))
    Fast_Slerp(q, q1, q2, ratio)
  }
}

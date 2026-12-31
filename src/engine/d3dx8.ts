// The helpers of D3DX that the C++ calls: matrices, sizes of vertices, and pictures by way of LockRect. Without a graphics card these run as well.

import {
  type D3DCOLOR, D3DERR_INVALIDCALL, D3DFVF_DIFFUSE, D3DFVF_NORMAL, D3DFVF_POSITION_MASK, D3DFVF_PSIZE, D3DFVF_SPECULAR, D3DFVF_TEXCOUNT_MASK, D3DFVF_TEXCOUNT_SHIFT,
  D3DFVF_XYZ, D3DFVF_XYZRHW, D3DLOCKED_RECT, D3DLOCK_READONLY, type D3DFORMAT, type D3DMATRIX, type D3DPOOL, D3DSURFACE_DESC, D3D_OK, type DWORD, type HRESULT,
  type IDirect3DBaseTexture8, type IDirect3DCubeTexture8, type IDirect3DDevice8, type IDirect3DSurface8, type IDirect3DTexture8, type IDirect3DVolumeTexture8, type RECT,
  type UINT, D3DRTYPE_CUBETEXTURE, D3DRTYPE_TEXTURE,
} from './d3d8.ts'
import { formatInfo, packRow, unpackDXT, unpackRow } from './d3dformat.ts'
import { gm_cosf, gm_sinf } from './gamemath.ts'
import type { Ref } from './ref.ts'

export const D3DX_PI = Math.fround(3.141592654)
export const D3DX_DEFAULT = 0xffffffff
export const D3DX_FILTER_NONE = 1, D3DX_FILTER_POINT = 2, D3DX_FILTER_LINEAR = 3, D3DX_FILTER_TRIANGLE = 4, D3DX_FILTER_BOX = 5

// ---- matrices and vectors: a D3DXMATRIX is a D3DMATRIX, a D3DXVECTOR4 a Float32Array of four, as the constants of shaders take it

export type D3DXMATRIX = D3DMATRIX
export const D3DXMATRIX = (): D3DXMATRIX => new Float32Array(16)
export type D3DXVECTOR4 = Float32Array
export const D3DXVECTOR4 = (x = 0, y = 0, z = 0, w = 0): D3DXVECTOR4 => Float32Array.of(x, y, z, w)

export function D3DXMatrixIdentity(pOut: D3DXMATRIX): D3DXMATRIX {
  pOut.fill(0)
  pOut[0] = pOut[5] = pOut[10] = pOut[15] = 1
  return pOut
}

export function D3DXMatrixScaling(pOut: D3DXMATRIX, sx: number, sy: number, sz: number): D3DXMATRIX {
  pOut.fill(0)
  pOut[0] = sx
  pOut[5] = sy
  pOut[10] = sz
  pOut[15] = 1
  return pOut
}

export function D3DXMatrixTranslation(pOut: D3DXMATRIX, x: number, y: number, z: number): D3DXMATRIX {
  D3DXMatrixIdentity(pOut)
  pOut[12] = x
  pOut[13] = y
  pOut[14] = z
  return pOut
}

export function D3DXMatrixRotationZ(pOut: D3DXMATRIX, Angle: number): D3DXMATRIX {
  D3DXMatrixIdentity(pOut)
  pOut[0] = pOut[5] = gm_cosf(Angle)
  pOut[1] = gm_sinf(Angle)
  pOut[4] = -pOut[1]!
  return pOut
}

const product = new Float32Array(16)

/** M1 * M2; pOut can be one of them. The operator * of the C++. */
export function D3DXMatrixMultiply(pOut: D3DXMATRIX, pM1: D3DXMATRIX, pM2: D3DXMATRIX): D3DXMATRIX {
  for (let i = 0; i < 16; i += 4) {
    const a = pM1[i]!, b = pM1[i + 1]!, c = pM1[i + 2]!, d = pM1[i + 3]!
    for (let j = 0; j < 4; j++) product[i + j] = a * pM2[j]! + b * pM2[4 + j]! + c * pM2[8 + j]! + d * pM2[12 + j]!
  }
  pOut.set(product)
  return pOut
}

export function D3DXMatrixTranspose(pOut: D3DXMATRIX, pM: D3DXMATRIX): D3DXMATRIX {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) product[4 * i + j] = pM[4 * j + i]!
  pOut.set(product)
  return pOut
}

/** null, and nothing is written, where there is no inverse. */
export function D3DXMatrixInverse(pOut: D3DXMATRIX, pDeterminant: Ref<number> | null, pM: D3DXMATRIX): D3DXMATRIX | null {
  const m = (i: number): number => pM[i]!
  const s0 = m(0) * m(5) - m(4) * m(1), s1 = m(0) * m(6) - m(4) * m(2), s2 = m(0) * m(7) - m(4) * m(3)
  const s3 = m(1) * m(6) - m(5) * m(2), s4 = m(1) * m(7) - m(5) * m(3), s5 = m(2) * m(7) - m(6) * m(3)
  const c5 = m(10) * m(15) - m(14) * m(11), c4 = m(9) * m(15) - m(13) * m(11), c3 = m(9) * m(14) - m(13) * m(10)
  const c2 = m(8) * m(15) - m(12) * m(11), c1 = m(8) * m(14) - m(12) * m(10), c0 = m(8) * m(13) - m(12) * m(9)
  const determinant = s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0
  if (pDeterminant) pDeterminant.value = Math.fround(determinant)
  if (!determinant) return null
  const d = 1 / determinant
  product[0] = (m(5) * c5 - m(6) * c4 + m(7) * c3) * d
  product[1] = (-m(1) * c5 + m(2) * c4 - m(3) * c3) * d
  product[2] = (m(13) * s5 - m(14) * s4 + m(15) * s3) * d
  product[3] = (-m(9) * s5 + m(10) * s4 - m(11) * s3) * d
  product[4] = (-m(4) * c5 + m(6) * c2 - m(7) * c1) * d
  product[5] = (m(0) * c5 - m(2) * c2 + m(3) * c1) * d
  product[6] = (-m(12) * s5 + m(14) * s2 - m(15) * s1) * d
  product[7] = (m(8) * s5 - m(10) * s2 + m(11) * s1) * d
  product[8] = (m(4) * c4 - m(5) * c2 + m(7) * c0) * d
  product[9] = (-m(0) * c4 + m(1) * c2 - m(3) * c0) * d
  product[10] = (m(12) * s4 - m(13) * s2 + m(15) * s0) * d
  product[11] = (-m(8) * s4 + m(9) * s2 - m(11) * s0) * d
  product[12] = (-m(4) * c3 + m(5) * c1 - m(6) * c0) * d
  product[13] = (m(0) * c3 - m(1) * c1 + m(2) * c0) * d
  product[14] = (-m(12) * s3 + m(13) * s1 - m(14) * s0) * d
  product[15] = (m(8) * s3 - m(9) * s1 + m(10) * s0) * d
  pOut.set(product)
  return pOut
}

/** (V, 1) * M, four numbers. A Vector3 of WWMath fits for pV with X, Y and Z given. */
export function D3DXVec3Transform(pOut: D3DXVECTOR4, x: number, y: number, z: number, pM: D3DXMATRIX): D3DXVECTOR4 {
  for (let j = 0; j < 4; j++) pOut[j] = x * pM[j]! + y * pM[4 + j]! + z * pM[8 + j]! + pM[12 + j]!
  return pOut
}

// ---- vertices

export function D3DXGetFVFVertexSize(FVF: DWORD): UINT {
  const position = FVF & D3DFVF_POSITION_MASK
  let size = position === D3DFVF_XYZ ? 12 : position === D3DFVF_XYZRHW ? 16 : position ? 12 + ((position - 4) >> 1) * 4 : 0
  if (FVF & D3DFVF_NORMAL) size += 12
  if (FVF & D3DFVF_PSIZE) size += 4
  if (FVF & D3DFVF_DIFFUSE) size += 4
  if (FVF & D3DFVF_SPECULAR) size += 4
  const count = (FVF & D3DFVF_TEXCOUNT_MASK) >> D3DFVF_TEXCOUNT_SHIFT
  for (let i = 0; i < count; i++) size += [8, 12, 16, 4][(FVF >>> (16 + 2 * i)) & 3]!
  return size
}

// ---- textures

const levels = (MipLevels: UINT): UINT => (MipLevels === D3DX_DEFAULT ? 0 : MipLevels)
const size = (n: UINT): UINT => (n === D3DX_DEFAULT ? 256 : Math.max(1, n))

export function D3DXCreateTexture(pDevice: IDirect3DDevice8, Width: UINT, Height: UINT, MipLevels: UINT, Usage: DWORD, Format: D3DFORMAT, Pool: D3DPOOL, ppTexture: Ref<IDirect3DTexture8 | null>): HRESULT {
  return pDevice.CreateTexture(size(Width), size(Height), levels(MipLevels), Usage, Format, Pool, ppTexture)
}

export function D3DXCreateCubeTexture(pDevice: IDirect3DDevice8, Size: UINT, MipLevels: UINT, Usage: DWORD, Format: D3DFORMAT, Pool: D3DPOOL, ppCubeTexture: Ref<IDirect3DCubeTexture8 | null>): HRESULT {
  return pDevice.CreateCubeTexture(size(Size), levels(MipLevels), Usage, Format, Pool, ppCubeTexture)
}

export function D3DXCreateVolumeTexture(pDevice: IDirect3DDevice8, Width: UINT, Height: UINT, Depth: UINT, MipLevels: UINT, Usage: DWORD, Format: D3DFORMAT, Pool: D3DPOOL, ppVolumeTexture: Ref<IDirect3DVolumeTexture8 | null>): HRESULT {
  return pDevice.CreateVolumeTexture(size(Width), size(Height), size(Depth), levels(MipLevels), Usage, Format, Pool, ppVolumeTexture)
}

/** Half as wide and half as high, each pixel the mean of four, channel by channel in their own bits; a single bit is set where two of the four have it. */
function halve(format: D3DFORMAT, from: D3DLOCKED_RECT, width: number, height: number, to: D3DLOCKED_RECT): void {
  const { bytes, channels } = formatInfo(format)
  const w = Math.max(1, width >> 1), h = Math.max(1, height >> 1)
  const right = width > 1 ? 1 : 0, below = height > 1 ? 1 : 0
  if ((bytes === 2 || bytes === 4) && channels) {
    const source = bytes === 2 ? from.u16 : from.u32, target = bytes === 2 ? to.u16 : to.u32
    const parts = channels.filter(([, bits], i) => bits && channels.findIndex(c => c[0] === channels[i]![0]) === i)
    for (let y = 0; y < h; y++) {
      const row = (from.offset + y * 2 * from.Pitch) / bytes, next = row + (below * from.Pitch) / bytes, out = (to.offset + y * to.Pitch) / bytes
      for (let x = 0; x < w; x++) {
        const a = source[row + 2 * x]!, b = source[row + 2 * x + right]!, c = source[next + 2 * x]!, d = source[next + 2 * x + right]!
        let v = 0
        for (let i = 0; i < parts.length; i++) {
          const shift = parts[i]![0], mask = (1 << parts[i]![1]) - 1
          const sum = ((a >>> shift) & mask) + ((b >>> shift) & mask) + ((c >>> shift) & mask) + ((d >>> shift) & mask)
          v |= (mask === 1 ? (sum >= 2 ? 1 : 0) : (sum + 2) >> 2) << shift
        }
        target[out + x] = v
      }
    }
    return
  }
  const rows = new Uint8Array(width * 8), out = new Uint8Array(w * 4)
  for (let y = 0; y < h; y++) {
    unpackRow(format, from.u8, from.offset + 2 * y * from.Pitch, width, rows, 0)
    unpackRow(format, from.u8, from.offset + (2 * y + below) * from.Pitch, width, rows, width * 4)
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 4; c++) {
        const a = 8 * x + c, b = a + 4 * right
        out[4 * x + c] = (rows[a]! + rows[b]! + rows[width * 4 + a]! + rows[width * 4 + b]! + 2) >> 2
      }
    }
    packRow(format, out, 0, w, to.u8, to.offset + y * to.Pitch)
  }
}

const desc = new D3DSURFACE_DESC()
const above = new D3DLOCKED_RECT()
const under = new D3DLOCKED_RECT()

/** All levels below SrcLevel, each from the one above it. Only with a box, the only filter that the C++ asks for. */
export function D3DXFilterTexture(pBaseTexture: IDirect3DBaseTexture8, _pPalette: null, SrcLevel: UINT, _Filter: DWORD): HRESULT {
  const type = pBaseTexture.GetType()
  if (type !== D3DRTYPE_TEXTURE && type !== D3DRTYPE_CUBETEXTURE) return D3DERR_INVALIDCALL
  const count = pBaseTexture.GetLevelCount()
  for (let face = 0; face < (type === D3DRTYPE_CUBETEXTURE ? 6 : 1); face++) {
    const lock = (level: number, rect: D3DLOCKED_RECT, flags: number): HRESULT =>
      type === D3DRTYPE_TEXTURE ? (pBaseTexture as IDirect3DTexture8).LockRect(level, rect, null, flags) : (pBaseTexture as IDirect3DCubeTexture8).LockRect(face, level, rect, null, flags)
    const unlock = (level: number): HRESULT =>
      type === D3DRTYPE_TEXTURE ? (pBaseTexture as IDirect3DTexture8).UnlockRect(level) : (pBaseTexture as IDirect3DCubeTexture8).UnlockRect(face, level)
    for (let level = SrcLevel === D3DX_DEFAULT ? 0 : SrcLevel; level + 1 < count; level++) {
      ;(pBaseTexture as IDirect3DTexture8).GetLevelDesc(level, desc)
      const hr = lock(level, above, D3DLOCK_READONLY) || lock(level + 1, under, 0)
      if (hr) return hr
      halve(desc.Format, above, desc.Width, desc.Height, under)
      unlock(level + 1)
      unlock(level)
    }
  }
  return D3D_OK
}

const target = new D3DSURFACE_DESC()

/** The weights with which the pixels of a row of n make one of m: each pixel is a triangle as wide as the larger of the two steps, a box where whole pixels fall together. */
function weights(n: number, m: number, box: boolean): { first: Int32Array; of: Float64Array[] } {
  const first = new Int32Array(m), of: Float64Array[] = []
  const step = n / m
  for (let i = 0; i < m; i++) {
    const center = (i + 0.5) * step, reach = box ? step / 2 : Math.max(1, step)
    const from = Math.max(0, Math.floor(center - reach)), to = Math.min(n, Math.ceil(center + reach))
    const w = new Float64Array(to - from)
    let sum = 0
    for (let j = from; j < to; j++) {
      const weight = box ? Math.max(0, Math.min(j + 1, center + reach) - Math.max(j, center - reach)) : Math.max(0, 1 - Math.abs(j + 0.5 - center) / reach)
      w[j - from] = weight
      sum += weight
    }
    for (let j = 0; j < w.length; j++) w[j]! /= sum
    first[i] = from
    of.push(w)
  }
  return { first, of }
}

/**
 * Copies with a change of format, and of size with D3DX_FILTER_BOX or _TRIANGLE; D3DX_FILTER_NONE cuts off what does not fit. Source formats are all with colours,
 * the target cannot be DXT unless the source is the same.
 */
export function D3DXLoadSurfaceFromSurface(
  pDestSurface: IDirect3DSurface8, _pDestPalette: null, pDestRect: RECT | null, pSrcSurface: IDirect3DSurface8, pSrcPalette: Uint32Array | null, pSrcRect: RECT | null, Filter: DWORD,
  _ColorKey: D3DCOLOR,
): HRESULT {
  pSrcSurface.GetDesc(desc)
  pDestSurface.GetDesc(target)
  const sx = pSrcRect?.left ?? 0, sy = pSrcRect?.top ?? 0, sw = (pSrcRect?.right ?? desc.Width) - sx, sh = (pSrcRect?.bottom ?? desc.Height) - sy
  const dx = pDestRect?.left ?? 0, dy = pDestRect?.top ?? 0, dw = (pDestRect?.right ?? target.Width) - dx, dh = (pDestRect?.bottom ?? target.Height) - dy
  if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) return D3DERR_INVALIDCALL
  const from = formatInfo(desc.Format), to = formatInfo(target.Format)
  const same = sw === dw && sh === dh
  const { Format, Width, Height } = desc
  const Target = target.Format
  if (to.block && !(same && Format === Target)) return D3DERR_INVALIDCALL
  const hr = pSrcSurface.LockRect(above, null, D3DLOCK_READONLY) || pDestSurface.LockRect(under, null, 0)
  if (hr) return hr

  if (Format === Target && (same || (Filter & 0xff) === D3DX_FILTER_NONE)) {
    const unit = from.block ? 4 : 1
    const bytes = Math.ceil(Math.min(sw, dw) / unit) * from.bytes
    for (let y = 0; y < Math.min(sh, dh); y += unit) {
      const s = above.offset + ((sy + y) / unit) * above.Pitch + (sx / unit) * from.bytes
      under.u8.set(above.u8.subarray(s, s + bytes), under.offset + ((dy + y) / unit) * under.Pitch + (dx / unit) * from.bytes)
    }
  } else {
    let pixels: Uint8Array
    if (from.block) {
      const all = new Uint8Array(Width * Height * 4)
      unpackDXT(Format, above.u8, above.offset, Width, Height, all)
      pixels = new Uint8Array(sw * sh * 4)
      for (let y = 0; y < sh; y++) pixels.set(all.subarray(((sy + y) * Width + sx) * 4, ((sy + y) * Width + sx + sw) * 4), y * sw * 4)
    } else {
      pixels = new Uint8Array(sw * sh * 4)
      for (let y = 0; y < sh; y++) unpackRow(Format, above.u8, above.offset + (sy + y) * above.Pitch + sx * from.bytes, sw, pixels, y * sw * 4, pSrcPalette)
    }
    let w = sw, h = sh
    if (!same && (Filter & 0xff) !== D3DX_FILTER_NONE) {
      const box = (Filter & 0xff) === D3DX_FILTER_BOX && dw <= sw && dh <= sh
      const across = weights(sw, dw, box), down = weights(sh, dh, box)
      const wide = new Float32Array(dw * sh * 4), result = new Uint8Array(dw * dh * 4)
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < dw; x++) {
          const w = across.of[x]!, first = 4 * (y * sw + across.first[x]!)
          for (let c = 0; c < 4; c++) {
            let sum = 0
            for (let j = 0; j < w.length; j++) sum += w[j]! * pixels[first + 4 * j + c]!
            wide[4 * (y * dw + x) + c] = sum
          }
        }
      }
      for (let y = 0; y < dh; y++) {
        const w = down.of[y]!, first = 4 * down.first[y]! * dw
        for (let i = 0; i < 4 * dw; i++) {
          let sum = 0
          for (let j = 0; j < w.length; j++) sum += w[j]! * wide[first + 4 * j * dw + i]!
          result[4 * y * dw + i] = sum + 0.5
        }
      }
      pixels = result
      w = dw
      h = dh
    }
    for (let y = 0; y < Math.min(h, dh); y++) packRow(Target, pixels, y * w * 4, Math.min(w, dw), under.u8, under.offset + (dy + y) * under.Pitch + dx * to.bytes)
  }
  pDestSurface.UnlockRect()
  pSrcSurface.UnlockRect()
  return D3D_OK
}

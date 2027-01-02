// Draws invented shapes with src/browser/d3d8.ts and reads the pixels back. Runs in the browser: d3d8.test.ts bundles it and looks at what `run` returns.

import * as D from '../../src/engine/d3d8.ts'
import { D3DXFilterTexture, D3DXGetFVFVertexSize, D3DXLoadSurfaceFromSurface, D3DX_FILTER_BOX, D3DX_FILTER_NONE } from '../../src/engine/d3dx8.ts'
import { assembleShader } from '../../src/engine/d3dxasm.ts'
import { formatInfo } from '../../src/engine/d3dformat.ts'
import { ref } from '../../src/engine/ref.ts'
import { type Device, installDirect3D, type Screen } from '../../src/browser/d3d8.ts'
import type { PlaneTexture } from '../../src/browser/d3d8resources.ts'
import { Larger, type LargerWorkers, type ToLarger } from '../../src/browser/larger.ts'
import { type Color, expected, type State, type Texel, times, type Vertex } from './d3d8-rules.ts'

const W = 64, H = 48

let seed = 12345
const random = (): number => {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
  return ((seed >>> 8) & 0xffffff) / 0x1000000
}
const below = (n: number): number => Math.floor(random() * n)
const between = (a: number, b: number): number => a + random() * (b - a)
const pick = <T>(list: readonly T[]): T => list[below(list.length)]!
const byte = (): number => below(256)
const anyColor = (): number => D.D3DCOLOR_ARGB(byte(), byte(), byte(), byte())
const asColor = (c: number): Color => [((c >>> 16) & 255) / 255, ((c >>> 8) & 255) / 255, (c & 255) / 255, (c >>> 24) / 255]

let device: Device
let failures: string[] = []
const hex = (c: readonly number[]): string => c.map(x => Math.round(x * 255)).join(',')
function same(what: string, got: readonly number[], want: readonly number[], tolerance = 1): void {
  if (got.some((g, i) => !(Math.abs(g - want[i]!) * 255 <= tolerance + 0.01))) failures.push(`${what}: ${hex(got)} and not ${hex(want)}`)
}
function is(what: string, got: unknown, want: unknown): void { if (got !== want) failures.push(`${what}: ${String(got)} and not ${String(want)}`) }
const ok = (hr: number): void => { if (hr !== D.D3D_OK) throw new Error(`HRESULT ${hr}`) }

/** All pixels of the target */
function pixels(surface?: D.IDirect3DSurface8): (x: number, y: number) => Color {
  const target = ref<D.IDirect3DSurface8 | null>(null)
  if (surface) target.value = surface
  else ok(device.GetRenderTarget(target))
  const rect = new D.D3DLOCKED_RECT(), desc = new D.D3DSURFACE_DESC()
  target.value!.GetDesc(desc)
  ok(target.value!.LockRect(rect, null, D.D3DLOCK_READONLY))
  const { bytes } = formatInfo(desc.Format)
  if (bytes !== 4) throw new Error('pixels: 32 bits only')
  const copy = rect.u32.slice()
  target.value!.UnlockRect()
  if (!surface) target.value!.Release()
  return (x, y) => asColor(copy[(rect.offset + y * rect.Pitch) / 4 + x]!)
}

const memory = new D.D3DPOINTER().alloc(1 << 16)

/** Writes vertices for an FVF code: numbers for coordinates, colours as D3DCOLOR. */
function put(fvf: number, list: { p: number[]; n?: number[]; size?: number; d?: number; s?: number; t?: number[][] }[], to = memory): number {
  let o = to.offset >> 2
  for (const v of list) {
    for (const x of v.p) to.f32[o++] = x
    if (fvf & D.D3DFVF_NORMAL) for (const x of v.n!) to.f32[o++] = x
    if (fvf & D.D3DFVF_PSIZE) to.f32[o++] = v.size!
    if (fvf & D.D3DFVF_DIFFUSE) to.u32[o++] = v.d!
    if (fvf & D.D3DFVF_SPECULAR) to.u32[o++] = v.s!
    for (const set of v.t ?? []) for (const x of set) to.f32[o++] = x
  }
  return D3DXGetFVFVertexSize(fvf)
}

function texture(width: number, height: number, format = D.D3DFMT_A8R8G8B8, levels = 1, usage = 0, pool = D.D3DPOOL_MANAGED): D.IDirect3DTexture8 {
  const made = ref<D.IDirect3DTexture8 | null>(null)
  ok(device.CreateTexture(width, height, levels, usage, format, pool, made))
  return made.value!
}
function fill(tex: D.IDirect3DTexture8, level: number, at: (x: number, y: number) => number): void {
  const rect = new D.D3DLOCKED_RECT(), desc = new D.D3DSURFACE_DESC()
  tex.GetLevelDesc(level, desc)
  ok(tex.LockRect(level, rect, null, 0))
  const { bytes } = formatInfo(desc.Format)
  for (let y = 0; y < desc.Height; y++) {
    for (let x = 0; x < desc.Width; x++) {
      const v = at(x, y), o = rect.offset + y * rect.Pitch + x * bytes
      for (let k = 0; k < bytes; k++) rect.u8[o + k] = (v / 2 ** (8 * k)) & 255
    }
  }
  tex.UnlockRect(level)
}

const { D3DRS_LIGHTING, D3DRS_ZENABLE, D3DRS_CULLMODE, D3DRS_ALPHABLENDENABLE } = D
/** Everything back to a plain start: no light, no depth, no culling, the texture times the colour. */
function plain(): void {
  const defaults: [number, number][] = [
    [D3DRS_LIGHTING, 0], [D3DRS_ZENABLE, 0], [D3DRS_CULLMODE, D.D3DCULL_NONE], [D3DRS_ALPHABLENDENABLE, 0], [D.D3DRS_ALPHATESTENABLE, 0], [D.D3DRS_FOGENABLE, 0], [D.D3DRS_SPECULARENABLE, 0],
    [D.D3DRS_COLORWRITEENABLE, 15], [D.D3DRS_STENCILENABLE, 0], [D.D3DRS_ZWRITEENABLE, 1], [D.D3DRS_ZFUNC, D.D3DCMP_LESSEQUAL], [D.D3DRS_ZBIAS, 0], [D.D3DRS_FILLMODE, D.D3DFILL_SOLID],
    [D.D3DRS_SHADEMODE, D.D3DSHADE_GOURAUD], [D.D3DRS_POINTSPRITEENABLE, 0], [D.D3DRS_POINTSCALEENABLE, 0], [D.D3DRS_POINTSIZE, D.FtoDW(1)], [D.D3DRS_POINTSIZE_MIN, D.FtoDW(0)],
    [D.D3DRS_POINTSIZE_MAX, D.FtoDW(64)], [D.D3DRS_NORMALIZENORMALS, 0], [D.D3DRS_FOGTABLEMODE, 0], [D.D3DRS_FOGVERTEXMODE, 0],
  ]
  for (const [state, value] of defaults) device.SetRenderState(state, value)
  for (let i = 0; i < 8; i++) {
    device.SetTexture(i, null)
    stage(i, {
      [D.D3DTSS_COLOROP]: i ? D.D3DTOP_DISABLE : D.D3DTOP_MODULATE, [D.D3DTSS_COLORARG1]: D.D3DTA_TEXTURE, [D.D3DTSS_COLORARG2]: D.D3DTA_CURRENT,
      [D.D3DTSS_ALPHAOP]: i ? D.D3DTOP_DISABLE : D.D3DTOP_MODULATE, [D.D3DTSS_ALPHAARG1]: D.D3DTA_TEXTURE, [D.D3DTSS_ALPHAARG2]: D.D3DTA_CURRENT, [D.D3DTSS_COLORARG0]: D.D3DTA_CURRENT,
      [D.D3DTSS_ALPHAARG0]: D.D3DTA_CURRENT, [D.D3DTSS_RESULTARG]: D.D3DTA_CURRENT, [D.D3DTSS_TEXCOORDINDEX]: i, [D.D3DTSS_TEXTURETRANSFORMFLAGS]: 0, [D.D3DTSS_MAGFILTER]: D.D3DTEXF_POINT,
      [D.D3DTSS_MINFILTER]: D.D3DTEXF_POINT, [D.D3DTSS_MIPFILTER]: D.D3DTEXF_NONE, [D.D3DTSS_ADDRESSU]: D.D3DTADDRESS_WRAP, [D.D3DTSS_ADDRESSV]: D.D3DTADDRESS_WRAP, [D.D3DTSS_MAXMIPLEVEL]: 0,
    })
  }
  for (let i = 0; i < 8; i++) device.LightEnable(i, false)
  device.SetPixelShader(0)
  for (const m of [D.D3DTS_WORLD, D.D3DTS_VIEW, D.D3DTS_PROJECTION]) device.SetTransform(m, Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1))
}
const stage = (i: number, states: Record<number, number>): void => { for (const [type, value] of Object.entries(states)) ok(device.SetTextureStageState(i, Number(type), value)) }
const states = (rs: Record<number, number>): void => { for (const [state, value] of Object.entries(rs)) ok(device.SetRenderState(Number(state), value)) }
const clear = (color = 0, z = 1, stencil = 0): void => ok(device.Clear(0, null, D.D3DCLEAR_TARGET | D.D3DCLEAR_ZBUFFER | D.D3DCLEAR_STENCIL, color, z, stencil))

const SCREEN = D.D3DFVF_XYZRHW | D.D3DFVF_DIFFUSE | D.D3DFVF_TEX1
/** A rectangle in pixels, as the C++ draws it: half a pixel up and to the left, so that texels and pixels lie on each other */
function rectangle(left: number, top: number, right: number, bottom: number, color = 0xffffffff, z = 0, uv = [0, 0, 1, 1], shift = -0.5): void {
  device.SetVertexShader(SCREEN)
  const v = (x: number, y: number, s: number, t: number): { p: number[]; d: number; t: number[][] } => ({ p: [x + shift, y + shift, z, 1], d: color, t: [[s, t]] })
  const stride = put(SCREEN, [v(left, top, uv[0]!, uv[1]!), v(right, top, uv[2]!, uv[1]!), v(left, bottom, uv[0]!, uv[3]!), v(right, bottom, uv[2]!, uv[3]!)])
  ok(device.DrawPrimitiveUP(D.D3DPT_TRIANGLESTRIP, 2, memory, stride))
}

// ---- one point for each case, all states at random

function light(): D.D3DLIGHT8 {
  const l = new D.D3DLIGHT8(), some = (): number => between(0, 0.8)
  l.Type = pick([D.D3DLIGHT_DIRECTIONAL, D.D3DLIGHT_DIRECTIONAL, D.D3DLIGHT_POINT, D.D3DLIGHT_SPOT])
  l.Diffuse.init(some(), some(), some(), 1)
  l.Ambient.init(some() / 3, some() / 3, some() / 3, 1)
  l.Specular.init(some(), some(), some(), 1)
  l.Position.init(between(-3, 3), between(-3, 3), between(-3, 3))
  l.Direction.init(between(-1, 1), between(-1, 1), between(0.1, 1))
  l.Range = between(3, 12)
  l.Attenuation0 = between(0.3, 1)
  l.Attenuation1 = between(0, 0.3)
  l.Attenuation2 = between(0, 0.1)
  l.Phi = between(1.5, 3)
  l.Theta = between(0.2, 1.4)
  l.Falloff = pick([1, 0.5, 2])
  return l
}

/** A rotation with a scale and a place */
function placed(scale: number): number[] {
  const a = between(0, 6), b = between(0, 6), [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]
  const rows = [[ca, sa * cb, sa * sb], [-sa, ca * cb, ca * sb], [0, -sb, cb]]
  return rows.flatMap(r => [...r.map(x => x * scale), 0]).concat(between(-1, 1), between(-1, 1), between(-1, 1), 1)
}

const OPS = [
  D.D3DTOP_SELECTARG1, D.D3DTOP_SELECTARG2, D.D3DTOP_MODULATE, D.D3DTOP_MODULATE2X, D.D3DTOP_MODULATE4X, D.D3DTOP_ADD, D.D3DTOP_ADDSIGNED, D.D3DTOP_ADDSIGNED2X, D.D3DTOP_SUBTRACT,
  D.D3DTOP_ADDSMOOTH, D.D3DTOP_BLENDDIFFUSEALPHA, D.D3DTOP_BLENDTEXTUREALPHA, D.D3DTOP_BLENDFACTORALPHA, D.D3DTOP_BLENDTEXTUREALPHAPM, D.D3DTOP_BLENDCURRENTALPHA,
  D.D3DTOP_MODULATEALPHA_ADDCOLOR, D.D3DTOP_MODULATECOLOR_ADDALPHA, D.D3DTOP_MODULATEINVALPHA_ADDCOLOR, D.D3DTOP_MODULATEINVCOLOR_ADDALPHA, D.D3DTOP_DOTPRODUCT3, D.D3DTOP_MULTIPLYADD, D.D3DTOP_LERP,
]

function everything(cases: number): void {
  const SIZE = 8
  const texels: number[][] = [], textures: D.IDirect3DTexture8[] = []
  for (let k = 0; k < 4; k++) {
    texels.push(Array.from({ length: SIZE * SIZE }, anyColor))
    textures.push(texture(SIZE, SIZE))
    fill(textures[k]!, 0, (x, y) => texels[k]![y * SIZE + x]!)
  }
  const bumps = Array.from({ length: SIZE * SIZE }, () => below(65536)), bumpTexture = texture(SIZE, SIZE, D.D3DFMT_V8U8)
  fill(bumpTexture, 0, (x, y) => bumps[y * SIZE + x]!)
  const wrap = (c: number, clamped: boolean): number => { const i = Math.floor(c * SIZE); return clamped ? Math.min(SIZE - 1, Math.max(0, i)) : ((i % SIZE) + SIZE) % SIZE }
  let edge = false
  const near = (c: number): boolean => { const f = c * SIZE - Math.floor(c * SIZE); return f < 0.01 || f > 0.99 || Math.abs(c) > 50 }
  const look = (list: number[], clamped: boolean, bump: boolean): Texel => c => {
    if (near(c[0]!) || near(c[1]!) || !Number.isFinite(c[0]! + c[1]!)) edge = true
    const v = list[wrap(c[1]!, clamped) * SIZE + wrap(c[0]!, clamped)] ?? 0
    if (!bump) return asColor(v)
    const signed = (b: number): number => Math.max(-1, ((b << 24) >> 24) / 127)
    return [signed(v & 255), signed(v >> 8), 1, 1]
  }

  plain()
  const results: { x: number; y: number; want: Color; what: string }[] = []
  const under = Array.from({ length: W * H }, anyColor), start = texture(W, H, D.D3DFMT_A8R8G8B8)
  fill(start, 0, (x, y) => under[y * W + x]!)
  device.SetTexture(0, start)
  rectangle(0, 0, W, H)
  device.SetTexture(0, null)
  let skipped = 0
  for (let n = 0; n < cases; n++) {
    const x = n % W, y = Math.floor(n / W)
    edge = false
    // a vertex
    let fvf: number = D.D3DFVF_XYZ | D.D3DFVF_NORMAL
    const vertex: Vertex = { x: between(-1, 1), y: between(-1, 1), z: between(-1, 1), normal: [between(-1, 1), between(-1, 1), between(-1, 1)], sets: [] }
    const l = Math.hypot(...vertex.normal)
    vertex.normal = vertex.normal.map(c => c / l)
    let diffuse = 0, specular = 0
    if (below(3)) { fvf |= D.D3DFVF_DIFFUSE; vertex.diffuse = asColor((diffuse = anyColor())) }
    if (below(2)) { fvf |= D.D3DFVF_SPECULAR; vertex.specular = asColor((specular = anyColor())) }
    const sets = below(5)
    fvf |= sets << D.D3DFVF_TEXCOUNT_SHIFT
    for (let i = 0; i < sets; i++) {
      const size = pick([2, 2, 2, 1, 3, 4])
      vertex.sets.push(Array.from({ length: size }, () => Math.fround(between(0.1, 1.9))))
      fvf |= [0, D.D3DFVF_TEXCOORDSIZE1(i), D.D3DFVF_TEXCOORDSIZE2(i), D.D3DFVF_TEXCOORDSIZE3(i), D.D3DFVF_TEXCOORDSIZE4(i)][size]!
    }
    // where it lands: the projection is made so that the vertex falls on pixel (x, y)
    const world = placed(pick([1, 1, 0.5, 2])), view = placed(1)
    view[14] = 5
    const eye = times([vertex.x, vertex.y, vertex.z, 1], times4(world, view))
    const nx = (2 * x) / W - 1, ny = 1 - (2 * y) / H
    const projection = [1, 0, 0, 0, 0, 1, 0, 0, nx - eye[0]! / eye[2]!, ny - eye[1]! / eye[2]!, 1.02, 1, 0, 0, -0.5, 0]
    const rs: Record<number, number> = {
      [D3DRS_LIGHTING]: below(2), [D.D3DRS_COLORVERTEX]: below(4) ? 1 : 0, [D.D3DRS_NORMALIZENORMALS]: below(2), [D.D3DRS_LOCALVIEWER]: below(2), [D.D3DRS_SPECULARENABLE]: below(2),
      [D.D3DRS_AMBIENT]: anyColor(), [D.D3DRS_DIFFUSEMATERIALSOURCE]: below(3), [D.D3DRS_AMBIENTMATERIALSOURCE]: below(3), [D.D3DRS_SPECULARMATERIALSOURCE]: below(3),
      [D.D3DRS_EMISSIVEMATERIALSOURCE]: below(4) ? 0 : below(3), [D.D3DRS_FOGENABLE]: below(3) ? 0 : 1, [D.D3DRS_FOGVERTEXMODE]: below(4), [D.D3DRS_RANGEFOGENABLE]: below(2),
      [D.D3DRS_FOGSTART]: D.FtoDW(3), [D.D3DRS_FOGEND]: D.FtoDW(8), [D.D3DRS_FOGDENSITY]: D.FtoDW(0.15), [D.D3DRS_FOGCOLOR]: anyColor(), [D.D3DRS_TEXTUREFACTOR]: anyColor(),
      [D.D3DRS_ALPHATESTENABLE]: below(3) ? 0 : 1, [D.D3DRS_ALPHAFUNC]: 1 + below(8), [D.D3DRS_ALPHAREF]: byte(), [D3DRS_ALPHABLENDENABLE]: below(2),
      [D.D3DRS_SRCBLEND]: 1 + below(13), [D.D3DRS_DESTBLEND]: 1 + below(10), [D.D3DRS_BLENDOP]: below(2) ? 1 : 1 + below(5), [D.D3DRS_COLORWRITEENABLE]: below(4) ? 15 : below(16),
    }
    const material = new D.D3DMATERIAL8()
    for (const c of [material.Diffuse, material.Ambient, material.Specular, material.Emissive]) c.init(random(), random(), random(), random())
    material.Emissive.init(random() / 4, random() / 4, random() / 4, 1)
    material.Power = pick([1, 5, 20, 60])
    const lights = rs[D3DRS_LIGHTING] ? Array.from({ length: below(5) }, light) : []
    const count = 1 + below(4)
    const stages: State['stages'] = [], used: (D.IDirect3DTexture8 | null)[] = []
    const argument = (): number => pick([0, 1, 2, 2, 3, 4, 5]) | (below(5) ? 0 : D.D3DTA_COMPLEMENT) | (below(5) ? 0 : D.D3DTA_ALPHAREPLICATE)
    const textureMatrices: number[][] = []
    for (let i = 0; i < 8; i++) {
      const bump = i + 1 < count && below(6) === 0, clamped = below(2) === 1
      const flags = pick([0, 0, 2, 3, 4, 3 | D.D3DTTFF_PROJECTED, 4 | D.D3DTTFF_PROJECTED])
      const tss: Record<number, number> = {
        [D.D3DTSS_COLOROP]: i >= count ? D.D3DTOP_DISABLE : bump ? pick([D.D3DTOP_BUMPENVMAP, D.D3DTOP_BUMPENVMAPLUMINANCE]) : pick(OPS), [D.D3DTSS_COLORARG1]: argument(), [D.D3DTSS_COLORARG2]: argument(),
        [D.D3DTSS_COLORARG0]: argument(), [D.D3DTSS_ALPHAOP]: below(5) ? pick(OPS.filter(o => o !== D.D3DTOP_DOTPRODUCT3)) : D.D3DTOP_DISABLE, [D.D3DTSS_ALPHAARG1]: argument(),
        [D.D3DTSS_ALPHAARG2]: argument(), [D.D3DTSS_ALPHAARG0]: argument(), [D.D3DTSS_RESULTARG]: below(5) ? D.D3DTA_CURRENT : D.D3DTA_TEMP,
        [D.D3DTSS_TEXCOORDINDEX]: below(Math.max(1, sets)) | (below(2) ? 0 : below(4) << 16), [D.D3DTSS_TEXTURETRANSFORMFLAGS]: flags,
        [D.D3DTSS_ADDRESSU]: clamped ? D.D3DTADDRESS_CLAMP : D.D3DTADDRESS_WRAP, [D.D3DTSS_ADDRESSV]: clamped ? D.D3DTADDRESS_CLAMP : D.D3DTADDRESS_WRAP,
        [D.D3DTSS_BUMPENVLSCALE]: D.FtoDW(between(0, 1)), [D.D3DTSS_BUMPENVLOFFSET]: D.FtoDW(between(0, 1)),
      }
      for (let k = 0; k < 4; k++) tss[D.D3DTSS_BUMPENVMAT00 + k] = D.FtoDW(between(-1, 1))
      const which = below(5), there = i < count && (bump || which < 4)
      stages.push({ state: tss, texture: there ? look(bump ? bumps : texels[which]!, clamped, bump) : null })
      used.push(there ? (bump ? bumpTexture : textures[which]!) : null)
      const matrix = Array.from({ length: 16 }, () => Math.fround(between(-1, 1)))
      for (const r of [0, 1, 2, 3]) matrix[4 * r + (flags & 7) - 1] = Math.fround(between(0.5, 1))
      textureMatrices.push(matrix)
    }

    const state: State = { rs, stages, world, view, projection, textureMatrices, material, lights }
    const { color: want } = expected(state, vertex, asColor(under[y * W + x]!))
    if (edge) {
      skipped++
      continue
    }
    states(rs)
    stages.forEach((s, i) => { stage(i, s.state); device.SetTexture(i, used[i]!); device.SetTransform(D.D3DTS_TEXTURE0 + i, Float32Array.from(textureMatrices[i]!)) })
    device.SetTransform(D.D3DTS_WORLD, Float32Array.from(world))
    device.SetTransform(D.D3DTS_VIEW, Float32Array.from(view))
    device.SetTransform(D.D3DTS_PROJECTION, Float32Array.from(projection))
    device.SetMaterial(material)
    for (let i = 0; i < 8; i++) {
      if (lights[i]) device.SetLight(i, lights[i]!)
      device.LightEnable(i, i < lights.length)
    }
    device.SetVertexShader(fvf)
    const stride = put(fvf, [{ p: [vertex.x, vertex.y, vertex.z], n: vertex.normal, d: diffuse, s: specular, t: vertex.sets }])
    ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, stride))
    const names = stages.slice(0, count).map(s => [1, 2, 3, 26, 4, 5, 6, 27, 28, 11, 24].map(k => s.state[k]).join('/') + (s.texture ? 't' : ''))
    results.push({ x, y, want, what: `case ${n} light ${rs[D3DRS_LIGHTING]}:${lights.map(l => l.Type)} fog ${rs[D.D3DRS_FOGENABLE]}:${rs[D.D3DRS_FOGVERTEXMODE]} specular ${rs[D.D3DRS_SPECULARENABLE]} test ${rs[D.D3DRS_ALPHATESTENABLE]} blend ${rs[D3DRS_ALPHABLENDENABLE]}:${rs[D.D3DRS_SRCBLEND]},${rs[D.D3DRS_DESTBLEND]},${rs[D.D3DRS_BLENDOP]} ${names.join(' ')}` })
  }
  const at = pixels()
  for (const { x, y, want, what } of results) same(what, at(x, y), want, 2)
  if (skipped > cases / 2) failures.push(`${skipped} of ${cases} cases skipped`)
  for (const t of [...textures, bumpTexture, start]) t.Release()
}
const times4 = (a: number[], b: number[]): number[] => [0, 1, 2, 3].flatMap(r => times(a.slice(4 * r, 4 * r + 4), b))

// ---- what a point cannot show

const tests: Record<string, () => void> = {
  'every state of the fixed pipeline, one point for each case'() { everything(300) },

  'pixel centres'() {
    plain()
    clear(0xff000000)
    // Texels on pixels
    const picture = Array.from({ length: 16 * 16 }, anyColor), t = texture(16, 16)
    fill(t, 0, (x, y) => picture[16 * y + x]!)
    device.SetTexture(0, t)
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_MAGFILTER]: D.D3DTEXF_LINEAR, [D.D3DTSS_MINFILTER]: D.D3DTEXF_LINEAR })
    rectangle(3, 5, 19, 21)
    device.SetTexture(0, null)
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG2, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG2 })
    // The centre of a pixel is a whole number: from 30 to 40 are the pixels 30 to 39.
    rectangle(30, 10, 40, 12, 0xffff0000, 0, undefined, 0)
    rectangle(30.4, 20.4, 40.4, 22.4, 0xff00ff00, 0, undefined, 0)
    const at = pixels()
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) same(`texel ${x},${y}`, at(x + 3, y + 5), asColor(picture[16 * y + x]!))
    same('left of it', at(2, 5), [0, 0, 0, 1])
    for (const [x, y, c] of [[29, 10, 0], [30, 10, 1], [39, 11, 1], [40, 11, 0], [30, 9, 0], [30, 12, 0]] as const) same(`red ${x},${y}`, at(x, y), [c, 0, 0, 1])
    // Coordinates made from the camera's space, left over from another draw: such a vertex has none, and still draws.
    const one = texture(1, 1)
    fill(one, 0, () => 0xff336699)
    device.SetTexture(0, one)
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_TEXTURETRANSFORMFLAGS]: D.D3DTTFF_COUNT2 })
    for (const made of [D.D3DTSS_TCI_CAMERASPACENORMAL, D.D3DTSS_TCI_CAMERASPACEPOSITION, D.D3DTSS_TCI_CAMERASPACEREFLECTIONVECTOR]) {
      clear()
      stage(0, { [D.D3DTSS_TEXCOORDINDEX]: made })
      rectangle(0, 0, 4, 4)
      same(`coordinates 0x${made.toString(16)}`, pixels()(1, 1), asColor(0xff336699))
    }
    one.Release()
    for (const [x, y, c] of [[30, 21, 0], [31, 21, 1], [40, 22, 1], [41, 21, 0], [31, 20, 0], [31, 23, 0]] as const) same(`green ${x},${y}`, at(x, y), [0, c, 0, 1])
    t.Release()
  },

  'culling, winding and the viewport'() {
    plain()
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG2, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG2 })
    clear(0xff000000)
    const fvf = D.D3DFVF_XYZ | D.D3DFVF_DIFFUSE
    device.SetVertexShader(fvf)
    const triangle = (points: number[][], color: number): void => { ok(device.DrawPrimitiveUP(D.D3DPT_TRIANGLELIST, 1, memory, put(fvf, points.map(p => ({ p: [...p, 0.5], d: color }))))) }
    // Clockwise on the screen, where y goes up in clip space
    const clockwise = [[-1, 1], [1, 1], [-1, -1]], other = [[-1, 1], [-1, -1], [1, 1]]
    const viewport = new D.D3DVIEWPORT8()
    Object.assign(viewport, { X: 8, Y: 16, Width: 16, Height: 16 })
    const seen = (cull: number, points: number[][]): boolean => {
      ok(device.Clear(0, null, D.D3DCLEAR_TARGET, 0xff000000, 1, 0))
      states({ [D3DRS_CULLMODE]: cull })
      triangle(points, 0xffffffff)
      return pixels()(9, 17)[0] === 1
    }
    for (const whole of [true, false]) {
      if (!whole) ok(device.SetViewport(viewport))
      is('cull none', seen(D.D3DCULL_NONE, clockwise), true)
      is('cull clockwise, clockwise', seen(D.D3DCULL_CW, clockwise), false)
      is('cull clockwise, other', seen(D.D3DCULL_CW, other), true)
      is('cull counterclockwise, clockwise', seen(D.D3DCULL_CCW, clockwise), true)
      is('cull counterclockwise, other', seen(D.D3DCULL_CCW, other), false)
    }
    // The triangle fills the upper left half of the viewport and nothing else.
    clear(0xff0000ff)
    states({ [D3DRS_CULLMODE]: D.D3DCULL_NONE })
    triangle(clockwise, 0xffff0000)
    const at = pixels()
    same('cleared', at(23, 31), [0, 0, 1, 1])
    same('drawn', at(8, 16), [1, 0, 0, 1])
    same('right of the viewport', at(24, 16), [1, 1, 1, 1], 255)
    is('Clear stays in the viewport', at(0, 0)[2] === 1 && at(0, 0)[0] === 0, false)
    Object.assign(viewport, { X: 0, Y: 0, Width: W, Height: H })
    ok(device.SetViewport(viewport))
  },

  'depth: functions, writing, bias, range of the viewport, rectangles of Clear'() {
    plain()
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG2, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG2 })
    clear(0xff000000, 0.5)
    const FUNCS = [() => false, (a: number, b: number) => a < b, (a: number, b: number) => a === b, (a: number, b: number) => a <= b, (a: number, b: number) => a > b, (a: number, b: number) => a !== b, (a: number, b: number) => a >= b, () => true]
    states({ [D3DRS_ZENABLE]: 1 })
    const depths = [0.25, 0.5, 0.75]
    for (let f = 0; f < 8; f++) depths.forEach((z, k) => { states({ [D.D3DRS_ZFUNC]: f + 1, [D.D3DRS_ZWRITEENABLE]: 0 }); rectangle(4 * f, 4 * k, 4 * f + 4, 4 * k + 4, 0xffffffff, z) })
    let at = pixels()
    for (let f = 0; f < 8; f++) depths.forEach((z, k) => is(`function ${f + 1} with ${z}`, at(4 * f + 1, 4 * k + 1)[0], FUNCS[f]!(z, 0.5) ? 1 : 0))
    // Without writing the depth is still 0.5. With it the next one is behind.
    states({ [D.D3DRS_ZFUNC]: D.D3DCMP_LESSEQUAL, [D.D3DRS_ZWRITEENABLE]: 1 })
    rectangle(0, 20, 8, 28, 0xffff0000, 0.4)
    rectangle(0, 20, 8, 28, 0xff00ff00, 0.45)
    // One step nearer wins against the same depth, and against one a little nearer, but not against much.
    states({ [D.D3DRS_ZFUNC]: D.D3DCMP_LESS })
    rectangle(10, 20, 18, 28, 0xffff0000, 0.4)
    rectangle(10, 20, 18, 28, 0xff00ff00, 0.4)
    states({ [D.D3DRS_ZBIAS]: 8 })
    rectangle(20, 20, 28, 28, 0xffff0000, 0.4 + 0.00002)
    states({ [D.D3DRS_ZBIAS]: 0 })
    rectangle(20, 20, 28, 28, 0xff00ff00, 0.4)
    states({ [D.D3DRS_ZBIAS]: 8 })
    rectangle(30, 20, 38, 28, 0xffff0000, 0)
    states({ [D.D3DRS_ZBIAS]: 0 })
    at = pixels()
    same('nearer', at(4, 24), [1, 0, 0, 1])
    same('equal', at(14, 24), [1, 0, 0, 1])
    same('bias', at(24, 24), [1, 0, 0, 1])
    same('bias in front of everything', at(34, 24), [1, 0, 0, 1])
    const rects = [new D.D3DRECT(), new D.D3DRECT()]
    Object.assign(rects[0]!, { x1: 2, y1: 3, x2: 5, y2: 7 })
    Object.assign(rects[1]!, { x1: 40, y1: 40, x2: 99, y2: 99 })
    ok(device.Clear(2, rects, D.D3DCLEAR_TARGET, 0x80402010, 0, 0))
    at = pixels()
    same('rectangle', at(2, 3), [0x40 / 255, 0x20 / 255, 0x10 / 255, 0x80 / 255])
    same('second rectangle', at(W - 1, H - 1), [0x40 / 255, 0x20 / 255, 0x10 / 255, 0x80 / 255])
    is('beside the rectangle', at(5, 3)[2] === 0x10 / 255, false)
    // MinZ and MaxZ squeeze what is transformed.
    clear(0xff000000, 0.6)
    const viewport = new D.D3DVIEWPORT8()
    Object.assign(viewport, { X: 0, Y: 0, Width: W, Height: H, MinZ: 0.5, MaxZ: 1 })
    ok(device.SetViewport(viewport))
    const fvf = D.D3DFVF_XYZ | D.D3DFVF_DIFFUSE
    device.SetVertexShader(fvf)
    const quad = (y: number, z: number): void => { ok(device.DrawPrimitiveUP(D.D3DPT_TRIANGLESTRIP, 2, memory, put(fvf, [[-1, y], [1, y], [-1, y - 0.5], [1, y - 0.5]].map(p => ({ p: [...p, z], d: 0xffffffff }))))) }
    quad(1, 0.1)
    quad(0, 0.3)
    at = pixels()
    is('0.1 becomes 0.55', at(10, 4)[0], 1)
    is('0.3 becomes 0.65', at(10, 28)[0], 0)
    Object.assign(viewport, { MinZ: 0 })
    ok(device.SetViewport(viewport))
  },

  'stencil'() {
    plain()
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG2, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG2 })
    clear(0xff000000, 0.5)
    states({ [D3DRS_ZENABLE]: 1, [D.D3DRS_ZWRITEENABLE]: 0, [D.D3DRS_STENCILENABLE]: 1 })
    const apply = (op: number, v: number, r: number): number => [v, 0, r, Math.min(255, v + 1), Math.max(0, v - 1), v ^ 255, (v + 1) & 255, (v - 1) & 255][op - 1]!
    const compare = (f: number, a: number, b: number): boolean => [false, a < b, a === b, a <= b, a > b, a !== b, a >= b, true][f - 1]!
    const wants: number[] = []
    for (let n = 0; n < 192; n++) {
      const x = n % W, y = 4 * Math.floor(n / W)
      let value = 0, color = 0
      for (let k = 0; k < 4; k++) {
        const [func, reference, mask, write, fail, zfail, pass, z] = [1 + below(8), byte(), pick([255, 15]), pick([255, 255, 240]), 1 + below(8), 1 + below(8), 1 + below(8), pick([0.2, 0.8])]
        const first = k === 0
        states(first ? { [D.D3DRS_STENCILFUNC]: 8, [D.D3DRS_STENCILREF]: reference, [D.D3DRS_STENCILMASK]: 255, [D.D3DRS_STENCILWRITEMASK]: 255, [D.D3DRS_STENCILFAIL]: 3, [D.D3DRS_STENCILZFAIL]: 3, [D.D3DRS_STENCILPASS]: 3 } : {
          [D.D3DRS_STENCILFUNC]: func, [D.D3DRS_STENCILREF]: reference, [D.D3DRS_STENCILMASK]: mask, [D.D3DRS_STENCILWRITEMASK]: write, [D.D3DRS_STENCILFAIL]: fail, [D.D3DRS_STENCILZFAIL]: zfail, [D.D3DRS_STENCILPASS]: pass,
        })
        const shade = byte()
        rectangle(x, y, x + 1, y + 1, D.D3DCOLOR_ARGB(255, shade, shade, shade), z)
        if (first) value = reference
        else {
          const passed = compare(func, reference & mask, value & mask), op = !passed ? fail : z > 0.5 ? zfail : pass
          value = (value & ~write) | (apply(op, value, reference) & write)
          if (passed && z < 0.5) color = shade
          continue
        }
        if (z < 0.5) color = shade
      }
      wants.push(color)
      // What stands in the stencil: shown by one bar for the value that it must have
      states({ [D.D3DRS_STENCILFUNC]: D.D3DCMP_EQUAL, [D.D3DRS_STENCILREF]: value, [D.D3DRS_STENCILMASK]: 255, [D.D3DRS_STENCILPASS]: 1, [D.D3DRS_STENCILFAIL]: 1, [D.D3DRS_STENCILZFAIL]: 1 })
      rectangle(x, y, x + 1, y + 1, D.D3DCOLOR_ARGB(255, color, 255, color), 0.1)
    }
    const at = pixels()
    wants.forEach((c, n) => same(`stencil ${n}`, at(n % W, 4 * Math.floor(n / W)), [c / 255, 1, c / 255, 1]))
  },

  'formats of textures'() {
    plain()
    const SIZE = 16
    const five = (v: number): number => (v & 31) / 31
    const formats: [number, string, number, (v: number) => Color][] = [
      [D.D3DFMT_A8R8G8B8, 'A8R8G8B8', 4, asColor], [D.D3DFMT_X8R8G8B8, 'X8R8G8B8', 4, v => [...asColor(v).slice(0, 3), 1] as Color], [D.D3DFMT_R8G8B8, 'R8G8B8', 3, v => [...asColor(v).slice(0, 3), 1] as Color],
      [D.D3DFMT_R5G6B5, 'R5G6B5', 2, v => [five(v >> 11), ((v >> 5) & 63) / 63, five(v), 1]], [D.D3DFMT_A1R5G5B5, 'A1R5G5B5', 2, v => [five(v >> 10), five(v >> 5), five(v), v >> 15]],
      [D.D3DFMT_X1R5G5B5, 'X1R5G5B5', 2, v => [five(v >> 10), five(v >> 5), five(v), 1]],
      [D.D3DFMT_A4R4G4B4, 'A4R4G4B4', 2, v => [((v >> 8) & 15) / 15, ((v >> 4) & 15) / 15, (v & 15) / 15, (v >> 12) / 15]],
      [D.D3DFMT_X4R4G4B4, 'X4R4G4B4', 2, v => [((v >> 8) & 15) / 15, ((v >> 4) & 15) / 15, (v & 15) / 15, 1]],
      [D.D3DFMT_L8, 'L8', 1, v => [v / 255, v / 255, v / 255, 1]], [D.D3DFMT_A8, 'A8', 1, v => [0, 0, 0, v / 255]],
      [D.D3DFMT_A8L8, 'A8L8', 2, v => [(v & 255) / 255, (v & 255) / 255, (v & 255) / 255, (v >> 8) / 255]], [D.D3DFMT_A4L4, 'A4L4', 1, v => [(v & 15) / 15, (v & 15) / 15, (v & 15) / 15, (v >> 4) / 15]],
      [D.D3DFMT_R3G3B2, 'R3G3B2', 1, v => [(v >> 5) / 7, ((v >> 2) & 7) / 7, (v & 3) / 3, 1]],
    ]
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG1 })
    for (const [format, name, bytes, decode] of formats) {
      const bits = Array.from({ length: SIZE * SIZE }, () => Math.floor(random() * 2 ** (8 * bytes))), t = texture(SIZE, SIZE, format)
      fill(t, 0, (x, y) => bits[SIZE * y + x]!)
      device.SetTexture(0, t)
      clear(0)
      rectangle(0, 0, SIZE, SIZE)
      // a part of it anew
      const rect = new D.D3DLOCKED_RECT()
      ok(t.LockRect(0, rect, new D.RECT(5, 3, 9, 6), 0))
      for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) for (let k = 0; k < bytes; k++) {
        rect.u8[rect.offset + y * rect.Pitch + x * bytes + k] = byte()
        bits[SIZE * (y + 3) + x + 5] = Array.from({ length: bytes }, (_, k) => rect.u8[rect.offset + y * rect.Pitch + x * bytes + k]! * 256 ** k).reduce((a, b) => a + b, 0)
      }
      t.UnlockRect(0)
      rectangle(SIZE, 0, 2 * SIZE, SIZE)
      const at = pixels()
      for (let i = 0; i < SIZE * SIZE; i++) same(`${name} ${bits[i]!.toString(16)} at ${i % SIZE},${Math.floor(i / SIZE)}`, at(SIZE + (i % SIZE), Math.floor(i / SIZE)), decode(bits[i]!))
      t.Release()
    }
  },

  'DXT, by the graphics card and by our own decoder'() {
    plain()
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG1 })
    const card = device.card, extension = card.s3tc
    for (const [format, name, words] of [[D.D3DFMT_DXT1, 'DXT1', 4], [D.D3DFMT_DXT3, 'DXT3', 8], [D.D3DFMT_DXT5, 'DXT5', 8]] as const) {
      const blocks = Array.from({ length: 16 * words }, () => below(65536))
      const views = [extension, null].map(way => {
        card.s3tc = way
        const t = texture(16, 16, format, 0), rect = new D.D3DLOCKED_RECT()
        for (let level = 0; level < t.GetLevelCount(); level++) {
          ok(t.LockRect(level, rect, null, 0))
          for (let i = 0, n = (rect.Pitch >> 1) * Math.max(1, 4 >> level); i < n; i++) rect.u16[i] = blocks[i]!
          t.UnlockRect(level)
        }
        device.SetTexture(0, t)
        clear(0)
        rectangle(0, 0, 16, 16)
        const at = pixels()
        t.Release()
        return at
      })
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const block = blocks.slice(((y >> 2) * 4 + (x >> 2)) * words, ((y >> 2) * 4 + (x >> 2) + 1) * words), bit = 4 * (y & 3) + (x & 3)
          const [a, b, low, high] = block.slice(-4) as [number, number, number, number]
          const code = ((bit < 8 ? low : high) >> (2 * (bit & 7))) & 3, ends = [a, b].map(v => [(v >> 11) / 31, ((v >> 5) & 63) / 63, (v & 31) / 31]), three = words === 4 && a <= b
          const k = three ? [0, 1, 0.5, 0][code]! : [0, 1, 1 / 3, 2 / 3][code]!
          const color = three && code === 3 ? [0, 0, 0] : [0, 1, 2].map(c => ends[0]![c]! * (1 - k) + ends[1]![c]! * k)
          let alpha = three && code === 3 ? 0 : 1
          if (name === 'DXT3') alpha = ((block[y & 3]! >> (4 * (x & 3))) & 15) / 15
          if (name === 'DXT5') {
            const p = block[0]! & 255, q = block[0]! >> 8
            const index = Number((((BigInt(block[3]!) << 32n) | (BigInt(block[2]!) << 16n) | BigInt(block[1]!)) >> BigInt(3 * bit)) & 7n)
            alpha = (index === 0 ? p : index === 1 ? q : p > q ? ((8 - index) * p + (index - 1) * q) / 7 : index === 6 ? 0 : index === 7 ? 255 : ((6 - index) * p + (index - 1) * q) / 5) / 255
          }
          views.forEach((at, way) => same(`${name} ${way ? 'decoder' : 'card'} ${x},${y} code ${code}`, at(x, y), [...color, alpha], 3))
        }
      }
    }
    card.s3tc = extension
  },

  'mip levels, D3DXFilterTexture and SetLOD'() {
    plain()
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_MIPFILTER]: D.D3DTEXF_POINT })
    const t = texture(32, 32, D.D3DFMT_A8R8G8B8, 0), shades = [0xffff0000, 0xff00ff00, 0xff0000ff, 0xffffff00, 0xffff00ff, 0xff00ffff]
    is('levels', t.GetLevelCount(), 6)
    shades.forEach((c, level) => fill(t, level, () => c))
    device.SetTexture(0, t)
    clear(0)
    shades.forEach((_, level) => rectangle(0, 6 * level, 32 >> level, 6 * level + 2, 0xffffffff, 0, [0, 0, 1, 2 / (32 >> level)]))
    stage(0, { [D.D3DTSS_MAXMIPLEVEL]: 2 })
    rectangle(32, 0, 64, 2, 0xffffffff, 0, [0, 0, 1, 1 / 16])
    stage(0, { [D.D3DTSS_MAXMIPLEVEL]: 0 })
    t.SetLOD(1)
    rectangle(32, 6, 64, 8, 0xffffffff, 0, [0, 0, 1, 1 / 16])
    t.SetLOD(0)
    stage(0, { [D.D3DTSS_MIPFILTER]: D.D3DTEXF_NONE })
    rectangle(32, 12, 36, 14, 0xffffffff, 0, [0, 0, 1, 0.5])
    const at = pixels()
    shades.forEach((c, level) => same(`level ${level}`, at(0, 6 * level), asColor(c)))
    same('MAXMIPLEVEL', at(32, 0), asColor(shades[2]!))
    same('SetLOD', at(32, 6), asColor(shades[1]!))
    same('no mip levels', at(33, 12), asColor(shades[0]!))
    t.Release()

    const box = texture(8, 8, D.D3DFMT_A1R5G5B5, 0), bits = Array.from({ length: 64 }, () => below(65536)), rect = new D.D3DLOCKED_RECT()
    fill(box, 0, (x, y) => bits[8 * y + x]!)
    ok(D3DXFilterTexture(box, null, 0, D3DX_FILTER_BOX))
    ok(box.LockRect(1, rect, null, D.D3DLOCK_READONLY))
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const four = [0, 1, 8, 9].map(k => bits[16 * y + 2 * x + k]!), mean = (shift: number): number => Math.floor((four.reduce((sum, v) => sum + ((v >> shift) & 31), 0) + 2) / 4)
      is(`mean ${x},${y}`, rect.u16[4 * y + x], (four.filter(v => v >> 15).length >= 2 ? 0x8000 : 0) | (mean(10) << 10) | (mean(5) << 5) | mean(0))
    }
    box.Release()
  },

  'cube maps by reflection, and volumes'() {
    plain()
    const made = ref<D.IDirect3DCubeTexture8 | null>(null), rect = new D.D3DLOCKED_RECT()
    ok(device.CreateCubeTexture(4, 1, 0, D.D3DFMT_A8R8G8B8, D.D3DPOOL_MANAGED, made))
    const cube = made.value!, faces = Array.from({ length: 6 * 16 }, anyColor)
    for (let face = 0; face < 6; face++) {
      ok(cube.LockRect(face, 0, rect, null, 0))
      for (let i = 0; i < 16; i++) rect.u32[i] = faces[16 * face + i]!
      cube.UnlockRect(face, 0)
    }
    clear(0)
    device.SetTexture(0, cube)
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ADDRESSU]: D.D3DTADDRESS_CLAMP, [D.D3DTSS_ADDRESSV]: D.D3DTADDRESS_CLAMP })
    const fvf = D.D3DFVF_XYZRHW | D.D3DFVF_TEX1 | D.D3DFVF_TEXCOORDSIZE3(0)
    device.SetVertexShader(fvf)
    const ways = Array.from({ length: 60 }, () => [between(-1, 1), between(-1, 1), between(-1, 1)])
    ways.forEach((t, i) => ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, put(fvf, [{ p: [i, 0, 0, 1], t: [t] }]))))
    const at = pixels()
    ways.forEach(([x, y, z], i) => {
      const [ax, ay, az] = [Math.abs(x!), Math.abs(y!), Math.abs(z!)], most = Math.max(ax, ay, az)
      // The table of the faces of Direct3D: which way u and v go on each
      const [face, u, v] = most === ax ? (x! > 0 ? [0, -z!, -y!] : [1, z!, -y!]) : most === ay ? (y! > 0 ? [2, x!, z!] : [3, x!, -z!]) : z! > 0 ? [4, x!, -y!] : [5, -x!, -y!]
      const s = ((u! / most + 1) / 2) * 4, r = ((v! / most + 1) / 2) * 4
      if ([s, r].some(c => Math.abs(c - Math.round(c)) < 0.02)) return
      same(`cube ${x},${y},${z}`, at(i, 0), asColor(faces[16 * face! + 4 * Math.floor(r) + Math.floor(s)]!))
    })
    cube.Release()

    const volume = ref<D.IDirect3DVolumeTexture8 | null>(null), lock = new D.D3DLOCKED_BOX(), body = Array.from({ length: 64 }, anyColor)
    ok(device.CreateVolumeTexture(4, 4, 4, 1, 0, D.D3DFMT_A8R8G8B8, D.D3DPOOL_MANAGED, volume))
    ok(volume.value!.LockBox(0, lock, null, 0))
    for (let i = 0; i < 64; i++) lock.u32[i] = body[i]!
    volume.value!.UnlockBox(0)
    device.SetTexture(0, volume.value)
    for (let i = 0; i < 64; i++) ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, put(fvf, [{ p: [i, 2, 0, 1], t: [[((i & 3) + 0.5) / 4, (((i >> 2) & 3) + 0.5) / 4, ((i >> 4) + 0.5) / 4]] }])))
    const after = pixels()
    for (let i = 0; i < 64; i++) same(`volume ${i}`, after(i, 2), asColor(body[i]!))
    volume.value!.Release()
  },

  'drawing into textures, CopyRects and the back buffer'() {
    plain()
    clear(0xff102030)
    const target = texture(32, 32, D.D3DFMT_A8R8G8B8, 1, D.D3DUSAGE_RENDERTARGET, D.D3DPOOL_DEFAULT)
    const back = ref<D.IDirect3DSurface8 | null>(null), depth = ref<D.IDirect3DSurface8 | null>(null), surface = ref<D.IDirect3DSurface8 | null>(null)
    ok(device.GetRenderTarget(back))
    ok(device.GetDepthStencilSurface(depth))
    ok(target.GetSurfaceLevel(0, surface))
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG2, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG2 })
    // The depth buffer is larger than the picture.
    ok(device.SetRenderTarget(surface.value, depth.value))
    clear(0x40000000, 1)
    states({ [D3DRS_ZENABLE]: 1 })
    rectangle(0, 0, 16, 8, 0xffff0000, 0.5)
    rectangle(0, 0, 32, 32, 0xff0000ff, 0.6)
    rectangle(20, 24, 32, 32, 0xff00ff00, 0.1)
    states({ [D3DRS_ZENABLE]: 0 })
    ok(device.SetRenderTarget(back.value, depth.value))
    device.SetTexture(0, target)
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG1 })
    rectangle(0, 0, 32, 32)
    let at = pixels()
    same('upper left', at(0, 0), [1, 0, 0, 1])
    same('under it', at(0, 8), [0, 0, 1, 1])
    same('lower right', at(31, 31), [0, 1, 0, 1])
    same('beside', at(33, 0), asColor(0xff102030))
    same('the texture itself', pixels(surface.value!)(20, 24), [0, 1, 0, 1])

    // From the back buffer into a texture, and from memory into both
    const copy = texture(32, 32), into = ref<D.IDirect3DSurface8 | null>(null)
    fill(copy, 0, () => 0xffabcdef)
    ok(copy.GetSurfaceLevel(0, into))
    ok(device.CopyRects(back.value!, [new D.RECT(28, 20, 36, 28)], 1, into.value!, [new D.POINT(4, 6)]))
    at = pixels(into.value!)
    same('copied green', at(4, 10), [0, 1, 0, 1])
    same('copied blue', at(4, 6), [0, 0, 1, 1])
    same('copied ground', at(9, 6), asColor(0xff102030))
    same('left alone', at(3, 6), asColor(0xffabcdef))
    device.SetTexture(0, copy)
    rectangle(32, 0, 64, 32)
    at = pixels()
    same('the copy drawn', at(36, 10), [0, 1, 0, 1])
    same('the copy drawn, beside', at(35, 10), asColor(0xffabcdef))
    const image = ref<D.IDirect3DSurface8 | null>(null), rect = new D.D3DLOCKED_RECT()
    ok(device.CreateImageSurface(8, 8, D.D3DFMT_A8R8G8B8, image))
    ok(image.value!.LockRect(rect, null, 0))
    for (let i = 0; i < 64; i++) rect.u32[i] = 0xff000000 + i
    image.value!.UnlockRect()
    ok(device.CopyRects(image.value!, [new D.RECT(2, 1, 6, 5)], 1, back.value!, [new D.POINT(50, 40)]))
    ok(device.CopyRects(image.value!, null, 0, into.value!, null))
    at = pixels()
    same('memory to back buffer', at(51, 42), [0, 0, 27 / 255, 1], 0)
    same('beside it', at(49, 42), asColor(0xff102030), 0)
    same('memory to texture', pixels(into.value!)(3, 2), [0, 0, 19 / 255, 1], 0)
    const front = ref<D.IDirect3DSurface8 | null>(null)
    ok(device.CreateImageSurface(W, H, D.D3DFMT_A8R8G8B8, front))
    ok(device.GetFrontBuffer(front.value!))
    same('front buffer', pixels(front.value!)(51, 42), [0, 0, 27 / 255, 1], 0)
    // 32 bits to 16 with half the size
    const small = texture(16, 16, D.D3DFMT_R5G6B5), half = ref<D.IDirect3DSurface8 | null>(null)
    ok(small.GetSurfaceLevel(0, half))
    fill(copy, 0, (x, y) => ((x ^ y) & 1 ? 0xffffffff : 0xff000000))
    ok(D3DXLoadSurfaceFromSurface(half.value!, null, null, into.value!, null, null, D3DX_FILTER_BOX, 0))
    ok(half.value!.LockRect(rect, null, D.D3DLOCK_READONLY))
    is('box', rect.u16[17], (16 << 11) | (32 << 5) | 16)
    ok(D3DXLoadSurfaceFromSurface(half.value!, null, new D.RECT(1, 1, 3, 3), into.value!, null, new D.RECT(0, 0, 2, 2), D3DX_FILTER_NONE, 0))
    ok(half.value!.LockRect(rect, null, D.D3DLOCK_READONLY))
    is('no filter', rect.u16[18], 0xffff)
    // A target without alpha that nobody has cleared: alpha reads as 1.
    const opaque = texture(8, 8, D.D3DFMT_X8R8G8B8, 1, D.D3DUSAGE_RENDERTARGET, D.D3DPOOL_DEFAULT), top = ref<D.IDirect3DSurface8 | null>(null)
    ok(opaque.GetSurfaceLevel(0, top))
    ok(device.SetRenderTarget(top.value, null))
    ok(device.SetRenderTarget(back.value, depth.value))
    device.SetTexture(0, opaque)
    rectangle(0, 40, 8, 48)
    same('not cleared', pixels()(3, 44), [0, 0, 0, 1])
    for (const s of [surface, into, image, front, half, back, depth, top]) s.value!.Release()
    for (const t of [target, copy, small, opaque]) t.Release()
  },

  'buffers: static, dynamic, base vertex, strips, fans, edges'() {
    plain()
    clear(0xff000000)
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG2, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG2 })
    const fvf = D.D3DFVF_XYZRHW | D.D3DFVF_DIFFUSE, stride = D3DXGetFVFVertexSize(fvf), p = new D.D3DPOINTER()
    const quad = (x: number, y: number, c: number, size = 4): { p: number[]; d: number }[] => [[x, y], [x + size, y], [x, y + size], [x + size, y + size]].map(([a, b]) => ({ p: [a!, b!, 0, 1], d: c }))
    const vertices = ref<D.IDirect3DVertexBuffer8 | null>(null), indices = ref<D.IDirect3DIndexBuffer8 | null>(null)
    ok(device.CreateVertexBuffer(16 * stride, 0, fvf, D.D3DPOOL_MANAGED, vertices))
    ok(device.CreateIndexBuffer(12, 0, D.D3DFMT_INDEX16, D.D3DPOOL_MANAGED, indices))
    ok(vertices.value!.Lock(0, 0, p, 0))
    put(fvf, [...quad(0, 0, 0xffff0000), ...quad(8, 0, 0xff00ff00), ...quad(16, 0, 0xff0000ff), ...quad(24, 0, 0xffffff00)], p)
    vertices.value!.Unlock()
    ok(indices.value!.Lock(0, 0, p, 0))
    p.u16.set([0, 1, 2, 2, 1, 3], p.offset >> 1)
    indices.value!.Unlock()
    device.SetVertexShader(fvf)
    device.SetStreamSource(0, vertices.value, stride)
    for (let i = 0; i < 4; i++) {
      device.SetIndices(indices.value, 4 * i)
      ok(device.DrawIndexedPrimitive(D.D3DPT_TRIANGLELIST, 0, 4, 0, 2))
    }
    ok(vertices.value!.Lock(4 * stride, 4 * stride, p, 0))
    put(fvf, quad(8, 8, 0xffff00ff), p)
    vertices.value!.Unlock()
    device.SetIndices(indices.value, 4)
    ok(device.DrawIndexedPrimitive(D.D3DPT_TRIANGLELIST, 0, 4, 3, 1))
    ok(device.DrawPrimitive(D.D3DPT_TRIANGLESTRIP, 12, 2))
    let at = pixels()
    ;[0xffff0000, 0xff00ff00, 0xff0000ff, 0xffffff00].forEach((c, i) => same(`base vertex ${4 * i}`, at(8 * i + 2, 2), asColor(c)))
    same('second triangle', at(11, 11), asColor(0xffff00ff))
    same('not the first', at(8, 8), [0, 0, 0, 1])

    // Many small batches in one dynamic buffer: each is drawn with what it had when it was drawn.
    const moving = ref<D.IDirect3DVertexBuffer8 | null>(null)
    ok(device.CreateVertexBuffer(12 * stride, D.D3DUSAGE_DYNAMIC | D.D3DUSAGE_WRITEONLY, fvf, D.D3DPOOL_DEFAULT, moving))
    device.SetStreamSource(0, moving.value, stride)
    const colors = Array.from({ length: 40 }, () => anyColor() | 0xff000000)
    colors.forEach((c, i) => {
      const first = 4 * (i % 3)
      ok(moving.value!.Lock(first * stride, 4 * stride, p, first ? D.D3DLOCK_NOOVERWRITE : D.D3DLOCK_DISCARD))
      put(fvf, quad((i % 16) * 4, 16 + 4 * Math.floor(i / 16), c >>> 0), p)
      moving.value!.Unlock()
      if (i & 1) {
        device.SetIndices(indices.value, first)
        ok(device.DrawIndexedPrimitive(D.D3DPT_TRIANGLELIST, 0, 4, 0, 2))
      } else ok(device.DrawPrimitive(D.D3DPT_TRIANGLESTRIP, first, 2))
    })
    // a fan, a line, a list of points, edges
    device.DrawPrimitiveUP(D.D3DPT_TRIANGLEFAN, 2, memory, put(fvf, [[40, 0], [48, 0], [48, 8], [40, 8]].map(([x, y]) => ({ p: [x!, y!, 0, 1], d: 0xff00ffff }))))
    device.DrawPrimitiveUP(D.D3DPT_LINELIST, 1, memory, put(fvf, [[50, 4], [60, 4]].map(([x, y]) => ({ p: [x!, y!, 0, 1], d: 0xffffffff }))))
    states({ [D.D3DRS_FILLMODE]: D.D3DFILL_WIREFRAME })
    device.DrawPrimitiveUP(D.D3DPT_TRIANGLELIST, 1, memory, put(fvf, [[40, 30], [60, 30], [40, 46]].map(([x, y]) => ({ p: [x!, y!, 0, 1], d: 0xffffffff }))))
    states({ [D.D3DRS_FILLMODE]: D.D3DFILL_SOLID })
    at = pixels()
    colors.forEach((c, i) => same(`batch ${i}`, at((i % 16) * 4 + 1, 17 + 4 * Math.floor(i / 16)), asColor(c >>> 0)))
    same('fan', at(41, 6), [0, 1, 1, 1])
    same('line', at(55, 4), [1, 1, 1, 1])
    same('edge', at(50, 30), [1, 1, 1, 1])
    same('inside the edges', at(43, 33), [0, 0, 0, 1])
    // flat: the colour of the first corner
    states({ [D.D3DRS_SHADEMODE]: D.D3DSHADE_FLAT })
    device.DrawPrimitiveUP(D.D3DPT_TRIANGLELIST, 1, memory, put(fvf, [[0, 30], [16, 30], [0, 46]].map(([x, y], i) => ({ p: [x!, y!, 0, 1], d: [0xffff0000, 0xff00ff00, 0xff0000ff][i]! }))))
    const flat = pixels()(3, 34)
    if (device.gl.getExtension('WEBGL_provoking_vertex')) same('flat', flat, [1, 0, 0, 1])
    is('flat has one colour', Math.max(...flat.slice(0, 3)), 1)
    for (const b of [vertices, indices, moving]) b.value!.Release()
  },

  'point sprites'() {
    plain()
    clear(0xff000000)
    const picture = Array.from({ length: 16 }, () => (anyColor() | 0xff000000) >>> 0), t = texture(4, 4)
    fill(t, 0, (x, y) => picture[4 * y + x]!)
    device.SetTexture(0, t)
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG1 })
    states({ [D.D3DRS_POINTSPRITEENABLE]: 1, [D.D3DRS_POINTSIZE]: D.FtoDW(16) })
    const fvf = D.D3DFVF_XYZRHW | D.D3DFVF_DIFFUSE
    device.SetVertexShader(fvf)
    ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, put(fvf, [{ p: [15.5, 15.5, 0, 1], d: 0xffffffff }])))
    // By distance: height of the viewport * size / distance
    states({ [D.D3DRS_POINTSCALEENABLE]: 1, [D.D3DRS_POINTSIZE]: D.FtoDW(0.5), [D.D3DRS_POINTSCALE_A]: 0, [D.D3DRS_POINTSCALE_B]: 0, [D.D3DRS_POINTSCALE_C]: D.FtoDW(1) })
    device.SetTransform(D.D3DTS_PROJECTION, Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, -1, 0))
    const own = D.D3DFVF_XYZ | D.D3DFVF_DIFFUSE
    device.SetVertexShader(own)
    ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, put(own, [{ p: [1, 0, 3], d: 0xffffffff }])))
    const at = pixels()
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) same(`texel ${x},${y}`, at(8 + 4 * x + 1, 8 + 4 * y + 2), asColor(picture[4 * y + x]!))
    same('outside', at(7, 8), [0, 0, 0, 1])
    const distance = Math.hypot(1, 3), size = (H * 0.5) / distance, middle = ((1 / 3 + 1) * W) / 2
    let wide = 0
    for (let x = 30; x < W; x++) if (at(x, H / 2)[0] + at(x, H / 2)[1] + at(x, H / 2)[2] > 0) wide++
    is('width by distance', Math.abs(wide - size) <= 1, true)
    is('its middle', at(Math.round(middle), H / 2).slice(0, 3).some(c => c > 0), true)
    // The same point in a viewport a third as high
    clear(0xff000000)
    const viewport = new D.D3DVIEWPORT8()
    Object.assign(viewport, { X: 0, Y: 0, Width: W, Height: H / 3 })
    ok(device.SetViewport(viewport))
    ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, put(own, [{ p: [1, 0, 3], d: 0xffffffff }])))
    const low = pixels()
    wide = 0
    for (let x = 30; x < W; x++) if (low(x, H / 6)[0] + low(x, H / 6)[1] + low(x, H / 6)[2] > 0) wide++
    is('width in a lower viewport', Math.abs(wide - size / 3) <= 1, true)
    ok(device.SetViewport(Object.assign(viewport, { Height: H })))
    t.Release()
  },

  'shaders in the assembly of Direct3D 8'() {
    plain()
    clear(0)
    const vs = ref(0), ps = ref(0)
    const declaration = [D.D3DVSD_STREAM(0), D.D3DVSD_REG(0, D.D3DVSDT_FLOAT3), D.D3DVSD_REG(1, D.D3DVSDT_FLOAT3), D.D3DVSD_REG(2, D.D3DVSDT_D3DCOLOR), D.D3DVSD_REG(7, D.D3DVSDT_FLOAT2), D.D3DVSD_END()]
    // The y of the normal picks one of two places from c8 on. Colour by an angle to a light, coordinates moved.
    ok(device.CreateVertexShader(declaration, assembleShader(`
      vs.1.1
      def c3, 0.5, 0.25, 1, 2
      mov a0.x, v1.y
      add r0, v0, c[a0.x+8]
      m4x4 oPos, r0, c4
      dp3 r1.x, v1, c0
      max r1.x, r1.x, c3.z
      min r1, r1.x, c1
      mul oD0, v2, r1
      mov oD1, c2
      mad oT0.xy, v7, c3.w, c3.xy
      mov oT1, v7
      rcp r2.w, c3.w
      expp r2.z, c3.w
      mov oFog.x, r2.w`), vs, 0))
    ok(device.CreatePixelShader(assembleShader(`
      ps.1.1
      tex t0
      tex t1
      mul r0, v0, t0
      mad_x2_sat r1.rgb, t1, c0, -r0_bx2
      +mov r1.a, 1-v1.b
      lrp r0.rgb, r1.a, r0, r1
      dp3 r1, t0_bx2, c1
      add_d2 r0.rgb, r0, r1
      +mul r0.a, v1, t1`), ps))
    const picture = Array.from({ length: 32 }, anyColor), textures = [texture(4, 4), texture(4, 4)]
    textures.forEach((t, k) => { fill(t, 0, (x, y) => picture[16 * k + 4 * y + x]!); device.SetTexture(k, t) })
    const constants = new Float32Array(40)
    constants.set([0.3, 0.8, 0.1, 0], 0)
    constants.set([0.9, 0.7, 0.8, 1], 4)
    constants.set([0.2, 0.4, 0.6, 0.5], 8)
    constants.set([1, 0, 0, 0.1, 0, 1, 0, -0.2, 0, 0, 1, 0, 0, 0, 0, 1], 16)
    constants.set([0.25, 0, 0, 0, -0.25, 0.5, 0, 0], 32)
    ok(device.SetVertexShaderConstant(0, constants, 10))
    ok(device.SetPixelShaderConstant(0, Float32Array.of(0.5, 0.25, 0.75, 1, 0.3, 0.3, 0.9, 5), 2))
    ok(device.SetVertexShader(vs.value))
    ok(device.SetPixelShader(ps.value))
    const colors: number[] = [], wants: { x: number; y: number; want: Color }[] = []
    for (let n = 0; n < 40; n++) {
      const x = 5 + n, y = 10 + (n & 7), which = n & 1, uv = [((n % 4) + 0.5) / 4, ((n % 3) + 0.5) / 4]
      const place = which ? [-0.25, 0.5] : [0.25, 0]
      const position = [(2 * x) / W - 1 - 0.1 - place[0]!, 1 - (2 * y) / H + 0.2 - place[1]!, 0.5], normal = [0.9, which, 0.2], c = anyColor()
      colors.push(c)
      const f = memory.f32
      f.set([...position, ...normal], 0)
      memory.u32[6] = c
      f.set(uv, 7)
      ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, 36))
      const clamp = (v: number): number => Math.min(1, Math.max(0, v))
      const lit = Math.max(1, 0.27 + which * 0.8 + 0.02), d = asColor(c).map((v, i) => clamp(v * Math.min(lit, [0.9, 0.7, 0.8, 1][i]!)))
      const at = (k: number, u: number, v: number): Color => asColor(picture[16 * k + 4 * (Math.floor(v * 4) & 3) + (Math.floor(u * 4) & 3)]!)
      const t0 = at(0, uv[0]! * 2 + 0.5, uv[1]! * 2 + 0.25), t1 = at(1, uv[0]!, uv[1]!)
      const r0 = d.map((v, i) => v * t0[i]!), r1 = [0, 1, 2].map(i => clamp(2 * (t1[i]! * [0.5, 0.25, 0.75][i]! - (2 * r0[i]! - 1)))), k = 1 - 0.6
      const mixed = [0, 1, 2].map(i => r0[i]! * k + r1[i]! * (1 - k)), dot = [0, 1, 2].reduce((sum, i) => sum + (2 * t0[i]! - 1) * [0.3, 0.3, 0.9][i]!, 0)
      wants.push({ x, y, want: [...mixed.map(v => clamp((v + dot) / 2)), 0.5 * t1[3]] as Color })
    }
    // the fog of the vertex shader over the last ones
    const at = pixels()
    wants.forEach(({ x, y, want }, n) => same(`shader ${n}`, at(x, y), want, 2))
    states({ [D.D3DRS_FOGENABLE]: 1, [D.D3DRS_FOGCOLOR]: 0xffffffff })
    ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, 36))
    const last = wants[39]!
    same('fog', pixels()(last.x, last.y), [...last.want.slice(0, 3).map(v => (v + 1) / 2), last.want[3]], 2)
    is('a shader that makes no sense', device.CreatePixelShader(Uint32Array.of(0xffff0101, 0x1234, 0xffff), ps), D.D3DERR_INVALIDCALL)

    // texbem with the fixed pipeline before it
    states({ [D.D3DRS_FOGENABLE]: 0 })
    device.SetVertexShader(D.D3DFVF_XYZRHW | D.D3DFVF_TEX2)
    ok(device.CreatePixelShader(assembleShader('ps.1.1\ntex t0\ntexbem t1, t0\nmov r0, t1'), ps))
    ok(device.SetPixelShader(ps.value))
    const bump = texture(4, 4, D.D3DFMT_V8U8), signs = [64, 0, 0xc0, 0x2040]
    fill(bump, 0, x => signs[x]!)
    device.SetTexture(0, bump)
    stage(1, { [D.D3DTSS_BUMPENVMAT00]: D.FtoDW(0.5), [D.D3DTSS_BUMPENVMAT01]: 0, [D.D3DTSS_BUMPENVMAT10]: D.FtoDW(0.25), [D.D3DTSS_BUMPENVMAT11]: D.FtoDW(1) })
    signs.forEach((_, i) => ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, put(D.D3DFVF_XYZRHW | D.D3DFVF_TEX2, [{ p: [i, 0, 0, 1], t: [[(i + 0.5) / 4, 0.1], [0.6, 0.6]] }]))))
    const moved = pixels()
    signs.forEach((v, i) => {
      const u = ((v << 24) >> 24) / 127, w = ((v << 16) >> 24) / 127, s = 0.6 + 0.5 * u + 0.25 * w, t = 0.6 + w
      same(`texbem ${i}`, moved(i, 0), asColor(picture[16 + 4 * (Math.floor(t * 4) & 3) + (Math.floor(s * 4) & 3)]!))
    })
    device.SetPixelShader(0)
    for (const t of [...textures, bump]) t.Release()
  },

  'fog of pixels'() {
    plain()
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG2, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG2 })
    clear(0)
    device.SetTransform(D.D3DTS_PROJECTION, Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1.01, 1, 0, 0, -1, 0))
    states({ [D.D3DRS_FOGENABLE]: 1, [D.D3DRS_FOGTABLEMODE]: D.D3DFOG_LINEAR, [D.D3DRS_FOGSTART]: D.FtoDW(2), [D.D3DRS_FOGEND]: D.FtoDW(10), [D.D3DRS_FOGCOLOR]: 0xff00ff00 })
    const fvf = D.D3DFVF_XYZ | D.D3DFVF_DIFFUSE
    device.SetVertexShader(fvf)
    ;[1, 4, 8, 12].forEach((z, i) => ok(device.DrawPrimitiveUP(D.D3DPT_POINTLIST, 1, memory, put(fvf, [{ p: [((2 * i) / W - 1) * z, z, z], d: 0xffff0000 }]))))
    const at = pixels()
    ;[1, 0.75, 0.25, 0].forEach((f, i) => same(`fog ${i}`, at(i, 0), [f, 1 - f, 0, 1]))
  },
}

/** Runs them all; the pictures that were presented go through `shown`. */
export async function run(): Promise<{ name: string; failures: string[] }[]> {
  const canvas = new OffscreenCanvas(W, H)
  const shown: ImageBitmap[] = []
  const screen: Screen = { canvas, present: () => void shown.push(canvas.transferToImageBitmap()) }
  installDirect3D(screen)
  const d3d = D.D3D8.Direct3DCreate8!(D.D3D_SDK_VERSION)!
  const parameters = new D.D3DPRESENT_PARAMETERS(), made = ref<D.IDirect3DDevice8 | null>(null)
  Object.assign(parameters, { BackBufferWidth: W, BackBufferHeight: H, BackBufferFormat: D.D3DFMT_A8R8G8B8, EnableAutoDepthStencil: true, AutoDepthStencilFormat: D.D3DFMT_D24S8 })
  ok(d3d.CreateDevice(0, D.D3DDEVTYPE_HAL, null, 0, parameters, made))
  device = made.value as Device
  const results: { name: string; failures: string[] }[] = []
  const attempt = async (name: string, test: () => void | Promise<void>): Promise<void> => {
    failures = []
    const start = performance.now()
    try {
      await test()
    } catch (e) {
      failures.push(e instanceof Error ? (e.stack ?? e.message) : String(e))
    }
    const error = device.gl.getError()
    console.log(`${name}: ${Math.round(performance.now() - start)} ms, ${device.counts.programs} programs`)
    if (error) failures.push(`WebGL error ${error}`)
    results.push({ name, failures: failures.length > 12 ? [...failures.slice(0, 12), `and ${failures.length - 12} more`] : failures })
  }
  for (const [name, test] of Object.entries(tests)) await attempt(name, test)

  // Where the player has turned the game's textures down the larger ground was black in large pieces: the card counts levels from the first that SetLOD leaves in, so the copy of one was three quarters empty.
  await attempt('the ground is read back whole for a larger one, also with textures turned down', async () => {
    const place = (level: number, x: number, y: number): number => (0xff000000 | 40 * (level + 1) << 16 | y << 8 | x) >>> 0, read: string[] = []
    const { card } = device, own = texture(32, 32, D.D3DFMT_A8R8G8B8, 3) as PlaneTexture, source = { sum: [0, 0] as [number, number], colour: 0, pieces: [{ sum: [1, 2] as [number, number], x: 12, y: 8, size: 16 }], wanted: null, larger: null }
    for (let level = 0; level < 3; level++) fill(own, level, (x, y) => place(level, x, y))
    own.SetLOD(1)
    own.ready()
    own.source = source
    const send = (kind: string, letter: unknown): void => {
      if (kind === 'ask') return queueMicrotask(() => larger?.missing((letter as ToLarger['ask']).id))
      const { order: { scale }, width, height, points } = letter as ToLarger['make'], level = scale > 1 ? 0 : width === 16 ? 1 : 2, [left, top] = level === 0 ? [12, 8] : [0, 0], now = new Uint8Array(points)
      read.push(`${level}: ${width} by ${height}`)
      for (const [x, y] of [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]] as const) same(`level ${level} at ${x},${y}`, [...now.subarray(4 * (y * width + x)).subarray(0, 4)].map(part => part / 255), asColor(place(level, left + x, top + y)), 0)
    }
    const larger = Larger.on(card, { send, expect() {}, isWeak: false } as unknown as LargerWorkers, () => {})
    if (!larger) return // This card has no form for larger pictures.
    larger.setStep(2)
    larger.of(own, source, false)
    for (const end = performance.now() + 10_000; read.length < 3 && performance.now() < end;) {
      await new Promise(resolve => setTimeout(resolve))
      device.lendCard(() => larger.work())
    }
    is('what was read', read.sort().join(', '), '0: 16 by 16, 1: 16 by 16, 2: 8 by 8')
    plain()
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_MIPFILTER]: D.D3DTEXF_POINT })
    device.SetTexture(0, own)
    clear(0)
    rectangle(0, 0, 32, 32, 0xffffffff)
    same('afterwards it is drawn as before', pixels()(0, 0).slice(0, 1), asColor(place(1, 0, 0)).slice(0, 1))
    card.live.delete(larger)
    card.larger = null
    own.source = null
    own.Release()
  })

  await attempt('Present, and the ramp of the screen', async () => {
    plain()
    stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG2, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG2 })
    clear(0xff000000)
    rectangle(0, 0, 10, 5, 0xff804020)
    rectangle(W - 1, H - 1, W, H, 0xff00ff00)
    ok(device.Present(null, null, null, null))
    const ramp = new D.D3DGAMMARAMP()
    for (let i = 0; i < 256; i++) ramp.red[i] = ramp.green[i] = ramp.blue[i] = Math.round(65535 * (i / 255) ** 0.5)
    device.SetGammaRamp(0, ramp)
    ok(device.Present(null, null, null, null))
    const looked = shown.map(bitmap => {
      const page = new OffscreenCanvas(W, H).getContext('2d')!
      page.drawImage(bitmap, 0, 0)
      const { data } = page.getImageData(0, 0, W, H)
      return (x: number, y: number): number[] => Array.from(data.slice(4 * (y * W + x), 4 * (y * W + x) + 4), v => v / 255)
    })
    const [first, second] = looked.slice(-2) as [(x: number, y: number) => number[], (x: number, y: number) => number[]]
    same('upper left', first(9, 4), [0x80 / 255, 0x40 / 255, 0x20 / 255, 1])
    same('beside it', first(10, 5), [0, 0, 0, 1])
    same('lower right', first(W - 1, H - 1), [0, 1, 0, 1])
    same('brighter', second(9, 4), [(0x80 / 255) ** 0.5, (0x40 / 255) ** 0.5, (0x20 / 255) ** 0.5, 1], 2)
    // and drawing goes on afterwards
    rectangle(20, 20, 30, 30, 0xff0000ff)
    same('after it', pixels()(25, 25), [0, 0, 1, 1])
  })

  // The water is laid over the picture by its fourth part, which the shores have written: units that the crate drew with theirs stood in holes of the water.
  await attempt('who borrows the card leaves the fourth part of the picture alone', () => {
    plain()
    clear(0x40ff0000)
    device.lendCard(() => {
      const { gl } = device
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(0, 0, W, H)
      gl.clearColor(0, 1, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
    })
    same('green, and as clear as before', pixels()(9, 9), [0, 1, 0, 0x40 / 255])
    rectangle(20, 20, 30, 30, 0xff0000ff)
    same('the device writes it again', pixels()(25, 25), [0, 0, 1, 1])
  })

  await attempt('a lost context', async () => {
    plain()
    const fvf = D.D3DFVF_XYZRHW | D.D3DFVF_TEX1, stride = D3DXGetFVFVertexSize(fvf), p = new D.D3DPOINTER()
    const picture = texture(4, 4), vertices = ref<D.IDirect3DVertexBuffer8 | null>(null)
    fill(picture, 0, (x, y) => 0xff000000 + 0x3f1f * (4 * y + x))
    ok(device.CreateVertexBuffer(4 * stride, 0, fvf, D.D3DPOOL_MANAGED, vertices))
    ok(vertices.value!.Lock(0, 0, p, 0))
    put(fvf, [[0, 0], [4, 0], [0, 4], [4, 4]].map(([x, y]) => ({ p: [x! - 0.5, y! - 0.5, 0, 1], t: [[x! / 4, y! / 4]] })), p)
    vertices.value!.Unlock()
    const draw = (): void => {
      plain()
      stage(0, { [D.D3DTSS_COLOROP]: D.D3DTOP_SELECTARG1, [D.D3DTSS_ALPHAOP]: D.D3DTOP_SELECTARG1 })
      clear(0xff000000)
      device.SetTexture(0, picture)
      device.SetVertexShader(fvf)
      device.SetStreamSource(0, vertices.value, stride)
      ok(device.DrawPrimitive(D.D3DPT_TRIANGLESTRIP, 0, 2))
      const at = pixels()
      for (let i = 0; i < 16; i++) same(`pixel ${i}`, at(i % 4, i >> 2), asColor(0xff000000 + 0x3f1f * i))
    }
    draw()
    const extension = device.gl.getExtension('WEBGL_lose_context')
    if (!extension) return
    const next = (event: string): Promise<unknown> => new Promise(resolve => canvas.addEventListener(event, resolve, { once: true }))
    const lost = next('webglcontextlost')
    extension.loseContext()
    await lost
    is('lost', device.TestCooperativeLevel(), D.D3DERR_DEVICELOST)
    ok(device.DrawPrimitive(D.D3DPT_TRIANGLESTRIP, 0, 2))
    const restored = next('webglcontextrestored')
    await new Promise(resolve => setTimeout(resolve, 0))
    extension.restoreContext()
    await restored
    is('back', device.TestCooperativeLevel(), D.D3DERR_DEVICENOTRESET)
    const shader = ref(0)
    ok(device.CreatePixelShader(assembleShader('ps.1.1\nmov r0, c0'), shader))
    ok(device.SetPixelShader(shader.value))
    ok(device.Reset(parameters))
    is('reset', device.TestCooperativeLevel(), D.D3D_OK)
    device.GetPixelShader(shader)
    is('a pixel shader after Reset', shader.value, 0)
    draw()
    vertices.value!.Release()
    picture.Release()
  })
  return results
}

Object.assign(globalThis, { run })

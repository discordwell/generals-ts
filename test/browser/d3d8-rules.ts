// What Direct3D 8 gives for one vertex that is drawn as a point of one pixel, worked out in plain numbers: the vertices with lights, fog and made coordinates, then the
// texture stages, the alpha test, the fog and the blending. It knows nothing of how src/browser/d3d8.ts does the same.

import * as D from '../../src/engine/d3d8.ts'

export type Color = [r: number, g: number, b: number, a: number]
export type Texel = (coordinates: number[]) => Color

export interface Vertex { x: number; y: number; z: number; normal: number[]; diffuse?: Color; specular?: Color; sets: number[][] }

export interface State {
  rs: Record<number, number>
  stages: { state: Record<number, number>; texture: Texel | null }[]
  world: number[]
  view: number[]
  projection: number[]
  textureMatrices: number[][]
  material: D.D3DMATERIAL8
  lights: D.D3DLIGHT8[]
}

const clamp = (x: number): number => Math.min(1, Math.max(0, x))
const dot = (a: number[], b: number[]): number => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!
const minus = (a: number[], b: number[]): number[] => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!]
const length = (a: number[]): number => Math.sqrt(dot(a, a))
const normal = (a: number[]): number[] => { const l = length(a); return l ? [a[0]! / l, a[1]! / l, a[2]! / l] : [0, 0, 0] }
const color = (c: number): Color => [((c >>> 16) & 255) / 255, ((c >>> 8) & 255) / 255, (c & 255) / 255, (c >>> 24) / 255]
const of = (c: D.D3DCOLORVALUE): Color => [c.r, c.g, c.b, c.a]
/** A row vector times a matrix */
export const times = (v: number[], m: number[]): number[] => [0, 1, 2, 3].map(c => v[0]! * m[c]! + v[1]! * m[4 + c]! + v[2]! * m[8 + c]! + v[3]! * m[12 + c]!)
const product = (a: number[], b: number[]): number[] => [0, 1, 2, 3].flatMap(r => times(a.slice(4 * r, 4 * r + 4), b))

/** Turns a normal by the inverse of the transposed upper left 3 x 3 of m. */
function turned(n: number[], m: number[]): number[] {
  const at = (r: number, c: number): number => m[4 * r + c]!
  const minor = (r: number, c: number): number => {
    const [r1, r2] = [0, 1, 2].filter(i => i !== r) as [number, number], [c1, c2] = [0, 1, 2].filter(i => i !== c) as [number, number]
    return at(r1, c1) * at(r2, c2) - at(r1, c2) * at(r2, c1)
  }
  const determinant = at(0, 0) * minor(0, 0) - at(0, 1) * minor(0, 1) + at(0, 2) * minor(0, 2)
  return [0, 1, 2].map(c => [0, 1, 2].reduce((sum, r) => sum + n[r]! * (((r + c) % 2 ? -1 : 1) * minor(r, c)) / determinant, 0))
}

/** Whether the colour of a stage comes from its texture. Direct3D switches such a stage off, and all behind it, when it has none. */
function readsTexture(tss: Record<number, number>): boolean {
  const op = tss[D.D3DTSS_COLOROP]!
  const from: number[] = []
  if (op !== D.D3DTOP_SELECTARG2) from.push(tss[D.D3DTSS_COLORARG1]!)
  if (op !== D.D3DTOP_SELECTARG1) from.push(tss[D.D3DTSS_COLORARG2]!)
  if (op === D.D3DTOP_MULTIPLYADD || op === D.D3DTOP_LERP) from.push(tss[D.D3DTSS_COLORARG0]!)
  const always: readonly number[] = [D.D3DTOP_BLENDTEXTUREALPHA, D.D3DTOP_BLENDTEXTUREALPHAPM, D.D3DTOP_BUMPENVMAP, D.D3DTOP_BUMPENVMAPLUMINANCE]
  return always.includes(op) || from.some(arg => (arg & D.D3DTA_SELECTMASK) === D.D3DTA_TEXTURE)
}

export function expected(state: State, vertex: Vertex, under: Color): { color: Color; clip: number[] } {
  const { rs } = state
  const worldView = product(state.world, state.view)
  const eye = times([vertex.x, vertex.y, vertex.z, 1], worldView)
  const clip = times(eye, state.projection)
  let n = turned(vertex.normal, worldView)
  if (rs[D.D3DRS_NORMALIZENORMALS]) n = normal(n)

  // light
  const diffuseOf = vertex.diffuse ?? [1, 1, 1, 1], specularOf = vertex.specular ?? [0, 0, 0, 0]
  let diffuse = diffuseOf as Color, specular = specularOf as Color
  if (rs[D.D3DRS_LIGHTING]) {
    const source = (which: number, material: Color): Color => {
      const from = rs[D.D3DRS_COLORVERTEX] ? rs[which] : D.D3DMCS_MATERIAL
      return from === D.D3DMCS_COLOR1 && vertex.diffuse ? vertex.diffuse : from === D.D3DMCS_COLOR2 && vertex.specular ? vertex.specular : material
    }
    const material = state.material
    const ambientAll = color(rs[D.D3DRS_AMBIENT]!).slice(0, 3), diffuseAll = [0, 0, 0], specularAll = [0, 0, 0]
    for (const light of state.lights) {
      const position = times([light.Position.x, light.Position.y, light.Position.z, 1], state.view)
      const direction = normal(times([light.Direction.x, light.Direction.y, light.Direction.z, 0], state.view))
      let to: number[], strength = 1
      if (light.Type === D.D3DLIGHT_DIRECTIONAL) to = direction.map(x => -x)
      else {
        const way = minus(position, eye), d = length(way)
        to = normal(way)
        strength = d > light.Range ? 0 : 1 / (light.Attenuation0 + light.Attenuation1 * d + light.Attenuation2 * d * d)
        if (light.Type === D.D3DLIGHT_SPOT) {
          const rho = dot(to.map(x => -x), direction), inner = Math.cos(light.Theta / 2), outer = Math.cos(light.Phi / 2)
          strength *= rho > inner ? 1 : rho <= outer ? 0 : ((rho - outer) / (inner - outer)) ** light.Falloff
        }
      }
      const shine = Math.max(0, dot(n, to))
      const half = normal(minus(to, rs[D.D3DRS_LOCALVIEWER] ? normal(eye) : [0, 0, 1]))
      const gloss = Math.min(1, Math.max(0, dot(n, half)))
      for (let i = 0; i < 3; i++) {
        ambientAll[i]! += of(light.Ambient)[i]! * strength
        diffuseAll[i]! += of(light.Diffuse)[i]! * Math.min(1, shine) * strength
        if (shine > 0 && gloss > 0) specularAll[i]! += of(light.Specular)[i]! * gloss ** material.Power * strength
      }
    }
    const d = source(D.D3DRS_DIFFUSEMATERIALSOURCE, of(material.Diffuse)), a = source(D.D3DRS_AMBIENTMATERIALSOURCE, of(material.Ambient))
    const e = source(D.D3DRS_EMISSIVEMATERIALSOURCE, of(material.Emissive)), s = source(D.D3DRS_SPECULARMATERIALSOURCE, of(material.Specular))
    diffuse = [0, 1, 2].map(i => clamp(e[i]! + a[i]! * ambientAll[i]! + d[i]! * diffuseAll[i]!)).concat(clamp(d[3])) as Color
    specular = (rs[D.D3DRS_SPECULARENABLE] ? [0, 1, 2].map(i => clamp(s[i]! * specularAll[i]!)).concat(0) : [0, 0, 0, 0]) as Color
  }

  // fog
  let fog = 1
  if (rs[D.D3DRS_FOGENABLE]) {
    const mode = rs[D.D3DRS_FOGVERTEXMODE]!
    const depth = rs[D.D3DRS_RANGEFOGENABLE] ? length(eye) : Math.abs(eye[2]!)
    const start = D.DWtoF(rs[D.D3DRS_FOGSTART]!), end = D.DWtoF(rs[D.D3DRS_FOGEND]!), density = D.DWtoF(rs[D.D3DRS_FOGDENSITY]!)
    fog = mode === D.D3DFOG_LINEAR ? clamp((end - depth) / (end - start)) : mode === D.D3DFOG_EXP ? Math.exp(-depth * density) : mode === D.D3DFOG_EXP2 ? Math.exp(-((depth * density) ** 2)) : vertex.specular?.[3] ?? 1
  }

  // coordinates of the stages
  const coordinates = state.stages.map(({ state: tss }, i) => {
    const index = tss[D.D3DTSS_TEXCOORDINDEX]!, flags = tss[D.D3DTSS_TEXTURETRANSFORMFLAGS]!, count = flags & 255
    const how = index & 0xffff0000
    let c: number[], used: number
    if (how === D.D3DTSS_TCI_CAMERASPACENORMAL) c = [...n, 1]
    else if (how === D.D3DTSS_TCI_CAMERASPACEPOSITION) c = [...eye.slice(0, 3), 1]
    else if (how === D.D3DTSS_TCI_CAMERASPACEREFLECTIONVECTOR) {
      const to = normal(eye), k = 2 * dot(to, n)
      c = [0, 1, 2].map(j => to[j]! - k * n[j]!).concat(1)
    } else {
      const set = vertex.sets[index & 7] ?? []
      c = [0, 1, 2, 3].map(j => set[j] ?? (j === set.length && j && count ? 1 : 0))
    }
    used = how ? 3 : (vertex.sets[index & 7]?.length ?? 0)
    if (count) {
      c = times(c, state.textureMatrices[i]!).map((x, j) => (j < count ? x : 0))
      used = count
    }
    return flags & D.D3DTTFF_PROJECTED ? c.map(x => x / c[used - 1]!) : c
  })

  // stages
  let current = [...diffuse] as Color, temp: Color = [0, 0, 0, 0]
  const factor = color(rs[D.D3DRS_TEXTUREFACTOR]!)
  let bump: { matrix: number[]; by: Color; bright: number[] | null } | null = null
  for (let i = 0; i < state.stages.length; i++) {
    const { state: tss, texture } = state.stages[i]!
    const op = tss[D.D3DTSS_COLOROP]!
    if (op === D.D3DTOP_DISABLE) break
    if (!texture && readsTexture(tss)) break
    let texel: Color = [0, 0, 0, 1]
    if (texture) {
      const c = coordinates[i]!.slice()
      if (bump) {
        const [m00, m01, m10, m11] = bump.matrix as [number, number, number, number]
        c[0]! += m00 * bump.by[0] + m10 * bump.by[1]
        c[1]! += m01 * bump.by[0] + m11 * bump.by[1]
      }
      texel = texture(c)
      if (bump?.bright) {
        const l = clamp(bump.by[2] * bump.bright[0]! + bump.bright[1]!)
        texel = [texel[0] * l, texel[1] * l, texel[2] * l, texel[3]]
      }
    }
    bump = null
    const argument = (a: number): Color => {
      let c = [diffuse, current, texel, factor, specular, temp][a & 15]!
      if (a & D.D3DTA_COMPLEMENT) c = c.map(x => 1 - x) as Color
      return a & D.D3DTA_ALPHAREPLICATE ? [c[3], c[3], c[3], c[3]] : c
    }
    const doOp = (op: number, a: Color, b: Color, c: Color): Color | null => {
      const each = (f: (a: number, b: number, c: number) => number): Color => [0, 1, 2, 3].map(j => clamp(f(a[j]!, b[j]!, c[j]!))) as Color
      const mix = (k: number): Color => each((a, b) => a * k + b * (1 - k))
      switch (op) {
        case D.D3DTOP_SELECTARG1: return each(a => a)
        case D.D3DTOP_SELECTARG2: return each((_, b) => b)
        case D.D3DTOP_MODULATE: return each((a, b) => a * b)
        case D.D3DTOP_MODULATE2X: return each((a, b) => 2 * a * b)
        case D.D3DTOP_MODULATE4X: return each((a, b) => 4 * a * b)
        case D.D3DTOP_ADD: return each((a, b) => a + b)
        case D.D3DTOP_ADDSIGNED: return each((a, b) => a + b - 0.5)
        case D.D3DTOP_ADDSIGNED2X: return each((a, b) => 2 * (a + b - 0.5))
        case D.D3DTOP_SUBTRACT: return each((a, b) => a - b)
        case D.D3DTOP_ADDSMOOTH: return each((a, b) => a + b - a * b)
        case D.D3DTOP_BLENDDIFFUSEALPHA: return mix(diffuse[3])
        case D.D3DTOP_BLENDTEXTUREALPHA: return mix(texel[3])
        case D.D3DTOP_BLENDFACTORALPHA: return mix(factor[3])
        case D.D3DTOP_BLENDCURRENTALPHA: return mix(current[3])
        case D.D3DTOP_BLENDTEXTUREALPHAPM: return each((a, b) => a + b * (1 - texel[3]))
        case D.D3DTOP_MODULATEALPHA_ADDCOLOR: return each((x, b) => x + a[3] * b)
        case D.D3DTOP_MODULATECOLOR_ADDALPHA: return each((x, b) => x * b + a[3])
        case D.D3DTOP_MODULATEINVALPHA_ADDCOLOR: return each((x, b) => (1 - a[3]) * b + x)
        case D.D3DTOP_MODULATEINVCOLOR_ADDALPHA: return each((x, b) => (1 - x) * b + a[3])
        case D.D3DTOP_DOTPRODUCT3: { const d = 4 * dot(a.map(x => x - 0.5), b.map(x => x - 0.5)); return each(() => d) }
        case D.D3DTOP_MULTIPLYADD: return each((a, b, c) => c + a * b)
        case D.D3DTOP_LERP: return each((a, b, c) => a * c + b * (1 - c))
      }
      return null
    }
    if (op === D.D3DTOP_BUMPENVMAP || op === D.D3DTOP_BUMPENVMAPLUMINANCE) {
      bump = {
        matrix: [0, 1, 2, 3].map(k => D.DWtoF(tss[D.D3DTSS_BUMPENVMAT00 + k]!)), by: texel,
        bright: op === D.D3DTOP_BUMPENVMAPLUMINANCE ? [D.DWtoF(tss[D.D3DTSS_BUMPENVLSCALE]!), D.DWtoF(tss[D.D3DTSS_BUMPENVLOFFSET]!)] : null,
      }
    }
    const rgb = doOp(op, argument(tss[D.D3DTSS_COLORARG1]!), argument(tss[D.D3DTSS_COLORARG2]!), argument(tss[D.D3DTSS_COLORARG0]!))
    const alpha = op === D.D3DTOP_DOTPRODUCT3 ? rgb : doOp(tss[D.D3DTSS_ALPHAOP]!, argument(tss[D.D3DTSS_ALPHAARG1]!), argument(tss[D.D3DTSS_ALPHAARG2]!), argument(tss[D.D3DTSS_ALPHAARG0]!))
    const old = tss[D.D3DTSS_RESULTARG] === D.D3DTA_TEMP ? temp : current
    const result = [...(rgb ?? old).slice(0, 3), (alpha ?? old)[3]] as Color
    if (tss[D.D3DTSS_RESULTARG] === D.D3DTA_TEMP) temp = result
    else current = result
  }

  // behind the stages
  if (rs[D.D3DRS_SPECULARENABLE]) current = [current[0] + specular[0], current[1] + specular[1], current[2] + specular[2], current[3]]
  if (rs[D.D3DRS_FOGENABLE]) {
    const c = color(rs[D.D3DRS_FOGCOLOR]!)
    for (let i = 0; i < 3; i++) current[i] = clamp(current[i]!) * fog + c[i]! * (1 - fog)
  }
  current = current.map(clamp) as Color
  if (rs[D.D3DRS_ALPHATESTENABLE]) {
    const a = Math.round(current[3] * 255), ref = rs[D.D3DRS_ALPHAREF]! & 255
    if (![false, a < ref, a === ref, a <= ref, a > ref, a !== ref, a >= ref, true][rs[D.D3DRS_ALPHAFUNC]! - 1]) return { color: under, clip }
  }
  return { color: blended(rs, current, under), clip }
}

export function blended(rs: Record<number, number>, s: Color, d: Color): Color {
  let result = s
  if (rs[D.D3DRS_ALPHABLENDENABLE]) {
    let from = rs[D.D3DRS_SRCBLEND]!, to = rs[D.D3DRS_DESTBLEND]!
    if (from === D.D3DBLEND_BOTHSRCALPHA) [from, to] = [D.D3DBLEND_SRCALPHA, D.D3DBLEND_INVSRCALPHA]
    if (from === D.D3DBLEND_BOTHINVSRCALPHA) [from, to] = [D.D3DBLEND_INVSRCALPHA, D.D3DBLEND_SRCALPHA]
    const factor = (blend: number): Color => {
      const all = (x: number): Color => [x, x, x, x]
      switch (blend) {
        case D.D3DBLEND_ZERO: return all(0)
        case D.D3DBLEND_ONE: return all(1)
        case D.D3DBLEND_SRCCOLOR: return s
        case D.D3DBLEND_INVSRCCOLOR: return s.map(x => 1 - x) as Color
        case D.D3DBLEND_SRCALPHA: return all(s[3])
        case D.D3DBLEND_INVSRCALPHA: return all(1 - s[3])
        case D.D3DBLEND_DESTALPHA: return all(d[3])
        case D.D3DBLEND_INVDESTALPHA: return all(1 - d[3])
        case D.D3DBLEND_DESTCOLOR: return d
        case D.D3DBLEND_INVDESTCOLOR: return d.map(x => 1 - x) as Color
        case D.D3DBLEND_SRCALPHASAT: { const f = Math.min(s[3], 1 - d[3]); return [f, f, f, 1] }
      }
      throw new Error(`blend ${blend}`)
    }
    const a = factor(from), b = factor(to), op = rs[D.D3DRS_BLENDOP]!
    result = [0, 1, 2, 3].map(i => {
      const x = s[i]! * a[i]!, y = d[i]! * b[i]!
      return clamp(op === D.D3DBLENDOP_ADD ? x + y : op === D.D3DBLENDOP_SUBTRACT ? x - y : op === D.D3DBLENDOP_REVSUBTRACT ? y - x : op === D.D3DBLENDOP_MIN ? Math.min(s[i]!, d[i]!) : Math.max(s[i]!, d[i]!))
    }) as Color
  }
  const write = rs[D.D3DRS_COLORWRITEENABLE]!
  return [0, 1, 2, 3].map(i => (write & (1 << i) ? result[i]! : d[i]!)) as Color
}

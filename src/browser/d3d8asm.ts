// The shaders of the game, vs.1.1 and ps.1.1 to ps.1.3 as Direct3D 8 takes them (a version, instructions with their operands, 0xffff), as GLSL.

import {
  D3DSIO_ADD, D3DSIO_CMP, D3DSIO_CND, D3DSIO_COMMENT, D3DSIO_DEF, D3DSIO_DP3, D3DSIO_DP4, D3DSIO_DST, D3DSIO_END, D3DSIO_EXP, D3DSIO_EXPP, D3DSIO_FRC, D3DSIO_LIT, D3DSIO_LOG,
  D3DSIO_LOGP, D3DSIO_LRP, D3DSIO_M3x2, D3DSIO_M3x3, D3DSIO_M3x4, D3DSIO_M4x3, D3DSIO_M4x4, D3DSIO_MAD, D3DSIO_MAX, D3DSIO_MIN, D3DSIO_MOV, D3DSIO_MUL, D3DSIO_NOP, D3DSIO_RCP,
  D3DSIO_RSQ, D3DSIO_SGE, D3DSIO_SLT, D3DSIO_SUB, D3DSIO_TEX, D3DSIO_TEXBEM, D3DSIO_TEXBEML, D3DSIO_TEXCOORD, D3DSIO_TEXDP3, D3DSIO_TEXDP3TEX, D3DSIO_TEXKILL, D3DSIO_TEXM3x2PAD,
  D3DSIO_TEXM3x2TEX, D3DSIO_TEXM3x3, D3DSIO_TEXM3x3PAD, D3DSIO_TEXM3x3TEX, D3DSIO_TEXREG2AR, D3DSIO_TEXREG2GB, D3DSIO_TEXREG2RGB, D3DVSDT_D3DCOLOR, D3DVSDT_FLOAT1, D3DVSDT_FLOAT2,
  D3DVSDT_FLOAT3, D3DVSDT_FLOAT4, D3DVSDT_SHORT2, D3DVSDT_SHORT4, D3DVSDT_UBYTE4, D3DVSD_TOKEN_CONSTMEM, D3DVSD_TOKEN_STREAM, D3DVSD_TOKEN_STREAMDATA, DWtoF,
} from '../engine/d3d8.ts'
import { bumped, coordinate, fetch, FLAT, KEY, luminance, pixelEnd, pixelHead, PLACE, SAMPLER, STAGES, vertexHead } from './d3d8shaders.ts'

/** How many operands an instruction has, the target included */
const operands = new Map<number, number>([
  [D3DSIO_NOP, 0], [D3DSIO_MOV, 2], [D3DSIO_ADD, 3], [D3DSIO_SUB, 3], [D3DSIO_MAD, 4], [D3DSIO_MUL, 3], [D3DSIO_RCP, 2], [D3DSIO_RSQ, 2], [D3DSIO_DP3, 3], [D3DSIO_DP4, 3],
  [D3DSIO_MIN, 3], [D3DSIO_MAX, 3], [D3DSIO_SLT, 3], [D3DSIO_SGE, 3], [D3DSIO_EXP, 2], [D3DSIO_LOG, 2], [D3DSIO_LIT, 2], [D3DSIO_DST, 3], [D3DSIO_LRP, 4], [D3DSIO_FRC, 2],
  [D3DSIO_M4x4, 3], [D3DSIO_M4x3, 3], [D3DSIO_M3x4, 3], [D3DSIO_M3x3, 3], [D3DSIO_M3x2, 3], [D3DSIO_EXPP, 2], [D3DSIO_LOGP, 2], [D3DSIO_CND, 4], [D3DSIO_CMP, 4], [D3DSIO_DEF, 5],
  [D3DSIO_TEXCOORD, 1], [D3DSIO_TEXKILL, 1], [D3DSIO_TEX, 1], [D3DSIO_TEXBEM, 2], [D3DSIO_TEXBEML, 2], [D3DSIO_TEXREG2AR, 2], [D3DSIO_TEXREG2GB, 2], [D3DSIO_TEXREG2RGB, 2],
  [D3DSIO_TEXM3x2PAD, 2], [D3DSIO_TEXM3x2TEX, 2], [D3DSIO_TEXM3x3PAD, 2], [D3DSIO_TEXM3x3TEX, 2], [D3DSIO_TEXM3x3, 2], [D3DSIO_TEXDP3TEX, 2], [D3DSIO_TEXDP3, 2],
])

interface Instruction { op: number; together: boolean; at: number }

function* instructions(code: Uint32Array): Generator<Instruction> {
  for (let i = 1; i < code.length; ) {
    const token = code[i]!, op = token & 0xffff
    if (op === D3DSIO_END) return
    if (op === D3DSIO_COMMENT) {
      i += 1 + ((token >>> 16) & 0x7fff)
      continue
    }
    const count = operands.get(op)
    if (count === undefined) throw new Error(`Direct3D: instruction ${op} of a shader`)
    yield { op, together: (token & 0x40000000) !== 0, at: i + 1 }
    i += 1 + count
  }
}

const mask = (token: number): string => {
  const bits = (token >>> 16) & 15
  return bits === 15 ? '' : `.${'xyzw'.split('').filter((_, i) => bits & (1 << i)).join('')}`
}

/** The register of a token: its kind stands in bits 28 to 30. */
const kind = (token: number): number => (token >>> 28) & 7
const number = (token: number): number => token & 0x1fff

function source(token: number, name: string): string {
  const swizzle = (token >>> 16) & 0xff
  let s = name
  if (swizzle !== 0xe4) s += `.${[0, 2, 4, 6].map(k => 'xyzw'[(swizzle >> k) & 3]).join('')}`
  switch ((token >>> 24) & 15) {
    case 1: return `(-${s})`
    case 2: return `(${s}-.5)`
    case 3: return `(.5-${s})`
    case 4: return `(2.*${s}-1.)`
    case 5: return `(1.-2.*${s})`
    case 6: return `(1.-${s})`
    case 7: return `(2.*${s})`
    case 8: return `(-2.*${s})`
  }
  return s
}

const plain = (op: number, a: string, b: string, c: string): string | undefined => ({
  [D3DSIO_MOV]: a, [D3DSIO_ADD]: `${a}+${b}`, [D3DSIO_SUB]: `${a}-${b}`, [D3DSIO_MUL]: `${a}*${b}`, [D3DSIO_MAD]: `${a}*${b}+${c}`, [D3DSIO_LRP]: `mix(${c},${b},${a})`,
  [D3DSIO_DP3]: `vec4(dot(${a}.xyz,${b}.xyz))`, [D3DSIO_DP4]: `vec4(dot(${a},${b}))`,
}[op])

const literal = (bits: number): string => {
  const value = DWtoF(bits)
  return Number.isInteger(value) ? `${value}.` : String(value)
}

// ---- vertex shaders

export interface Attribute { register: number; stream: number; offset: number; type: number }

export interface VertexShader {
  attributes: Attribute[]
  /** the registers that the declaration fills: first number and four numbers for each */
  constants: { first: number; values: Float32Array }[]
  /** how many registers of constants are read */
  used: number
  /** the coordinates that it writes, a bit for each */
  coords: number
  source(coords: number, flags: number): string
}

const sizes = { [D3DVSDT_FLOAT1]: 4, [D3DVSDT_FLOAT2]: 8, [D3DVSDT_FLOAT3]: 12, [D3DVSDT_FLOAT4]: 16, [D3DVSDT_D3DCOLOR]: 4, [D3DVSDT_UBYTE4]: 4, [D3DVSDT_SHORT2]: 4, [D3DVSDT_SHORT4]: 8 } as Record<number, number>

export function declaration(tokens: ArrayLike<number>): { attributes: Attribute[]; constants: VertexShader['constants'] } {
  const attributes: Attribute[] = [], constants: VertexShader['constants'] = []
  let stream = 0, offset = 0
  for (let i = 0; i < tokens.length && tokens[i]! >>> 0 !== 0xffffffff; i++) {
    const token = tokens[i]!, what = token >>> 29
    if (what === D3DVSD_TOKEN_STREAM) {
      stream = token & 15
      offset = 0
    } else if (what === D3DVSD_TOKEN_STREAMDATA) {
      if (token & 0x10000000) offset += 4 * ((token >>> 16) & 15)
      else {
        const type = (token >>> 16) & 15
        attributes.push({ register: token & 31, stream, offset, type })
        offset += sizes[type]!
      }
    } else if (what === D3DVSD_TOKEN_CONSTMEM) {
      const count = (token >>> 25) & 15
      constants.push({ first: token & 127, values: Float32Array.from({ length: 4 * count }, (_, k) => DWtoF(tokens[i + 1 + k]!)) })
      i += 4 * count
    }
  }
  return { attributes, constants }
}

export function vertexShader(tokens: ArrayLike<number>, code: Uint32Array): VertexShader {
  const { attributes, constants } = declaration(tokens)
  if (code[0]! >>> 16 !== 0xfffe) throw new Error('Direct3D: not a vertex shader')
  let used = 0, coords = 0, body = ''
  const inputs = new Set<number>(), temporaries = new Set<number>(), defined = new Map<number, string>()

  const register = (token: number, plus = 0): string => {
    const n = number(token) + plus
    switch (kind(token)) {
      case 0: temporaries.add(n); return `r${n}`
      case 1: inputs.add(n); return `v${n}`
      case 2: {
        const own = defined.get(n)
        if (token & 0x2000) {
          used = 96
          return `C[clamp(a0+${n},0,95)]`
        }
        if (own) return own
        used = Math.max(used, n + 1)
        return `C[${n}]`
      }
    }
    throw new Error('Direct3D: a register that a vertex shader cannot read')
  }
  const target = (token: number): string => {
    const n = number(token)
    switch (kind(token)) {
      case 0: temporaries.add(n); return `r${n}`
      case 3: return 'A'
      case 4: return ['P', 'g', 'q'][n]!
      case 5: return ['D', 'S'][n]!
      case 6: coords |= 1 << n; return `o${n}`
    }
    throw new Error('Direct3D: a register that a vertex shader cannot write')
  }

  for (const { op, at } of instructions(code)) {
    if (op === D3DSIO_NOP) continue
    const to = code[at]!
    if (op === D3DSIO_DEF) {
      defined.set(number(to), `vec4(${[1, 2, 3, 4].map(k => literal(code[at + k]!))})`)
      continue
    }
    const count = operands.get(op)! - 1
    const [a = '', b = '', c = ''] = Array.from({ length: count }, (_, k) => source(code[at + 1 + k]!, register(code[at + 1 + k]!)))
    const rows = (columns: 'x' | '', many: number): string => {
      const token = code[at + 2]!, part = columns ? '.xyz' : ''
      return `vec4(${[0, 1, 2, 3].map(k => (k < many ? `dot(${a}${part},${source(token, register(token, k))}${part})` : '0.'))})`
    }
    const value =
      plain(op, a, b, c) ??
      ({
        [D3DSIO_RCP]: () => `vec4(${a}.w==0.?3.4e38:1./${a}.w)`,
        [D3DSIO_RSQ]: () => `vec4(${a}.w==0.?3.4e38:inversesqrt(abs(${a}.w)))`,
        [D3DSIO_MIN]: () => `min(${a},${b})`,
        [D3DSIO_MAX]: () => `max(${a},${b})`,
        [D3DSIO_SLT]: () => `vec4(lessThan(${a},${b}))`,
        [D3DSIO_SGE]: () => `vec4(greaterThanEqual(${a},${b}))`,
        [D3DSIO_EXP]: () => `vec4(exp2(${a}.w))`,
        [D3DSIO_LOG]: () => `vec4(${a}.w==0.?-3.4e38:log2(abs(${a}.w)))`,
        [D3DSIO_EXPP]: () => `vec4(exp2(floor(${a}.w)),fract(${a}.w),exp2(${a}.w),1.)`,
        [D3DSIO_LOGP]: () => `vec4(${a}.w==0.?-3.4e38:log2(abs(${a}.w)))`,
        [D3DSIO_LIT]: () => `vec4(1.,max(${a}.x,0.),${a}.x>0.&&${a}.y>0.?pow(${a}.y,clamp(${a}.w,-127.9961,127.9961)):0.,1.)`,
        [D3DSIO_DST]: () => `vec4(1.,${a}.y*${b}.y,${a}.z,${b}.w)`,
        [D3DSIO_FRC]: () => `fract(${a})`,
        [D3DSIO_M4x4]: () => rows('', 4),
        [D3DSIO_M4x3]: () => rows('', 3),
        [D3DSIO_M3x4]: () => rows('x', 4),
        [D3DSIO_M3x3]: () => rows('x', 3),
        [D3DSIO_M3x2]: () => rows('x', 2),
      } as Record<number, () => string>)[op]?.()
    if (!value) throw new Error(`Direct3D: instruction ${op} of a vertex shader`)
    const name = target(to), m = mask(to)
    if (name === 'A') body += `a0=int(floor((${value}).x));`
    else if (name === 'g' || name === 'q') body += `${name}=(${value}).x;`
    else body += `${name}${m}=(${value})${m};`
  }

  return {
    attributes, constants, used, coords,
    source(coords, flags) {
      const known = new Map(attributes.map(a => [a.register, a]))
      let head = used ? `uniform vec4 C[${used}];` : ''
      let start = 'void main(){vec4 P=vec4(0.),D=vec4(1.),S=vec4(0.);float g=1.,q=1.;int a0=0;'
      for (const n of inputs) {
        const attribute = known.get(n)
        if (!attribute) start += `vec4 v${n}=vec4(0.,0.,0.,1.);`
        else {
          head += `layout(location=${n})in vec4 i${n};`
          start += `vec4 v${n}=i${n}${attribute.type === D3DVSDT_D3DCOLOR ? '.zyxw' : ''};`
        }
      }
      for (const n of temporaries) start += `vec4 r${n}=vec4(0.);`
      let end = 'd=clamp(D,0.,1.);s=clamp(S,0.,1.);f=clamp(g,0.,1.);gl_PointSize=q;'
      for (let i = 0; i < STAGES; i++) {
        if ((this.coords | coords) & (1 << i)) start += `vec4 o${i}=vec4(0.);`
        if (coords & (1 << i)) end += `t${i}=o${i};`
      }
      return `${vertexHead(coords, (flags & FLAT) !== 0)}${head}\n${start}\n${body}\n${end}${PLACE}}`
    },
  }
}

// ---- pixel shaders

export interface PixelShader {
  used: number
  /** the stages whose texture is read, and those whose coordinates are: a bit for each */
  textures: number
  coords: number
  source(key: Int32Array): string
}

export function pixelShader(code: Uint32Array): PixelShader {
  const version = code[0]!
  if (version >>> 16 !== 0xffff || (version & 0xffff) < 0x100 || (version & 0xffff) > 0x103) throw new Error(`Direct3D: pixel shader of version ${version & 0xffff}`)
  const all = [...instructions(code)]
  let used = 0, textures = 0, coords = 0
  const defined = new Map<number, string>()
  for (const { op, at } of all) {
    const bit = 1 << number(code[at]!)
    if (op === D3DSIO_DEF) defined.set(number(code[at]!), `vec4(${[1, 2, 3, 4].map(k => literal(code[at + k]!))})`)
    else if (kind(code[at]!) === 3 && op >= D3DSIO_TEXCOORD) {
      if (op !== D3DSIO_TEXCOORD && op !== D3DSIO_TEXKILL && op !== D3DSIO_TEXM3x2PAD && op !== D3DSIO_TEXM3x3PAD && op !== D3DSIO_TEXM3x3 && op !== D3DSIO_TEXDP3) textures |= bit
      if (op !== D3DSIO_TEXREG2AR && op !== D3DSIO_TEXREG2GB && op !== D3DSIO_TEXREG2RGB) coords |= bit
    } else {
      for (let k = 1; k < operands.get(op)!; k++) {
        const token = code[at + k]!
        if (kind(token) === 2 && !defined.has(number(token))) used = Math.max(used, number(token) + 1)
      }
    }
  }

  const register = (token: number): string => {
    const n = number(token)
    switch (kind(token)) {
      case 0: return `r${n}`
      case 1: return n ? 's' : 'd'
      case 2: return defined.get(n) ?? `Q[${n}]`
      case 3: return `x${n}`
    }
    throw new Error('Direct3D: a register of a pixel shader')
  }

  return {
    used, textures, coords,
    source(key) {
      const flags = key[KEY.PIXEL]!
      const word = (stage: number, which: number): number => key[KEY.STAGE + 3 * stage + which]!
      const type = (stage: number): number => (word(stage, KEY.COLOR) >> 23) & 3 || 1
      let head = `uniform vec4 Q[${Math.max(1, used)}];`, matrices = false, bias = false
      let body = 'void main(){vec4 r0=vec4(0.),r1=vec4(0.),r;vec3 u=vec3(0.);\n'
      // Four are allowed in these versions, and the graphics card has more: the river takes a fifth.
      for (let i = 0; i < STAGES; i++) {
        if (i < 4 || textures & (1 << i)) body += `vec4 x${i}=vec4(0.);`
        if (textures & (1 << i)) head += `uniform highp ${SAMPLER[type(i)]} s${i};`
        if (textures & (1 << i) && word(i, KEY.COORD) & 512) bias = true
      }
      const look = (stage: number, moved = ''): string => fetch(stage, type(stage), flags, word(stage, KEY.COORD), moved)
      const at = (stage: number, where: string): string => `texture(s${stage},${type(stage) === 1 ? `(${where}).xy` : where})`

      for (let n = 0; n < all.length; n++) {
        const { op, at: o } = all[n]!
        if (op === D3DSIO_NOP || op === D3DSIO_DEF) continue
        const to = code[o]!, i = number(to)
        if (op >= D3DSIO_TEXCOORD && op !== D3DSIO_CND && op !== D3DSIO_CMP) {
          const from = operands.get(op) === 2 ? source(code[o + 1]!, register(code[o + 1]!)) : ''
          const c = coordinate(i, flags)
          switch (op) {
            case D3DSIO_TEX: body += `x${i}=${look(i)};`; break
            case D3DSIO_TEXCOORD: body += `x${i}=vec4(clamp(${c}.xyz,0.,1.),1.);`; break
            case D3DSIO_TEXKILL: body += `if(any(lessThan(${c}.xyz,vec3(0.))))discard;`; break
            case D3DSIO_TEXBEM: case D3DSIO_TEXBEML:
              matrices = true
              body += `x${i}=${look(i, bumped(i, from))};`
              if (op === D3DSIO_TEXBEML) body += `x${i}.rgb*=${luminance(i, from)};`
              break
            case D3DSIO_TEXREG2AR: body += `x${i}=${at(i, `${from}.wxx`)};`; break
            case D3DSIO_TEXREG2GB: body += `x${i}=${at(i, `${from}.yzz`)};`; break
            case D3DSIO_TEXREG2RGB: body += `x${i}=${at(i, `${from}.xyz`)};`; break
            case D3DSIO_TEXDP3: body += `x${i}=vec4(dot(${c}.xyz,${from}.xyz));`; break
            case D3DSIO_TEXDP3TEX: body += `x${i}=${at(i, `vec3(dot(${c}.xyz,${from}.xyz),0.,0.)`)};`; break
            case D3DSIO_TEXM3x2PAD: body += `u.x=dot(${c}.xyz,${from}.xyz);`; break
            case D3DSIO_TEXM3x2TEX: body += `u.y=dot(${c}.xyz,${from}.xyz);x${i}=${at(i, 'vec3(u.xy,0.)')};`; break
            case D3DSIO_TEXM3x3PAD: body += `u.${all[n - 1]?.op === D3DSIO_TEXM3x3PAD ? 'y' : 'x'}=dot(${c}.xyz,${from}.xyz);`; break
            case D3DSIO_TEXM3x3TEX: body += `u.z=dot(${c}.xyz,${from}.xyz);x${i}=${at(i, 'u')};`; break
            case D3DSIO_TEXM3x3: body += `u.z=dot(${c}.xyz,${from}.xyz);x${i}=vec4(u,1.);`; break
          }
          body += '\n'
          continue
        }
        const write = (o: number, op: number): { value: string; to: string; part: string } => {
          const to = code[o]!
          const [a = '', b = '', c = ''] = Array.from({ length: operands.get(op)! - 1 }, (_, k) => source(code[o + 1 + k]!, register(code[o + 1 + k]!)))
          let value = plain(op, a, b, c) ?? (op === D3DSIO_CND ? `(${a}.w>.5?${b}:${c})` : op === D3DSIO_CMP ? `mix(${c},${b},vec4(greaterThanEqual(${a},vec4(0.))))` : undefined)
          if (!value) throw new Error(`Direct3D: instruction ${op} of a pixel shader`)
          const shift = (to >>> 24) & 15
          if (shift) value = `(${value})*${{ 1: '2.', 2: '4.', 3: '8.', 15: '.5', 14: '.25', 13: '.125' }[shift] ?? '1.'}`
          if ((to >>> 20) & 1) value = `clamp(${value},0.,1.)`
          return { value, to: register(to), part: mask(to) }
        }
        const first = write(o, op), next = all[n + 1]
        if (next?.together) {
          const second = write(next.at, next.op)
          body += `{vec4 a=${first.value},b=${second.value};${first.to}${first.part}=a${first.part};${second.to}${second.part}=b${second.part};}\n`
          n++
        } else body += `${first.to}${first.part}=(${first.value})${first.part};\n`
      }
      if (matrices) head += `uniform vec4 B[${2 * STAGES}];`
      if (bias) head += `uniform float Y[${STAGES}];`
      const end = pixelEnd(flags)
      return `${pixelHead(flags & 8 ? 0 : coords, (flags & FLAT) !== 0)}${head}${end.head}\n${body}r=r0;${end.body}}`
    },
  }
}

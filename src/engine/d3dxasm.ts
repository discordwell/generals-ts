// D3DXAssembleShader: the text of a shader, vs.1.1 or ps.1.0 to ps.1.3, as the DWORDs that CreateVertexShader and CreatePixelShader take.

import * as D3D from './d3d8types.ts'
import { type D3DCOLOR, D3D_OK, D3DERR_INVALIDCALL, FtoDW, type HRESULT, type IUnknown } from './d3d8.ts'
import type { Ref } from './ref.ts'

export interface ID3DXBuffer extends IUnknown {
  GetBufferPointer(): Uint32Array
  /** in bytes */
  GetBufferSize(): number
}

const common = { nop: D3D.D3DSIO_NOP, mov: D3D.D3DSIO_MOV, add: D3D.D3DSIO_ADD, sub: D3D.D3DSIO_SUB, mad: D3D.D3DSIO_MAD, mul: D3D.D3DSIO_MUL, dp3: D3D.D3DSIO_DP3, dp4: D3D.D3DSIO_DP4, def: D3D.D3DSIO_DEF }
const vertex: Record<string, number> = {
  ...common, rcp: D3D.D3DSIO_RCP, rsq: D3D.D3DSIO_RSQ, min: D3D.D3DSIO_MIN, max: D3D.D3DSIO_MAX, slt: D3D.D3DSIO_SLT, sge: D3D.D3DSIO_SGE, exp: D3D.D3DSIO_EXP, log: D3D.D3DSIO_LOG,
  expp: D3D.D3DSIO_EXPP, logp: D3D.D3DSIO_LOGP, lit: D3D.D3DSIO_LIT, dst: D3D.D3DSIO_DST, frc: D3D.D3DSIO_FRC, m4x4: D3D.D3DSIO_M4x4, m4x3: D3D.D3DSIO_M4x3, m3x4: D3D.D3DSIO_M3x4,
  m3x3: D3D.D3DSIO_M3x3, m3x2: D3D.D3DSIO_M3x2,
}
const pixel: Record<string, number> = {
  ...common, lrp: D3D.D3DSIO_LRP, cnd: D3D.D3DSIO_CND, cmp: D3D.D3DSIO_CMP, tex: D3D.D3DSIO_TEX, texcoord: D3D.D3DSIO_TEXCOORD, texkill: D3D.D3DSIO_TEXKILL, texbem: D3D.D3DSIO_TEXBEM,
  texbeml: D3D.D3DSIO_TEXBEML, texreg2ar: D3D.D3DSIO_TEXREG2AR, texreg2gb: D3D.D3DSIO_TEXREG2GB, texreg2rgb: D3D.D3DSIO_TEXREG2RGB, texm3x2pad: D3D.D3DSIO_TEXM3x2PAD,
  texm3x2tex: D3D.D3DSIO_TEXM3x2TEX, texm3x3pad: D3D.D3DSIO_TEXM3x3PAD, texm3x3tex: D3D.D3DSIO_TEXM3x3TEX, texm3x3: D3D.D3DSIO_TEXM3x3, texdp3tex: D3D.D3DSIO_TEXDP3TEX, texdp3: D3D.D3DSIO_TEXDP3,
}

/** Shifts and the like behind the name of an instruction, as they stand in the target */
const modifiers: Record<string, number> = { _x2: 1 << 24, _x4: 2 << 24, _x8: 3 << 24, _d2: 15 << 24, _d4: 14 << 24, _d8: 13 << 24, _sat: D3D.D3DSPDM_SATURATE }

/** The number of a register, with its kind in bits 28 to 30 */
function register(name: string): number {
  const special: Record<string, number> = {
    opos: D3D.D3DSPR_RASTOUT | D3D.D3DSRO_POSITION, ofog: D3D.D3DSPR_RASTOUT | D3D.D3DSRO_FOG, opts: D3D.D3DSPR_RASTOUT | D3D.D3DSRO_POINT_SIZE,
  }
  if (name in special) return special[name]!
  const m = /^(od|ot|r|v|c|a|t)(\d+)$/.exec(name)
  if (!m) throw new Error(name)
  const kind = { r: D3D.D3DSPR_TEMP, v: D3D.D3DSPR_INPUT, c: D3D.D3DSPR_CONST, a: D3D.D3DSPR_ADDR, t: D3D.D3DSPR_TEXTURE, od: D3D.D3DSPR_ATTROUT, ot: D3D.D3DSPR_TEXCRDOUT }[m[1]!]!
  return kind | Number(m[2])
}

/** This bit is set in each operand. */
const PARAMETER = 0x80000000

const component = (letter: string): number => 'xyzwrgba'.indexOf(letter) & 3

function target(text: string): number {
  const [name, parts = 'xyzw'] = text.split('.')
  let mask = 0
  for (const letter of parts) mask |= 0x10000 << component(letter)
  return PARAMETER | register(name!) | mask
}

function source(text: string): number {
  let modifier: number = D3D.D3DSPSM_NONE, negative = false
  if (text.startsWith('1-')) {
    modifier = D3D.D3DSPSM_COMP
    text = text.slice(2)
  } else if (text.startsWith('-')) {
    negative = true
    modifier = D3D.D3DSPSM_NEG
    text = text.slice(1)
  }
  const extra = /_(bias|bx2|x2)(?=\.|$)/.exec(text)
  if (extra) {
    modifier = { bias: [D3D.D3DSPSM_BIAS, D3D.D3DSPSM_BIASNEG], bx2: [D3D.D3DSPSM_SIGN, D3D.D3DSPSM_SIGNNEG], x2: [D3D.D3DSPSM_X2, D3D.D3DSPSM_X2NEG] }[extra[1]!]![negative ? 1 : 0]!
    text = text.replace(extra[0], '')
  }
  let relative = 0
  const address = /^c\[(?:(\d+)\+)?a0\.x(?:\+(\d+))?\]/.exec(text)
  if (address) {
    relative = D3D.D3DVS_ADDRMODE_RELATIVE
    text = `c${Number(address[1] ?? 0) + Number(address[2] ?? 0)}${text.slice(address[0].length)}`
  } else text = text.replace(/^c\[(\d+)\]/, 'c$1')
  const [name, parts = 'xyzw'] = text.split('.')
  let swizzle = 0
  for (let i = 0; i < 4; i++) swizzle |= component(parts[Math.min(i, parts.length - 1)]!) << (16 + 2 * i)
  return PARAMETER | register(name!) | swizzle | modifier | relative
}

/** The DWORDs of a shader. Throws at what it does not know. */
export function assembleShader(text: string): Uint32Array {
  const out: number[] = []
  let table: Record<string, number> | null = null
  for (const whole of text.split('\n')) {
    let line = whole.replace(/(;|\/\/).*$/, '').trim().toLowerCase()
    if (!line) continue
    const version = /^([vp]s)[._](\d)[._](\d)$/.exec(line)
    if (version) {
      table = version[1] === 'vs' ? vertex : pixel
      out.push(((version[1] === 'vs' ? 0xfffe0000 : 0xffff0000) | (Number(version[2]) << 8) | Number(version[3])) >>> 0)
      continue
    }
    if (!table) throw new Error('a shader begins with its version')
    const together = line.startsWith('+')
    if (together) line = line.slice(1).trim()
    const [, name, rest = ''] = /^(\w+)\s*(.*)$/.exec(line) ?? [undefined, line]
    let op = name!, change = 0
    for (let m; (m = /(_x2|_x4|_x8|_d2|_d4|_d8|_sat)$/.exec(op)); op = op.slice(0, -m[0].length)) change |= modifiers[m[0]]!
    const code = table[op]
    if (code === undefined) throw new Error(`${line}: no such instruction`)
    out.push((code | (together ? D3D.D3DSI_COISSUE : 0)) >>> 0)
    const operands = rest.split(',').map(x => x.replace(/\s+/g, '')).filter(x => x)
    operands.forEach((operand, i) => out.push((i === 0 ? target(operand) | change : op === 'def' ? FtoDW(Number.parseFloat(operand)) : source(operand)) >>> 0))
  }
  out.push(D3D.D3DSIO_END)
  return Uint32Array.from(out)
}

export function D3DXAssembleShader(pSrcData: string, _SrcDataLen: number, _Flags: D3DCOLOR, _ppConstants: null, ppCompiledShader: Ref<ID3DXBuffer | null>, ppCompilationErrors: Ref<string> | null): HRESULT {
  try {
    const code = assembleShader(pSrcData)
    ppCompiledShader.value = { AddRef: () => 1, Release: () => 0, GetBufferPointer: () => code, GetBufferSize: () => code.byteLength }
    return D3D_OK
  } catch (e) {
    if (ppCompilationErrors) ppCompilationErrors.value = String(e)
    return D3DERR_INVALIDCALL
  }
}

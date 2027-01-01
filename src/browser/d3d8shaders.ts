// The fixed pipeline of Direct3D 8 as GLSL. A program follows from a key of a few words: src/browser/d3d8.ts fills it from its state and asks here only for a key that is new.
//
// Between the two halves of a program go: d and s, the two colours; t0 to t7, the texture coordinates of the stages, with the divisor of a projected one in w; f, the fog.
// Shaders of the game (d3d8asm.ts) use the same names, so that each half goes with each other half.

import {
  D3DCMP_ALWAYS, D3DCMP_EQUAL, D3DCMP_GREATER, D3DCMP_GREATEREQUAL, D3DCMP_LESS, D3DCMP_LESSEQUAL, D3DCMP_NEVER, D3DCMP_NOTEQUAL, D3DFOG_EXP, D3DFOG_EXP2, D3DFOG_LINEAR,
  D3DFOG_NONE, D3DFVF_DIFFUSE, D3DFVF_NORMAL, D3DFVF_POSITION_MASK, D3DFVF_PSIZE, D3DFVF_SPECULAR, D3DFVF_TEXCOUNT_MASK, D3DFVF_TEXCOUNT_SHIFT, D3DFVF_XYZRHW, D3DTA_ALPHAREPLICATE,
  D3DTA_COMPLEMENT, D3DTA_CURRENT, D3DTA_DIFFUSE, D3DTA_SELECTMASK, D3DTA_SPECULAR, D3DTA_TEMP, D3DTA_TEXTURE, D3DTA_TFACTOR, D3DTOP_ADD, D3DTOP_ADDSIGNED, D3DTOP_ADDSIGNED2X,
  D3DTOP_ADDSMOOTH, D3DTOP_BLENDCURRENTALPHA, D3DTOP_BLENDDIFFUSEALPHA, D3DTOP_BLENDFACTORALPHA, D3DTOP_BLENDTEXTUREALPHA, D3DTOP_BLENDTEXTUREALPHAPM, D3DTOP_BUMPENVMAP,
  D3DTOP_BUMPENVMAPLUMINANCE, D3DTOP_DISABLE, D3DTOP_DOTPRODUCT3, D3DTOP_LERP, D3DTOP_MODULATE, D3DTOP_MODULATE2X, D3DTOP_MODULATE4X, D3DTOP_MODULATEALPHA_ADDCOLOR,
  D3DTOP_MODULATECOLOR_ADDALPHA, D3DTOP_MODULATEINVALPHA_ADDCOLOR, D3DTOP_MODULATEINVCOLOR_ADDALPHA, D3DTOP_MULTIPLYADD, D3DTOP_SELECTARG1, D3DTOP_SELECTARG2, D3DTOP_SUBTRACT,
} from '../engine/d3d8.ts'

export const STAGES = 8

/** The words of a key. Each stage has three from STAGE on. */
export const KEY = { FVF: 0, VERTEX: 1, PIXEL: 2, VERTEX_SHADER: 3, PIXEL_SHADER: 4, STAGE: 5, COLOR: 0, ALPHA: 1, COORD: 2, WORDS: 5 + 3 * STAGES } as const

// word VERTEX
export const LIGHTING = 1, NORMALIZE = 2, LOCALVIEWER = 4, RANGEFOG = 8, FOG = 16, FLAT = 32, POINTS = 64, POINTSCALE = 128, SPECULAR = 256
/** two bits each: the fog of the vertices, and where the colours of the material come from */
export const FOGVERTEX_SHIFT = 9, DIFFUSE_SHIFT = 11, SPECULAR_SHIFT = 13, AMBIENT_SHIFT = 15, EMISSIVE_SHIFT = 17
/** four bits each: how many lights of each kind are on. They stand in this order in the uniforms. */
export const DIRECTIONAL_SHIFT = 19, POINT_SHIFT = 23, SPOT_SHIFT = 27

// word PIXEL: FOG, FLAT, SPECULAR as above
/** three bits: the comparison of the alpha test less one, so that 7 is none */
export const ALPHAFUNC_SHIFT = 0
export const SPRITE = 8
export const WFOG = 64
export const FOGTABLE_SHIFT = 9
/** The colour is multiplied by G, where there is no fog: `Device.air`. */
export const AIR = 1 << 11

// words of a stage: COLOR and ALPHA hold op, arg1, arg2, arg0 with 5, 6, 6, 6 bits
export const ARG1_SHIFT = 5, ARG2_SHIFT = 11, ARG0_SHIFT = 17
/** in COLOR: 0 no texture, 1 plane, 2 cube, 3 volume */
export const TEXTURE_SHIFT = 23
export const RESULT_TEMP = 1 << 25
// COORD: the set of coordinates (3 bits), how they are made (2), how many come out of the transform (3)
export const GENERATE_SHIFT = 3, COUNT_SHIFT = 5, PROJECTED = 256, LODBIAS = 512

const A0 = 1, A1 = 2, A2 = 4
/** Which arguments an operation looks at. The others do not go into the key. */
export const usedArguments = new Uint8Array(32)
for (let op = D3DTOP_MODULATE; op <= D3DTOP_LERP; op++) usedArguments[op] = A1 | A2
usedArguments[D3DTOP_SELECTARG1] = A1
usedArguments[D3DTOP_SELECTARG2] = A2
usedArguments[D3DTOP_MULTIPLYADD] = usedArguments[D3DTOP_LERP] = A0 | A1 | A2
usedArguments[D3DTOP_BUMPENVMAP] = usedArguments[D3DTOP_BUMPENVMAPLUMINANCE] = 0

/** The key's word for an operation and its arguments. */
export function stageWord(op: number, arg1: number, arg2: number, arg0: number): number {
  const used = usedArguments[op]!
  return op | (used & A1 ? (arg1 & 63) << ARG1_SHIFT : 0) | (used & A2 ? (arg2 & 63) << ARG2_SHIFT : 0) | (used & A0 ? (arg0 & 63) << ARG0_SHIFT : 0)
}

/** Whether a stage samples its texture. */
export function samples(color: number, alpha: number): boolean {
  for (const word of [color, alpha]) {
    const op = word & 31, used = usedArguments[op]!
    if (op === D3DTOP_BLENDTEXTUREALPHA || op === D3DTOP_BLENDTEXTUREALPHAPM || op === D3DTOP_BUMPENVMAP || op === D3DTOP_BUMPENVMAPLUMINANCE) return true
    if (used & A1 && ((word >> ARG1_SHIFT) & D3DTA_SELECTMASK) === D3DTA_TEXTURE) return true
    if (used & A2 && ((word >> ARG2_SHIFT) & D3DTA_SELECTMASK) === D3DTA_TEXTURE) return true
    if (used & A0 && ((word >> ARG0_SHIFT) & D3DTA_SELECTMASK) === D3DTA_TEXTURE) return true
  }
  return false
}

// Where the attributes of a vertex lie. A shader of the game takes register n from location n.
export const POSITION = 0, NORMAL = 1, DIFFUSE = 2, SPECULAR_COLOR = 3, TEXCOORD0 = 4, PSIZE = 12

/** Vectors of four that a light takes in L */
export const LIGHT_VECTORS = 6

const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n'

/** Numbers of coordinates in each set of an FVF: 0 for a set that it lacks */
export function texcoordSizes(fvf: number): number[] {
  const count = (fvf & D3DFVF_TEXCOUNT_MASK) >> D3DFVF_TEXCOUNT_SHIFT
  return Array.from({ length: STAGES }, (_, i) => (i < count ? [2, 3, 4, 1][(fvf >>> (16 + 2 * i)) & 3]! : 0))
}

/** What both vertex halves do with the position: the pixel centres of Direct3D 8 lie half a pixel off, its rows count downwards as those of a texture do, its depth goes from 0 to 1. */
export const PLACE = 'P.xy=vec2(P.x,-P.y)+V.xy*P.w;P.z=2.*P.z-P.w-V.z*P.w;gl_Position=P;'

const varyings = (way: 'in' | 'out', coords: number, flat: boolean): string => {
  let s = `${flat ? 'flat ' : ''}${way} vec4 d;${flat ? 'flat ' : ''}${way} vec4 s;${way} float f;`
  for (let i = 0; i < STAGES; i++) if (coords & (1 << i)) s += `${way} vec4 t${i};`
  return s + '\n'
}
/** `coords`: a bit for each stage whose coordinates the pixel half reads */
export const vertexHead = (coords: number, flat: boolean): string => `${HEAD}invariant gl_Position;uniform vec4 V;\n${varyings('out', coords, flat)}`
export const pixelHead = (coords: number, flat: boolean): string => `${HEAD}out vec4 O;uniform vec4 E;uniform vec4 G;\n${varyings('in', coords, flat)}`

export function fixedVertex(key: Int32Array, coords: number): string {
  const fvf = key[KEY.FVF]!, flags = key[KEY.VERTEX]!
  const rhw = (fvf & D3DFVF_POSITION_MASK) === D3DFVF_XYZRHW
  const lit = (flags & LIGHTING) !== 0
  const sizes = texcoordSizes(fvf)
  const fogMode = (flags >> FOGVERTEX_SHIFT) & 3
  let needEye = lit || (flags & POINTSCALE) !== 0 || ((flags & FOG) !== 0 && fogMode !== D3DFOG_NONE && !rhw), needNormal = lit
  let coordinates = ''
  const uniforms = new Set<string>()
  const read = new Set<number>()

  for (let i = 0; i < STAGES; i++) {
    if (!(coords & (1 << i))) continue
    const word = key[KEY.STAGE + 3 * i + KEY.COORD]!
    const set = word & 7, how = (word >> GENERATE_SHIFT) & 3, transform = rhw ? 0 : (word >> COUNT_SHIFT) & 7
    let count = 4, from: string
    if (how === 0) {
      const size = sizes[set]!
      if (size) read.add(set)
      const parts = ['x', 'y', 'z', 'w'].map((c, k) => (k < size ? `a${set}${size > 1 ? `.${c}` : ''}` : k === size && transform && size ? '1.' : '0.'))
      from = `vec4(${parts})`
      if (!transform) count = size
    } else {
      needEye = true
      if (how !== 2) needNormal = true
      from = how === 1 ? 'vec4(n,1.)' : how === 2 ? 'vec4(e,1.)' : 'vec4(reflect(normalize(e),n),1.)'
      if (!transform) count = 3
    }
    if (transform) {
      uniforms.add(`uniform vec4 X${i}[4];`)
      count = transform
      coordinates += `c=${from};c=vec4(${[0, 1, 2, 3].map(k => (k < count ? `dot(c,X${i}[${k}])` : '0.'))});`
    } else coordinates += `c=${from};`
    if (word & PROJECTED && count) coordinates += `c.w=c.${'xyzw'[count - 1]};`
    coordinates += `t${i}=c;`
  }

  let head = 'layout(location=0)in vec4 p;'
  if (fvf & D3DFVF_NORMAL) head += 'layout(location=1)in vec3 q;'
  if (fvf & D3DFVF_DIFFUSE) head += 'layout(location=2)in vec4 b0;'
  if (fvf & D3DFVF_SPECULAR) head += 'layout(location=3)in vec4 b1;'
  if (fvf & D3DFVF_PSIZE && flags & POINTS) head += `layout(location=${PSIZE})in float z;`
  for (const set of read) head += `layout(location=${TEXCOORD0 + set})in ${['', 'float', 'vec2', 'vec3', 'vec4'][sizes[set]!]} a${set};`
  if (!rhw) head += `uniform vec4 T[${needNormal ? 10 : needEye ? 7 : 4}];`

  const diffuse = fvf & D3DFVF_DIFFUSE ? 'b0.zyxw' : 'vec4(1.)', specular = fvf & D3DFVF_SPECULAR ? 'b1.zyxw' : 'vec4(0.)'
  let body = 'void main(){vec4 c,P;'
  if (rhw) {
    head += 'uniform vec4 R;'
    body += 'float w=p.w==0.?1.:1./p.w;P=vec4(p.xy*R.xy+R.zw,p.z,1.)*w;P.y=-P.y;'
    // A stage can still ask for coordinates from the camera's space, where such a vertex never was.
    if (needEye) body += 'vec3 e=p.xyz,n=vec3(0.);'
  } else {
    body += 'vec4 o=vec4(p.xyz,1.);P=vec4(dot(o,T[0]),dot(o,T[1]),dot(o,T[2]),dot(o,T[3]));'
    if (needEye) body += 'vec3 e=vec3(dot(o,T[4]),dot(o,T[5]),dot(o,T[6]));'
    if (needNormal) {
      body += fvf & D3DFVF_NORMAL ? 'vec3 n=vec3(dot(q,T[7].xyz),dot(q,T[8].xyz),dot(q,T[9].xyz));' : 'vec3 n=vec3(0.);'
      if (flags & NORMALIZE) body += 'n=n==vec3(0.)?n:normalize(n);'
    }
  }

  if (lit) {
    head += 'uniform vec4 M[5];'
    const source = (shift: number, material: string): string => [material, diffuse, specular][(flags >> shift) & 3]!
    const kinds = [(flags >> DIRECTIONAL_SHIFT) & 15, (flags >> POINT_SHIFT) & 15, (flags >> SPOT_SHIFT) & 15]
    const lights = kinds[0]! + kinds[1]! + kinds[2]!
    if (lights) head += `uniform vec4 L[${lights * LIGHT_VECTORS}];`
    body += 'vec3 D=vec3(0.),S=vec3(0.),A=M[4].rgb,h,g;float i,j,k,l;'
    const shine = (flags & SPECULAR) !== 0
    let n = 0
    kinds.forEach((many, kind) => {
      for (let m = 0; m < many; m++, n++) {
        const at = (k: number): string => `L[${n * LIGHT_VECTORS + k}]`
        if (kind === 0) body += `h=${at(4)}.xyz;j=1.;`
        else {
          body += `g=${at(3)}.xyz-e;i=length(g);h=g/i;j=i>${at(3)}.w?0.:1./max(${at(5)}.x+i*(${at(5)}.y+i*${at(5)}.z),1e-30);`
          if (kind === 2) body += `k=dot(-h,${at(4)}.xyz);j*=k>${at(5)}.w?1.:k<=${at(0)}.w?0.:pow((k-${at(0)}.w)/(${at(5)}.w-${at(0)}.w),${at(4)}.w);`
        }
        body += `A+=${at(2)}.rgb*j;l=clamp(dot(n,h),0.,1.);D+=${at(0)}.rgb*(l*j);`
        if (shine) body += `k=clamp(dot(n,normalize(h-${flags & LOCALVIEWER ? 'normalize(e)' : 'vec3(0.,0.,1.)'})),0.,1.);if(k>0.&&l>0.)S+=${at(1)}.rgb*(pow(k,M[2].w)*j);`
      }
    })
    body += `c=${source(DIFFUSE_SHIFT, 'M[0]')};d=clamp(vec4(c.rgb*D+${source(AMBIENT_SHIFT, 'M[1]')}.rgb*A+${source(EMISSIVE_SHIFT, 'M[3]')}.rgb,c.a),0.,1.);`
    body += shine ? `s=vec4(clamp(${source(SPECULAR_SHIFT, 'M[2]')}.rgb*S,0.,1.),0.);` : 's=vec4(0.);'
  } else body += `d=${diffuse};s=${specular};`

  body += 'f=1.;'
  if (flags & FOG) {
    if (rhw || fogMode === D3DFOG_NONE) {
      if (fvf & D3DFVF_SPECULAR) body += 'f=b1.w;'
    } else {
      head += 'uniform vec4 F;'
      body += fog(fogMode, flags & RANGEFOG ? 'length(e)' : 'abs(e.z)')
    }
  }
  body += coordinates
  if (flags & POINTS) {
    head += 'uniform vec4 Z[2];'
    body += `float r=${fvf & D3DFVF_PSIZE ? 'z' : 'Z[0].x'};`
    if (flags & POINTSCALE && !rhw) body += 'float v=length(e);r*=Z[0].w*sqrt(1./(Z[1].x+v*(Z[1].y+v*Z[1].z)));'
    body += 'gl_PointSize=clamp(r,Z[0].y,Z[0].z);'
  }
  // What is transformed already stays in front of everything where its depth is 0 and the bias asks for less.
  const place = rhw ? PLACE.replace('gl_Position', 'P.z=max(P.z,-P.w);gl_Position') : PLACE
  return `${vertexHead(coords, (flags & FLAT) !== 0)}${[...uniforms].join('')}${head}\n${body}${place}}`
}

/** F: the end, one through the way from start to end, the density */
const fog = (mode: number, depth: string): string =>
  mode === D3DFOG_LINEAR ? `f=clamp((F.x-${depth})*F.y,0.,1.);` : mode === D3DFOG_EXP ? `f=exp(-${depth}*F.z);` : mode === D3DFOG_EXP2 ? `f=${depth}*F.z;f=exp(-f*f);` : ''

/** What stands behind all stages and behind a pixel shader: specular, fog, alpha test. `r` is the colour. E.x is the reference of the alpha test, G the colour of the fog. */
export function pixelEnd(flags: number): { head: string; body: string } {
  let head = '', body = ''
  if (flags & SPECULAR) body += 'r.rgb+=s.rgb;'
  if (flags & FOG) {
    const mode = (flags >> FOGTABLE_SHIFT) & 3
    if (mode === D3DFOG_NONE) body += 'r.rgb=mix(G.rgb,clamp(r.rgb,0.,1.),f);'
    else {
      head += 'uniform vec4 F;'
      body += `{float ${fog(mode, flags & WFOG ? '(1./gl_FragCoord.w)' : 'gl_FragCoord.z')}r.rgb=mix(G.rgb,clamp(r.rgb,0.,1.),f);}`
    }
  }
  if (flags & AIR) body += 'r.rgb*=G.rgb;'
  const func = ((flags >> ALPHAFUNC_SHIFT) & 7) + 1
  // Without a condition the compiler would take the output away, which WebGL does not allow.
  if (func === D3DCMP_NEVER) body += 'if(E.x>-1.)discard;'
  else if (func !== D3DCMP_ALWAYS) {
    const not = { [D3DCMP_LESS]: '>=', [D3DCMP_EQUAL]: '!=', [D3DCMP_LESSEQUAL]: '>', [D3DCMP_GREATER]: '<=', [D3DCMP_NOTEQUAL]: '==', [D3DCMP_GREATEREQUAL]: '<' }[func]!
    body += `if(floor(clamp(r.a,0.,1.)*255.+.5)${not}E.x)discard;`
  }
  return { head, body: `${body}O=r;` }
}

export const SAMPLER = ['', 'sampler2D', 'samplerCube', 'sampler3D']

/** The coordinates of stage i, before the projection */
export const coordinate = (i: number, flags: number): string => (flags & SPRITE ? 'vec4(gl_PointCoord.x,1.-gl_PointCoord.y,0.,1.)' : `t${i}`)

/** The texture of stage i at its coordinates, `moved` by a bump map */
export function fetch(i: number, type: number, flags: number, coord: number, moved = ''): string {
  const c = coordinate(i, flags), divide = coord & PROJECTED && !(flags & SPRITE)
  const at = type === 1 ? (divide ? `${c}.xy/${c}.w` : `${c}.xy`) : divide ? `${c}.xyz/${c}.w` : `${c}.xyz`
  const at2 = moved ? (type === 1 ? `${at}+${moved}` : `${at}+vec3(${moved},0.)`) : at
  return `texture(s${i},${at2}${coord & LODBIAS ? `,Y[${i}]` : ''})`
}

/** B holds for each stage the matrix (00, 01, 10, 11), then scale and offset of the brightness. */
export const bumped = (stage: number, texel: string): string => `vec2(dot(${texel}.xy,B[${2 * stage}].xz),dot(${texel}.xy,B[${2 * stage}].yw))`
export const luminance = (stage: number, texel: string): string => `clamp(${texel}.z*B[${2 * stage + 1}].x+B[${2 * stage + 1}].y,0.,1.)`

/** Which stages have a texture and which of the coordinates are read. */
export function fixedStages(key: Int32Array): { textures: number; coords: number } {
  let textures = 0
  for (let i = 0; i < STAGES; i++) {
    const color = key[KEY.STAGE + 3 * i]!
    if ((color & 31) <= D3DTOP_DISABLE) break
    if ((color >> TEXTURE_SHIFT) & 3) textures |= 1 << i
  }
  return { textures, coords: key[KEY.PIXEL]! & SPRITE ? 0 : textures }
}

export function fixedPixel(key: Int32Array): string {
  const flags = key[KEY.PIXEL]!
  const { coords } = fixedStages(key)
  let head = '', body = 'void main(){vec4 r=d,m=vec4(0.),x,a,b,c,g;'
  let bump = '', shade = '', factor = false, matrices = false, bias = false

  for (let i = 0; i < STAGES; i++) {
    const color = key[KEY.STAGE + 3 * i]!, alpha = key[KEY.STAGE + 3 * i + KEY.ALPHA]!, coord = key[KEY.STAGE + 3 * i + KEY.COORD]!
    const op = color & 31, alphaOp = alpha & 31
    if (op <= D3DTOP_DISABLE) break
    const type = (color >> TEXTURE_SHIFT) & 3
    if (type) {
      head += `uniform highp ${SAMPLER[type]} s${i};`
      body += `x=${fetch(i, type, flags, coord, bump)};`
      if (coord & LODBIAS) bias = true
      if (shade) body += `x.rgb*=${shade};`
    } else body += 'x=vec4(0.,0.,0.,1.);'
    bump = shade = ''
    if (op === D3DTOP_BUMPENVMAP || op === D3DTOP_BUMPENVMAPLUMINANCE) {
      matrices = true
      body += 'g=x;'
      bump = bumped(i, 'g')
      if (op === D3DTOP_BUMPENVMAPLUMINANCE) shade = luminance(i, 'g')
    }

    const argument = (word: number, shift: number): string => {
      const arg = (word >> shift) & 63
      const which = arg & D3DTA_SELECTMASK
      if (which === D3DTA_TFACTOR) factor = true
      let s = { [D3DTA_DIFFUSE]: 'd', [D3DTA_CURRENT]: 'r', [D3DTA_TEXTURE]: 'x', [D3DTA_TFACTOR]: 'K', [D3DTA_SPECULAR]: 's', [D3DTA_TEMP]: 'm' }[which] ?? 'vec4(1.)'
      if (arg & D3DTA_COMPLEMENT) s = `(1.-${s})`
      if (arg & D3DTA_ALPHAREPLICATE) s += '.aaaa'
      return s
    }
    const result = (word: number, target: string, mask: string): string => {
      const op = word & 31, used = usedArguments[op]!
      let s = ''
      if (used & A1) s += `a=${argument(word, ARG1_SHIFT)};`
      if (used & A2) s += `b=${argument(word, ARG2_SHIFT)};`
      if (used & A0) s += `c=${argument(word, ARG0_SHIFT)};`
      if (op === D3DTOP_BLENDFACTORALPHA) factor = true
      const formula = {
        [D3DTOP_SELECTARG1]: 'a', [D3DTOP_SELECTARG2]: 'b', [D3DTOP_MODULATE]: 'a*b', [D3DTOP_MODULATE2X]: '2.*a*b', [D3DTOP_MODULATE4X]: '4.*a*b', [D3DTOP_ADD]: 'a+b',
        [D3DTOP_ADDSIGNED]: 'a+b-.5', [D3DTOP_ADDSIGNED2X]: '2.*(a+b-.5)', [D3DTOP_SUBTRACT]: 'a-b', [D3DTOP_ADDSMOOTH]: 'a+b*(1.-a)', [D3DTOP_BLENDDIFFUSEALPHA]: 'mix(b,a,d.a)',
        [D3DTOP_BLENDTEXTUREALPHA]: 'mix(b,a,x.a)', [D3DTOP_BLENDFACTORALPHA]: 'mix(b,a,K.a)', [D3DTOP_BLENDTEXTUREALPHAPM]: 'a+b*(1.-x.a)', [D3DTOP_BLENDCURRENTALPHA]: 'mix(b,a,r.a)',
        [D3DTOP_MODULATEALPHA_ADDCOLOR]: 'a+a.a*b', [D3DTOP_MODULATECOLOR_ADDALPHA]: 'a*b+a.a', [D3DTOP_MODULATEINVALPHA_ADDCOLOR]: 'a+(1.-a.a)*b',
        [D3DTOP_MODULATEINVCOLOR_ADDALPHA]: '(1.-a)*b+a.a', [D3DTOP_DOTPRODUCT3]: 'vec4(4.*dot(a.rgb-.5,b.rgb-.5))', [D3DTOP_MULTIPLYADD]: 'c+a*b', [D3DTOP_LERP]: 'mix(b,a,c)',
      }[op]
      return formula ? `${s}${target}${mask}=clamp(${formula},0.,1.)${mask};` : ''
    }
    const target = color & RESULT_TEMP ? 'm' : 'r'
    if (op === D3DTOP_DOTPRODUCT3 || (color & ((1 << TEXTURE_SHIFT) - 1)) === alpha) body += result(color, target, '')
    else if (alphaOp <= D3DTOP_DISABLE) body += result(color, target, '.rgb')
    else {
      // Both read what stood there before the stage.
      body += `{vec4 u=${target};${result(color, 'u', '.rgb')}${result(alpha, 'u', '.a')}${target}=u;}`
    }
  }
  const end = pixelEnd(flags)
  if (factor) head += 'uniform vec4 K;'
  if (matrices) head += `uniform vec4 B[${2 * STAGES}];`
  if (bias) head += `uniform float Y[${STAGES}];`
  return `${pixelHead(coords, (flags & FLAT) !== 0)}${head}${end.head}\n${body}${end.body}}`
}

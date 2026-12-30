/**
 * Holds the reading of W3D files, the bones and their animations against the reference, bit by bit.
 *
 *   node judge/w3d.ts <folder of GeneralsX> [files] [--first 0] [--fault] [--threads 3]
 *
 * It makes files of its own by chance: trees of bones (the first is an arm of three), animations of every kind, boxes with materials, and all other objects. The
 * reference's own classes read them in a program built from tools/original/w3d.cpp, the port reads them here, and both then ask for the same poses. The folder
 * needs a build that has got as far as compile_commands.json.
 *
 * --fault changes the last bit of one bone in one pose of the port. The comparison has to find it.
 */
import { exec, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { HAnimClass, HAnimComboClass } from '../src/engine/hanim.ts'
import { HCompressedAnimClass } from '../src/engine/hcanim.ts'
import { HMorphAnimClass } from '../src/engine/hmorphanim.ts'
import { HRawAnimClass } from '../src/engine/hrawanim.ts'
import { HTreeClass } from '../src/engine/htree.ts'
import { Matrix3D } from '../src/engine/matrix3d.ts'
import { filtertable } from '../src/engine/motchan.ts'
import { Quaternion } from '../src/engine/quat.ts'
import { Vector3 } from '../src/engine/vector3.ts'
import { WWMath } from '../src/engine/wwmath.ts'
import { ChunkLoadClass, ChunkSaveClass, MemoryFile } from '../src/formats/chunkio.ts'
import type { Struct } from '../src/formats/struct.ts'
import * as W from '../src/formats/w3d.ts'
import * as F from '../src/formats/w3d_file.ts'

const { values: options, positionals } = parseArgs({
  allowPositionals: true, options: { fault: { type: 'boolean' }, first: { type: 'string', default: '0' }, threads: { type: 'string', default: '3' } },
})
if (!positionals[0]) throw new Error('usage: node judge/w3d.ts <folder of GeneralsX> [files] [--first 0] [--fault] [--threads 3]')
const folder = resolve(positionals[0])
const count = Number(positionals[1] ?? 200)
const threads = Number(options.threads)
const work = 'build/w3d'
const fround = Math.fround

// ---- the reference

const ENGINE = [
  'htree', 'pivot', 'hanim', 'hrawanim', 'hcanim', 'hmorphanim', 'motchan', 'hanimmgr', 'htreemgr', 'meshgeometry', 'meshmdl', 'meshmdlio', 'meshmatdesc', 'matinfo',
  'vertmaterial', 'shader', 'w3d_util', 'aabtree', 'hlod', 'hmdldef', 'distlod', 'collect', 'snappts', 'boxrobj', 'nullrobj', 'dazzle', 'ringobj', 'sphereobj',
  'prim_anim', 'part_ldr', 'agg_def', 'rendobj', 'animobj', 'composite', 'texture', 'texturefilter', 'chunkio', 'wwstring', 'realcrc', 'mutex', 'refcount', 'vector', 'matrix3d',
  'matrix3', 'matrix4', 'quat', 'wwmath', 'v3_rnd', 'random', 'slnode', 'nstrdup', 'hash',
]
/** Files into which w3d-inside.cpp has to look, and what is changed in a copy of a file so that it tells what it has. */
const INSIDE = ['motchan', 'hlod', 'collect', 'meshmdlio']
const CHANGED: Record<string, [string, string]> = {
  meshmdlio: ['\tinstall_materials(context);', '\tput_mesh(this, context); return WW3D_ERROR_OK;'],
  vertmaterial: ['\tParse_Mapping_Args(vmat,mapping0_arg_buffer,mapping1_arg_buffer);', '\tput_args(mapping0_arg_buffer, mapping1_arg_buffer);'],
}

/** Builds what is older than its sources. Symbols of the graphics card stay open: nobody calls them. */
async function build(): Promise<string> {
  const program = join(work, 'w3d')
  const [main, within, header, patch] = ['w3d.cpp', 'w3d-inside.cpp', 'w3d.h', 'w3d.patch'].map(f => resolve('tools/original', f)) as [string, string, string, string]
  const time = (f: string): number => (existsSync(f) ? statSync(f).mtimeMs : 0)
  const built = readdirSync(join(folder, 'build')).map(b => join(folder, 'build', b)).find(b => existsSync(join(b, 'compile_commands.json')))
  if (!built) throw new Error(`no folder in ${folder}/build holds compile_commands.json`)
  const commands = JSON.parse(readFileSync(join(built, 'compile_commands.json'), 'utf8')) as { file: string; command: string }[]
  const root = commands.find(c => c.file.endsWith('/WW3D2/htree.cpp'))!.file.replace(/\/Core\/.*/, '')
  const command = (name: string): { file: string; flags: string } => {
    const c = commands.find(e => basename(e.file) === `${name}.cpp` && /\/WWVegas\/(WW3D2|WWLib|WWMath)\//.test(e.file) && !/-DRTS_GENERALS|\/Generals\//.test(e.command))
    if (!c) throw new Error(`the reference does not build ${name}.cpp`)
    const flags = c.command.replaceAll(root, folder).replace(/^\S+/, '').replace(/ -o .*/, '').replace(/ -(O\d|g|flto=auto|fno-fat-lto-objects)(?= )/g, '')
    return { file: c.file.replace(root, folder), flags: `${flags} -w -O0 -fno-access-control` }
  }
  const patched = join(work, 'patched')
  if (time(join(patched, 'done')) < time(patch)) {
    for (const [, f] of readFileSync(patch, 'utf8').matchAll(/^\+\+\+ b\/(\S+)/gm)) {
      mkdirSync(join(patched, f!, '..'), { recursive: true })
      writeFileSync(join(patched, f!), readFileSync(join(folder, f!)))
    }
    execFileSync('patch', ['-s', '-p1', '-i', patch], { cwd: patched })
    writeFileSync(join(patched, 'done'), '')
  }
  const jobs: { name: string; command: string; sources: string[] }[] = ENGINE.map(name => {
    const { file, flags } = command(name)
    const inPatch = join(patched, file.slice(folder.length + 1))
    let source = existsSync(inPatch) ? resolve(inPatch) : file
    const change = CHANGED[name]
    if (change) {
      const text = readFileSync(source, 'latin1')
      if (!text.includes(change[0])) throw new Error(`${name}.cpp lacks ${change[0]}`)
      source = resolve(work, `${name}.cpp`)
      if (time(source) === 0) writeFileSync(source, text.replace(change[0], change[1]), 'latin1')
    }
    const look = INSIDE.includes(name)
    const include = `-include ${header} -I ${resolve(patched, 'Core/Libraries/Source/WWVegas')} ${flags} -I ${join(folder, 'GeneralsMD/Code/Libraries/Source/WWVegas/WW3D2')}`
    return { name, command: `g++ ${include} -c ${look ? `-DIN_${name} '-DSOURCE="${source}"' ${within}` : source}`, sources: look ? [source, within, header, patch] : [source, header, patch] }
  })
  jobs.push({ name: 'main', command: `g++ -include ${header} ${command('hlod').flags} -c ${main}`, sources: [main, header, patch] })
  const math = join(built, '_deps/gamemath-src')
  const c = ['float', 'double', 'common'].flatMap(p => readdirSync(join(math, p)).filter(f => f.endsWith('.c')).map(f => join(math, p, f)))
  jobs.push({ name: 'gamemath', command: `gcc -w -O2 -ffp-contract=off -I ${join(math, 'include')} -I ${join(math, 'common')} -r -nostdlib ${c.join(' ')}`, sources: [] })
  const objects = jobs.map(({ name }) => join(work, `${name}.o`))
  const run = promisify(exec)
  await Promise.all(Array.from({ length: threads }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const object = join(work, `${job.name}.o`)
      if (time(object) <= Math.max(0, ...job.sources.map(time))) await run(`${job.command} -o ${object}`, { maxBuffer: 1 << 26 })
    }
  }))
  if (time(program) < Math.max(...objects.map(time))) {
    execFileSync('g++', ['-no-pie', '-o', program, ...objects, '-Wl,--unresolved-symbols=ignore-all', '-lpthread', '-lm'], { stdio: ['ignore', 'inherit', 'inherit'] })
  }
  return program
}

// ---- chance

let state = 1
function next(): number {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return state >>> 0
}
const below = (n: number): number => next() % n
const chance = (one_in: number): boolean => below(one_in) === 0
const real = (): number => fround(fround(next() | 0) / 268435456)
const pick = <T>(list: readonly T[]): T => list[below(list.length)]!
const many = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i))
const word = (longest: number): string => many(1 + below(longest), () => 'abcdefghKLMNOP0123_ '[below(20)]!).join('')

// ---- files of our own

const encode = (s: string): Uint8Array => Uint8Array.from([...s, '\0'], c => c.charCodeAt(0))
const f32 = (list: readonly number[]): Uint8Array => new Uint8Array(new Float32Array(list).buffer)
const u32 = (list: readonly number[]): Uint8Array => new Uint8Array(new Uint32Array(list).buffer)
const join_ = (...parts: Uint8Array[]): Uint8Array => Uint8Array.from(parts.flatMap(p => [...p]))

/** The bytes of a structure. What is not given is chance: numbers of any size, reals up to 8, names that fit. */
function make(s: Struct, given: Record<string, unknown> = {}): Uint8Array {
  const out = new Uint8Array(s.size)
  const view = new DataView(out.buffer)
  for (const [name, [kind, offset, length]] of Object.entries(s.fields)) {
    const value = given[name]
    if (typeof kind === 'object') out.set(value instanceof Uint8Array ? value : make(kind, value as Record<string, unknown> | undefined), offset)
    else if (kind === 'char') out.set(encode((value as string | undefined) ?? word(length! - 1)).subarray(0, length! - 1), offset)
    else {
      const list = value === undefined ? many(length ?? 1, () => (kind === 'f32' ? real() : next())) : Array.isArray(value) ? (value as number[]) : [value as number]
      list.forEach((x, i) => {
        if (kind === 'f32') view.setFloat32(offset + i * 4, x, true)
        else if (kind === 'u8') view.setUint8(offset + i, x)
        else if (kind === 'u16') view.setUint16(offset + i * 2, x, true)
        else view.setUint32(offset + i * 4, x, true)
      })
    }
  }
  return out
}

type Content = Uint8Array | (() => void)
let save = new ChunkSaveClass(new MemoryFile())
function chunk(id: number, content: Content): void {
  save.Begin_Chunk(id)
  if (typeof content === 'function') content()
  else save.Write(content)
  save.End_Chunk()
}

function rotation(): number[] {
  if (chance(6)) return [0, 0, 0, 1]
  const q = many(4, real)
  const length = Math.hypot(...q) || 1
  return q.map(x => x / length)
}

interface Tree { Name: string; Bones: number }

function hierarchy(Name: string, Bones: number, old: boolean): Tree {
  chunk(F.W3D_CHUNK_HIERARCHY, () => {
    chunk(F.W3D_CHUNK_HIERARCHY_HEADER, make(F.W3dHierarchyStruct, { Version: old ? 0x20000 : F.W3D_CURRENT_HTREE_VERSION, Name, NumPivots: Bones }))
    chunk(F.W3D_CHUNK_PIVOTS, join_(...many(Bones, i => {
      const first = i === 0 && !old
      const ParentIdx = i === 0 ? 0xffffffff : below(i)
      // Some have a name that Alter_Avatar_HTree looks for.
      const Name = first ? 'RootTransform' : chance(4) ? pick([' RIGHTFOREARM', ' LEFTHAND', 'RIGHTINDEX', 'LEFTTHUMB']) : `Bone ${i}`
      return make(F.W3dPivotStruct, { Name, ParentIdx, ...(first && { Translation: { X: 0, Y: 0, Z: 0 }, Rotation: { Q: [0, 0, 0, 1] } }), ...(!first && { Rotation: { Q: rotation() } }) })
    })))
    if (chance(3)) chunk(F.W3D_CHUNK_PIVOT_FIXUPS, f32(many(Bones * 12, real)))
  })
  return { Name, Bones: Bones + (old ? 1 : 0) }
}
/** A shoulder, an elbow and a hand on a line. */
function arm(): Tree {
  chunk(F.W3D_CHUNK_HIERARCHY, () => {
    chunk(F.W3D_CHUNK_HIERARCHY_HEADER, make(F.W3dHierarchyStruct, { Version: F.W3D_CURRENT_HTREE_VERSION, Name: 'arm', NumPivots: 4 }))
    chunk(F.W3D_CHUNK_PIVOTS, join_(...['RootTransform', 'shoulder', 'elbow', 'hand'].map((Name, i) =>
      make(F.W3dPivotStruct, { Name, ParentIdx: i === 0 ? 0xffffffff : i - 1, Translation: { X: i * 2, Y: 0, Z: 0 }, Rotation: { Q: [0, 0, 0, 1] } }))))
  })
  return { Name: 'arm', Bones: 4 }
}

const AXES = [F.ANIM_CHANNEL_X, F.ANIM_CHANNEL_Y, F.ANIM_CHANNEL_Z, F.ANIM_CHANNEL_Q]
/** For most bones some channels, now and then one for a bone that is not there. */
function channels(tree: Tree, write: (Pivot: number, Flags: number, VectorLen: number) => void, bit: (Pivot: number) => void): void {
  for (let bone = 1; bone < tree.Bones; bone++) {
    for (const axis of AXES) if (!chance(3)) write(bone, axis, axis === F.ANIM_CHANNEL_Q ? 4 : 1)
    if (chance(3)) bit(bone)
  }
  if (chance(3)) write(tree.Bones + below(3), pick(AXES.slice(0, 3)), 1)
  if (chance(4)) chunk(0x0bad, u32([1, 2, 3]))
}

function animation(tree: Tree, Name: string, old: boolean): void {
  const NumFrames = 1 + below(40)
  const less = old ? 1 : 0
  chunk(F.W3D_CHUNK_ANIMATION, () => {
    chunk(F.W3D_CHUNK_ANIMATION_HEADER, make(F.W3dAnimHeaderStruct, { Version: old ? 0x20000 : F.W3D_CURRENT_HANIM_VERSION, Name, HierarchyName: tree.Name, NumFrames, FrameRate: pick([15, 30, 60]) }))
    channels(tree, (Pivot, Flags, VectorLen) => {
      const FirstFrame = below(NumFrames)
      const LastFrame = FirstFrame + below(NumFrames - FirstFrame)
      const data = many(LastFrame - FirstFrame + 1, () => (VectorLen === 4 ? rotation() : [real()])).flat()
      const type = VectorLen === 1 && chance(10) ? F.ANIM_CHANNEL_XR + below(3) : Flags
      const extra = chance(4) ? new Uint8Array(4 * below(5)) : new Uint8Array(0)
      chunk(F.W3D_CHUNK_ANIMATION_CHANNEL, join_(make(F.W3dAnimChannelStruct, { FirstFrame, LastFrame, VectorLen, Flags: type, Pivot: Pivot - less, Data: data.slice(0, 1) }), f32(data.slice(1)), extra))
    }, Pivot => {
      const FirstFrame = below(NumFrames)
      const LastFrame = FirstFrame + below(NumFrames - FirstFrame)
      const bits = many((LastFrame - FirstFrame + 8) >> 3, () => below(256))
      chunk(F.W3D_CHUNK_BIT_CHANNEL, join_(make(F.W3dBitChannelStruct, { FirstFrame, LastFrame, Flags: F.BIT_CHANNEL_VIS, Pivot: Pivot - less, DefaultVal: below(2), Data: bits.slice(0, 1) }), Uint8Array.from(bits.slice(1))))
    })
  })
}

function compressed(tree: Tree, Name: string, Flavor: number): void {
  const NumFrames = 2 + below(80)
  chunk(F.W3D_CHUNK_COMPRESSED_ANIMATION, () => {
    chunk(F.W3D_CHUNK_COMPRESSED_ANIMATION_HEADER, make(F.W3dCompressedAnimHeaderStruct, { Version: 1, Name, HierarchyName: tree.Name, NumFrames, FrameRate: pick([15, 30]), Flavor }))
    const times = (): number[] => {
      const list = [0]
      while (list.at(-1)! < NumFrames - 1 && list.length < 12) list.push(list.at(-1)! + 1 + below(9))
      return list
    }
    channels(tree, (Pivot, Flags, VectorLen) => {
      if (Flavor === F.ANIM_FLAVOR_TIMECODED) {
        const packets = times().map((t, i) => join_(u32([(t | (i > 0 && chance(4) ? 0x80000000 : 0)) >>> 0]), f32(VectorLen === 4 ? rotation() : [real()])))
        const data = join_(...packets)
        chunk(F.W3D_CHUNK_COMPRESSED_ANIMATION_CHANNEL, join_(make(F.W3dTimeCodedAnimChannelStruct, { NumTimeCodes: packets.length, Pivot, VectorLen, Flags, Data: [0] }), data.subarray(4)))
      } else {
        const first = f32(VectorLen === 4 ? rotation() : [real()])
        const steps = many((Math.ceil(NumFrames / 16) + 1) * VectorLen, () => Uint8Array.from([chance(5) ? below(9) : 16 + below(240), ...many(8, () => below(256))]))
        const data = join_(first, ...steps, new Uint8Array(3))
        const whole = data.subarray(0, data.length & ~3)
        chunk(F.W3D_CHUNK_COMPRESSED_ANIMATION_CHANNEL, join_(make(F.W3dAdaptiveDeltaAnimChannelStruct, { NumFrames, Pivot, VectorLen, Flags, Scale: pick([0.001, 0.01, 1 / 64]), Data: [...new Uint32Array(whole.slice(0, 4).buffer)] }), whole.subarray(4)))
      }
    }, Pivot => {
      const late = below(3)
      const list = times().map(t => ((t + late) | (chance(2) ? 0x80000000 : 0)) >>> 0)
      chunk(F.W3D_CHUNK_COMPRESSED_BIT_CHANNEL, join_(make(F.W3dTimeCodedBitChannelStruct, { NumTimeCodes: list.length, Pivot, Flags: F.BIT_CHANNEL_VIS, DefaultVal: 1, Data: list.slice(0, 1) }), u32(list.slice(1))))
    })
  })
}

function morphing(tree: Tree, Name: string, poses: string[]): void {
  chunk(F.W3D_CHUNK_MORPH_ANIMATION, () => {
    chunk(F.W3D_CHUNK_MORPHANIM_HEADER, make(F.W3dMorphAnimHeaderStruct, { Version: 1, Name, HierarchyName: tree.Name, FrameCount: 30, FrameRate: 15, ChannelCount: poses.length }))
    for (const pose of poses) {
      chunk(F.W3D_CHUNK_MORPHANIM_CHANNEL, () => {
        chunk(F.W3D_CHUNK_MORPHANIM_POSENAME, encode(`${tree.Name}.${pose}`))
        // A single key has to lie at 0: before it the C++ would read behind the end of the keys.
        const n = 1 + below(8)
        let t = n === 1 ? -1 : below(3) - 1
        chunk(F.W3D_CHUNK_MORPHANIM_KEYDATA, u32(many(n, () => [t += 1 + (n === 1 ? 0 : below(6)), below(30)]).flat()))
      })
    }
    chunk(F.W3D_CHUNK_MORPHANIM_PIVOTCHANNELDATA, u32(many(tree.Bones, () => below(poses.length))))
  })
}

/** A box with the materials of one of the ways that a file can hold them. */
function mesh(tree: Tree): void {
  const V = 8
  const corners = many(V, i => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1].map(x => x * 3))
  const triangles = [[0, 2, 1], [1, 2, 3], [4, 5, 6], [5, 7, 6], [0, 1, 4], [1, 5, 4], [2, 6, 3], [3, 6, 7], [0, 4, 2], [2, 4, 6], [1, 3, 5], [3, 7, 5]]
  const T = triangles.length
  const oldest = chance(5)
  const NumMaterials = oldest ? below(4) : 0
  const skin = chance(3)
  const prelit = !oldest && chance(3) ? pick([F.W3D_MESH_FLAG_PRELIT_VERTEX, F.W3D_MESH_FLAG_PRELIT_LIGHTMAP_MULTI_PASS, F.W3D_MESH_FLAG_PRELIT_UNLIT]) : 0
  const Attributes = (prelit | pick([0, 0x1000, F.W3D_MESH_FLAG_TWO_SIDED, F.W3D_MESH_FLAG_CAST_SHADOW, F.W3D_MESH_FLAG_NPATCHABLE, F.OBSOLETE_W3D_MESH_FLAG_LIGHTMAPPED])
    | (skin ? F.W3D_MESH_FLAG_GEOMETRY_TYPE_SKIN : pick([0, F.W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ALIGNED, F.W3D_MESH_FLAG_GEOMETRY_TYPE_CAMERA_ORIENTED]))) >>> 0
  const shaders = 1 + below(3)
  const materials = 1 + below(3)
  const pictures = below(4)
  const rgba = (n: number): Uint8Array => Uint8Array.from(many(n * 4, () => below(256)))
  /** One number for all, or one for each. Where triangles may lack a picture, some do, now and then all. */
  const ids = (n: number, most: number, none: boolean): Uint8Array => {
    if (chance(2)) return u32([below(most)])
    const rare = none && !chance(4) ? 5 : 1
    return u32(many(n, () => (none && chance(rare) ? 0xffffffff : below(most))))
  }
  const maps = (): void => {
    chunk(F.W3D_CHUNK_MATERIAL_INFO, make(F.W3dMaterialInfoStruct, { PassCount: 1 + below(2), VertexMaterialCount: materials, ShaderCount: shaders, TextureCount: pictures }))
    chunk(F.W3D_CHUNK_SHADERS, join_(...many(shaders, i => make(F.W3dShaderStruct, {
      DepthCompare: 1 + i, DepthMask: below(2), DestBlend: below(7), PriGradient: below(6), SecGradient: below(2), SrcBlend: below(4), Texturing: below(2), DetailColorFunc: below(13),
      DetailAlphaFunc: below(4), AlphaTest: below(2),
    }))))
    chunk(F.W3D_CHUNK_VERTEX_MATERIALS, () => {
      for (let i = 0; i < materials; i++) {
        chunk(F.W3D_CHUNK_VERTEX_MATERIAL, () => {
          chunk(F.W3D_CHUNK_VERTEX_MATERIAL_NAME, encode(`paint ${i}`))
          chunk(F.W3D_CHUNK_VERTEX_MATERIAL_INFO, make(F.W3dVertexMaterialStruct, { Attributes: 0 }))
          if (chance(2)) chunk(F.W3D_CHUNK_VERTEX_MAPPER_ARGS0, encode('UPerSec=0.5\r\nVPerSec=1'))
          if (chance(3)) chunk(F.W3D_CHUNK_VERTEX_MAPPER_ARGS1, encode('Speed=2'))
        })
      }
    })
    if (pictures) {
      chunk(F.W3D_CHUNK_TEXTURES, () => {
        for (let i = 0; i < pictures; i++) {
          chunk(F.W3D_CHUNK_TEXTURE, () => {
            chunk(F.W3D_CHUNK_TEXTURE_NAME, encode(`checks${i}.tga`))
            if (chance(2)) chunk(F.W3D_CHUNK_TEXTURE_INFO, make(F.W3dTextureInfoStruct, { Attributes: pick([0, 4, 8, 0x18, 0x40]) }))
          })
        }
      })
    }
    for (let pass = below(2); pass >= 0; pass--) {
      chunk(F.W3D_CHUNK_MATERIAL_PASS, () => {
        for (let twice = chance(4) ? 2 : 1; twice > 0; twice--) {
          chunk(F.W3D_CHUNK_VERTEX_MATERIAL_IDS, ids(V, materials, false))
          chunk(F.W3D_CHUNK_SHADER_IDS, ids(T, shaders, false))
          if (chance(2)) chunk(F.W3D_CHUNK_DCG, rgba(V))
          if (chance(3)) chunk(F.W3D_CHUNK_DIG, rgba(V))
          if (chance(5)) chunk(F.W3D_CHUNK_SCG, rgba(V))
        }
        for (let stage = below(3); stage > 0 && pictures; stage--) {
          chunk(F.W3D_CHUNK_TEXTURE_STAGE, () => {
            for (let twice = chance(4) ? 2 : 1; twice > 0; twice--) {
              chunk(F.W3D_CHUNK_TEXTURE_IDS, ids(T, pictures, true))
              chunk(chance(5) ? F.W3D_CHUNK_TEXCOORDS : F.W3D_CHUNK_STAGE_TEXCOORDS, f32(many((V + below(3)) * 2, real)))
            }
            if (chance(4)) chunk(F.W3D_CHUNK_PER_FACE_TEXCOORD_IDS, u32(many(T * 3, () => below(V))))
          })
        }
      })
    }
  }
  chunk(F.W3D_CHUNK_MESH, () => {
    chunk(F.W3D_CHUNK_MESH_HEADER3, make(F.W3dMeshHeader3Struct, {
      Version: oldest ? 0x20000 : F.W3D_CURRENT_MESH_VERSION, Attributes, MeshName: 'box', ContainerName: chance(4) ? '' : tree.Name, NumTris: T, NumVertices: V, SortLevel: pick([0, 0, 5]),
      NumMaterials,
    }))
    for (let texts = below(3); texts > 0; texts--) chunk(F.W3D_CHUNK_MESH_USER_TEXT, encode(`a box = of wood ${texts}\n`))
    // One in ten lacks its last corner, and the rest of the file is then not read.
    chunk(F.W3D_CHUNK_VERTICES, f32(corners.slice(0, chance(10) ? 7 : 8).flat()))
    chunk(chance(4) ? F.W3D_CHUNK_SURRENDER_NORMALS : F.W3D_CHUNK_VERTEX_NORMALS, f32(many(V * 3, real)))
    chunk(F.W3D_CHUNK_TRIANGLES, join_(...triangles.map(Vindex => make(F.W3dTriStruct, { Vindex, Attributes: below(32) }))))
    if (chance(2)) chunk(F.W3D_CHUNK_VERTEX_SHADE_INDICES, u32(many(V, () => below(V))))
    if (skin) chunk(F.W3D_CHUNK_VERTEX_INFLUENCES, join_(...many(V, () => make(F.W3dVertInfStruct, { BoneIdx: below(tree.Bones) }))))
    if (oldest) {
      chunk(F.W3D_CHUNK_TEXCOORDS, f32(many(V * 2, real)))
      if (chance(2)) chunk(F.W3D_CHUNK_VERTEX_COLORS, rgba(V))
    }
    if (NumMaterials) {
      const map = (id: number): void => chunk(id, () => {
        chunk(F.W3D_CHUNK_MAP3_FILENAME, encode(`${word(8)}.tga`))
        chunk(F.W3D_CHUNK_MAP3_INFO, make(F.W3dMap3Struct))
      })
      chunk(F.W3D_CHUNK_MATERIALS3, () => {
        for (let i = 0; i < NumMaterials; i++) {
          chunk(F.W3D_CHUNK_MATERIAL3, () => {
            chunk(F.W3D_CHUNK_MATERIAL3_NAME, encode(`paint ${i}`))
            chunk(F.W3D_CHUNK_MATERIAL3_INFO, make(F.W3dMaterial3Struct, { Attributes: below(2), ...(chance(2) && { DiffuseColor: { R: 0, G: 0, B: 0 } }) }))
            if (!chance(3)) map(F.W3D_CHUNK_MATERIAL3_DC_MAP)
            if (chance(4)) map(F.W3D_CHUNK_MATERIAL3_SC_MAP)
            if (chance(2)) map(F.W3D_CHUNK_MATERIAL3_SI_MAP)
          })
        }
      })
      chunk(F.W3D_CHUNK_PER_TRI_MATERIALS, new Uint8Array(Uint16Array.from(many(T, () => below(NumMaterials))).buffer))
    } else if (prelit) {
      chunk(F.W3D_CHUNK_PRELIT_UNLIT, maps)
      if (prelit !== F.W3D_MESH_FLAG_PRELIT_UNLIT) chunk(prelit === F.W3D_MESH_FLAG_PRELIT_VERTEX ? F.W3D_CHUNK_PRELIT_VERTEX : F.W3D_CHUNK_PRELIT_LIGHTMAP_MULTI_PASS, maps)
    } else maps()
    if (chance(2)) {
      chunk(F.W3D_CHUNK_AABTREE, () => {
        chunk(F.W3D_CHUNK_AABTREE_HEADER, make(F.W3dMeshAABTreeHeader, { NodeCount: 3, PolyCount: T }))
        chunk(F.W3D_CHUNK_AABTREE_POLYINDICES, u32(many(T, i => i)))
        chunk(F.W3D_CHUNK_AABTREE_NODES, join_(...many(3, () => make(F.W3dMeshAABTreeNode))))
      })
    }
    if (chance(4)) chunk(F.W3D_CHUNK_DEFORM, u32([0]))
  })
}

function hlod(tree: Tree): void {
  const array = (id: number, n: number): void => chunk(id, () => {
    chunk(F.W3D_CHUNK_HLOD_SUB_OBJECT_ARRAY_HEADER, make(F.W3dHLodArrayHeaderStruct, { ModelCount: n }))
    for (let i = 0; i < n; i++) chunk(F.W3D_CHUNK_HLOD_SUB_OBJECT, make(F.W3dHLodSubObjectStruct, { BoneIndex: below(tree.Bones) }))
  })
  const LodCount = 1 + below(3)
  chunk(F.W3D_CHUNK_HLOD, () => {
    chunk(F.W3D_CHUNK_HLOD_HEADER, make(F.W3dHLodHeaderStruct, { LodCount, HierarchyName: tree.Name }))
    for (let i = 0; i < LodCount - (chance(8) ? 1 : 0); i++) array(F.W3D_CHUNK_HLOD_LOD_ARRAY, below(4))
    if (chance(2)) array(F.W3D_CHUNK_HLOD_AGGREGATE_ARRAY, below(3))
    if (chance(2)) array(F.W3D_CHUNK_HLOD_PROXY_ARRAY, below(3))
  })
}

function others(tree: Tree): void {
  const points = (): void => chunk(F.W3D_CHUNK_POINTS, f32(many(3 * (1 + below(3)), real)))
  const nodes = 1 + below(3)
  chunk(F.W3D_CHUNK_HMODEL, () => {
    chunk(F.W3D_CHUNK_HMODEL_HEADER, make(F.W3dHModelHeaderStruct, { Version: pick([0x20000, F.W3D_CURRENT_HMODEL_VERSION]), HierarchyName: tree.Name, NumConnections: nodes }))
    for (let i = 0; i < nodes; i++) chunk(F.W3D_CHUNK_NODE + below(3), make(F.W3dHModelNodeStruct, { PivotIdx: chance(4) ? 65535 : below(tree.Bones) }))
    if (chance(2)) points()
  })
  chunk(F.W3D_CHUNK_COLLECTION, () => {
    chunk(F.W3D_CHUNK_COLLECTION_HEADER, make(F.W3dCollectionHeaderStruct, { RenderObjectCount: 2 }))
    for (let i = 0; i < 2; i++) chunk(F.W3D_CHUNK_COLLECTION_OBJ_NAME, encode(word(20)))
    const name = word(20)
    chunk(F.W3D_CHUNK_PLACEHOLDER, join_(make(F.W3dPlaceholderStruct, { name_len: name.length }), encode(name)))
    if (chance(2)) points()
  })
  chunk(F.W3D_CHUNK_LODMODEL, () => {
    chunk(F.W3D_CHUNK_LODMODEL_HEADER, make(F.W3dLODModelHeaderStruct, { NumLODs: nodes }))
    for (let i = 0; i < nodes; i++) chunk(F.W3D_CHUNK_LOD, make(F.W3dLODStruct))
  })
  chunk(F.W3D_CHUNK_AGGREGATE, () => {
    chunk(F.W3D_CHUNK_AGGREGATE_HEADER, make(F.W3dAggregateHeaderStruct))
    chunk(F.W3D_CHUNK_AGGREGATE_INFO, join_(make(F.W3dAggregateInfoStruct, { SubobjectCount: chance(5) ? nodes + 1 : nodes }), ...many(nodes, () => make(F.W3dAggregateSubobjectStruct))))
    chunk(F.W3D_CHUNK_TEXTURE_REPLACER_INFO, u32([0]))
    if (chance(2)) chunk(F.W3D_CHUNK_AGGREGATE_CLASS_INFO, make(F.W3dAggregateMiscInfo))
  })
  chunk(F.W3D_CHUNK_BOX, make(F.W3dBoxStruct))
  chunk(F.W3D_CHUNK_NULL_OBJECT, make(F.W3dNullObjectStruct))
  chunk(F.W3D_CHUNK_DAZZLE, () => {
    chunk(F.W3D_CHUNK_DAZZLE_NAME, encode(word(20)))
    chunk(F.W3D_CHUNK_DAZZLE_TYPENAME, encode('SPARK'))
  })
  const channel = (id: number, width: number): void => chunk(id, () => chunk(0x03150809, () => {
    for (let i = 0; i < nodes; i++) {
      save.Begin_Micro_Chunk(chance(5) ? 2 : 1)
      save.Write(f32(many(width + 1 + (chance(5) ? 1 : 0), real)))
      save.End_Micro_Chunk()
    }
  }))
  chunk(F.W3D_CHUNK_RING, () => {
    chunk(1, make(F.W3dRingStruct))
    for (const [i, width] of [3, 1, 2, 2].entries()) if (chance(2)) channel(2 + i, width)
  })
  chunk(F.W3D_CHUNK_SPHERE, () => {
    chunk(1, make(F.W3dSphereStruct))
    for (const [i, width] of [3, 1, 3, 5].entries()) if (chance(2)) channel(2 + i, width)
  })
  const Version = pick([0x20000, 0x20001])
  const keys = (s: Struct, n: number): Uint8Array[] => many(n, () => make(s))
  chunk(F.W3D_CHUNK_EMITTER, () => {
    chunk(F.W3D_CHUNK_EMITTER_HEADER, make(F.W3dEmitterHeaderStruct, { Version }))
    const user = encode(word(9))
    chunk(F.W3D_CHUNK_EMITTER_USER_DATA, join_(make(F.W3dEmitterUserInfoStruct, { SizeofStringParam: user.length, StringParam: '' }), user))
    chunk(F.W3D_CHUNK_EMITTER_INFO, make(F.W3dEmitterInfoStruct))
    chunk(F.W3D_CHUNK_EMITTER_INFOV2, make(F.W3dEmitterInfoStructV2))
    const [c, o, z] = [1 + below(3), 1 + below(3), 1 + below(3)]
    chunk(F.W3D_CHUNK_EMITTER_PROPS, join_(make(F.W3dEmitterPropertyStruct, { ColorKeyframes: c, OpacityKeyframes: o, SizeKeyframes: z }),
      ...keys(F.W3dEmitterColorKeyframeStruct, c), ...keys(F.W3dEmitterOpacityKeyframeStruct, o), ...keys(F.W3dEmitterSizeKeyframeStruct, z)))
    if (chance(2)) chunk(F.W3D_CHUNK_EMITTER_LINE_PROPERTIES, make(F.W3dEmitterLinePropertiesStruct))
    const list = (id: number, header: Struct, key: Struct): void => {
      if (chance(2)) return
      const n = below(3)
      chunk(id, join_(make(header, { KeyframeCount: n }), ...keys(key, n + (chance(12) ? 0 : 1))))
    }
    list(F.W3D_CHUNK_EMITTER_ROTATION_KEYFRAMES, F.W3dEmitterRotationHeaderStruct, F.W3dEmitterRotationKeyframeStruct)
    list(F.W3D_CHUNK_EMITTER_FRAME_KEYFRAMES, F.W3dEmitterFrameHeaderStruct, F.W3dEmitterFrameKeyframeStruct)
    list(F.W3D_CHUNK_EMITTER_BLUR_TIME_KEYFRAMES, F.W3dEmitterBlurTimeHeaderStruct, F.W3dEmitterBlurTimeKeyframeStruct)
    if (chance(2)) chunk(F.W3D_CHUNK_EMITTER_EXTRA_INFO, make(F.W3dEmitterExtraInfoStruct))
  })
}

function file(seed: number): Uint8Array {
  state = (0x9e3779b9 ^ Math.imul(seed + 1, 2654435761)) | 0 || 1
  save = new ChunkSaveClass(new MemoryFile())
  const old = seed % 5 === 4
  const tree = seed === 0 ? arm() : hierarchy(`tree ${seed}`, 2 + below(10), old)
  if (chance(2)) hierarchy('second', tree.Bones - (old ? 1 : 0), old)
  animation(tree, 'raw', old)
  compressed(tree, 'timed', F.ANIM_FLAVOR_TIMECODED)
  compressed(tree, 'delta', F.ANIM_FLAVOR_ADAPTIVE_DELTA)
  if (chance(2)) animation(tree, 'raw too', old)
  if (chance(2)) {
    morphing(tree, 'morph', ['raw', 'timed'])
    if (chance(3)) morphing(tree, 'morph of a morph', ['morph', 'delta'])
  }
  if (chance(4)) animation({ Name: 'nobody', Bones: 3 }, 'lost', false)
  mesh(tree)
  mesh(tree)
  hlod(tree)
  others(tree)
  if (chance(2)) chunk(0x0bad, u32([1, 2, 3]))
  return save.File.contents()
}

// ---- the port: the same lines as tools/original/w3d.cpp

const F32 = new Float32Array(1)
const U32 = new Uint32Array(F32.buffer)

interface Line { what: string; words: number[] }

function port(bytes: Uint8Array, fault: boolean): Line[] {
  const lines: Line[] = []
  let words: number[] = []
  const int = (...list: number[]): void => { for (const n of list) words.push(n >>> 0) }
  const float = (...list: number[]): void => {
    for (const f of list) {
      F32[0] = f
      words.push(f !== f ? 0x7fc00000 : U32[0]!)
    }
  }
  const str = (s: string): void => { for (let i = 0; i < s.length; i++) words.push(s.charCodeAt(i)); words.push(0) }
  const flag = (b: boolean): void => int(b ? 1 : 0)
  const vec = (v: { X: number; Y: number; Z: number }): void => float(v.X, v.Y, v.Z)
  const say = (what: string): void => { lines.push({ what, words }); words = [] }
  /** All fields of a structure in their order. */
  const all = (s: Struct, value: Record<string, unknown>): void => {
    for (const [name, [kind, , length]] of Object.entries(s.fields)) {
      const v = value[name]
      if (typeof kind === 'object') all(kind, v as Record<string, unknown>)
      else if (kind === 'char') str(v as string)
      else (kind === 'f32' ? float : int)(...(length ? (v as ArrayLike<number> & Iterable<number>) : [v as number]))
    }
  }
  const matrix = (): Matrix3D => {
    const m = new Matrix3D()
    for (let i = 0; i < 12; i++) m.Row[i] = real()
    return m
  }

  const trees: HTreeClass[] = []
  const anims: HAnimClass[] = []
  const Get_HTree = (name: string): HTreeClass | null => trees.find(t => t.Get_Name().toLowerCase() === name.toLowerCase()) ?? null
  const Get_HAnim = (name: string): HAnimClass | null => anims.find(a => a.Get_Name().toLowerCase() === name.toLowerCase()) ?? null

  const putTree = (t: HTreeClass): void => {
    str(t.Get_Name())
    int(t.Num_Pivots())
    float(t['ScaleFactor'])
    for (let i = 0; i < t.Num_Pivots(); i++) {
      str(t.Get_Bone_Name(i))
      int(t.Get_Parent_Index(i))
      float(...t['Pivot'][i]!.BaseTransform.Row)
    }
  }
  const pose = (what: string, t: HTreeClass): void => {
    for (let i = 0; i < t.Num_Pivots(); i++) {
      float(...t.Get_Transform(i).Row)
      flag(t.Get_Visibility(i))
    }
    say(what)
  }
  const animation = (a: HAnimClass, code: number): void => {
    int(code)
    if (!code) {
      str(a.Get_Name())
      str(a.Get_HName())
      int(a.Get_Num_Frames())
      float(a.Get_Frame_Rate(), a.Get_Total_Time())
      int(a.Get_Num_Pivots())
      for (let i = 0; i < a.Get_Num_Pivots(); i++) {
        const has = [a.Is_Node_Motion_Present(i), a.Has_X_Translation(i), a.Has_Y_Translation(i), a.Has_Z_Translation(i), a.Has_Rotation(i), a.Has_Visibility(i)]
        int(has.reduce((bits, h, k) => bits | (h ? 1 << k : 0), 0))
      }
      anims.push(a)
    }
    say('animation')
  }

  const materials = (mesh: W.W3dMesh, desc: W.W3dMatDesc): void => {
    const ids = (list: Uint32Array | null, n: number): void => {
      const single = list !== null && list.length === 1
      int(single ? list[0]! : -1, list && !single ? 1 : 0)
      if (list && !single) for (let i = 0; i < n; i++) int(list[i]!)
    }
    for (let p = 0; p < 4; p++) {
      const pass = desc.Passes[p]
      ids(pass?.VertexMaterialIds ?? null, mesh.Header.NumVertices)
      ids(pass?.ShaderIds ?? null, mesh.Header.NumTris)
      flag(pass?.DCGSource ?? false)
      for (let s = 0; s < 2; s++) {
        const stage = pass?.Stages[s]
        ids(stage?.TextureIds ?? null, mesh.Header.NumTris)
        flag(!!stage?.UV)
        if (stage?.UV) float(...stage.UV)
      }
    }
    flag(desc.ColorArray !== null)
    if (desc.ColorArray) int(...desc.ColorArray)
  }
  const unit = (b: number): number => fround(b / 255)
  const color = (c: { R: number; G: number; B: number }): void => float(unit(c.R), unit(c.G), unit(c.B))

  const putMesh = (m: W.W3dMesh): void => {
    const { Header: h } = m
    str(m.Name)
    int(h.Attributes, m.SortLevel, m.Flags, h.NumTris, h.NumVertices)
    vec(h.Min)
    vec(h.Max)
    vec(h.SphCenter)
    float(h.SphRadius, ...m.Vertex, ...m.VertexNorm)
    int(...m.Poly, ...m.PolySurfaceType)
    flag(m.VertexShadeIdx !== null)
    if (m.VertexShadeIdx) int(...m.VertexShadeIdx)
    flag(m.VertexBoneLink !== null)
    if (m.VertexBoneLink) int(...m.VertexBoneLink)
    str(m.UserText ?? '')
    const tree = m.CullTree
    int(tree ? tree.FrontOrPoly0.length : -1)
    if (tree) {
      int(...tree.PolyIndices)
      for (let i = 0; i < tree.FrontOrPoly0.length; i++) {
        float(...tree.Bounds.subarray(i * 6, i * 6 + 6))
        int(tree.FrontOrPoly0[i]!, tree.BackOrPolyCount[i]!)
      }
    }
    say('mesh')
    if (m.Materials3.length) {
      const black = (i: F.W3dMaterial3Struct): boolean => i.DiffuseColor.R * i.DiffuseCoefficients.R + i.DiffuseColor.G * i.DiffuseCoefficients.G + i.DiffuseColor.B * i.DiffuseCoefficients.B === 0
      const maps = m.Materials3.flatMap(old => [old.DCMap, black(old.Info) ? old.SIMap : null]).filter(map => map !== null)
      int(m.Materials3.length, maps.length)
      for (const map of maps) str(map.Filename)
      return say('materials of version 3')
    }
    int(m.MatInfo.PassCount, m.Shaders.length)
    for (const s of m.Shaders) int(s.DepthCompare, s.DepthMask, s.DestBlend, s.PriGradient, s.SecGradient, s.SrcBlend, s.Texturing, s.AlphaTest, s.DetailColorFunc, s.DetailAlphaFunc)
    int(m.Textures.length)
    for (const t of m.Textures) str(t.Name)
    int(m.VertexMaterials.length)
    for (const v of m.VertexMaterials) {
      str(v.Name ?? '')
      color(v.Info.Ambient)
      color(v.Info.Diffuse)
      color(v.Info.Specular)
      color(v.Info.Emissive)
      float(v.Info.Shininess, v.Info.Opacity)
    }
    for (const v of m.VertexMaterials) for (const a of v.MapperArgs) str(a ?? '-')
    say('materials')
    materials(m, m.DefMatDesc)
    say('passes')
    materials(m, m.AlternateMatDesc)
    say('alternate passes')
  }

  const points = (p: Float32Array | null): void => {
    int(p ? p.length / 3 : -1)
    if (p) float(...p)
  }
  const channel = (c: W.W3dChannel): void => {
    const width = c.Time.length ? c.Value.length / c.Time.length : 0
    int(c.Time.length)
    c.Time.forEach((t, i) => float(...c.Value.slice(i * width, (i + 1) * width), t))
  }
  /** A list of keys as ParticlePropertyStruct has it. */
  const property = <K extends { Time: number }>(random: () => void, keys: K[], value: (key: K) => void): void => {
    int(Math.max(keys.length - 1, 0))
    random()
    if (keys[0]) value(keys[0])
    for (const key of keys.slice(1)) {
      float(key.Time)
      value(key)
    }
  }
  const put = (p: W.W3dPrototype): void => {
    switch (p.kind) {
      case 'mesh':
        return putMesh(p)
      case 'hlod': {
        const array = (a: W.SubObjectArray): void => {
          float(a.MaxScreenSize)
          int(a.ModelName.length)
          a.ModelName.forEach((name, i) => { str(name); int(a.BoneIndex[i]!) })
        }
        str(p.Name)
        str(p.HierarchyTreeName)
        int(p.Lod.length)
        p.Lod.forEach(array)
        array(p.Aggregates)
        int(p.ProxyArray ? p.ProxyArray.length : -1)
        for (const proxy of p.ProxyArray ?? []) { int(proxy.BoneIndex); str(proxy.Name) }
        break
      }
      case 'hmodel':
        str(p.Name)
        str(p.BasePoseName)
        int(p.SubObjects.length)
        for (const s of p.SubObjects) { str(s.RenderObjName); int(s.PivotID) }
        points(p.SnapPoints)
        break
      case 'collection':
        str(p.Name)
        int(p.ObjectNames.length)
        p.ObjectNames.forEach(str)
        int(p.ProxyList.length)
        for (const proxy of p.ProxyList) { str(proxy.Name); float(...proxy.Transform) }
        points(p.SnapPoints)
        break
      case 'distlod':
        str(p.Name)
        int(p.Lods.length)
        for (const l of p.Lods) { str(l.Name); float(l.ResUpDist, l.ResDownDist) }
        break
      case 'aggregate':
        str(p.Name)
        int(p.Version)
        all(F.W3dAggregateInfoStruct, p.Info)
        for (const s of p.Subobjects) all(F.W3dAggregateSubobjectStruct, s)
        all(F.W3dAggregateMiscInfo, p.MiscInfo)
        break
      case 'box':
        all(F.W3dBoxStruct, { ...p })
        break
      case 'null':
        all(F.W3dNullObjectStruct, { ...p })
        break
      case 'dazzle':
        str(p.Name)
        break
      case 'ring':
        all(F.W3dRingStruct, p.Definition)
        for (const c of [p.ColorChannel, p.AlphaChannel, p.InnerScaleChannel, p.OuterScaleChannel]) channel(c)
        break
      case 'sphere':
        all(F.W3dSphereStruct, p.Definition)
        for (const c of [p.ColorChannel, p.AlphaChannel, p.ScaleChannel, p.VectorChannel]) channel(c)
        break
      case 'emitter': {
        str(p.Name)
        int(p.Version, p.UserType)
        str(p.UserString)
        all(F.W3dEmitterInfoStruct, p.Info)
        const { InfoV2, Props } = p
        if (InfoV2 && Props) {
          all(F.W3dEmitterInfoStructV2, InfoV2)
          property(() => color(Props.ColorRandom), p.ColorKeys, k => color(k.Color))
          property(() => float(Props.OpacityRandom), p.OpacityKeys, k => float(k.Opacity))
          property(() => float(Props.SizeRandom), p.SizeKeys, k => float(k.Size))
        }
        if (p.LineProperties) all(F.W3dEmitterLinePropertiesStruct, p.LineProperties)
        else int(0, 0, 0, 0, 0, 0, 0)
        const zero = { Rotation: 0, Frame: 0, BlurTime: 0, Time: 0 }
        property(() => float(p.Rotation?.Header.Random ?? 0), p.Rotation?.Keys ?? [zero], k => float(k.Rotation))
        float(p.Rotation?.Header.OrientationRandom ?? 0)
        property(() => float(p.Frame?.Header.Random ?? 0), p.Frame?.Keys ?? [zero], k => float(k.Frame))
        property(() => float(p.BlurTime?.Header.Random ?? 0), p.BlurTime?.Keys ?? [zero], k => float(k.BlurTime))
        float(p.ExtraInfo?.FutureStartTime ?? 0)
      }
    }
    say(p.kind)
  }

  const play = (a: HAnimClass, original: HTreeClass): void => {
    const scaled = original.clone()
    if (below(4) === 0) scaled.Scale(fround(1 + fround(real() / 16)))
    const t = scaled.clone()
    if (t.Num_Pivots() > 1 && below(3) === 0) {
      const bone = 1 + below(t.Num_Pivots() - 1)
      t.Capture_Bone(bone)
      const m = matrix()
      t.Control_Bone(bone, m, below(2) === 1)
    }
    const other = anims.findLast(b => b !== a && b.Get_Num_Pivots() === a.Get_Num_Pivots()) ?? a
    let frame = 0
    for (let step = 0; step < 40; step++) {
      switch (below(4)) {
        case 0: frame = fround(frame + 0.5); break
        case 1: frame = fround(frame + 1); break
        case 2: frame = below(a.Get_Num_Frames() + 2); break
        case 3: frame = fround(below(a.Get_Num_Frames() * 1024) / 1000); break
      }
      if (frame > a.Get_Num_Frames()) frame = 0
      const root = matrix()
      const bone = below(t.Num_Pivots())
      t.Anim_Update(root, a, frame)
      if (fault && step === 17 && a === anims[1]) {
        const row = t.Get_Transform(1).Row
        new Uint32Array(row.buffer)[5]! ^= 1
      }
      pose('Anim_Update', t)
      if (a instanceof HRawAnimClass) {
        t.Anim_Update_Without_Interpolation(root, a, frame)
        pose('Anim_Update_Without_Interpolation', t)
      }
      const v = new Vector3()
      const q = new Quaternion()
      const m = new Matrix3D()
      a.Get_Translation(v, bone, frame)
      vec(v)
      a.Get_Orientation(q, bone, frame)
      float(q.X, q.Y, q.Z, q.W)
      a.Get_Transform(m, bone, frame)
      float(...m.Row)
      flag(a.Get_Visibility(bone, frame))
      say('Get_Transform')
      flag(t.Simple_Evaluate_Pivot(a, bone, frame, root, m))
      float(...m.Row)
      flag(t.Simple_Evaluate_Pivot_int_Matrix3D(bone, root, m))
      float(...m.Row)
      say('Simple_Evaluate_Pivot')
      if (below(4) === 0) {
        const percentage = fround(below(1001) / 1000)
        t.Blend_Update(root, a, frame, other, fround(frame * 0.5), percentage)
        pose('Blend_Update', t)
        const combo = new HAnimComboClass(below(4))
        const n = combo.Get_Num_Anims()
        for (let i = 0; i < n; i++) {
          combo.Set_Motion(i, i & 1 ? other : a)
          combo.Set_Frame(i, fround(fround(frame * 0.25) * i))
          combo.Set_Weight(i, below(5) / 4)
        }
        if (below(2)) for (let i = 0; i < n; i++) combo.Peek_Anim_Combo_Data(i).Build_Active_Pivot_Map()
        t.Combo_Update(root, combo)
        pose('Combo_Update', t)
        flag(combo.Normalize_Weights())
        for (let i = 0; i < n; i++) float(combo.Get_Weight(i), ...(combo.Peek_Pivot_Weight_Map(i)?.Vector ?? []))
        say('Normalize_Weights')
      }
      if (below(8) === 0) {
        t.Base_Update(root)
        pose('Base_Update', t)
      }
    }
  }
  const morph = (t: HTreeClass): void => {
    const same = [t, t, t, t]
    for (const o of trees) if (o.Num_Pivots() === t.Num_Pivots()) { same.shift(); same.push(o) }
    const [s0, s1, s2, s3] = same as [HTreeClass, HTreeClass, HTreeClass, HTreeClass]
    const weights = many(4, () => below(5) / 4)
    const a = real()
    const b = real()
    putTree(HTreeClass.Create_Morphed(weights, same))
    putTree(HTreeClass.Create_Interpolated(s0, s1, s2, s3, a, b))
    putTree(HTreeClass.Create_Interpolated_HTreeClass_HTreeClass_HTreeClass(s0, s1, s2, a, b))
    say('Create_Interpolated')
    t.Base_Update(new Matrix3D(true))
    putTree(HTreeClass.Alter_Avatar_HTree(t, new Vector3(real(), real(), real())))
    say('Alter_Avatar_HTree')
    const m = new Matrix3D()
    t.Get_Bone_Control(0, m)
    float(...m.Row)
    for (let i = 0; i < t.Num_Pivots(); i++) int(t.Get_Bone_Index(t.Get_Bone_Name(i)))
    int(t.Get_Bone_Index('nobody'), t.Get_Bone_Index('bONE 1'))
    say('Get_Bone_Index')
  }

  state = (Math.imul(bytes.length, 2654435761) | 1) >>> 0 // each file asks for other poses
  float(...filtertable)
  say('filtertable')
  const cload = new ChunkLoadClass(new MemoryFile(bytes))
  W.Load_3D_Assets(cload, {
    Load_Tree(cload) {
      const t = new HTreeClass()
      const code = t.Load_W3D(cload)
      int(code)
      if (!code) {
        putTree(t)
        trees.push(t)
      }
      say('hierarchy')
    },
    Load_Anim(cload) {
      const id = cload.Cur_Chunk_ID()
      if (id === F.W3D_CHUNK_ANIMATION) {
        const a = new HRawAnimClass()
        animation(a, a.Load_W3D(cload, Get_HTree))
      } else if (id === F.W3D_CHUNK_COMPRESSED_ANIMATION) {
        const a = new HCompressedAnimClass()
        animation(a, a.Load_W3D(cload, Get_HTree))
      } else {
        const a = new HMorphAnimClass()
        animation(a, a.Load_W3D(cload, Get_HTree, Get_HAnim))
      }
    },
    Load_Prototype(cload) {
      const id = cload.Cur_Chunk_ID()
      const proto = W.Load_Prototype(cload)
      if (proto) return put(proto)
      int(id)
      say('nothing')
    },
  })
  for (const a of anims) play(a, Get_HTree(a.Get_HName())!)
  for (const t of trees) morph(t)
  return lines
}

const checksum = (words: number[]): string => {
  let hash = 2166136261 | 0
  for (const w of words) {
    hash = Math.imul(hash ^ w, 16777619)
    hash ^= hash >>> 15
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

WWMath.Init()
const program = await build()
mkdirSync(join(work, 'files'), { recursive: true })
const run = promisify(exec)
let compared = 0
let bad = 0
const seen = new Map<string, number>()
const waiting = many(count, i => i + Number(options.first))
await Promise.all(Array.from({ length: threads }, async () => {
  for (let n = waiting.shift(); n !== undefined; n = waiting.shift()) {
    const path = join(work, 'files', `${n}.w3d`)
    const bytes = file(n)
    writeFileSync(path, bytes)
    const theirs = (await run(`${program} ${path}`, { maxBuffer: 1 << 28 })).stdout.trimEnd().split('\n')
    const ours = port(bytes, options.fault === true && n === 3)
    const at = ours.findIndex((l, i) => theirs[i] !== `${l.what} ${l.words.length} ${checksum(l.words)}`)
    for (const l of ours) seen.set(l.what, (seen.get(l.what) ?? 0) + 1)
    compared += ours.length
    if (at < 0 && theirs.length === ours.length) continue
    bad++
    if (bad > 5) continue
    const line = at < 0 ? ours.length : at
    const words = (await run(`${program} ${path} ${line}`, { maxBuffer: 1 << 28 })).stdout.split('\n').filter(l => l.startsWith('  ')).map(l => parseInt(l, 16))
    const mine = ours[line]?.words ?? []
    const word = mine.findIndex((w, i) => w !== words[i])
    console.log(`${path} DIFFERS in line ${line}: ours is "${ours[line]?.what}" with ${mine.length} words, theirs "${theirs[line]}"; word ${word}: ${mine[word]?.toString(16)}, theirs ${words[word]?.toString(16)}`)
  }
}))
console.log([...seen].map(([what, n]) => `${what} ${n}`).join(', '))
console.log(`${count - bad} of ${count} files are the same, ${compared} lines`)
process.exitCode = bad ? 1 : 0

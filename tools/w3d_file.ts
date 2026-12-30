/**
 * Writes src/formats/w3d_file.ts from w3d_file.h, w3d_obsolete.h and what else describes W3D files: numbers of chunks, flags, and where each field of a
 * structure lies. A program that the compiler builds from the headers prints all of it, so nothing is typed.
 *
 *   node tools/w3d_file.ts <folder of GeneralsX> > src/formats/w3d_file.ts
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

interface Node {
  kind: string
  name?: string
  type?: { qualType: string; desugaredQualType?: string }
  inner?: Node[]
}

const folder = process.argv[2]
if (!folder) throw new Error('usage: node tools/w3d_file.ts <folder of GeneralsX>')
const vegas = join(folder, 'Core/Libraries/Source/WWVegas')
const read = (name: string): string => readFileSync(join(vegas, 'WW3D2', name), 'latin1').replace(/\r/g, '')
const cut = (name: string, what: RegExp): string => {
  const found = what.exec(read(name))
  if (!found) throw new Error(`${name} does not hold ${what}`)
  return found[0]
}

/** Structures of the engine that lie inside others: these names belong to its classes. */
const INNER = ['Vector2', 'Quaternion']
/** What the engine reads as a whole. */
const STRUCTS = [
  'W3dVectorStruct', 'W3dQuaternionStruct', 'W3dRGBStruct', 'W3dRGBAStruct', 'W3dTexCoordStruct',
  'W3dMeshHeader3Struct', 'W3dTriStruct', 'W3dVertInfStruct', 'W3dMaterialInfoStruct', 'W3dVertexMaterialStruct', 'W3dShaderStruct', 'W3dTextureInfoStruct',
  'W3dMaterial3Struct', 'W3dMap3Struct', 'W3dMeshAABTreeHeader', 'W3dMeshAABTreeNode',
  'W3dHierarchyStruct', 'W3dPivotStruct', 'W3dAnimHeaderStruct', 'W3dCompressedAnimHeaderStruct', 'W3dAnimChannelStruct', 'W3dBitChannelStruct',
  'W3dTimeCodedAnimChannelStruct', 'W3dTimeCodedBitChannelStruct', 'W3dAdaptiveDeltaAnimChannelStruct', 'W3dMorphAnimHeaderStruct', 'W3dMorphAnimKeyStruct',
  'W3dHModelHeaderStruct', 'W3dHModelNodeStruct', 'W3dLODModelHeaderStruct', 'W3dLODStruct', 'W3dCollectionHeaderStruct', 'W3dPlaceholderStruct',
  'W3dHLodHeaderStruct', 'W3dHLodArrayHeaderStruct', 'W3dHLodSubObjectStruct', 'W3dBoxStruct', 'W3dNullObjectStruct',
  'W3dAggregateHeaderStruct', 'W3dAggregateInfoStruct', 'W3dAggregateSubobjectStruct', 'W3dTextureReplacerHeaderStruct', 'W3dAggregateMiscInfo',
  'W3dEmitterHeaderStruct', 'W3dEmitterUserInfoStruct', 'W3dEmitterInfoStruct', 'W3dVolumeRandomizerStruct', 'W3dEmitterInfoStructV2', 'W3dEmitterPropertyStruct',
  'W3dEmitterColorKeyframeStruct', 'W3dEmitterOpacityKeyframeStruct', 'W3dEmitterSizeKeyframeStruct', 'W3dEmitterLinePropertiesStruct',
  'W3dEmitterRotationHeaderStruct', 'W3dEmitterRotationKeyframeStruct', 'W3dEmitterFrameHeaderStruct', 'W3dEmitterFrameKeyframeStruct',
  'W3dEmitterBlurTimeHeaderStruct', 'W3dEmitterBlurTimeKeyframeStruct', 'W3dEmitterExtraInfoStruct',
  ...INNER, 'AlphaVectorStruct', 'W3dRingStruct', 'W3dSphereStruct',
]
/** Room for later, which nobody reads. */
const EMPTY = /^(pad|padding|reserved|futurecounts|unused)$/i

const work = 'build/w3d_file'
mkdirSync(join(work, 'WWLib'), { recursive: true })
mkdirSync(join(work, 'Utility'), { recursive: true })
writeFileSync(join(work, 'Utility/algorithm_adapter.h'), 'namespace std { template <class T> T min(T a, T b) { return b < a ? b : a; } template <class T> T max(T a, T b) { return a < b ? b : a; } }\n')
writeFileSync(join(work, 'WWLib/always.h'), '#pragma once\n#define ARRAY_SIZE(a) (sizeof(a) / sizeof((a)[0]))\n')
const head = `#include <cstdio>
#include <cstdint>
#include "WWLib/always.h"
#include "WW3D2/w3d_file.h"
struct Vector2 { float X, Y; };
struct Quaternion { float X, Y, Z, W; Quaternion() {} Quaternion(bool) {} };
${cut('sphereobj.h', /struct AlphaVectorStruct\n\{[^]*?\n\};/)}
${cut('ringobj.h', /struct W3dRingStruct\n\{[^]*?\n\};/)}
${cut('sphereobj.h', /struct W3dSphereStruct\n\{[^]*?\n\};/)}
enum CHUNKID_RING ${cut('ringobj.cpp', /\{\n\tCHUNKID_RING_DEF[^]*?\};/)}
enum ${cut('meshgeometry.h', /FlagsType\n\t\{[^]*?\};/)}
namespace sphere { enum CHUNKID_SPHERE ${cut('sphereobj.cpp', /\{\n\tCHUNKID_SPHERE_DEF[^]*?\};/)} }
`
const flags = ['-std=c++20', '-w', '-I', work, '-I', vegas]
const clang = (...args: string[]): string => execFileSync('clang++', [...flags, ...args], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'inherit'] }).toString()
writeFileSync(join(work, 'head.cpp'), head)
const tree = JSON.parse(clang('-fsyntax-only', '-Xclang', '-ast-dump=json', join(work, 'head.cpp'))) as Node

const records = new Map<string, Node>()
const aliases = new Map<string, string>()
const enums: { name: string | undefined; members: string[] }[] = []
const walk = (n: Node): void => {
  if (n.kind === 'CXXRecordDecl' && n.name && n.inner?.some(f => f.kind === 'FieldDecl')) records.set(n.name, n)
  if (n.kind === 'TypedefDecl' && n.name) aliases.set(n.name, (n.type?.desugaredQualType ?? n.type!.qualType).replace(/^struct /, ''))
  if (n.kind === 'EnumDecl') enums.push({ name: n.name, members: (n.inner ?? []).filter(m => m.kind === 'EnumConstantDecl').map(m => m.name!) })
  for (const c of n.inner ?? []) if (['TranslationUnitDecl', 'NamespaceDecl', 'EnumDecl', 'CXXRecordDecl'].includes(c.kind)) walk(c)
  for (const c of n.inner ?? []) if (c.kind === 'TypedefDecl') walk(c)
}
walk(tree)

const ours = (name: string): boolean => /^(O_|OBSOLETE_)?W3D|^(ANIM_|BIT_|EMITTER_|MAX_SORT|SORT_LEVEL)/.test(name) && !/_PSX_|_MAX$/.test(name)
const macros = [...`${read('w3d_file.h')}\n${read('w3d_obsolete.h')}`.matchAll(/^#define[ \t]+(\w+)[ \t]+(?!\\)\S/gm)].map(m => m[1]!).filter(ours)
const plain = [...new Set([...enums.filter(e => !e.name).flatMap(e => e.members).filter(ours), ...macros])]
const named = enums.filter(e => ['CHUNKID_RING', 'CHUNKID_SPHERE', 'FlagsType', 'W3D_SURFACE_TYPES'].includes(e.name ?? ''))

interface Layout { name: string; type: string; length: number }
const KIND: Record<string, string> = {
  'unsigned char': 'u8', 'unsigned short': 'u16', 'unsigned int': 'u32', 'unsigned long': 'u32', int: 'i32', 'signed int': 'i32', float: 'f32', char: 'char',
}
const layouts = new Map<string, Layout[]>()
for (const s of STRUCTS) {
  const record = records.get(aliases.get(s) ?? s)
  if (!record) throw new Error(`the headers do not hold ${s}`)
  layouts.set(s, record.inner!.filter(f => f.kind === 'FieldDecl' && !EMPTY.test(f.name!)).map(f => {
    let length = 1
    const base = (f.type!.desugaredQualType ?? f.type!.qualType).replace(/\[(\d+)\]/g, (_, n: string) => { length *= Number(n); return '' }).replace(/^struct /, '').trim()
    return { name: f.name!, type: base, length: /\[/.test(f.type!.desugaredQualType ?? f.type!.qualType) ? length : 0 }
  }))
}

const scope = (e: string | undefined): string => (e === 'CHUNKID_SPHERE' ? 'sphere::' : '')
writeFileSync(join(work, 'print.cpp'), `${head}#include <cstddef>
int main() {
${plain.map(c => `  printf("%s %lld\\n", "${c}", (long long)(${c}));`).join('\n')}
${named.flatMap(e => e.members.map(m => `  printf("%s %lld\\n", "${e.name}.${m}", (long long)(${scope(e.name)}${m}));`)).join('\n')}
${[...layouts].flatMap(([s, fields]) => [`  printf("%s %zu\\n", "${s}", sizeof(${s}));`, ...fields.map(f => `  printf("%s %zu\\n", "${s}.${f.name}", offsetof(${s}, ${f.name}));`)]).join('\n')}
}
`)
clang(join(work, 'print.cpp'), '-o', join(work, 'print'))
const value = new Map(execFileSync(join(work, 'print')).toString().trim().split('\n').map(l => l.split(' ') as [string, string]))
const get = (name: string): string => value.get(name) ?? (() => { throw new Error(`no value for ${name}`) })()
const hex = (name: string): string => {
  const n = Number(get(name))
  return n > 9 && !/^W3DSHADER|SORT|LEN$/.test(name) ? `0x${n.toString(16)}` : String(n)
}

const lines: string[] = []
const wrap = (start: string, parts: string[], end: string): void => {
  let line = start
  for (const [i, p] of parts.entries()) {
    const piece = i < parts.length - 1 ? `${p},` : p
    if (line.length + piece.length > 158) {
      lines.push(line.trimEnd())
      line = '  '
    }
    line += `${piece} `
  }
  lines.push(line.trimEnd() + end)
}
wrap('export const ', plain.map(c => `${c} = ${hex(c)}`), '')
for (const e of named) {
  lines.push('')
  wrap(`export const ${e.name} = { `, e.members.map(m => `${m}: ${get(`${e.name}.${m}`)}`), ' } as const')
}
const structNames = new Map([...STRUCTS.map(s => [s, s] as const), ...STRUCTS.map(s => [aliases.get(s) ?? s, s] as const)])
for (const [s, fields] of layouts) {
  lines.push('')
  const visible = INNER.includes(s) ? '' : 'export '
  wrap(`${visible}const ${s} = struct(${get(s)}, { `, fields.map(f => {
    const base = KIND[f.type] ?? KIND[aliases.get(f.type) ?? '']
    const kind = base ? `'${base}'` : structNames.get(f.type)
    if (!kind) throw new Error(`${s}.${f.name} is a ${f.type}`)
    return `${f.name}: [${kind}, ${get(`${s}.${f.name}`)}${f.length ? `, ${f.length}` : ''}]`
  }), ' })')
  if (visible) lines.push(`export type ${s} = StructOf<typeof ${s}>`)
}
console.log(`${/^\/\*[^]*?\*\//.exec(read('w3d_file.h'))![0]}

// Translated to TypeScript by tools/w3d_file.ts and changed: w3d_file.h, w3d_obsolete.h, and from meshgeometry, ringobj and sphereobj what a file needs. Do not edit by hand.
// A structure is its size and its fields: kind, offset, length of an array. Fields that nobody reads are left out.

import { struct, type StructOf } from './struct.ts'

${lines.join('\n')}`)

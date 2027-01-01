/** Writes rust/formats/src/w3d_file.rs from src/formats/w3d_file.ts, so that both engines have the same constants and structures: node tools/rustw3d_file.ts */
import { readFileSync, writeFileSync } from 'node:fs'
import type { Struct } from '../src/formats/struct.ts'
import * as F from '../src/formats/w3d_file.ts'

const source = readFileSync('src/formats/w3d_file.ts', 'latin1')
const licence = source.slice(0, source.indexOf('*/') + 3)
const isStruct = (value: unknown): value is Struct => typeof value === 'object' && value !== null && 'size' in value && 'fields' in value

const structs = new Map<Struct, string>(Object.entries(F).flatMap(([name, value]) => (isStruct(value) ? [[value, name] as const] : [])))
/** One that is only a part of another has its name in the source alone, and its size tells it from the others there. */
const parts = new Map([...source.matchAll(/^const (\w+) = struct\((\d+)/gm)].map(([, name, size]) => [Number(size), `${name}Struct`]))
const nameOf = (struct: Struct): string => {
  if (!structs.has(struct)) structs.set(struct, parts.get(struct.size)!)
  return structs.get(struct)!
}
const word = (name: string): string => (name === 'Type' || name === 'type' ? `r#${name}`.replace('r#Type', 'Type') : name)

let out = ''
for (const [name, value] of Object.entries(F)) {
  if (typeof value === 'number') out += `pub const ${name}: u32 = ${value > 9 ? `0x${value.toString(16)}` : value};\n`
  else if (typeof value === 'object' && !isStruct(value)) {
    out += `/// ${name}\npub mod ${name} {\n${Object.entries(value as Record<string, number>).map(([k, v]) => `    pub const ${k}: u32 = ${v > 9 ? `0x${v.toString(16)}` : v};\n`).join('')}}\n`
  }
}
const done = new Set<string>()
function write(struct: Struct): void {
  const name = nameOf(struct)
  if (done.has(name)) return
  done.add(name)
  const fields = Object.entries(struct.fields).map(([field, [kind, offset, length]]) => {
    if (typeof kind === 'object') write(kind)
    const type = typeof kind === 'object' ? nameOf(kind) : kind === 'char' ? 'AsciiString' : length === undefined ? kind : `[${kind}; ${length}]`
    return `    ${word(field)}: ${type} = ${kind === 'char' ? `chars(${offset}, ${length})` : offset},\n`
  })
  out += `structure!(${name} ${struct.size} {\n${fields.join('')}});\n`
}
for (const value of Object.values(F)) if (isStruct(value)) write(value)

writeFileSync('rust/formats/src/w3d_file.rs', `${licence}
//! w3d_file.h, w3d_obsolete.h, and from meshgeometry, ringobj and sphereobj what a file needs. Written by tools/rustw3d_file.ts from src/formats/w3d_file.ts; do not edit.
//!
//! A structure has its size in the file, and its fields with their places there. Fields that nobody reads are left out.

use crate::structs::structure;
use text::AsciiString;

${out}`, 'latin1')

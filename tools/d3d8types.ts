/**
 * Writes the constants of Direct3D 8: every enum value and every `#define` with a number.
 *
 *   node tools/d3d8types.ts <folder with d3d8.h, d3d8types.h and d3d8caps.h, as Wine and DXVK have them> > src/engine/d3d8types.ts
 *
 * Names and numbers only. Macros with parameters and the structures stand in src/engine/d3d8.ts.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const folder = process.argv[2]
if (!folder) throw new Error('usage: node tools/d3d8types.ts <folder of the headers>')

const values = new Map<string, number>([['S_OK', 0]])
const out: string[] = []

function evaluate(text: string): number | null {
  const js = text
    .replace(/__MSABI_LONG\((\w+)\)/g, '$1')
    .replace(/MAKE_D3DHRESULT\((\d+)\)/g, '(0x88760000 | $1)')
    .replace(/\b(0x[0-9a-fA-F]+|\d+)[uUlL]+\b/g, '$1')
    .replace(/\b[A-Za-z_]\w*\b/g, name => (/^0x/.test(name) ? name : values.has(name) ? String(values.get(name)) : '?'))
  if (/[^\s\dxXa-fA-F()+\-*|<>]/.test(js)) return null
  const value = Function(`return (${js})`)() as number
  return /HRESULT/.test(text) ? value : value >>> 0
}

function group(names: [string, number][], type?: string): void {
  if (type) out.push(`export type ${type} = number`)
  if (!names.length) return
  let line = 'export const'
  names.forEach(([name, value], i) => {
    const part = ` ${name} = ${value}${i < names.length - 1 ? ',' : ''}`
    if (line.length + part.length > 158) {
      out.push(line)
      line = ' '
    }
    line += part
  })
  out.push(line, '')
}

for (const file of ['d3d8types.h', 'd3d8caps.h', 'd3d8.h']) {
  const text = readFileSync(join(folder, file), 'latin1').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\\\r?\n/g, ' ')
    .replace(/MAKEFOURCC\('(.)', ?'(.)', ?'(.)', ?'(.)'\)/g, (_, ...c: string[]) => String(c.slice(0, 4).reduce((sum, x, i) => sum + x.charCodeAt(0) * 2 ** (8 * i), 0)))
  let names: [string, number][] = []
  let prefix = ''
  const add = (name: string, value: number | null): void => {
    if (value === null || values.has(name) || name.endsWith('_FORCE_DWORD')) return
    values.set(name, value)
    names.push([name, value])
  }
  for (const m of text.matchAll(/^[ \t]*#[ \t]*define[ \t]+([A-Z]\w*)[ \t]+(.+)$|typedef enum \w+\s*\{([^}]*)\}\s*(\w+);/gm)) {
    if (m[1]) {
      const family = /^(D3D[A-Z0-9]*|[A-Z]+)/.exec(m[1])![0]
      if (family !== prefix) {
        group(names)
        names = []
        prefix = family
      }
      add(m[1], evaluate(m[2]!))
      continue
    }
    group(names)
    names = []
    prefix = ''
    let next = 0
    for (const item of m[3]!.split(',')) {
      const [name, text] = item.split('=').map(x => x.trim())
      if (!name) continue
      const value = text === undefined ? next : evaluate(text)
      if (value === null) throw new Error(`${file}: ${item.trim()}`)
      next = value + 1
      add(name, value)
    }
    group(names, m[4]!)
    names = []
  }
  group(names)
}

process.stdout.write(`// Written by tools/d3d8types.ts: the names and numbers of Direct3D 8. Those of the headers of Wine, Copyright (C) 2002 Jason Edmeades: NOTICES.md.\n\n${out.join('\n').trimEnd()}\n`)

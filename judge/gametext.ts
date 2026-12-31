/**
 * Holds the port's texts (gametext.ts and csf.ts) against the original's GameText.cpp, over many files with invented texts and all kinds of mistakes in them.
 *
 *   node judge/gametext.ts <folder GameEngine of the C++> [files] [seed]
 *
 * It compiles the C++ unchanged, gives both sides the same files, and compares all labels and texts, their order, and what is found.
 * Where the C++ never ends, since a file breaks off inside a text, only the end of the port is asked for.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CreateGameTextInterface, GameTextManager } from '../src/engine/gametext.ts'
import { ref } from '../src/engine/ref.ts'
import type { StringInfo } from '../src/formats/csf.ts'
import { G } from '../src/engine/globals.ts'
import { standIn } from './stand-in.ts'

const folder = process.argv[2]
if (!folder) throw new Error('usage: node judge/gametext.ts <folder GameEngine of the C++> [files] [seed]')
const count = Number(process.argv[3] ?? 6000)
let state = Number(process.argv[4] ?? 1)

function next(below: number): number {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return (state >>> 0) % below
}
const one = <T>(list: readonly T[]): T => list[next(list.length)]!
const many = (below: number, make: () => string): string => Array.from({ length: next(below) }, make).join('')

const letters = 'abqtnzABQZ0189_ '
const strange = ['\\', '\\\\', '\\"', '\\n', '\\t', "\\'", '\\?', '\\x', '  ', '\t', ' \n', '\n ', '\n\n', '\r\n', '\v', '\xe4', '\xa0', '\x85', '//', '=', '%s', "'"]
const broken = ['"', '\xff', '\0', '\x1a', 'END', '\nEND\n']
const letter = (): string => letters[next(letters.length)]!
const label = (): string => one(['TEST:', 'test:', 'a', 'Z_', '[', '']) + one(['b', 'B', 'bb', '_', 'long name', 'c', '\xe4', 'END ', 'x:']) + (next(3) ? next(12) : '')
const words = (bad: number): string => many(12, () => (next(bad) ? (next(4) ? many(5, letter) + ' ' : one(strange)) : one(broken)))
const line = (): string => one(['\n', '\n', '\n', '\r\n', ' \n', '\n\n', '\n// words "here\n'])

/** A plain text file. One in three has mistakes, and one in forty has lines longer than the buffers. */
function str(): string {
  const bad = next(3) ? 1 << 30 : 30
  const long = next(40) === 0
  let s = many(3, line)
  for (let i = next(12); i > 0; i--) {
    s += one(['', '', ' ', '\t']) + label() + (long && !next(4) ? 'L'.repeat(10236 + next(7)) + one(['', 'END', '"']) : '') + line()
    if (next(8) === 0) s += words(bad).replaceAll('"', '') + '\n'
    for (let texts = next(10) ? 1 : next(3); texts > 0; texts--) {
      const text = words(bad) + (long && !next(3) ? 'long '.repeat(2030 + next(40)) : '')
      s += one(['', '  ']) + '"' + text + (next(bad) ? '"' : '') + one(['', '', ' ', ' = ', '=']) + many(3, letter) + one(['', '', 'wave1', 'wave_b', ' two words', '\xe4', next(bad) ? '' : '\xff END']) + line()
    }
    if (next(bad)) s += one(['END', 'End', 'end', ' END ']) + line()
  }
  return bad === 30 && !next(4) ? s.slice(0, next(s.length + 1)) : s
}

function csf(): Buffer {
  const parts: Buffer[] = []
  const int = (n: number): void => void parts.push(Buffer.from(new Int32Array([n]).buffer))
  const ascii = (s: string): void => (int(s.length), void parts.push(Buffer.from(s, 'latin1')))
  const bad = next(4) ? 1 << 30 : 25
  const labels = next(14)
  const id = (s: string): void => void parts.push(Buffer.from(next(bad) ? s : 'none', 'latin1'))
  id(' FSC')
  int(one([1, 2, 3]))
  int(next(5) ? labels : labels + next(4))
  int(labels)
  int(0)
  int(next(9))
  const heads: number[] = []
  for (let i = 0; i < labels; i++) {
    heads.push(Buffer.concat(parts).length)
    id(' LBL')
    const texts = next(8) ? 1 : next(4)
    int(texts)
    ascii(next(20) ? label() : '')
    for (let t = 0; t < texts; t++) {
      const wave = next(3) === 0
      id(wave ? 'WRTS' : ' RTS')
      const text = words(bad) + many(3, () => one(['\u4e2d', '\u0416', '\uffff', '\ud83d\ude00', '\u2028', ' ', '\n']))
      int(text.length)
      parts.push(Buffer.from(new Uint16Array(Array.from({ length: text.length }, (_, c) => ~text.charCodeAt(c))).buffer))
      if (wave) ascii(next(5) ? 'wave' + next(20) : '')
    }
  }
  const file = Buffer.concat(parts)
  if (bad !== 25 || next(3)) return file
  // Broken off, but not in the two numbers behind LBL: there the C++ goes on with what lay on the stack.
  const end = next(file.length + 1)
  return file.subarray(0, heads.find((head) => end >= head + 4 && end < head + 12) ?? end)
}

const none = null as Buffer | null
const cases = Array.from({ length: count }, () => [
  next(2) ? none : Buffer.from(str(), 'latin1'),
  next(12) ? csf() : none,
  next(5) ? Buffer.from(str(), 'latin1') : none,
])

const build = 'build/gametext'
mkdirSync(`${build}/include/Common`, { recursive: true })
mkdirSync(`${build}/include/GameClient`, { recursive: true })
const source = join(folder, 'Source/GameClient/GameText.cpp')
for (const [, name] of readFileSync(source, 'latin1').matchAll(/^#include "([^"]+)"/gm)) {
  if (name !== 'GameClient/GameText.h') writeFileSync(`${build}/include/${name}`, '')
}
execFileSync('clang++', ['-O1', '-w', '-fshort-wchar', '-fno-strict-aliasing', `-DGAMETEXT="${source}"`, `-I${build}/include`, `-I${join(folder, 'Include')}`, 'tools/original/gametext.cpp', '-o', `${build}/gametext`], { stdio: 'inherit' })
const size = (n: number): Buffer => Buffer.from(new Int32Array([n]).buffer)
writeFileSync(`${build}/files`, Buffer.concat(cases.flat().flatMap((file) => (file ? [size(file.length), file] : [size(-1)]))))
const original = execFileSync(`${build}/gametext`, [`${build}/files`], { encoding: 'latin1', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] })

let out = ''
const put = (s: string): void => {
  for (let i = 0; i < s.length; i++) out += s.charCodeAt(i).toString(16).padStart(2, '0')
  out += ' '
}
const wide = (s: string): void => {
  for (let i = 0; i < s.length; i++) out += s.charCodeAt(i).toString(16) + '.'
  out += ' '
}
function ask(g: GameTextManager, name: string): void {
  const exists = ref(false)
  const text = g.fetch(name, exists)
  out += exists.value ? '1' : '0'
  wide(text)
}
function dump(g: GameTextManager, info: StringInfo[] | null, lut: StringInfo[] | null, length: number): void {
  out += `count ${length}\n`
  info?.forEach((s, i) => {
    if (!s.label && !s.text) return
    out += `${i} `
    put(s.label), wide(s.text), put(s.speech)
    ask(g, s.label), ask(g, s.label + '?')
    ask(g, s.label.replace(/[a-z]/gi, (c) => String.fromCharCode(c.charCodeAt(0) ^ 32)))
    out += '\n'
  })
  if (info) for (const s of lut ?? []) if (s.label || s.text) out += `${info.indexOf(s)} `
  out += '\n'
}
function prefix(g: GameTextManager, p: string): void {
  for (const s of g.getStringsWithLabelPrefix(p)) if (s) put(s)
  out += '\n'
}

const fileIndex = (name: string): number => ['data\\Generals.str', 'data\\english\\Generals.csf', 'map.str'].indexOf(name)
const theirs = original.split(/^case \d+\n/m).slice(1)
let endless = 0
let different = 0
let entries = 0
cases.forEach((files, n) => {
  G.TheFileSystem = standIn<typeof G.TheFileSystem>({
    openFile(name: string | null) {
      const data = files[fileIndex(name!)]
      if (!data) return null
      let at = 0
      return {
        read(buffer, bytes) {
          const piece = data.subarray(at, at + bytes)
          buffer!.set(piece)
          at += piece.length
          return piece.length
        },
        close() {},
      }
    },
  })
  G.TheLanguageFilter = n & 1 ? standIn<typeof G.TheLanguageFilter>({ filterLine: (s) => void (s.value = s.value.replaceAll('q', '*')) }) : null
  out = ''
  const g = CreateGameTextInterface() as GameTextManager
  ask(g, 'early')
  g.init()
  dump(g, g.m_stringInfo, g.m_stringLUT, g.m_textCount)
  ask(g, '')
  g.initMapStringFile('map.str')
  dump(g, g.m_mapStringInfo, g.m_mapStringLUT, g.m_mapTextCount)
  prefix(g, ''), prefix(g, 'a'), prefix(g, 'TEST:'), prefix(g, 'TEST:b')
  const first = g.m_mapTextCount ? g.m_mapStringInfo![0]!.label : ''
  g.reset()
  files[0] = null // A second init must do nothing, and one after a failure must read again.
  g.init()
  ask(g, first)
  g.destroy()
  ask(g, first)
  out += '\n'
  let cpp = theirs[n]!
  if (cpp.endsWith('\nendless\n')) {
    endless++
    cpp = cpp.slice(0, -'\nendless\n'.length)
    out = out.slice(0, cpp.length)
  }
  entries += cpp.split('\n').length
  if (out === cpp) return
  if (different++ < 3) {
    const at = [...cpp].findIndex((c, i) => c !== out[i])
    console.log(`file ${n}: at ${at}\n  original ${JSON.stringify(cpp.slice(Math.max(0, at - 60), at + 60))}\n  port     ${JSON.stringify(out.slice(Math.max(0, at - 60), at + 60))}`)
  }
})
if (theirs.length !== count) throw new Error(`the original answered for ${theirs.length} of ${count}`)
console.log(`${count} sets of files, ${entries} lines compared, ${endless} where the original never ends: ${different ? `${different} DIFFER` : 'all the same'}`)
process.exitCode = different ? 1 : 0

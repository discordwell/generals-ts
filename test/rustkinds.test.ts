// The kinds of rows with which the engine in Rust tells the page what has happened: Says in rust/engine/src/twins.rs and the constants at the head of the files in src/rust are written apart.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

test('a page that only shows a match writes the same kinds and the same words of a thing', () => {
  const twins = readFileSync(`${root}rust/engine/src/twins.rs`, 'utf8'), guest = readFileSync(`${root}src/guest/twins.ts`, 'utf8'), heard = readFileSync(`${root}src/guest/heard.ts`, 'utf8')
  const numbersOf = (text: string, form: RegExp): Map<string, number> => new Map([...text.matchAll(form)].map(([, name, number, shift]) => [name!, Number(number) << Number(shift ?? 0)]))
  const says = numbersOf(/enum Says \{\n(.*?)^\}/ms.exec(twins)![1]!, /^ +([A-Z_]+) = (\d+),$/gm), has = numbersOf(/mod has \{\n(.*?)^\}/ms.exec(twins)![1]!, /pub const ([A-Z_]+): u32 = (\d+)(?: << (\d+))?;/g)
  const said = numbersOf(/^const SAY = \{(.*?)^\}/ms.exec(heard)![1]!, /([A-Z_]+): (\d+)/g), had = numbersOf(/^const NEW = .*?\/\*\*/ms.exec(guest)![0], /([A-Z_]+) = (\d+)(?: << (\d+))?/g)
  assert.ok(said.size > 40 && had.size > 18)
  for (const [name, number] of said) assert.equal(number, says.get(name), name)
  for (const [name, number] of had) assert.equal(number, has.get(name === 'AT' ? 'PLACE' : name), name)
})

test('Rust and the page have the same number for each kind of row', () => {
  const body = /enum Says \{\n(.*?)^\}/ms.exec(readFileSync(`${root}rust/engine/src/twins.rs`, 'utf8'))![1]!
  const kinds = new Map([...body.matchAll(/^ +([A-Z_]+) = (\d+),$/gm)].map(([, name, number]) => [name!, Number(number)]))
  assert.ok(kinds.size > 40)
  const read = new Map<string, number>(), wrong: string[] = []
  for (const file of readdirSync(`${root}src/rust`).filter(name => name.endsWith('.ts'))) {
    const text = readFileSync(`${root}src/rust/${file}`, 'utf8')
    for (const [, name] of text.matchAll(/^ +case ([A-Z_]+):/gm)) {
      const number = new RegExp(`^const .*\\b${name} = (\\d+)\\b`, 'm').exec(text)?.[1]
      if (number === undefined || !kinds.has(name!)) continue
      read.set(name!, Number(number))
      if (kinds.get(name!) !== Number(number)) wrong.push(`${file}: ${name} is ${number}, in Rust ${kinds.get(name!)}`)
    }
  }
  assert.ok(read.size > 30, `only ${read.size} kinds were found in src/rust`)
  assert.deepEqual(wrong, [])
})

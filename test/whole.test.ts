// Each copy of the game that is not as it should be says so in one sentence, and what to do. tools/guests/copies.ts tries the same with a real copy.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { type Game, type GameFile, type Games, missingArchives, missingLine, placeLine } from '../src/browser/page/folders.ts'
import { damageLine, isDisc } from '../src/browser/page/whole.ts'
import { writeBig } from '../tools/guests/big.ts'

/** An archive, or what of its head and its length is another. */
function archive(path: string, { says, has, begins = 'BIGF' }: { says?: number; has?: number; begins?: string } = {}): GameFile {
  const language = /^(English|German)(ZH)?\.big$/.exec(path)?.[1]
  const bytes = Uint8Array.from(writeBig(language ? [{ name: `Data\\${language}\\generals.csf`, content: 'x' }] : [{ name: 'Art\\Textures\\x.dds', content: 'x'.repeat(40) }])).slice(0, has)
  bytes.set(new TextEncoder().encode(begins).subarray(0, bytes.length))
  if (says !== undefined && bytes.length >= 8) new DataView(bytes.buffer).setUint32(4, says, true)
  return { path, size: bytes.length, time: 0, source: new File([bytes], path) }
}
const gameOf = (game: Game): GameFile[] => [...missingArchives(game, []), game === 'generals' ? 'English.big' : 'EnglishZH.big'].map(name => archive(name))
const whole = (): Games => ({ zeroHour: [...gameOf('zeroHour'), archive('Data/Scripts/SkirmishScripts.scb')], generals: gameOf('generals') })
const put = (files: GameFile[], file: GameFile): GameFile[] => [...files.filter(({ path }) => path !== file.path), file]

test('a whole copy says nothing, and a mod beside it neither, however its archive was made', async () => {
  const games = whole()
  assert.equal(missingLine(games), '')
  assert.equal(await damageLine(games), '')
  assert.equal(await damageLine({ ...games, zeroHour: [...games.zeroHour!, archive('!Mod.big', { says: 9999, has: 50 })] }), '')
})

test('an archive that is cut off, empty or something else', async () => {
  for (const how of [{ says: 1000, has: 500 }, { has: 0 }, { begins: '<htm' }]) {
    const games = whole()
    assert.match(await damageLine({ ...games, zeroHour: put(games.zeroHour!, archive('W3DZH.big', how)) }), /^Damaged: W3DZH\.big\. Install the game again/)
    assert.match(await damageLine({ ...games, generals: put(games.generals!, archive('Textures.big', how)) }), /^Damaged: Textures\.big\./)
  }
})

test('a file that the disk does not give', async () => {
  const games = whole(), file = new File([new Uint8Array(64)], 'INI.big')
  file.slice = () => ({ arrayBuffer: () => Promise.reject(new DOMException('', 'NotReadableError')) }) as Blob
  assert.match(await damageLine({ ...games, generals: put(games.generals!, { path: 'INI.big', size: 64, time: 0, source: file }) }), /^Cannot read INI\.big\. .*OneDrive/)
})

test('only the archives were copied, or those with the texts are not there', async () => {
  const games = whole(), without = (name: string): Games => ({ ...games, zeroHour: games.zeroHour!.filter(({ path }) => !path.endsWith(name)) })
  assert.match(await damageLine(without('.scb')), /^Missing: the folder Data\./)
  assert.match(await damageLine(without('EnglishZH.big')), /^Missing: the texts, as in EnglishZH\.big\./)
  assert.equal(await damageLine({ ...games, zeroHour: [...without('EnglishZH.big').zeroHour!, archive('GermanZH.big')] }), '')
})

test('a part of the two games', () => {
  const { zeroHour, generals } = whole()
  assert.match(missingLine({ zeroHour, generals: null }), /^Zero Hour needs Generals too\./)
  assert.match(missingLine({ zeroHour: null, generals }), /^Only Generals is here\./)
  assert.match(missingLine({ zeroHour: zeroHour!.filter(({ path }) => path !== 'INIZH.big'), generals }), /^Missing: INIZH\.big\. Install/)
})

test('the discs themselves', () => {
  const file = (path: string): GameFile => ({ path, size: 1, time: 0, source: '' })
  assert.ok(isDisc([file('setup.exe'), file('Data1.cab')]))
  assert.ok(isDisc([file('CD1.iso')]))
  assert.ok(!isDisc([file('holiday.jpg')]))
})

test('docs/hosting.md has the sentences of the page, word for word', async () => {
  const text = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8'), docs = text('../docs/hosting.md')
  const { zeroHour, generals } = whole(), without = (mark: RegExp): Games => ({ generals, zeroHour: zeroHour!.filter(({ path }) => !mark.test(path)) })
  const unreadable = new File([new Uint8Array(64)], 'INI.big')
  unreadable.slice = () => ({ arrayBuffer: () => Promise.reject(new DOMException('', 'NotReadableError')) }) as Blob
  const said = [
    missingLine({ zeroHour, generals: null }), missingLine({ zeroHour: null, generals }), missingLine({ zeroHour: null, generals }, true), missingLine(without(/^INIZH/)),
    await damageLine(without(/scb$/)), await damageLine(without(/^English/)), await damageLine({ zeroHour: put(zeroHour!, archive('W3DZH.big', { has: 0 })), generals }),
    await damageLine({ zeroHour, generals: put(generals!, { path: 'INI.big', size: 64, time: 0, source: unreadable }) }),
  ]
  for (const sentence of said) assert.ok(docs.includes(sentence.replace(/^(Damaged:|Missing:|Cannot read) \w+\.big/, '$1 NAME')), sentence)
  const [inRoom] = /has a mod or an old version\. \w+ needs? the plain/.exec(text('../src/engine/room.ts'))!
  assert.ok(docs.includes(inRoom), inRoom)
})

test('the folder that the page names is one of those in docs/playing.md', () => {
  const docs = readFileSync(new URL('../docs/playing.md', import.meta.url), 'utf8')
  for (const system of ['Win32', 'Linux x86_64']) {
    const [folder] = /(?<=in ).*(?=\.$)/.exec(placeLine(system))!
    assert.ok(docs.includes(`\`${folder}\``), folder)
  }
  assert.match(placeLine('MacIntel'), /"I don't have the files"/)
})

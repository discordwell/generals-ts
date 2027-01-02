// Which files of a folder the game opens: what people have beside the game, as their patchers and mods name it. tools/guests/copies.ts tries the same with a real copy.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GameFile } from '../src/browser/page/folders.ts'
import { nameOfMod, opened } from '../src/browser/page/mods.ts'
import { writeBig } from '../tools/guests/big.ts'

function big(path: string, ...names: string[]): GameFile {
  const bytes = Uint8Array.from(writeBig(names.map(name => ({ name, content: 'x' }))))
  return { path, size: bytes.length, time: 0, source: new File([bytes], path) }
}
const loose = (path: string): GameFile => ({ path, size: 1, time: 0, source: new File(['x'], path) })
const texts = (language: string): string[] => [`Data\\${language}\\generals.csf`, `Data\\${language}\\Language.ini`]
const game = (): GameFile[] => [
  big('INIZH.big', 'Data\\INI\\GameData.ini', 'Data\\INI\\Object\\x.ini'), big('W3DZH.big', 'Art\\W3D\\x.w3d'), big('PatchZH.big', 'Art\\W3D\\y.w3d'), big('TexturesZH.big', 'Art\\Textures\\x.dds'),
  big('EnglishZH.big', ...texts('English')), big('W3DEnglishZH.big', ...texts('English'), 'Data\\English\\Art\\W3D\\z.w3d'), big('AudioEnglishZH.big', 'Data\\Audio\\Sounds\\English\\x.wav'),
  loose('Data/Scripts/SkirmishScripts.scb'), big('Data/INI/INIZH.big', 'Data\\INI\\GameData.ini'), big('ZH_Generals/INI.big', 'Data\\INI\\GameData.ini'), big('ZH_Generals/English.big', ...texts('English')),
]
const names = (files: GameFile[]): string[] => files.map(({ path }) => path)

async function assertOut(beside: GameFile[], out: string[], mods = out): Promise<void> {
  const files = [...beside, ...game()], without = await opened(files, false), all = await opened(files, true)
  assert.deepEqual(names(files).filter(path => !names(without.files).includes(path)), out)
  assert.deepEqual(without.mods, mods)
  assert.deepEqual([names(all.files), all.mods], [names(files), mods], 'whoever wants it has all')
}

test('the game alone', () => assertOut([], []))

test('what only looks or reads otherwise stays: hotkeys, a wider control bar, pictures, sounds, maps', () => assertOut([
  big('!HotkeysZH.big', 'Data\\English\\generals.csf'), big('340_ControlBarZH.big', 'Window\\ControlBar.wnd', 'Data\\INI\\ControlBarScheme.ini', 'Data\\INI\\MappedImages\\TextureSize_512\\x.ini', 'Art\\Textures\\x.tga'),
  big('Music2.big', 'Data\\Audio\\Tracks\\x.mp3', 'Data\\INI\\Music.ini'), big('MyMaps.big', 'Maps\\x\\x.map'), loose('Art/Textures/x.tga'), loose('Data/INI/Mouse.ini'),
], []))

test('a camera that changes one file of rules goes, and the hotkeys beside it stay', () => assertOut([big('!CameraZH.big', 'Data/INI/GameData.ini'), big('!HotkeysZH.big', 'Data\\English\\generals.csf')], ['!CameraZH.big']))
test('files of rules that lie open', () => assertOut([loose('Data/INI/Weapon.ini'), loose('Art/W3D/x.W3D')], ['Data/INI/Weapon.ini', 'Art/W3D/x.W3D']))

test('another game with units of its own goes with all its pictures and texts', () => assertOut(
  [big('!Mod_INI.big', 'Data\\INI\\Object\\New.ini'), big('!Mod_Art.big', 'Art\\Textures\\x.dds'), big('!Mod_Lang.big', 'Data\\English\\generals.csf'), big('GermanZH.big', ...texts('German'))],
  ['!Mod_INI.big', '!Mod_Art.big', '!Mod_Lang.big'], ['!Mod_INI.big'],
))

test('scripts in the archive of a mod that is in use count, and not those that the game has laid open', async () => {
  const mod = big('!Mod.big', 'Data\\INI\\Object\\New.ini', 'Data\\Scripts\\SkirmishScripts.scb'), pointers = big('!Pointers.big', 'Data\\Cursors\\Arrow.ani'), arrow = loose('Data/Cursors/arrow.ANI')
  const all = names((await opened([mod, arrow, ...game()], true)).files), without = names((await opened([mod, pointers, arrow, ...game()], false)).files)
  assert.deepEqual(names(game()).filter(path => !all.includes(path)), ['Data/Scripts/SkirmishScripts.scb'])
  assert.ok(all.includes('!Mod.big') && all.includes('Data/Cursors/arrow.ANI'))
  assert.ok(without.includes('Data/Scripts/SkirmishScripts.scb') && !without.includes('!Mod.big'), 'without the mod the game has its own')
})

test('a folder in which somebody has kept the old archives', () => assertOut([big('Backup/INIZH.big', 'Data\\INI\\Weapon.ini')], ['Backup/INIZH.big']))

test('an old archive is called by its folder too, since the game has one of that name', () => {
  assert.deepEqual(['Backup/INIZH.big', '!Camera.big', 'Data/INI/Weapon.ini'].map(nameOfMod), ['Backup/INIZH.big', '!Camera.big', 'Data/INI'])
})

test('the language is what stands in the archives', async () => {
  const other = game().filter(({ path }) => !/English/.test(path))
  const languageOf = async (...files: GameFile[]): Promise<string | null> => (await opened([...files, ...other], false)).language
  assert.equal((await opened(game(), false)).language, 'english')
  assert.equal(await languageOf(), null)
  assert.equal(await languageOf(big('PortugueseZH.big', ...texts('Brazilian'))), 'brazilian')
  assert.equal(await languageOf(big('EnglishZH.big', ...texts('German'))), 'german')
  assert.equal(await languageOf(big('EnglishZH.big', ...texts('English')), big('KoreanZH.big', ...texts('Korean'))), 'korean')
  assert.equal(await languageOf(big('EnglishZH.big', ...texts('English')), big('!HotkeysGermanZH.big', 'Data\\German\\generals.csf')), 'english')
  assert.equal(await languageOf(loose('Data/French/generals.csf')), 'french')
})

test('what an edition of the game brings in its own language is no mod, whatever it is', () => assertOut([
  big('GermanZH.big', ...texts('German'), 'Art\\W3D\\soldier.w3d'), big('W3DGermanZH.big', 'Art\\W3D\\soldier.w3d'), big('PortugueseZH.big', ...texts('Brazilian'), 'Art\\W3D\\soldier.w3d'),
], []))

test('a table longer than what is read at first, one that breaks off, and a program on this machine that hands out parts', async context => {
  const many = Array.from({ length: 9000 }, (_, i) => `Art\\Textures\\a_rather_long_name_of_a_picture_${i}.dds`)
  await assertOut([big('!Large.big', ...many, 'Data\\INI\\Armor.ini')], ['!Large.big'])
  const broken = big('!Broken.big', ...many)
  await assertOut([{ ...broken, size: 1000, source: (broken.source as File).slice(0, 1000) as File }], [])
  const file = big('!Camera.big', 'Data\\INI\\GameData.ini'), bytes = new Uint8Array(await (file.source as File).arrayBuffer())
  context.mock.method(globalThis, 'fetch', async (address: string) => {
    const [, from, to] = /\?(\d+)-(\d+)$/.exec(address)!
    return new Response(bytes.slice(Number(from), Number(to)))
  })
  await assertOut([{ ...file, source: 'http://127.0.0.1:1/key/3' }], ['!Camera.big'])
})

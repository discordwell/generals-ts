// What a room compares of the players' files: archives made up here, opened as the game opens them.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FileSystem, G, GlobalData, mountFolder, ownFiles, RTS, setStringInRegistry, Win32BIGFileSystem, Win32LocalFileSystem, ZERO_HOUR_REGISTRY_PATH } from '../src/engine/all.ts'
import { type Packed, writeBig } from '../tools/guests/big.ts'

type Archives = Record<string, Packed[]>
const packed = (name: string, content = 'x'): Packed => ({ name, content })

/** What a copy with these archives says of itself. */
function sumOf(archives: Archives, language = 'english'): string {
  const files = new Map(Object.entries(archives).map(([name, files]) => [name, writeBig(files)]))
  const inside = (folder: string) => [...files].filter(([name]) => name.startsWith(folder) && !name.slice(folder.length).includes('/')).map(([name, { length }]) => ({ name: name.slice(folder.length), isDirectory: false, size: length, time: 0 }))
  mountFolder('', {
    list: path => (path === '' ? [...inside(''), { name: 'ZH_Generals', isDirectory: true, size: 0, time: 0 }] : inside(`${path}/`)),
    read(path, offset, buffer) {
      const part = files.get(path)!.subarray(offset, offset + buffer.length)
      buffer.set(part)
      return part.length
    },
  })
  setStringInRegistry('HKEY_LOCAL_MACHINE', ZERO_HOUR_REGISTRY_PATH, 'Language', language)
  G.TheFileSystem = new FileSystem()
  G.TheLocalFileSystem = new Win32LocalFileSystem()
  G.TheArchiveFileSystem = new Win32BIGFileSystem()
  G.TheFileSystem.init()
  G.TheWritableGlobalData = { m_iniCRC: 1, m_exeCRC: 2 } as GlobalData
  return ownFiles()
}
const plain: Archives = {
  'W3DZH.big': [packed('Art\\W3D\\tank.w3d'), packed('Art\\W3D\\soldier.w3d')], 'INIZH.big': [packed('Data\\INI\\CommandSet.ini', 'buttons')],
  'PatchZH.big': [packed('Art\\W3D\\tank.w3d', 'other bones')], 'EnglishZH.big': [packed('Data\\English\\Language.ini')],
}

test('a copy without the last patch has other models, and so another sum', () => {
  assert.equal(RTS.GENERALS, false)
  const { 'PatchZH.big': patch, ...old } = plain
  assert.ok(patch)
  assert.equal(sumOf(plain), sumOf({ ...plain }))
  assert.notEqual(sumOf(plain), sumOf(old))
})

test('what the German edition has of its own does not count, nor what the first game brings along, nor what only looks otherwise', () => {
  const { 'EnglishZH.big': english, ...others } = plain
  assert.ok(english)
  const german = { ...others, 'GermanZH.big': [packed('Data\\German\\Language.ini')], 'W3DGermanZH.big': [packed('Art\\W3D\\soldier.w3d', 'a robot')] }
  assert.equal(sumOf(german, 'german'), sumOf(plain))
  assert.equal(sumOf({ ...plain, 'ZH_Generals/Patch.big': [packed('Art\\W3D\\old.w3d')] }), sumOf(plain))
  assert.equal(sumOf({ ...plain, '!Hotkeys.big': [packed('Data\\English\\generals.csf')] }), sumOf(plain))
})

test('a mod with other models or other buttons', () => {
  const sums = [sumOf(plain), sumOf({ ...plain, '!Mod.big': [packed('Art\\W3D\\soldier.w3d', 'taller')] }), sumOf({ ...plain, '!Mod.big': [packed('Data\\INI\\CommandSet.ini', 'more buttons')] })]
  assert.equal(new Set(sums).size, 3)
})

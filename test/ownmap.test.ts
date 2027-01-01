import assert from 'node:assert/strict'
import { test } from 'node:test'
import { packMap, unpackMap } from '../src/browser/page/ownmap.ts'
import { KeptFiles } from '../src/browser/stored.ts'
import { type ArchiveFileSystem, FileSystem, G, Win32LocalFileSystem, XferDisk } from '../src/engine/all.ts'
import { readZip, writeZip } from '../src/formats/zip.ts'

const MAPS = 'C:\\Documents\\Data\\Maps\\'
const bytes = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text)
const archive = async (...names: string[]): Promise<Uint8Array> => new Uint8Array(await (await writeZip(names.map(name => ({ name, content: bytes(name), time: new Date() })))).arrayBuffer())

test('a map goes to another player with what the game asks for beside it, and with nothing else', async () => {
  const mine = new KeptFiles(), theirs = new KeptFiles()
  for (const name of ['Hill\\Hill.map', 'Hill\\map.ini', 'Hill\\Hill.tga', 'Hill\\letter.doc', 'Other\\Other.map']) mine.set(MAPS + name, bytes(name))
  mine.set('C:\\Documents\\Data\\Options.ini', bytes('mine'))
  await unpackMap(theirs, `${MAPS}hill\\hill.map`, await packMap(mine, `${MAPS}hill\\hill.map`))
  assert.deepEqual(theirs.keys().map(name => name.toLowerCase()).sort(), ['hill.map', 'hill.tga', 'map.ini'].map(name => `${MAPS}hill\\${name}`.toLowerCase()))
  assert.deepEqual(theirs.get(`${MAPS}hill\\hill.map`), bytes('Hill\\Hill.map'))
})

test('a map from another player stays in its own folder', async () => {
  const files = new KeptFiles()
  await unpackMap(files, `${MAPS}hill\\hill.map`, await archive('hill.map', '..\\..\\Options.ini', '../../Options.ini', 'sub/other.map', '.hidden.ini', 'run.exe'))
  assert.deepEqual(files.keys(), [`${MAPS}hill\\hill.map`])
  await assert.rejects(unpackMap(files, `${MAPS}hill\\hill.map`, await archive('other.map')))
})

test('a map from another player brings what belongs to a map and no thousands of files', async () => {
  const files = new KeptFiles()
  await assert.rejects(unpackMap(files, `${MAPS}hill\\hill.map`, await archive('hill.map', ...Array.from({ length: 1000 }, (_, i) => `${i}.txt`))))
  assert.deepEqual(files.keys(), [])
})

test('a map that this player has under the same name is only covered until the page goes', async () => {
  const files = new KeptFiles()
  for (const name of ['hill.map', 'map.ini']) files.set(`${MAPS}hill\\${name}`, bytes('mine'))
  await files.settled()
  const written: string[] = []
  files.onLost = name => void written.push(name)
  await unpackMap(files, `${MAPS}hill\\hill.map`, await archive('hill.map'))
  await files.settled()
  assert.deepEqual(files.get(`${MAPS}hill\\hill.map`), bytes('hill.map'))
  assert.equal(files.has(`${MAPS}hill\\map.ini`), false)
  assert.deepEqual(written, [])
})

test('what the last map of this name had beside it is not asked for in the one that has come from somebody else', async () => {
  const files = new KeptFiles(), map = `${MAPS}hill\\hill.map`
  XferDisk.files = files
  G.TheLocalFileSystem = new Win32LocalFileSystem()
  G.TheArchiveFileSystem = { doesFileExist: () => false } as unknown as ArchiveFileSystem
  G.TheWritableGlobalData = { getPath_UserData: () => 'C:\\Documents\\Data\\' } as typeof G.TheWritableGlobalData
  const system = new FileSystem(), has = (): boolean[] => ['map.ini', 'solo.ini'].map(name => system.doesFileExist(`${MAPS}Hill\\${name}`))
  await unpackMap(files, map, await archive('hill.map', 'map.ini'))
  assert.deepEqual(has(), [true, false])
  await unpackMap(files, map, await archive('hill.map', 'solo.ini'))
  assert.deepEqual(has(), [false, true])
})

test('an archive from somebody else is unpacked up to a size and no further', async () => {
  const packed = await writeZip([{ name: 'a.map', content: new Uint8Array(1 << 20), time: new Date() }, { name: 'b.map', content: new Uint8Array(1 << 20), time: new Date() }])
  assert.ok(packed.size < 1 << 14)
  assert.equal((await readZip(packed)).length, 2)
  await assert.rejects(readZip(packed, 1.5 * (1 << 20)))
})

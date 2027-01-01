// The search for the games over an invented disk with a million files, made while it is looked through.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findGames, type GameFile, missingLine, ONLY_GENERALS, playable } from '../src/browser/page/folders.ts'
import { type Entry, search, searchList } from '../src/browser/page/search.ts'

const ZERO_HOUR = ['INIZH.big', 'WindowZH.big', 'W3DZH.big', 'TexturesZH.big', 'TerrainZH.big', 'MapsZH.big', 'GensecZH.big', 'MusicZH.big']
const GENERALS = ZERO_HOUR.map(name => name.replace('ZH', ''))

type Tree = { [name: string]: Tree | null }
const files = (names: readonly string[]): Tree => Object.fromEntries(names.map(name => [name, null]))
/** A tree of folders, each with so many folders and files in it. */
const wide = (folders: number, count: number, depth: number): Tree => new Proxy({}, {
  ownKeys: () => [...(depth > 0 ? Array.from({ length: folders }, (_, i) => `folder ${i}`) : []), ...Array.from({ length: count }, (_, i) => `file ${i}.dat`)],
  getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
  get: (_, name) => (String(name).startsWith('folder') ? wide(folders, count, depth - 1) : null),
})

/** With what was looked into and read. */
function disk(tree: Tree): { entry: Entry; listed: string[]; read: string[]; count: number } {
  const seen = { listed: [] as string[], read: [] as string[], count: 0 }
  const entryOf = (name: string, inside: Tree | null, path: string): Entry => {
    seen.count++
    return inside === null
      ? { name, read: async () => (seen.read.push(path), { size: 1, time: 0, source: path }) }
      : { name, async *list() { seen.listed.push(path); yield Object.entries(inside).map(([name, below]) => entryOf(name, below, `${path}/${name}`)) } }
  }
  return Object.assign(seen, { entry: entryOf('disk', tree, 'disk') })
}

/** As the page does: until both are whole. */
async function look(entry: Entry): Promise<{ found: GameFile[]; ways: string[] }> {
  const stop = new AbortController(), found: GameFile[] = [], ways: string[] = []
  await search([entry], (files, _, way) => {
    found.push(...files)
    ways.push(way.join('/'))
    if (playable(findGames(found)).length === 2) stop.abort()
  }, stop.signal)
  return { found, ways }
}

test('Steam on a full disk is found among the first folders, and nothing else is opened', async () => {
  const both: Tree = { ...files(ZERO_HOUR), ZH_Generals: files(GENERALS), Data: { Scripts: files(['a.scb']) } }
  const { entry, listed, read } = disk({
    Windows: { System32: wide(10, 100, 3), 'explorer.exe': null },
    Users: { somebody: { node_modules: wide(10, 10, 3), Documents: wide(10, 100, 3), AppData: wide(10, 100, 3) } },
    'Program Files (x86)': { Office: wide(10, 100, 3), Steam: { steamapps: { common: { Portal: wide(10, 100, 3), 'Command & Conquer Generals - Zero Hour': both } } } },
  })
  const { ways } = await look(entry)
  assert.deepEqual(ways, ['Program Files (x86)/Steam/steamapps/common/Command & Conquer Generals - Zero Hour'])
  assert.ok(listed.length < 500, `${listed.length} folders of 5600`)
  assert.equal(read.length, 17)
})

test("Steam's console leaves each game in two folders, and the Mac hides them in a package", async () => {
  const { entry } = disk({ Library: { Caches: wide(10, 100, 3), 'Application Support': { Steam: { 'Steam.AppBundle': { Steam: { Contents: { MacOS: { steamapps: { content: {
    app_2229870: { depot_2229871: files(GENERALS), depot_2229872: files(['English.big']) }, app_2732960: { depot_2732961: files(ZERO_HOUR), depot_2732962: files(['EnglishZH.big']) },
  } } } } } } } } } })
  const { found, ways } = await look(entry)
  const { zeroHour, generals } = findGames(found)
  assert.deepEqual([zeroHour, generals].map(game => game!.map(({ path }) => path).filter(path => path.startsWith('English'))), [['EnglishZH.big'], ['English.big']])
  assert.deepEqual(ways.map(way => way.split('/').at(-1)).sort(), ['app_2229870', 'app_2732960'])
})

test('a million files without the second game: all are looked through, and the page stays awake', async () => {
  const { entry, read, count, ...seen } = disk({ Games: { Generals: files(GENERALS) }, Stuff: wide(10, 90, 4), '.git': wide(10, 10, 3), 'Safari.app': wide(10, 10, 3) })
  void count
  let last = performance.now(), longest = 0
  const clock = setInterval(() => {
    longest = Math.max(longest, performance.now() - last)
    last = performance.now()
  }, 1)
  const began = performance.now()
  const { found } = await look(entry)
  clearInterval(clock)
  console.log(`${seen.listed.length} folders in ${Math.round(performance.now() - began)} ms, never longer than ${Math.round(longest)} ms at a time`)
  assert.equal(missingLine(findGames(found)), ONLY_GENERALS)
  assert.equal(read.length, GENERALS.length)
  assert.equal(seen.listed.length, 2 + 2 + 11111) // The disk, Games, Generals once more to read it, and all below Stuff.
  assert.ok(!seen.listed.some(path => /\.git|\.app/.test(path)))
  assert.ok(longest < 200)
})

test('a list of a million files, as a browser hands over that reads the folder by itself', async () => {
  const fileOf = (path: string): File => ({ name: path.slice(path.lastIndexOf('/') + 1), webkitRelativePath: path, size: 1, lastModified: 0 }) as File
  const game = [...ZERO_HOUR, ...GENERALS.map(name => `ZH_Generals/${name}`)].map(name => `disk/Games/Zero Hour/${name}`)
  const list = new Proxy({ length: 1e6 }, { get: (all, i) => (i === 'length' ? all.length : fileOf(game[Number(i) - 5e5] ?? `disk/folder ${Math.floor(Number(i) / 100)}/file ${String(i)}.dat`)) }) as unknown as FileList
  let found: GameFile[] = []
  const began = performance.now()
  await searchList(list, files => (found = files), new AbortController().signal)
  console.log(`${Math.round(performance.now() - began)} ms`)
  assert.deepEqual(playable(findGames(found)), ['zeroHour', 'generals'])
  assert.equal(found.length, game.length)
})

test('the folder in the documents with a pack of maps: thousands of files, and all of them are handed over', async () => {
  const maps = Object.fromEntries(Array.from({ length: 700 }, (_, i) => [`Map ${i}`, files([`Map ${i}.map`, `Map ${i}.tga`, 'map.ini'])]))
  const data: Tree = { Maps: maps, Save: files(['00000001.sav']), Replays: files(['00000000.rep']), 'Options.ini': null }
  const { entry, read } = disk({ 'Command and Conquer Generals Zero Hour Data': data, Letters: files(Array.from({ length: 2000 }, (_, i) => `${i}.txt`)) })
  const rest = await search([entry], () => assert.fail('there is no game'), new AbortController().signal)
  assert.equal(rest.length, 3 * 700 + 2)
  assert.equal(read.length, rest.length, 'no letter is opened')
  const list = rest.map(({ path }) => ({ name: path.slice(path.lastIndexOf('/') + 1), webkitRelativePath: path, size: 1, lastModified: 0 }) as File)
  assert.equal((await searchList(list as unknown as FileList, () => assert.fail('there is no game'), new AbortController().signal)).length, rest.length)
})

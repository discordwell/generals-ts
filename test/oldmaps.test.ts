import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileOfGame, G, type MapCache, MapUtilFile } from '../src/engine/all.ts'
import { oldOne } from '../tools/maps/cache.ts'

const OLD = new URL('../old-maps/', import.meta.url), folders = readdirSync(OLD)

test('a recording that was made on an earlier file of one of our maps is played on that file', () => {
  const before = { cache: G.TheMapCache, own: MapUtilFile.m_ownMaps, old: MapUtilFile.m_oldMaps }, now = 0x12345678
  G.TheMapCache = { findMap: () => ({ m_CRC: now }) } as unknown as MapCache
  MapUtilFile.m_ownMaps = ['Meridian', 'Whitehorn']
  MapUtilFile.m_oldMaps = ['Meridian 2027-02-01T12 00000007', 'Meridian 2027-01-02T05 00ABCDEF', 'Merida 2027-03-01T00 0000000A']
  try {
    const map = 'maps\\meridian\\meridian.map'
    const at = (text: string): number => Date.parse(text) / 1000, late = at('2027-05-01T00:00Z'), early = at('2027-01-01T20:00Z')
    const first = 'Maps\\Meridian 2027-01-02T05 00ABCDEF\\Meridian 2027-01-02T05 00ABCDEF.map', second = 'Maps\\Meridian 2027-02-01T12 00000007\\Meridian 2027-02-01T12 00000007.map'
    assert.equal(fileOfGame(map, 0xabcdef, late), first)
    assert.equal(fileOfGame(map, 7, early), second)
    assert.equal(fileOfGame(map, now, early), map)
    // Of a file that nobody has kept there is only the map as it is.
    assert.equal(fileOfGame(map, 0xabcdee, early), map)
    assert.equal(fileOfGame('maps\\whitehorn\\whitehorn.map', 0xabcdef, early), 'maps\\whitehorn\\whitehorn.map')
    // Matches of a room with a machine wrote no sum for a while.
    assert.equal(fileOfGame(map, 0, early), first)
    assert.equal(fileOfGame(map, 0, at('2027-01-02T05:01Z')), second)
    assert.equal(fileOfGame(map, 0, late), map)
  } finally { [G.TheMapCache, MapUtilFile.m_ownMaps, MapUtilFile.m_oldMaps] = [before.cache, before.own, before.old] }
})

test('each earlier file of a map lies where its recordings look for it', () => {
  for (const folder of folders) {
    const at = new URL(`${encodeURIComponent(folder)}/`, OLD), [, name, until] = /^(.*) (\S+) [0-9A-F]{8}$/.exec(folder)!
    const cache = readFileSync(new URL('MapCache.ini', at), 'utf8')
    assert.deepEqual(oldOne(name!, readFileSync(new URL(`${encodeURIComponent(folder)}.map`, at)), cache, new Date(`${until}:00Z`)), { name: folder, cache })
  }
})

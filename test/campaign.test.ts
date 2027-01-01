// The missions of a campaign that somebody makes: what stands in campaign.json5, and where it goes on.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Campaign, readCampaign, unreached, whereTo, writeCampaign } from '../src/packs/campaign.ts'
import { readJson5 } from '../src/packs/json5.ts'
import { openPack } from '../src/packs/pack.ts'

const WOLVES = `
first: "wolves",
missions: {
  wolves: {
    name: "Two Wolves", people: [1, 2], armies: "each his own",
    briefing: { text: ["Two bands want this village.", "", "Hold it."], picture: "ostrel.jpg", voice: "ines.ogg" },
    won: "ford", early: "quarry", lost: "hill",
    carries: { units: "Ines's men", money: true, counters: ["houses"] },
  },
  ford: { name: "The Ford", won: "winter" }, quarry: { name: "The Quarry", won: "winter" }, hill: { name: "Over the Hill", won: "winter" },
  winter: { name: "Winter" },
}`
const bytes = (text: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(text)
function read(text: string, has = (_: string): boolean => true): { campaign: Campaign | null; said: string[] } {
  const said: string[] = []
  return { campaign: readCampaign(readJson5(text), (text, line) => void said.push(`${line}: ${text}`), has), said }
}

test('a campaign goes on by how a mission ends', () => {
  const { campaign, said } = read(WOLVES)
  assert.deepEqual(said, [])
  assert.ok(campaign)
  assert.deepEqual((['won', 'early', 'lost'] as const).map(ending => whereTo(campaign, 'wolves', ending)), ['ford', 'quarry', 'hill'])
  // Nothing else said: early is as won, lost is once more, and behind the last one it is over.
  assert.deepEqual((['won', 'early', 'lost'] as const).map(ending => whereTo(campaign, 'ford', ending)), ['winter', 'winter', 'ford'])
  assert.equal(whereTo(campaign, 'winter', 'won'), '')
  assert.deepEqual(unreached(campaign), [])
  assert.deepEqual(unreached(read('missions: { a: {}, b: { won: "a" }, c: { lost: "b" } }').campaign!), ['b', 'c'])
  const wolves = campaign.missions.get('wolves')!
  assert.equal(wolves.briefing.text, 'Two bands want this village.\n\nHold it.')
  assert.deepEqual([wolves.map, wolves.armies, wolves.people], ['Two Wolves', 'own', [1, 2]])
})

test('what the editor writes is read as the same', () => {
  const { campaign } = read(WOLVES), odd = read(`missions: { "2 b": { name: "He said: \\"no\\"", map: "Old", carries: { units: true } } }`).campaign!
  for (const one of [campaign!, odd]) assert.deepEqual(read(writeCampaign(one)), { campaign: one, said: [] })
})

test('each mistake is told with its line, and a campaign with one is none', () => {
  const wrong = (text: string, has?: (path: string) => boolean): string[] => {
    const { campaign, said } = read(text, has)
    assert.equal(campaign, null, text)
    return said
  }
  assert.deepEqual(wrong('missions: {\n  a: { won: "b" },\n}'), ['2: "a" goes on with "b", and there is no such mission'])
  assert.match(wrong('missions: {\n  a: { wins: "b" },\n}')[0]!, /^2: a mission does not say "wins"/)
  assert.match(wrong('first: "x", missions: { a: {} }')[0]!, /there is no such mission/)
  assert.match(wrong('missions: {}')[0]!, /no mission in it/)
  assert.match(wrong('missions: { a: { people: 9 } }')[0]!, /from 1 to 4/)
  assert.match(wrong('missions: { a: { briefing: { voice: "a.exe" } } }')[0]!, /ends in ogg, mp3, wav/)
  assert.deepEqual(wrong('missions: {\n a: { briefing: { picture: "a.png" } }, b: {} }', path => path === 'maps/b/'), ['2: there is no assets/a.png', '2: there is no folder maps/a'])
  assert.match(wrong(`missions: { ${Array.from({ length: 51 }, (_, n) => `a${n}: {}`).join(', ')} }`)[0]!, /50 missions at most/)
  assert.match(wrong(`missions: { a: { briefing: { text: "${'long '.repeat(1000)}" } } }`)[0]!, /4000 letters/)
})

test('a pack has a campaign when the file is in it, and its maps and files are looked for in the pack', () => {
  const files = new Map([['pack.json5', bytes('name: "Two Wolves", author: "somebody"')], ['campaign.json5', bytes('missions: { a: { map: "Hill", briefing: { picture: "a.png" } } }')], ['maps/Hill/Hill.map', bytes('map')], ['assets/a.png', bytes('picture')]])
  const { pack, mistakes } = openPack(files)
  assert.deepEqual(mistakes, [])
  assert.equal(pack!.campaign!.missions.get('a')!.map, 'Hill')
  files.delete('maps/Hill/Hill.map')
  assert.deepEqual(openPack(files).mistakes, [{ file: 'campaign.json5', line: 1, text: 'there is no folder maps/Hill' }])
})

// The missions of a campaign that somebody makes: what stands in campaign.json5, and where it goes on.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sayAll, THEN } from '../src/editor/blanks.ts'
import { type Draft, draftOfPack, type MapFolder, packOfDraft, withChange, withMission, withOrder, withoutMission } from '../src/editor/campaignwork.ts'
import { ARRIVE, carryInto } from '../src/editor/carry.ts'
import { MapDoc } from '../src/editor/doc.ts'
import { membersOf, newSide, setCount } from '../src/editor/people.ts'
import { type Campaign, readCampaign, unreached, whereTo, writeCampaign } from '../src/packs/campaign.ts'
import { readJson5 } from '../src/packs/json5.ts'
import { openPack } from '../src/packs/pack.ts'
import { empty } from './emptymap.ts'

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

test('what goes along stands on the next map, and its first step has the money and the counters', () => {
  const doc = new MapDoc(empty()), newId = (): number => doc.newId(), { map } = doc
  doc.do('', newSide(map, newId, 'You', 'You', 'FactionOne', true))
  doc.do('', [{ in: 'teams', was: null, is: { id: newId(), props: { teamName: 'men', teamOwner: 'You', teamIsSingleton: true } } }, { in: 'things', was: null, is: { id: newId(), name: 'Point', x: 500, y: 400, z: 0, angle: 0, flags: 0, props: { waypointID: 1, waypointName: ARRIVE } } }])
  doc.do('', setCount(map, newId, 'men', 'Man', 2, [500, 400]))
  doc.do('', [{ in: 'things', was: null, is: { id: newId(), name: 'Man', x: 0, y: 0, z: 0, angle: 0, flags: 0, props: { objectName: 'Ines' } } }])
  const before = structuredClone(map)
  const made = carryInto(map, { money: 700, counters: { houses: 14 }, group: 'men', units: [{ kind: 'Hero', name: 'Tomas', health: 40.4, rank: 2 }, { kind: 'Man', name: 'Ines', health: 0.2, rank: 0 }] })
  assert.deepEqual(map, before, 'the map itself stays as it is')
  const men = membersOf(made, 'men'), [tomas, ines] = men.slice(-2)
  assert.equal(men.length, 4)
  assert.deepEqual([tomas!.name, tomas!.props.objectName, tomas!.props.objectInitialHealth, tomas!.props.objectVeterancy], ['Hero', 'Tomas', 40, 2])
  // That name is taken there, and nobody comes dead.
  assert.deepEqual([ines!.props.objectName, ines!.props.objectInitialHealth], [undefined, 1])
  for (const one of men) for (const other of men) if (one !== other) assert.ok(Math.hypot(one.x - other.x, one.y - other.y) > 10)
  for (const { x, y } of men) assert.ok(Math.hypot(x - 500, y - 400) < 60)
  const first = [...made.scripts.values()].toSorted((a, b) => a.at - b.at)[0]!
  assert.deepEqual(first.then.map(one => sayAll(THEN, one)), ['Set houses to 14', 'You gets $700'])
  // A group that the next map does not know: then they are simply his.
  assert.equal(membersOf(carryInto(map, { money: 0, counters: {}, group: 'others', units: [{ kind: 'Man', name: '', health: 100, rank: 0 }] }), 'teamYou').length, 1)
})

test('a campaign of the editor becomes a pack, and that the same campaign again', () => {
  let draft: Draft = { id: '1', name: 'Two Wolves', author: 'somebody', says: 'Two bands', version: 3, missions: [], files: { 'ines.ogg': bytes('voice'), 'unused.png': bytes('x') }, changed: 0 }
  draft = withMission(draft, 'The Gate', 'a')
  draft = withMission(draft, 'The Ford', 'b')
  draft = withMission(draft, 'Winter: the end', 'a')
  assert.deepEqual(draft.missions.map(({ won }) => won), ['mission2', 'mission3', ''])
  draft = withChange(draft, 'mission1', { lost: 'mission3', briefing: { text: 'One\n\nTwo', picture: '', voice: 'ines.ogg' }, carries: { units: '*', money: true, counters: ['houses'] } })
  // Whoever moves one wants them played in that order. Only who led elsewhere leads there still.
  const ways = (draft: Draft): string => draft.missions.map(({ key, won }) => `${key} ${won}`).join(', ')
  assert.equal(ways(withOrder(draft, 'mission1', 2)), 'mission2 mission3, mission3 mission1, mission1 ')
  assert.equal(ways(withOrder(withChange(draft, 'mission1', { won: 'mission3' }), 'mission3', -1)), 'mission1 mission3, mission3 mission2, mission2 ')
  const folder = (title: string): MapFolder => ({ title, files: name => [{ name: `${name}.map`, bytes: bytes(title) }, { name: 'map.str', bytes: bytes('texts') }] })
  const { files, mistakes } = packOfDraft(draft, new Map([['a', folder('The Gate')], ['b', folder('Fürth & the gate?')]]))
  assert.deepEqual(mistakes, [])
  assert.deepEqual([...files.keys()].sort(), ['assets/ines.ogg', 'campaign.json5', 'maps/Furth the gate/Furth the gate.map', 'maps/Furth the gate/map.str', 'maps/The Gate/The Gate.map', 'maps/The Gate/map.str', 'pack.json5'])
  const kept: string[] = [], back = draftOfPack(files, () => '1', (title, all) => { kept.push(`${title}: ${all.map(({ name }) => name).join(', ')}`); return title === 'The Gate' ? 'a' : 'b' })
  assert.deepEqual(back.mistakes, [])
  const { 'unused.png': _, ...used } = draft.files
  assert.deepEqual({ ...back.draft, changed: 0 }, { ...draft, files: used })
  assert.equal(kept.length, 2, 'a map that two missions share is there once')
  // Whoever came to a mission that is gone comes to where it led.
  assert.deepEqual(withoutMission(draft, 'mission2').missions.map(({ key, won, lost }) => [key, won, lost]), [['mission1', 'mission3', 'mission3'], ['mission3', '', '']])
  assert.deepEqual(withoutMission(draft, 'mission3').missions.map(({ key, won, lost }) => [key, won, lost]), [['mission1', 'mission2', ''], ['mission2', '', '']])
})

test('what is not whole is no pack yet, and says why', () => {
  const draft: Draft = { id: '1', name: 'Two Wolves', author: '', says: '', version: 1, missions: [], files: {}, changed: 0 }
  assert.deepEqual(packOfDraft(draft, new Map()).mistakes.map(({ text }) => text).sort(), ['it says no author yet, as author: "somebody"', 'there is no mission in it'])
})

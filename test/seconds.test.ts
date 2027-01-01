import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { compare } from '../judge/seconds/compare.ts'
import { type Cell } from '../judge/seconds/cells.ts'
import { moved, pack, type Packed, unpack } from '../judge/seconds/pack.ts'
import { playInProgram } from '../judge/seconds/program.ts'
import { drive, harm, Log, shots, turret } from '../judge/seconds/reading.ts'
import { type Line, readScenes, type Scene, writeScene } from '../judge/seconds/scene.ts'

const gun = (...times: number[]): Line[] => times.map(time => [time, 'shot', 1, 'Gun', 0, 0, 0, 0])
const round = (values: Record<string, readonly [number, string]>): Record<string, number> => Object.fromEntries(Object.entries(values).map(([name, [value]]) => [name.replace('Gun: ', ''), Number(value.toFixed(3))]))

test('a weapon that loads is measured over whole rounds', () => {
  const times = [0, 1, 2, 3].flatMap(n => [1.5, 1.7, 1.9].map(t => t + 3 * n)), log = new Log([...gun(...times), [0, 'whole', 2, 1000], ...times.map((time, i): Line => [time + 0.25, 'health', 2, 1000 - 10 * (i + 1)])], 14)
  assert.deepEqual(round(shots(log, 1)), { 'first shot': 0.5, 'between shots': 0.2, loading: 2.6, 'shots in 10 s': 10 })
  assert.deepEqual(round(harm(log, 2, 1)), { 'first harm after the shot': 0.25, 'harm each time': 10, 'harm in 10 s': 100 })
})
test('the harm of two weapons at once does not hang on how their shots fall between each other', () => {
  const both = (late: number): Log => {
    const shots: [time: number, weapon: string, loss: number][] = [...Array.from({ length: 150 }, (_, i): [number, string, number] => [1 + i / 10, 'Small', 1]), ...Array.from({ length: 8 }, (_, i): [number, string, number] => [1 + late + 2 * i, 'Large', 50])]
    let health = 1e5
    return new Log([[0, 'whole', 2, health], ...shots.sort((a, b) => a[0] - b[0]).flatMap(([time, weapon, loss]): Line[] => [[time, 'shot', 1, weapon, 0, 0, 0, 0], [time, 'health', 2, health -= loss]])], 16)
  }
  for (const late of [0, 0.05, 0.09]) assert.ok(Math.abs(harm(both(late), 2, 1)['harm in 10 s']![0] - 350) < 3, `${harm(both(late), 2, 1)['harm in 10 s']![0]}`)
})
test('one that has to get going does not load', () => {
  const times = [1, 1.4, 1.8, 2, 2.2]
  while (times.at(-1)! < 12) times.push(times.at(-1)! + 0.1)
  const { 'shots in 10 s': count, ...rest } = round(shots(new Log(gun(...times), 13), 1))
  assert.deepEqual(rest, { 'first shot': 0, 'between shots': 0.1, 'gets going in': 1.2 })
  assert.ok(Math.abs(count! - (4 + 88)) < 0.1, `${count}`)
})
test('it does not matter how fine the steps are', () => {
  const at = (rate: number): Record<string, number> => round(shots(new Log(gun(...Array.from({ length: 60 }, (_, i) => Math.ceil((1 + i / 5) * rate) / rate)), 14), 1))
  assert.deepEqual(at(30), at(60))
})
test('what goes by chance may differ by as much as so few games leave open, and nothing else', () => {
  const cell = (...times: number[]) => [{ about: 'fire', kind: 'a', how: '', values: times.map(time => ({ 'first shot': [time, 's'] as const })) }]
  const differs = (a: number[], b: number[]): boolean => compare(cell(...a), cell(...b)).differences.length > 0
  assert.ok(!differs([1], [1.016]))
  assert.ok(differs([1], [1.034]))
  assert.ok(!differs([1, 1.2, 0.9, 1.1], [1.15]))
  assert.ok(!differs([1, 1.2], [1.6]), 'with two games one knows little')
  assert.ok(differs([1, 1.2, 0.9, 1.1], [1.6, 1.7, 1.8, 1.6]))
  assert.ok(differs([1, 1.2, 0.9, 1.1], [1.05, 1.25, 0.95, 1.15]), 'the same way off on each spot')
  assert.ok(!differs([1, 1.2, 0.9, 1.1], [1.15, 0.95, 1.25, 1.05]))
  assert.ok(compare(cell(1), [{ about: 'fire', kind: 'a', how: '', values: [{}] }]).differences.length === 1, 'what does not happen at all is a difference')
  const never = (times: number[]): number => compare(cell(...times), [{ about: 'fire', kind: 'a', how: '', values: [{}, {}, {}, {}] }]).differences.length
  assert.equal(never([1, 1.2, 0.9, 1.1]), 1, 'also what happens at another time in each game')
})
test('with 60 steps an order is taken up sooner, and nothing else is', () => {
  const cell = (what: string, time: number) => [{ about: 'fire', kind: 'a', how: '', values: [{ [what]: [time, 's'] as const }] }]
  assert.equal(compare(cell('first shot', 0.067), cell('first shot', 0.033), true).sooner, 1)
  assert.equal(compare(cell('first shot', 0.067), cell('first shot', 0.033)).differences.length, 1)
  assert.equal(compare(cell('first shot', 0.033), cell('first shot', 0.067), true).differences.length, 1)
  assert.equal(compare(cell('between shots', 0.133), cell('between shots', 0.1), true).differences.length, 1)
})
test('a turret has one speed, however fine the steps are, and where somebody flies at the end says nothing', () => {
  const at = (rate: number): Log => new Log(Array.from({ length: 2 * rate }, (_, i): Line[] => [[i / rate, 'turret', 1, Math.min(Math.PI / 2, Math.PI * Math.max(0, i / rate - 1)), 0], [i / rate, 'place', 1, 50 * i / rate, 0, 0, 0]]).flat(), 2)
  for (const rate of [30, 60]) {
    assert.ok(Math.abs(turret(at(rate), 1, 1)['turret, degrees a second']![0] - 180) < 1e-3)
    assert.deepEqual(Object.keys(drive(at(rate), 1, 0)), ['sets off', 'is 50 away', 'speed on the way'])
  }
})
test('a scene says the same as text', () => {
  const scene = { name: '7', width: 2000, factions: ['One', 'Two'] as const, seed: 3, end: 12.5, lines: [[0, 'put', 101, 'Tank', 1, 10.5, 20, 0], [1, 'attack', 101, 102]] as Line[] }
  assert.deepEqual(readScenes(writeScene(scene) + writeScene({ ...scene, name: '8' })), [scene, { ...scene, name: '8' }])
})
test('each scene gets its own answer, also when two have one name and the program ends before all are done', () => {
  const folder = mkdtempSync(join(tmpdir(), 'seconds-')), program = join(folder, 'program.mjs')
  // Says who is put, and never answers more than two.
  writeFileSync(program, `import { readFileSync } from 'node:fs'
const all = readFileSync(0, 'utf8').split('scene ').slice(1)
for (const scene of all.slice(0, 2)) console.log('scene ' + scene.split(' ')[0] + ' ' + scene.split('\\n')[0].split(' ').at(-1) + '\\n0 has 1 ' + / put 1 (\\w+)/.exec(scene)[1] + '\\nend')`)
  const scenes = ['One', 'Two', 'Three'].map((kind): Scene => ({ name: '1', width: 2000, factions: ['A', 'B'], seed: 3, end: 1, lines: [[0, 'put', 1, kind, 1, 0, 0, 0]] }))
  const { answers } = playInProgram(`${process.execPath} ${program}`, scenes, { rate: 30, rules: 'original', isGenerals: false, game: folder })
  rmSync(folder, { recursive: true })
  assert.deepEqual(answers, [[[0, 'has', 1, 'One']], [[0, 'has', 1, 'Two']], [[0, 'has', 1, 'Three']]])
})
test('a repetition lies elsewhere and begins later, and is read as if it did not', () => {
  const cell = { about: 'fire', kind: { name: 'a' }, how: '', end: 5, reach: 50, lines: (at: { n(i: number): number; x(dx: number): number; y(dy: number): number }): Line[] => [[0, 'put', at.n(1), 'Tank', 1, at.x(0), at.y(0), 0], [1, 'move', at.n(1), at.x(20), at.y(0)]] } as unknown as Cell
  const [packed] = pack([cell], ['A', 'B']), again = moved(packed!, 2), places = ({ scene }: Packed): Line[] => scene.lines.filter(([, verb]) => verb === 'put' || verb === 'move')
  assert.notDeepEqual(places(again), places(packed!))
  // An engine in which everybody is at once where he shall be
  const answers = (one: Packed): Line[] => places(one).map(([time, verb, who, ...rest]): Line => [time, 'place', who!, ...(verb === 'put' ? rest.slice(2, 4) : rest), 0, 0])
  const round = ([log]: Log[]): unknown => log!.events.map(event => event.map(word => (typeof word === 'number' ? Math.round(word * 1e6) / 1e6 : word)))
  assert.deepEqual(round(unpack(again, answers(again))), round(unpack(packed!, answers(packed!))))
})

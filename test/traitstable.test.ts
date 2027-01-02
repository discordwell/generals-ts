// models/traits.json5 is written by people who make models, and the same file comes with a pack of a stranger. It has to do what its comments say, and a mistake in it has to be told by its line.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { OwnMesh } from '../src/formats/ownmodel.ts'
import { type Drawn, keyOf, settle, traitOf, traitsIn, wornBy } from '../src/formats/traits.ts'
import { byTable, checkTable, linesFor, readTraitsTable, sharesOf, withTable } from '../src/formats/traitstable.ts'
import { modelsIn, tableIn } from '../tools/models/table.ts'

const TABLE = `{
  kinds: { soldier: "man_a", "men": ["soldier", "man_b"] },
  traits: {
    soldier: {
      hat: { mesh: "c:2", often: "1 in 20", excludes: "goggles, ace", moves: "hat" },
      ace: { mesh: "b:1", often: "1 in 10", needs: "helmet" },
    },
    men: {
      face: { mesh: "a" },
      helmet: { mesh: "c", moves: "bayonet_proud" },
      goggles: { mesh: "d:1", needs: "helmet" },
    },
  },
}`
const MESHES = ['body', 'a:1 head', 'a:2 head', 'a:3 head', 'b:1/12 ace', 'c:1 helmet', 'c:3 helmet', 'c:2/60 hat', 'd:1/2 goggles']
const traitsOf = (text: string, meshes: readonly string[] = MESHES, file = 'man_a'): Drawn[] => withTable(traitsIn(meshes), linesFor(readTraitsTable(text).table, file))

test('the table says how often, what goes together and which movements come with it', () => {
  const { mistakes } = readTraitsTable(TABLE)
  assert.deepEqual(mistakes, [])
  const traits = traitsOf(TABLE), shares = sharesOf(traits), share = (name: string): number => shares.get(name)!
  const near = (name: string, is: number): void => assert.ok(Math.abs(share(name) / is - 1) < 0.05, `${name}: ${share(name)} and not ${is}`)
  for (const number of [1, 2, 3]) near(`face ${number}`, 1 / 3)
  near('hat', 1 / 20)
  near('helmet 1', 19 / 40)
  near('helmet 3', 19 / 40)
  near('ace', (1 / 10) * (19 / 20)) // One of the helmets, whichever
  near('goggles', (1 / 2) * (19 / 20))
  assert.equal(traits.find(({ name }) => name === 'hat')?.movements, 'hat')
  for (let outfit = 0; outfit < 20_000; outfit++) {
    const names = wornBy(outfit, traits).map(({ name }) => name)
    assert.ok(!names.includes('hat') || !names.some(name => /goggles|^ace|helmet/.test(name)), names.join(', '))
  }
  // By rank
  const risen = traitsOf('traits: { man_a: { ace: { mesh: "b:1", often: { veteran: "1 in 10", heroic: "all" } } } }')
  assert.deepEqual([0, 1, 2, 3].map(rank => Math.round(sharesOf(risen, rank).get('ace')! * 100)), [0, 10, 10, 100])
  const heroes = withTable(traitsIn(['v:1/1 badge', 'h:1/3 skull', 'h:2/3 rose', 'h:3/3 flag']), linesFor(readTraitsTable('traits: { truck: { badge: { mesh: "v", often: { veteran: "all" } }, trophy: { mesh: "h", often: { heroic: "1 in 3" } } } }').table, 'truck'))
  for (let outfit = 0; outfit < 1000; outfit++) assert.deepEqual([0, 1, 2, 3].map(rank => wornBy(outfit, heroes, rank).map(({ letter }) => letter).sort().join('')), ['', 'v', 'v', 'hv'])
  // The second kind has only the lines of both.
  assert.deepEqual(traitsOf(TABLE, MESHES, 'man_b').find(({ letter, number }) => letter === 'b' && number === 1)?.shares, [1 / 12])
  // What a file says of its needs counts until the table says it.
  const own = settle(traitsIn(MESHES).map(one => (one.letter === 'b' ? { ...one, needs: ['c:2'] } : one))), needsOf = (text: string): readonly string[] => withTable(own, linesFor(readTraitsTable(text).table, 'man_a')).find(({ letter }) => letter === 'b')!.needs
  assert.deepEqual([needsOf('traits: { man_a: { hat: { mesh: "c:2" } } }'), needsOf('traits: { man_a: { ace: { mesh: "b:1", needs: "helmet" }, helmet: { mesh: "c:1" } } }')], [['hat'], ['helmet']])
  // Without a line for a kind all is as the names of its meshes say.
  assert.deepEqual(traitsOf(TABLE, MESHES, 'man_c'), traitsIn(MESHES))
})

test('what moves with a thing stands in the order of the table, behind the weapon of an upgrade alone, and goes before what the file says', () => {
  const lines = linesFor(readTraitsTable('traits: { man_a: { hat: { mesh: "c:2", moves: "hat" }, ace: { mesh: "b:1", moves: "proud" } } }').table, 'man_a'), traits = traitsIn(MESHES)
  const brings = (...own: [by: string, carries: string][]): string => byTable({ meshes: [], traits, asks: [], brings: own.map(([by, carries]) => ({ by, carries })) }, lines).brings.map(({ by, carries }) => `${by} ${carries}`).join(', ')
  assert.equal(brings(), 'c:2 hat, b:1 proud')
  assert.equal(brings(['armed', 'rifle'], ['d:1', 'blind'], ['c:2', 'other']), 'armed rifle, c:2 hat, b:1 proud, d:1 blind')
  assert.equal(brings(['d:1', 'blind'], ['armed', 'rifle']), 'c:2 hat, b:1 proud, d:1 blind, armed rifle')
})

// The same man of the mob stands for the one who throws stones and for the one who throws bottles.
test('of a model that several things have, one whose name the table knows has what is his and nothing else of that letter', () => {
  const lines = linesFor(readTraitsTable('traits: { man_a: { stone: { mesh: "c:1", kind: "Rock" }, bottle: { mesh: "c:3", kind: "bottle" }, ace: { mesh: "b:1" } } }').table, 'man_a')
  const own = { meshes: MESHES.map(name => ({ name, trait: traitOf(name) }) as OwnMesh), traits: traitsIn(MESHES), brings: [], asks: [] }, of = (thing: string): [string[], string[]] => {
    const { meshes, traits } = byTable(own, lines, thing)
    return [meshes.flatMap(({ trait }) => (trait?.startsWith('c') ? [trait] : [])), traits.flatMap(({ letter, name }) => (letter === 'c' ? [name] : []))]
  }
  assert.deepEqual([of('MobManRock02'), of('MobManBottle01'), of('')], [[['c:1'], ['stone']], [['c:3'], ['bottle']], [['c:1', 'c:3', 'c:2'], ['c:2', 'stone', 'bottle']]])
  for (let outfit = 0; outfit < 1000; outfit++) assert.ok(wornBy(outfit, byTable(own, lines, 'MobManRock02').traits).some(({ name }) => name === 'stone'))
})

test('what needs something that only another kind has is not there for this one, and all else in the table counts', () => {
  const meshes = [...MESHES, 'e:1/12 rag', 'f:1 match'], lines = linesFor(readTraitsTable(`traits: { man_a: {
    stone: { mesh: "c:1", kind: "Rock" }, bottle: { mesh: "c:3", kind: "bottle" }, sling: { mesh: "c:9", kind: "Sling" }, rag: { mesh: "e:1", needs: "bottle" }, match: { mesh: "f:1", needs: "rag" }, ace: { mesh: "b:1", often: "1 in 2", needs: "c" } } }`).table, 'man_a')
  const own = { meshes: meshes.map(name => ({ name, trait: traitOf(name) }) as OwnMesh), traits: traitsIn(meshes), brings: [], asks: [] }
  const of = (thing: string): string => {
    const { meshes, traits } = byTable(own, lines, thing)
    assert.deepEqual(new Set(meshes.flatMap(({ trait }) => trait ?? [])), new Set(traits.map(keyOf)))
    return traits.filter(({ letter }) => letter !== 'a' && letter !== 'd').map(({ name, shares }) => `${name} ${shares.join()}`).sort().join('; ')
  }
  assert.deepEqual([of('MobManRock02'), of('MobManBottle01')], ['ace 0.5; stone 1', `ace 0.5; bottle 1; match ; rag ${1 / 12}`])
  assert.equal(of('ManWithSling'), of('Man'), 'a file that has no sling')
  assert.match(readTraitsTable('traits: { man_a: {\n stone: { mesh: "c", kind: "Rock" } } }').mistakes.map(({ line, text }) => `${line}: ${text}`).join(), /^2: kind is for one thing with its number/)
})

test('what waits for something keeps its lot, and the row of a thing is asked for what the match says', () => {
  const lines = linesFor(readTraitsTable('traits: { man_a: { hat: { mesh: "c:2", when: "parked" }, ace: { mesh: "b:1", part: "!FLAME01, flame02", when: "parked" } } }').table, 'man_a'), { traits, asks } = byTable({ meshes: [], traits: traitsIn(MESHES), brings: [], asks: [] }, lines)
  const of = (letter: string, number: number): string => traits.find(one => one.letter === letter && one.number === number)!.when.map(({ name, value }) => `${name}:${value}`).join()
  assert.deepEqual([of('c', 2), of('b', 1), of('a', 1), asks], ['parked:', 'part:!flame01, flame02,parked:', '', [{ name: 'parked', value: '' }]])
  assert.deepEqual(wornBy(12, traits).map(({ letter, number }) => letter + number), wornBy(12, traitsIn(MESHES)).map(({ letter, number }) => letter + number))
  assert.deepEqual(['when: "asleep"', 'when: "part"', 'parked: "yes"', 'part: "two words"', 'part: ""'].map(said => readTraitsTable(`traits: { man_a: { hat: { mesh: "c:2", ${said} } } }`).mistakes.length), [1, 1, 1, 1, 1])
})

test('three marks for what it has shot have one lot together, and each waits for a step of its own', () => {
  const marks = ['hull', 'm:1/3 one', 'm:2/3 two', 'm:3/3 three', 'b:1/4 load'], of = (said: string): Drawn[] => byTable({ meshes: [], traits: traitsIn(marks), brings: [], asks: [] }, linesFor(readTraitsTable(`traits: { tank: { marks: { mesh: "m", ${said} } } }`).table, 'tank')).traits
  const traits = of('shot: "1, 3, 6"'), half = of('shot: "1, 3, 6", often: "1 in 2"')
  assert.deepEqual(traits.filter(({ letter }) => letter === 'm').map(({ when, from, ends }) => [when[0]?.value, from, ends[3]]), [['1-3', 0, 2 ** 31], ['3-6', 0, 2 ** 31], ['6', 0, 2 ** 31]])
  for (let outfit = 0; outfit < 1000; outfit++) for (const [all, most] of [[traits, [3]], [half, [0, 3]]] as const) assert.ok(most.includes(wornBy(outfit, all).filter(({ letter }) => letter === 'm').length as never))
  assert.ok(Math.abs(sharesOf(half).get('marks 2')! * 2 - 1) < 0.05)
  assert.throws(() => of('shot: "1, 3"'), /3 meshes, and shot has 2 steps/)
  assert.deepEqual(['shot: "1, 2"', 'shot: 3', 'when: "healed, tunnel"', 'has: "Upgrade_Something"', 'blink: 0.6', 'blink: 0.05'].map(said => readTraitsTable(`traits: { tank: { a1: { mesh: "m:1", ${said} } } }`).mistakes.length), [1, 0, 0, 0, 0, 1])
})

test('a kind goes in step by a word of its own, and who is behind the others has no mesh for it and is drawn as all are', () => {
  const of = (...lines: string[]) => byTable({ meshes: [], traits: traitsIn(MESHES), brings: [], together: false, asks: [] }, linesFor(readTraitsTable(`kinds: { rows: "man_a, man_b" }, traits: { ${lines.join(', ')} }`).table, 'man_a'))
  const { together, traits } = of('rows: { together: true, late: { behind: .5, often: "1 in 25" } }'), late = traits.find(({ name }) => name === 'late')!
  assert.deepEqual([together, late.behind, of('rows: { late: { behind: .5, often: "1 in 25" } }').together, of('man_a: { together: false }', 'rows: { together: true }').together], [true, 0.5, false, false])
  assert.ok(Math.abs(sharesOf(traits).get('late')! * 25 - 1) < 0.1)
  for (let outfit = 0; outfit < 1000; outfit++) assert.deepEqual(wornBy(outfit, traits).filter(one => one !== late).map(({ letter, number }) => letter + number), wornBy(outfit, traitsIn(MESHES)).map(({ letter, number }) => letter + number), 'nothing else of anybody changes')
  const said = (text: string): string[] => { const { table, mistakes } = readTraitsTable(`traits: { man_a: { ${text} } }`); return [...mistakes, ...checkTable(table, new Map([['man_a', traitsIn(MESHES)]]))].map(({ text }) => text) }
  assert.deepEqual([said('together: true'), said('late: { behind: .5, often: "1 in 25" }'), ...['together: "yes"', 'late: { behind: .5 }', 'late: { behind: 2, often: "all" }', 'late: { often: "1 in 25" }'].map(text => said(text).length)], [[], [], 1, 1, 1, 1])
})

test('what is wrong in the table is said with its line, and the rest counts', () => {
  const { table, mistakes } = readTraitsTable(`kinds: { men: "men, man_a", others: "ghost" },
traits: {
  men: {
    face: { mesh: "a", often: "sometimes" },
    ace: { mesh: "b:1", oftn: 12 },
    hat: { often: "1 in 20" },
    helmet: { mesh: "c" },
    nose: { mesh: "q:1" },
  },
  nobody: { face: { mesh: "a" } },
},
colours: {},`)
  assert.deepEqual(mistakes.map(({ line }) => line), [4, 5, 6, 12])
  assert.deepEqual(checkTable(table, new Map([['man_a', traitsIn(MESHES)]])).map(({ line, text }) => `${line}: ${text}`), ['1: others: there is no model ghost', '8: nose: no mesh of men is called q:1', '10: nobody is no word of kinds and no model'])
  const wrong = (lines: string): string[] => checkTable(readTraitsTable(`traits: { man_a: { ${lines} } }`).table, new Map([['man_a', traitsIn(MESHES)]])).map(({ text }) => text)
  assert.match(wrong('ace: { mesh: "b:1", needs: "goggles" }, goggles: { mesh: "d:1", needs: "ace" }')[0]!, /ring/)
  assert.match(wrong('ace: { mesh: "b:1", needs: "goggles, hat" }, hat: { mesh: "c:2", excludes: "goggles" }, goggles: { mesh: "d:1" }')[0]!, /Nobody ever has ace\. It needs goggles, hat, and hat excludes goggles/)
  assert.match(wrong('ace: { mesh: "b:1", needs: "crown" }')[0]!, /needs crown, and there is none/)
  assert.match(wrong('ace: { mesh: "b:1", excludes: "goggles" }, goggles: { mesh: "d:1", excludes: "ace" }')[0]!, /Only the one that stays/)
  assert.match(wrong('hat: { mesh: "c:2", often: "1 in 200" }')[0]!, /share goes from/)
  // A table of a stranger that means itself over and over comes to an end.
  const many = Array.from({ length: 400 }, (_, i) => `k${i}: "k${(i + 1) % 400}, k${(i * 7) % 400}, man_a"`).join(', ')
  assert.equal(linesFor(readTraitsTable(`kinds: { ${many} }, traits: { k3: { face: { mesh: "a" } } }`).table, 'man_a').length, 1)
})

test('our own table fits on our own models', () => {
  const { table, mistakes } = tableIn()
  assert.deepEqual(mistakes, [])
  assert.deepEqual(checkTable(table, modelsIn()), [])
  // The houses of the maps lie elsewhere, and the list of the store knows their names and letters.
  const houses = readTraitsTable('kinds: { "inn": "inn-whole, inn-damaged, inn-ruin" }, traits: { "inn": { boards: { mesh: "p:1", often: "all", part: "POLE" }, sign: { mesh: "q:1" } } }').table
  const store = ['whole', 'damaged'].map(state => ({ name: `towns/inn-${state}.glb`, sum: '', size: 1, replaces: [`inn ${state}`], traits: ['p:1', 'b:1/12'] }))
  assert.deepEqual(checkTable(houses, modelsIn(import.meta.dirname, store)).map(({ text }) => text), ['inn: there is no model inn-ruin', 'sign: no mesh of inn is called q:1'])
})

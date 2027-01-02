// No two of a kind are quite alike (docs/own-models.md): which traits each has. rust/draw/src/traits.rs draws the same, and rust/door/src/outfits.rs has the same outfits for the same numbers.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { KindOfType, looksOf, type Object as Thing, outfitOfNumber } from '../src/engine/all.ts'
import { fitOwnModel, type OwnMesh, type Theirs, TRAITS_FORM } from '../src/formats/ownmodel.ts'
import { type Drawn, OUTFITS, outfitWith, settle, type Trait, traitOf, traitsIn, withoutLetter, wornBy } from '../src/formats/traits.ts'

const trait = (key: string, name = key, more: Partial<Trait> = {}): Trait => ({ name, letter: key[0]!, number: Number(key.slice(2)), shares: [], needs: [], excludes: [], movements: '', when: [], steps: '', behind: 0, ...more })

/** How often each pair of them comes together among these outfits, for as often as it should: the worst one, over what chance may do */
function worst(traits: readonly Drawn[], outfits: number[]): string {
  const pairs = new Map<string, number>(), share = ({ letter, shares }: Trait): number => {
    const own = traits.filter(one => one.letter === letter), usual = own.filter(one => one.shares.length === 0)
    return shares[0] ?? (1 - own.reduce((sum, one) => sum + (one.shares[0] ?? 0), 0)) / usual.length
  }
  for (const outfit of outfits) {
    const worn = wornBy(outfit, traits)
    for (const a of worn) for (const b of worn) pairs.set(a.name + b.name, (pairs.get(a.name + b.name) ?? 0) + 1)
  }
  for (const a of traits) for (const b of traits) {
    const is = pairs.get(a.name + b.name) ?? 0, wanted = a === b ? outfits.length * share(a) : a.letter === b.letter ? 0 : outfits.length * share(a) * share(b)
    if (Math.abs(is - wanted) > Math.max(0.1 * wanted, 4 * Math.sqrt(wanted))) return `${a.name} with ${b.name}: ${is}, and not ${wanted}`
  }
  return ''
}

// By the number and a letter that hardly moved it, the first of three faces never had what one in twelve has, and of two letters with three each only six of nine pairs ever came.
test('each trait is drawn for itself: every pair comes as often as it should, also for things that were made one after the other', () => {
  const traits = traitsIn(['a:1 face', 'a:2 face', 'a:3 face', 'b:1 helmet', 'b:2/60 hat', 'c:1/12 ace', 'd:1 x', 'd:2 x', 'e:1/60 pin', 'f:1 y', 'f:2 y', 'f:3/4 y'])
  assert.equal(worst(traits, Array.from({ length: OUTFITS }, (_, outfit) => outfit)), '')
  for (const [first, step] of [[1, 1], [70_000, 1], [300, 3], [5000, 21]] as const) assert.equal(worst(traits, Array.from({ length: 60_000 }, (_, i) => outfitOfNumber(first + i * step))), '', `${first}, ${step}`)
})

/** The same as in the crate's test */
const some = settle([
  trait('d:2', 'veil', { excludes: ['ace'] }), trait('d:1', 'goggles'), trait('d:3', 'bag', { shares: [1 / 4] }), trait('c:1', 'ace', { shares: [1 / 12], needs: ['helmet'] }), trait('b:1', 'helmet'), trait('b:2', 'hat', { shares: [1 / 60] }),
  ...[1, 2, 3].map(n => trait(`a:${n}`)), trait('f:1', 'cloak', { shares: [0, 0, 1 / 2, 1], excludes: ['scarf'] }), trait('e:1', 'scarf', { shares: [1 / 12, 1 / 4, 1 / 2, 1] }),
])
const named = (worn: readonly Drawn[]): string[] => worn.map(({ name }) => name)

test('a trait comes only with what it needs and without what it excludes, and who may not have one of the usual ones has another', () => {
  assert.deepEqual(named(some), ['a:1', 'a:2', 'a:3', 'hat', 'helmet', 'ace', 'bag', 'goggles', 'veil', 'scarf', 'cloak'])
  const all = Array.from({ length: 100_000 }, (_, outfit) => named(wornBy(outfit, some))), count = (...names: string[]): number => all.filter(worn => names.every(name => worn.includes(name))).length
  assert.deepEqual([count('ace', 'hat'), count('ace', 'veil'), count('goggles') + count('veil') + count('bag')], [0, 0, all.length])
  assert.ok(Math.abs(count('ace') / (count('helmet') / 12) - 1) < 0.05)
  assert.deepEqual(named(wornBy(outfitWith(some, ['a:2', 'ace', 'goggles', 'scarf'])!, some)), ['a:2', 'helmet', 'ace', 'goggles', 'scarf'])
  assert.equal(outfitWith(some, ['ace', 'veil']), null)
})

test('whoever rises keeps all that he has, and what comes to it stays away where it would take something from him', () => {
  const all = Array.from({ length: 10_000 }, (_, outfit) => [0, 1, 2, 3].map(rank => wornBy(outfit, some, rank)))
  assert.ok(all.every(ranks => ranks.every((worn, rank) => rank === 0 || ranks[rank - 1]!.every(one => worn.includes(one)))))
  const [elite, heroic] = [2, 3].map(rank => all.map(ranks => named(ranks[rank]!))) as [string[][], string[][]]
  assert.ok(elite.some(worn => worn.includes('cloak')) && heroic.every(worn => worn.includes('scarf') !== worn.includes('cloak')))
  // The crate has the same sum of the same traits: a bit for each, in their order.
  assert.equal(all.flat().reduce((sum, worn) => (Math.imul(sum, 31) + worn.reduce((bits, one) => bits | (1 << some.indexOf(one)), 0)) >>> 0, 0), 3_530_250_240)
  // Laid side by side as they are at each rank, 58 of 100 had another one of these after a promotion.
  const three = settle([1, 2, 3].map(n => trait(`r:${n}`, `r:${n}`, { shares: [1 / 12, 1 / 6, 1 / 4, 1 / 3] })))
  const risen = Array.from({ length: 10_000 }, (_, outfit) => [0, 1, 2, 3].map(rank => named(wornBy(outfit, three, rank)).join()))
  assert.ok(risen.every(ranks => ranks[3] !== '' && ranks.every(one => one === '' || one === ranks[3])))
})

test('what makes no sense is an error in words', () => {
  for (const names of [['a:1/0 x'], ['a:1/1000 x'], ['a: 1 x'], ['a:x'], ['ab:1 x'], ['a:1/2/3 x'], ['a:1/2 x', 'a:2/2 x', 'a:3/9 x'], ['a:1/2 x', 'a:2/2 x', 'a:3 x'], ['a:1 x', 'a:1/4 y']]) assert.throws(() => traitsIn(names), Error, names.join())
  assert.doesNotThrow(() => traitsIn(['a:1/3 x', 'a:2/3 x', 'a:3/3 x', 'body', 'track_left']))
  for (const bad of [{ needs: ['hat'] }, { needs: ['a:2'] }, { needs: ['b:1'] }, { needs: ['b:1', 'b:2'] }, { shares: [1 / 2, 1 / 4, 1, 1] }, { shares: [0] }, { shares: [1 / 4, 1 / 3] }, { shares: [0, 0, 1 / 4, 1 / 2] }]) assert.throws(() => settle([trait('a:1', 'a:1', bad), trait('a:2'), trait('b:1', 'b:1', { excludes: ['a:2'] }), trait('b:2')]), Error, JSON.stringify(bad))
  assert.deepEqual(['a:2/4 turret', 'b:1/12 card', 'track_left', 'C:10'].map(name => [withoutLetter(name), traitOf(name)]), [['turret', 'a:2'], ['card', 'b:1'], ['track_left', null], ['', 'c:10']])
})

test('what belongs to a trait has a number of its own, and that of the part of the game\'s in whose place it stands', () => {
  const part = (name: string) => ({ name, bone: 0, isSkin: false, isSeen: true, size: 9 }), names = ['hull', 'a:1 TURRET', 'a:2/4 turret.001', 'a:1 gun', 'a:1 turret_b']
  const theirs: Theirs = { scale: 1, bones: [{ name: 'ROOT', place: [0, 0, 0], turn: [0, 0, 0, 1] }], parts: [part('HULL'), part('TURRET'), part('GUN')] }
  const meshes = names.map((name): OwnMesh => ({ name, trait: traitOf(name), material: 0, places: new Float32Array(9), normals: new Float32Array(9), coordinates: new Float32Array(6), links: null, weights: null, bone: -1, shift: [0, 0], corners: Uint32Array.of(0, 1, 2) }))
  const material = { name: '', isArmy: false, isTwoSided: false, holes: 0, colour: [1, 1, 1], metal: 0, rough: 1, shade: 0, bend: 0, lies: false, glow: [0, 0, 0], pictures: [-1, -1, -1, -1] as [number, number, number, number] }
  const own = { replaces: [], treads: [], without: [], keep: [], carries: '', brings: [], together: false, asks: [], bones: [], materials: [material], meshes: meshes.slice(0, 4), traits: traitsIn(names), pictures: [] }
  const words = fitOwnModel(own, theirs, []), long = words[7]!
  // Two traits, the rare one first: letter, whether it is a usual one, needs, excludes, its places. And behind them the meshes.
  const quarter = 2 ** 29
  assert.deepEqual([...words.subarray(8, 8 + long)], [TRAITS_FORM + 2, 97, 0, 0, 0, 0, 0, 0, quarter, quarter, quarter, quarter, ...new Array<number>(11).fill(0), 97, 1, ...new Array<number>(20).fill(0), 3 | (1 << 8) | (1 << 16), 0, 4 | (1 << 8), 0, 5 | (2 << 8) | (1 << 16), 0])
  const corners = words[0]!, parts = 8 + long + 17 + corners * (3 + 3 + 2 + 1 + 1)
  assert.deepEqual([0, 3, 6, 9].map(corner => words[parts + corner]), [0, 3, 4, 5])
  // Behind the places of each what it waits for: a bit of the row, and a part of the game's that is shown, or is not.
  const waits = (...when: Trait['when']): number[] => { const words = fitOwnModel({ ...own, traits: own.traits.map(one => ({ ...one, when })), asks: [{ name: 'parked', value: '' }] }, theirs, []); return [...words.subarray(20, 31)] }
  assert.deepEqual([waits({ name: 'parked', value: '' }), waits({ name: 'part', value: 'turret, !gun' }), waits({ name: 'part', value: 'flag' }), waits({ name: 'part', value: '!flag' }), waits({ name: 'stood', value: '60' }, { name: 'near', value: '' }, { name: 'snow', value: '' }, { name: 'blink', value: '0.6' })], [[1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 0, 0, 4, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], new Array(11).fill(0), [0, 0, 0, 0, 0, 0, 0, 0, 60, 3, 600]])
  const many = { ...theirs, parts: Array.from({ length: 95 }, (_, i) => part(`P${i}`)) }
  assert.throws(() => fitOwnModel({ ...own, meshes }, many, [], null, true), /more meshes/)
})

test('an outfit comes out of the number of a thing, the same in every engine', () => assert.deepEqual([1, 2, 3, 1000, 70_000].map(outfitOfNumber), [333_026, 200_524, 548_619, 419_474, 276_179]))

test('what comes with the rank goes by the rank that the chevrons show, and by none where there are none', () => {
  const thing = (rank: number, isIgnored = false, hasRank = true): Thing => ({ getID: () => 3, getExperienceTracker: () => (hasRank ? {} : null), getVeterancyLevel: () => rank, isKindOf: (kind: number) => isIgnored && kind === KindOfType.KINDOF_IGNORED_IN_GUI }) as unknown as Thing
  assert.deepEqual([thing(0), thing(2), thing(2, true), thing(0, false, false)].map(looksOf), [548_619, 548_619 + 2 * OUTFITS, 548_619, 548_619])
})

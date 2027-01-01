// The camera of whoever watches a match of computers (src/rust/match/director.ts), by the clock and without a picture.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Director, type Fight, type Place, steady } from '../src/rust/match/director.ts'

const HEIGHTS = { near: 260, low: 300, usual: 390, high: 450 }
const bases: Place[] = [{ x: 2000, y: 2000 }, { x: 4000, y: 2000 }, { x: 16000, y: 16000 }]
function watching(): { director: Director; visited: Place[] } {
  const visited: Place[] = [], director = new Director(18000, 18000, HEIGHTS, () => (visited.push(bases[visited.length % 3]!), visited.at(-1)!), bases[0]!, 0)
  return { director, visited }
}
/** Lets time go on to this second, with something that happens in each. Where it stood in each of them */
function run(director: Director, from: number, to: number, each: (second: number) => void = () => {}): Place[] {
  return Array.from({ length: to - from }, (_, at) => {
    each(from + at)
    let stand: Place = bases[0]!
    for (let part = 0; part < 60; part++) stand = director.step(from + at + part / 60)
    return stand
  })
}
const far = (a: Place, b: Place): number => Math.hypot(a.x - b.x, a.y - b.y)
const fight = (director: Director, at: Place, count: number, owners = 2): void => {
  for (let i = 0; i < count; i++) director.see(at, 1)
  director.crowd(Array.from({ length: count }, (_, i) => ({ ...at, owner: i % owners, counts: 1 })))
}

test('while nobody fights it stays at a base for ten seconds, and glides to one that is near', () => {
  const { director } = watching(), way = run(director, 0, 20)
  for (const at of way.slice(0, 10)) assert.ok(far(at, bases[0]!) < 1)
  const steps = way.slice(1).map((at, second) => far(at, way[second]!))
  assert.ok(Math.max(...steps) < 2000, 'it is not there at once')
})

test('what is far away it is at with one cut, and never in between', () => {
  const { director } = watching(), to = { x: 15000, y: 15000 }
  for (const at of run(director, 0, 30, () => fight(director, to, 20))) assert.ok(far(at, bases[0]!) < 200 || far(at, to) < 400, `${at.x},${at.y}`)
  assert.ok(far(director.step(30), to) < 400)
})

test('it sees a fight through, and leaves it for a much larger one', () => {
  const { director } = watching(), small = { x: 2200, y: 2000 }, large = { x: 5000, y: 5000 }
  assert.ok(far(run(director, 0, 25, () => fight(director, small, 12)).at(-1)!, small) < 300)
  // As large: it stays where it is.
  const both = (second: number, count: number): void => {
    for (let i = 0; i < 12; i++) director.see(small, 1)
    for (let i = 0; i < count; i++) director.see(large, 1)
    director.crowd([...Array.from({ length: 12 }, (_, i) => ({ ...small, owner: i % 2, counts: 1 })), ...Array.from({ length: count }, (_, i) => ({ ...large, owner: 2 + i % 2, counts: 1 }))])
  }
  assert.ok(far(run(director, 25, 40, second => both(second, 12)).at(-1)!, small) < 300)
  assert.ok(far(run(director, 40, 60, second => both(second, 60)).at(-1)!, large) < 300)
})

test('two armies that meet are more to see than one that shoots at a wall, however much it shoots', () => {
  const { director } = watching(), wall = { x: 3500, y: 2000 }, meeting = { x: 2000, y: 3500 }
  run(director, 0, 25, () => {
    for (let i = 0; i < 40; i++) director.see(wall, 1)
    for (let i = 0; i < 20; i++) director.see(meeting, 1)
    director.crowd([...Array.from({ length: 40 }, () => ({ ...wall, owner: 1, counts: 1 })), ...Array.from({ length: 20 }, (_, i) => ({ ...meeting, owner: i % 2, counts: 1 }))])
  })
  assert.ok(far(director.step(25), meeting) < 300)
})

test('it stands low over a base, higher over a fight, and lower again over a great one', () => {
  const { director } = watching(), here = bases[0]!
  run(director, 0, 8)
  assert.ok(Math.abs(director.step(8).height - 260) < 5)
  run(director, 8, 25, () => fight(director, here, 4))
  const over = director.step(25).height
  assert.ok(over > 360, `${over}`)
  run(director, 25, 45, () => fight(director, here, 90))
  assert.ok(Math.abs(director.step(45).height - 300) < 15)
})

test('it is there before a superweapon strikes, and stays until it is over', () => {
  const { director } = watching(), to = { x: 4500, y: 3000 }
  run(director, 0, 5)
  director.launch(to, 5)
  for (const at of run(director, 5, 28, () => fight(director, { x: 9000, y: 9000 }, 60)).slice(4)) assert.ok(far(at, to) < 1)
})

test('it names the three largest fights, each once, and who meets there', () => {
  const { director } = watching(), places = [{ x: 3000, y: 3000 }, { x: 8000, y: 3000 }, { x: 3000, y: 9000 }, { x: 12000, y: 12000 }], sizes = [12, 60, 30, 20]
  for (const [i, at] of places.entries()) for (let shot = 0; shot < sizes[i]!; shot++) director.see({ x: at.x + 20 * (shot % 12), y: at.y }, 1)
  director.crowd(places.flatMap((at, i) => Array.from({ length: sizes[i]! }, (_, one) => ({ x: at.x + 20 * (one % 12), y: at.y, owner: 10 * i + Number(one % 3 === 0), counts: 1 }))))
  const fights = director.fights(3)
  assert.deepEqual(fights.map(({ between, count }) => [between, count]), [[[10, 11], 60], [[20, 21], 30], [[30, 31], 20]])
  assert.ok(far(fights[0]!, places[1]!) < 300)
  assert.deepEqual(director.fights(1).length, 1)
})

test('a fight keeps its row as long as it goes on, and a new one takes the row of one that is over', () => {
  const one = (x: number, count: number): Fight => ({ x, y: 0, between: [1, 2], count }), before = [one(0, 50), one(5000, 40), one(9000, 30)]
  assert.deepEqual(steady(before, [one(9100, 90), one(100, 20), one(20000, 10)]).map(({ x }) => x), [100, 20000, 9100])
  assert.deepEqual(steady(before, [one(5000, 40)]).map(({ x }) => x), [5000])
})

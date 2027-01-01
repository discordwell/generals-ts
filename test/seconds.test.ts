import assert from 'node:assert/strict'
import { test } from 'node:test'
import { harm, Log, shots } from '../judge/seconds/reading.ts'
import type { Line } from '../judge/seconds/scene.ts'

const gun = (...times: number[]): Line[] => times.map(time => [time, 'shot', 1, 'Gun', 0, 0, 0, 0])
const round = (values: Record<string, readonly [number, string]>): Record<string, number> => Object.fromEntries(Object.entries(values).map(([name, [value]]) => [name.replace('Gun: ', ''), Number(value.toFixed(3))]))

test('a weapon that loads is measured over whole rounds', () => {
  const times = [0, 1, 2, 3].flatMap(n => [1.5, 1.7, 1.9].map(t => t + 3 * n)), log = new Log([...gun(...times), [0, 'whole', 2, 1000], ...times.map((time, i): Line => [time + 0.25, 'health', 2, 1000 - 10 * (i + 1)])], 14)
  assert.deepEqual(round(shots(log, 1)), { 'first shot': 0.5, 'between shots': 0.2, loading: 2.6, 'shots in 10 s': 10 })
  assert.deepEqual(round(harm(log, 2, 1)), { 'first harm after the shot': 0.25, 'harm each time': 10, 'harm in 10 s': 100 })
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

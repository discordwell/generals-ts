import assert from 'node:assert/strict'
import { test } from 'node:test'
import { grown, type Stage } from '../tools/laptop/grown.ts'

const stage = (name: string, megabytes: number, frames = 30, pictures = 60): Stage => ({ stage: name, rested: [{ megabytes: megabytes - 200 }, { megabytes: 100 }], held: { textures: 60e6, buffers: 40e6 }, frames, pictures })

test('the daily look at an old laptop names what has grown, and not what goes up and down by chance', () => {
  const before = [stage('menu', 900), stage('first', 1500), stage('second', 1600), stage('third', 1700), stage('gone', 1)]
  const all = grown(before, [stage('menu', 960), stage('first', 1750), stage('second', 1500, 24), stage('third', 1700, 30, 40), stage('new', 1)])
  assert.deepEqual(all.map(({ stage, isWorse }) => [stage, isWorse]), [['menu', false], ['first', true], ['second', true], ['third', true]])
  assert.equal(all[1]!.text, '1750 MB (+250), 30.0 frames (+0.0) and 60 pictures (+0) a second')
})

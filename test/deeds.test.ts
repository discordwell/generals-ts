import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eachDeed } from '../judge/deeds.ts'

test('every deed that judge/deeds.ts names is a function of the engine', () => {
  const names = new Set<string>()
  const count = eachDeed(name => { names.add(name); return null }) // throws for a name that the engine does not have
  assert.equal(names.size, count, 'none is named twice')
})

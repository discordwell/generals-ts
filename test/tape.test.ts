import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OP } from '../src/browser/d3d8tape.ts'

test('no two commands of a tape have the same number', () => {
  const names = new Map<number, string>()
  for (const [name, number] of Object.entries(OP)) {
    assert.equal(names.get(number), undefined, `${name} and ${names.get(number)} are both ${number}`)
    names.set(number, name)
  }
})

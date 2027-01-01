import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { copyEngine } from '../judge/retail/arithmetic.ts'

/** When this stops at a place that is no longer there, somebody has changed a line of the engine that judge/retail/places.ts names: put the new line there. */
test('the engine can be copied as Visual C++ made it, and a register keeps what is too small for a float', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'as-sold-'))
  try {
    copyEngine(join(folder, 'engine'))
    const { x87real } = await import(pathToFileURL(join(folder, 'engine/src/engine/x87.ts')).href) as { x87real(x: number): number }
    const a = 1 + 2 ** -23, small = a * 2 ** -130
    assert.notEqual(Math.fround(small), small)
    assert.equal(x87real(small), small)
    assert.equal(x87real(a * a * 2 ** -130), (1 + 2 ** -22) * 2 ** -130) // rounded to 24 bits all the same
    assert.equal(x87real(-small * 2 ** -149), -small * 2 ** -149)
    assert.equal(x87real(a * a), Math.fround(a * a))
    assert.ok(Object.is(x87real(-0), -0))
  } finally { rmSync(folder, { recursive: true, force: true }) }
})

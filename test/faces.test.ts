// On the best card that any player has our models took twice as long as the game's own: the card worked out eight shirts for each man who wears one, and a shadow of every face. Each new idea had cost a little, and nobody had counted.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { type Asked, askedBy, FOLDER, isUnit, tooMuch, tooMuchOf } from '../tools/models/faces.ts'
import { built } from '../tools/rust/built.ts'

const skip = built('drawpage') ? false : 'the page is without the crate that draws: rust/x wasm drawpage'

test('no soldier and no vehicle of ours asks the graphics card for more than its kind may, with all that a hundred of them wear', { skip }, async () => {
  const all: Asked[] = []
  for (const file of readdirSync(FOLDER).filter(isUnit)) all.push(await askedBy(join(FOLDER, file)))
  assert.ok(all.length > 100)
  assert.deepEqual([...all.map(tooMuch).filter(Boolean), ...tooMuchOf(all)], [], 'node tools/models/faces.ts NAME says more')
})

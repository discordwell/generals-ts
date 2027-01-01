// What the engine in Rust and the line to the others say to each other (Together in src/rust/line.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G } from '../src/engine/all.ts'
import { type Healer, Together } from '../src/rust/line.ts'

test('a round that still runs when the game is over stops nobody', () => {
  const network = { m_line: {}, onRound: null as (() => void) | null }
  G.TheNetwork = network as unknown as typeof G.TheNetwork
  new Together({} as Healer)
  G.TheNetwork = null
  assert.doesNotThrow(() => network.onRound!())
})

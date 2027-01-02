import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G } from '../src/engine/all.ts'
import { RustLogic } from '../src/rust/logic.ts'

/** A program with so many megabytes. */
const programOf = (megabytes: number) => {
  const program = { memory: { buffer: { byteLength: megabytes * 1e6 } }, exports: { _initialize: () => void (program.hasBegun = true) }, end: () => void (program.hasEnded = true), hasBegun: false, hasEnded: false }
  return program
}
/** What `renew` does for an engine that has this program, when `meanwhile` happens while the new one is made. */
async function renew(old: ReturnType<typeof programOf>, meanwhile = {}): Promise<{ old: typeof old; fresh: typeof old; has: typeof old }> {
  let made = 0
  const fresh = programOf(34), logic = { program: old, exports: old.exports, isPlaying: false, prepared: null, make: async () => (made++, Object.assign(logic, meanwhile), fresh) }
  const { renew } = RustLogic.prototype as unknown as { renew(this: object): Promise<void> }
  // It is asked in every round.
  await Promise.all([renew.call(logic), renew.call(logic)])
  assert.ok(made <= 1)
  assert.equal(logic.exports, logic.program.exports)
  return { old, fresh, has: logic.program }
}

test('behind a game on a large map the engine in Rust gives its memory back, but not when the next game has begun already', async () => {
  const large = await renew(programOf(638))
  assert.ok(large.has === large.fresh && large.fresh.hasBegun && large.old.hasEnded)
  const small = await renew(programOf(134))
  assert.ok(small.has === small.old && !small.old.hasEnded)
  for (const meanwhile of [{ isPlaying: true }, { prepared: { network: null } }, { isExpected: true }]) {
    const late = await renew(programOf(638), meanwhile)
    assert.ok(late.has === late.old && !late.old.hasEnded && late.fresh.hasEnded)
  }
})

test('a game alone that the engine in Rust cannot begin goes on in TypeScript, and one of more than that has players for ends with the error', () => {
  const before = { players: G.ThePlayerList, recorder: G.TheRecorder, network: G.TheNetwork }, error = new Error('a rule that nobody can read')
  Object.assign(G, { TheRecorder: null, TheNetwork: null })
  const begin = (players: number): { heard: unknown[]; hasGivenUp: boolean } => {
    G.ThePlayerList = { getPlayerCount: () => players } as never
    const heard: unknown[] = [], logic = { loaded: null, steps: 60, hasGivenUp: false, onUnable: (what: unknown) => void heard.push(what) }
    const { orGiveUp } = RustLogic.prototype as unknown as { orGiveUp(this: object, act: () => void): void }
    orGiveUp.call(logic, () => { throw error })
    return { heard, hasGivenUp: logic.hasGivenUp }
  }
  assert.deepEqual(begin(11), { heard: [error], hasGivenUp: true })
  assert.throws(() => begin(67), error)
  Object.assign(G, { ThePlayerList: before.players, TheRecorder: before.recorder, TheNetwork: before.network })
})

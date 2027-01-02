// What a page fetches beside a match that comes over the same line (src/net/errands.ts). On 2 January 2027 somebody with half a megabit stood still for a tenth of a match, since 6.3 MB of models came meanwhile.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Errand, Errands, Turn } from '../src/net/errands.ts'
import { Pace } from '../src/net/pace.ts'

const LETTERS = 30, LETTER = 1200
/** A match of some minutes over a line of so many kilobits a second, in front of which everything waits that does not go through at once, and files beside it. In invented time, by tenths of a letter's. */
function play({ kilobits, files, rule, minutes = 6 }: { kilobits: number; files: number[]; rule: Errands | null; minutes?: number }): { came: number; stood: number; longest: number } {
  const pace = new Pace(), rest = [...files], letters: { number: number; sent: number; waits: number }[] = []
  let is: Errand, file = 0, came = 0, stood = 0, longest = 0, number = 0, heardAt = 0
  const STEP = 1000 / LETTERS / 10, ON_ITS_WAY = 64_000 // Bytes of a file that the other side sends before it hears that some have come
  let queued = 0, pending = 0
  for (let now = 0, tick = 0; now < minutes * 60_000; now += STEP, tick++) {
    rule?.hear(now, pace.behind(now))
    is = rule?.is ?? 'free'
    if (tick % 10 === 0) letters.push({ number: ++number, sent: now, waits: queued += LETTER })
    if (is === 'stop' && file > 0) file = 0
    if (file === 0 && pending === 0 && (is === 'one' || is === 'free') && rest.length > 0) file = rest[0]!
    while (file > 0 && pending < ON_ITS_WAY) {
      const piece = Math.min(1500, file)
      file -= piece
      pending += piece
      queued += piece
      if (file === 0) {
        came++
        rest.shift()
      }
    }
    const through = Math.min(queued, kilobits * STEP / 8)
    queued -= through
    pending = Math.max(0, pending - through * (pending / Math.max(1, queued + through)))
    for (const letter of letters) letter.waits -= through
    while (letters[0] && letters[0].waits <= 0) {
      const { number, sent } = letters.shift()!
      pace.heard(now, now, number, sent, 0, 100, number)
      heardAt = now
    }
    const stands = now - heardAt
    if (stands > 250) stood += STEP
    longest = Math.max(longest, pace.behind(now))
  }
  return { came, stood, longest }
}
const MODELS = [500_000, ...Array.from({ length: 30 }, () => 190_000)]

test('on a thin line the letters of a match come in time, and the models when it is over', () => {
  const before = play({ kilobits: 512, files: MODELS, rule: null }), known = play({ kilobits: 512, files: MODELS, rule: new Errands(500) }), unknown = play({ kilobits: 512, files: MODELS, rule: new Errands(0) })
  assert.ok(before.longest > 800, `without a rule they are ${before.longest.toFixed(0)} ms late`)
  assert.deepEqual([known.came, known.longest < 60], [0, true], `${known.longest}`)
  // Who has the page from his last visit does not know how fast his line is, and finds out.
  assert.ok(unknown.longest < 1600 && unknown.came < 4, `${JSON.stringify(unknown)}`)
})

test('on a good line all models come during the match', () => {
  const good = play({ kilobits: 20_000, files: MODELS, rule: new Errands(18_000) })
  assert.deepEqual([good.came, good.longest < 200], [MODELS.length, true], JSON.stringify(good))
})

test('a match says what may be fetched, and behind it everything may be again', () => {
  const errands = new Errands(0), said: Errand[] = []
  const hear = (now: number, late: number | null): void => void (errands.hear(now, late) && said.push(errands.is))
  hear(0, 0)
  for (let now = 100; now < 2000; now += 100) hear(now, 400)
  hear(2000, 0)
  hear(40_000, 0)
  hear(50_000, null)
  assert.deepEqual(said, ['one', 'wait', 'stop', 'wait', 'one', 'free'])
  const thin = new Errands(500)
  assert.deepEqual([0, 100, null].map(late => (thin.hear(0, late), thin.is)), ['stop', 'stop', 'one'])
})

test('beside a match one file comes after the other, and what was broken off begins anew behind it', async () => {
  const turn = new Turn(), begun: string[] = [], ends = new Map<string, () => void>()
  const fetches = (name: string, isNow = false): Promise<string> => turn.take(stop => new Promise((comes, fails) => {
    begun.push(name)
    ends.set(name, () => comes(name))
    stop.addEventListener('abort', () => fails(new Error('broken off')))
  }), isNow)
  const settled = (): Promise<void> => new Promise(done => setImmediate(done))
  turn.is = 'one'
  const all = [fetches('movements'), fetches('house'), fetches('barracks')]
  await settled()
  assert.deepEqual(begun, ['movements'])
  ends.get('movements')!()
  await settled()
  assert.deepEqual(begun.splice(0), ['movements', 'house'])
  turn.is = 'stop'
  await settled()
  await assert.rejects(fetches('a picture that the page can make itself', true))
  assert.deepEqual(begun, [])
  turn.is = 'free'
  await settled()
  assert.deepEqual(begun, ['barracks', 'house'])
  for (const end of ends.values()) end()
  assert.deepEqual(await Promise.all(all), ['movements', 'house', 'barracks'])
})

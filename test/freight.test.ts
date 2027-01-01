// How a state goes over a line: as fast as the line carries it, and not as slow as the page that gets it is busy.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Freight } from '../src/net/freight.ts'
import { Store } from '../src/net/streams.ts'

/** Seconds until all of it is there. The line carries `rate` bytes in a millisecond, the way there and back takes `trip`, and the page looks at what has come only each `busy` milliseconds. */
function seconds(size: number, { rate = 12_500, trip = 2, busy = 0, says = true }: { rate?: number; trip?: number; busy?: number; says?: boolean }): number {
  const store = new Store()
  store.append(new Uint8Array(size))
  const freight = new Freight(store, size), onWay: { end: number; stamp: number; comes: number }[] = []
  freight.isAwaited = true
  let free = 0, has = 0
  for (let now = 0; now < 200_000; ++now) {
    for (let piece = freight.next(now, 60_000); piece; piece = freight.next(now, 60_000)) {
      free = Math.max(free, now) + piece.bytes.length / rate
      onWay.push({ end: piece.at + piece.bytes.length, stamp: now, comes: free + trip })
    }
    if (busy > 0 && now % busy !== 0) continue
    for (let next = onWay[0]; next && next.comes <= now; next = onWay[0]) {
      onWay.shift()
      has = Math.max(has, next.end)
      freight.confirm(has, now - next.stamp, now, says ? busy : 0)
    }
    if (freight.isOver) return now / 1000
  }
  return Infinity
}

test('a page that is busy gets a state as fast as its line carries it', () => {
  const idle = seconds(1_500_000, {}), busy = seconds(1_500_000, { busy: 400 })
  assert.ok(idle < 1, `${idle} s`)
  assert.ok(busy < 15, `${busy} s, and ${seconds(1_500_000, { busy: 400, says: false })} s when it does not say so`)
})

test('a line that is full is still found out, also by a page that is busy', () => {
  // 2 Mbit: 1.5 MB need six seconds at least.
  const narrow = seconds(1_500_000, { rate: 250, trip: 60 }), busy = seconds(1_500_000, { rate: 250, trip: 60, busy: 50 })
  assert.ok(narrow > 6 && narrow < 12, `${narrow} s`)
  assert.ok(busy > 6 && busy < 20, `${busy} s`)
})

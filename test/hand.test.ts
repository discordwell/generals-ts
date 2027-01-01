import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Hand } from '../src/browser/page/hand.ts'

/** A worker that keeps what it is asked, and answers when the test says so. */
class Silent extends EventTarget {
  asked: unknown[] = []
  isEnded = false
  postMessage(message: unknown): void { this.asked.push(message) }
  terminate(): void { this.isEnded = true }
  answer(kind: string, data: unknown): void { this.dispatchEvent(new MessageEvent('message', { data: [kind, data] })) }
}

test('a worker with half a gigabyte of memory goes when it has nothing more to do, and another one comes when somebody asks again', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] })
  const workers: Silent[] = [], heard: unknown[] = []
  const hand = new Hand(() => workers[workers.push(new Silent()) - 1] as unknown as Worker, { done: (id: number) => void heard.push(id) })
  assert.equal(workers.length, 0, 'none is there before somebody asks')
  hand.ask('ask', 1)
  hand.ask('ask', 2)
  workers[0]!.answer('done', 1)
  context.mock.timers.tick(600_000)
  assert.equal(workers[0]!.isEnded, false, 'one that is still at work stays, however long it takes')
  workers[0]!.answer('done', 2)
  context.mock.timers.tick(3_000)
  hand.ask('ask', 3)
  context.mock.timers.tick(600_000)
  assert.deepEqual([workers.length, workers[0]!.isEnded], [1, false], 'who is asked once more in time goes on')
  workers[0]!.answer('done', 3)
  context.mock.timers.tick(10_000)
  assert.equal(workers[0]!.isEnded, true)
  hand.ask('ask', 4)
  workers[1]!.answer('done', 4)
  assert.deepEqual([workers.length, workers[1]!.asked, heard], [2, [['ask', 4]], [1, 2, 3, 4]])
})

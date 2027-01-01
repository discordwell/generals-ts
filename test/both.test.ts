// `both` of tools/play.ts on a card that is none: both halves show one moment, and ours is a picture for which nothing was still to come.

import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { drawBeside } from '../tools/play.ts'

interface Drawn { enhance: number; moment: number; asked: number }
/** What each picture of a game asks for that goes on meanwhile, and how long that takes, in milliseconds. Out: what lies on the sheet, from left to right. */
async function both(asks: number[], takes: number, seconds: number, numbers = [0, 0x324]): Promise<{ sheet: Drawn[]; waiting: number; pictures: number }> {
  const sheet: Drawn[] = []
  let drawn: Drawn | null = null, pictures = 0
  class Canvas {
    getContext = (): object => ({ drawImage: (picture: Drawn, x: number) => void (sheet[x / 4] = picture) })
    transferToImageBitmap(): Drawn { return drawn! }
    convertToBlob = async (): Promise<Blob> => new Blob([])
  }
  class Player {
    enhance = 0
    tape = { moment: 0 }
    d3d = { screen: { canvas: { width: 4, height: 2 } } }
    larger = { waiting: 0, hasWork: false, work: () => {} }
    crate = { waiting: 0 }
    device = { lendCard: (work: () => void) => work() }
    draw(): void {
      const asked = this.enhance ? asks.shift() ?? 0 : 0
      pictures++
      this.larger.waiting += asked
      if (asked) setTimeout(() => void (this.larger.waiting -= asked), takes)
      drawn = { enhance: this.enhance, moment: this.tape.moment, asked }
      new Canvas().transferToImageBitmap()
    }
    skip(): void {}
  }
  const player = new Player(), goesOn = setInterval(() => void (player.tape = { moment: player.tape.moment + 1 }), 10)
  Object.assign(globalThis, { self: { player, choose: () => {} }, OffscreenCanvas: Canvas })
  try {
    return { sheet, waiting: (await drawBeside({ numbers, seconds })).waiting, pictures }
  } finally {
    clearInterval(goesOn)
  }
}
const had = { self: (globalThis as { self?: unknown }).self, OffscreenCanvas: (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas }
after(() => void Object.assign(globalThis, had))

test('the second picture asks for something too: it is drawn once more, and the original right behind it', async () => {
  const { sheet, waiting, pictures } = await both([5, 2], 120, 10)
  assert.deepEqual(sheet.map(({ enhance }) => enhance), [0, 0x324])
  assert.equal(sheet[0]!.moment, sheet[1]!.moment)
  assert.equal(sheet[1]!.asked, 0)
  assert.equal(waiting, 0)
  assert.equal(pictures, 4)
})
test('what never comes is waited for so long, and both halves are of one moment then too', async () => {
  const { sheet, waiting } = await both([5, 2], 3000, 1)
  assert.equal(sheet[0]!.moment, sheet[1]!.moment)
  assert.ok(waiting > 0)
})
test('the original alone is one picture', async () => {
  const { sheet, pictures } = await both([], 0, 1, [0])
  assert.equal(sheet.length, 1)
  assert.equal(pictures, 1)
})

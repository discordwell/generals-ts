// Plays the game of a fault again when the engine in Rust had its frames: tools/fault.ts.

import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fromBase64 } from '../src/browser/page/faultfile.ts'
import type { Played } from '../src/rust/history.ts'
import { Bytes } from '../src/rust/words.ts'

/** The file that `rust/x run line` plays: `History` in rust/line/src/game.rs. */
export function gameOf({ handed, orders, sums, steps }: Played): Uint8Array {
  const to = new Bytes(), block = (text: string): void => {
    const bytes = fromBase64(text)
    to.int(bytes.length)
    to.bytes(bytes)
  }
  to.boolean(false) // Not from settings alone.
  block(handed)
  to.list(orders, ([step, bytes]) => {
    to.int(step)
    block(bytes)
  })
  to.list(sums, ([step, sum]) => to.int(step, sum))
  to.int(steps)
  return to.done()
}

/** Whether it came to the same. */
export function playInRust(game: Played, folder: string, out: string): boolean {
  const file = resolve(out, 'fault.game')
  writeFileSync(file, gameOf(game))
  if (game.tookAt > 0) console.log(`At step ${game.tookAt} this machine went on with the state of another one, without what was before. The file of somebody who was there from the beginning has all of it.`)
  console.log(`${game.steps} steps, ${game.orders.length} of them with orders: ${file}\nrust/x run line again FILE, and turns, look, time: see the head of rust/line/src/main.rs`)
  const { status } = spawnSync(fileURLToPath(new URL('../rust/x', import.meta.url)), ['run', 'line', 'again', file], { stdio: 'inherit', env: { ...process.env, FAST: '1', ZEROHOUR: resolve(folder), GENERALS: join(resolve(folder), 'ZH_Generals') } })
  return status === 0
}

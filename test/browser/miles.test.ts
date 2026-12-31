// The page's half of the sound in a real browser. Sounds of one level show every step that would be heard as a click.

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const playwright = await import('playwright')

for (const name of ['chromium', 'webkit'] as const) {
  // Firefox cannot stop an OfflineAudioContext on its way.
  test(`nothing clicks in ${name}`, { skip: !existsSync(playwright[name].executablePath()), timeout: 60_000 }, async context => {
    const page = fileURLToPath(new URL('../../src/browser/miles-page.ts', import.meta.url))
    const { outputFiles } = await build({ stdin: { contents: `import { MilesPage } from ${JSON.stringify(page)}\nwindow.MilesPage = MilesPage`, resolveDir: '/' }, bundle: true, format: 'iife', target: 'es2022', write: false })
    const browser = await startOrSkip(context, () => playwright[name].launch())
    if (!browser) return
    try {
      const tab = await browser.newPage()
      await tab.setContent('<!doctype html><title>Sound</title>')
      await tab.addScriptTag({ content: outputFiles[0]!.text })
      const heard = await tab.evaluate(async () => {
        const RATE = 44100
        const context = new OfflineAudioContext(2, 2 * RATE, RATE)
        Object.defineProperty(context, 'state', { value: 'running' }) // Also while it waits for the orders of a moment
        const miles = new (window as unknown as { MilesPage: new (context: OfflineAudioContext) => { handle(orders: { orders: object[]; changes: number[] }): void } }).MilesPage(context)
        const at = (time: number, ...orders: object[]): void => {
          void context.suspend(time).then(() => {
            miles.handle({ orders, changes: [] })
            void context.resume()
          })
        }
        const level = (seconds: number): object => ({ do: 'sound', sound: seconds * 10, channels: 1, rate: 22050, samples: new Int16Array(22050 * seconds).fill(16384) })
        const play = (handle: number, seconds: number, more: object = {}): object => ({ do: 'play', handle, sound: seconds * 10, rate: 22050, from: 0, after: false, muffle: 0, left: 1, right: 1, ...more })
        at(0.1, level(2), level(0.2), play(1, 2))
        at(0.4, { do: 'stop', handle: 1 })
        at(0.7, play(2, 2, { from: 1000 }))
        at(1, { do: 'stop', handle: 2 })
        at(1.2, play(3, 0.2))
        at(1.3, play(3, 0.2, { after: true }))
        const samples = (await context.startRendering()).getChannelData(0)
        const between = (from: number, to: number): Float32Array => samples.subarray(from * RATE, to * RATE)
        const step = (from: number, to: number): number => between(from, to).reduce((most, value, i, all) => Math.max(most, i === 0 ? 0 : Math.abs(value - all[i - 1]!)), 0)
        const loudest = (from: number, to: number): number => between(from, to).reduce((most, value) => Math.max(most, Math.abs(value)), 0)
        return {
          cut: step(0.35, 0.6), silence: loudest(0.5, 0.65), middle: step(0.65, 0.95), whole: loudest(0.85, 0.95), cutAgain: step(0.95, 1.15), seam: step(1.25, 1.55), loop: Math.min(...between(1.25, 1.55)),
        }
      })
      for (const part of ['cut', 'middle', 'cutAgain', 'seam'] as const) assert.ok(heard[part] < 0.01, `a step of ${heard[part]} (${part})`)
      assert.ok(heard.silence < 0.005 && heard.whole > 0.49 && heard.loop > 0.49, JSON.stringify(heard))
    } finally {
      await browser.close()
    }
  })
}

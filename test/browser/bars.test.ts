import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { startOrSkip } from './start.ts'

type Bars = typeof import('../../src/browser/page/bars/bars.ts')

test('the frame of the control bar is known by its look, in whatever file it lies, and that of a mod stays', async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch())
  if (!browser) return
  try {
    const { outputFiles } = await build({ stdin: { contents: `import * as bars from './bars.ts'; window.bars = bars`, resolveDir: resolve(import.meta.dirname, '../../src/browser/page/bars') }, bundle: true, write: false, format: 'iife' })
    const page = await browser.newPage()
    await page.addScriptTag({ content: outputFiles[0]!.text })
    const { found, others, size, isEmptyAbove, cover } = await page.evaluate(() => {
      const { sideOf, withBar } = (window as unknown as { bars: Bars }).bars, sides = ['usa', 'china', 'gla'] as const
      /** As coarse as a file of the game is, with noise upon it. */
      const sheetOf = (side: (typeof sides)[number], change: (at: number, value: number) => number) => ({ width: 1024, height: 256, points: withBar(side, 1).map((value, at) => change(at, value)) })
      const noisy = (at: number, value: number): number => (at % 4 === 3 ? value : Math.max(0, Math.min(255, value + ((at * 7919) % 31) - 15)))
      const large = withBar('usa', 4), coverOf = (x: number, y: number): number => large[4 * (y * 4096 + x) + 3]!
      return {
        found: sides.map(side => sideOf(sheetOf(side, noisy))),
        others: [
          sideOf(sheetOf('usa', (at, value) => (at % 4 === 1 ? Math.min(255, value + 70) : value))), // green
          sideOf(sheetOf('china', (at, value) => (at % 4 === 3 && (at >> 2) % 1024 > 400 ? 0 : value))), // half of it
          sideOf({ width: 512, height: 512, points: new Uint8Array(4 * 512 * 512) }),
          sideOf({ width: 1024, height: 256, points: new Uint8Array(4 * 1024 * 256).fill(255) }),
        ],
        size: large.length, isEmptyAbove: large.subarray(0, 4 * 4096 * 200).every(value => value === 0),
        // The glass of the radar, what lies above the middle, and behind the last point of the frame
        cover: [coverOf(4 * 80, 4 * 155), coverOf(4 * 250, 4 * 80), coverOf(4 * 900, 4 * 200)],
      }
    })
    assert.deepEqual(found, ['usa', 'china', 'gla'])
    assert.deepEqual(others, [null, null, null, null])
    assert.equal(size, 4 * 4096 * 1024)
    assert.ok(isEmptyAbove)
    assert.deepEqual(cover, [255, 0, 0])
  } finally {
    await browser.close()
  }
})

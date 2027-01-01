// Full screen where the browser takes Escape for itself, as Safari and Firefox do: src/browser/page/full.ts.

import { deepEqual } from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const { webkit } = await import('playwright')
const file = (path: string): string => JSON.stringify(fileURLToPath(new URL(`../../src/${path}`, import.meta.url)))

/** A menu that opens and shuts with Escape, which the page hears of by the end of full screen, and shuts with a click on it. */
const game = `
  import { keepFull } from ${file('browser/page/full.ts')}
  const canvas = document.querySelector('canvas')
  let isOpen = false
  window.full = keepFull(() => document.body.requestFullscreen(), canvas, new AbortController().signal)
  const turn = () => setTimeout(() => full.menu(isOpen = !isOpen), 50)
  addEventListener('keydown', ({ key }) => key === 'Escape' && turn())
  document.addEventListener('fullscreenchange', () => document.fullscreenElement || turn())
  canvas.addEventListener('mouseup', () => isOpen && turn())
  window.now = () => [isOpen ? 'menu' : 'game', document.fullscreenElement ? 'full' : 'window', full.isFull]`

test('whoever plays in full screen is in it again behind the menu, though Escape has ended it', async context => {
  const browser = await startOrSkip(context, 'webkit', () => webkit.launch())
  if (!browser) return
  try {
    const { outputFiles } = await build({ stdin: { contents: game, resolveDir: fileURLToPath(new URL('.', import.meta.url)), loader: 'ts' }, bundle: true, format: 'iife', target: 'es2022', write: false })
    const page = await browser.newPage()
    await page.setContent('<!doctype html><canvas width="400" height="300"></canvas><button onclick="full.turn()">Full screen</button>')
    await page.addScriptTag({ content: outputFiles[0]!.text })
    const now = async (): Promise<unknown> => {
      await page.waitForTimeout(400)
      return page.evaluate('now()')
    }
    const canvas = page.locator('canvas'), button = page.locator('button')
    await button.click()
    deepEqual(await now(), ['game', 'full', true])
    await page.keyboard.press('Escape')
    deepEqual(await now(), ['menu', 'window', true])
    await canvas.click()
    deepEqual(await now(), ['game', 'full', true])
    // Out of the menu with the same key: a browser gives full screen for a click alone.
    await page.keyboard.press('Escape')
    deepEqual(await now(), ['menu', 'window', true])
    await page.keyboard.press('Escape')
    await now()
    await canvas.click()
    deepEqual(await now(), ['game', 'full', true])
    // And whoever has had enough of it.
    await page.keyboard.press('Escape')
    await now()
    await button.click()
    await canvas.click()
    deepEqual(await now(), ['game', 'window', false])
  } finally {
    await browser.close()
  }
})

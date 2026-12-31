// What the page tells the engine of mouse and keyboard where no comparison with the original can see it: the browser's side, src/browser/input-page.ts and input.ts together.

import { deepEqual } from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const { chromium } = await import('playwright')
const file = (path: string): string => JSON.stringify(fileURLToPath(new URL(`../../src/${path}`, import.meta.url)))

/** Both sides in one page. keys() and wheel() give what the engine would fetch now. */
const both = `
  import { DIDEVICEOBJECTDATA, DInput, GetMessage, HIWORD, KeyDefType, WM_MOUSEWHEEL, WinMainFile } from ${file('engine/all.ts')}
  import { attachInput } from ${file('browser/input-page.ts')}
  import { startInput } from ${file('browser/input.ts')}
  const handlers = new Map()
  const link = { send: (kind, data) => handlers.get(kind)?.(data), on: (kind, handler) => void handlers.set(kind, handler) }
  WinMainFile.isWinMainActive = true
  startInput(link)
  attachInput(link, document.querySelector('canvas'))
  const device = DInput.DirectInput8Create().CreateDevice()
  const nameOf = new Map(Object.entries(KeyDefType).map(([name, key]) => [key, name]))
  window.keys = () => {
    const list = []
    for (const data = new DIDEVICEOBJECTDATA(), count = { value: 1 }; device.GetDeviceData(data, count), count.value; ) list.push(nameOf.get(data.dwOfs) + (data.dwData & 0x80 ? ' down' : ' up'))
    return list
  }
  window.wheel = () => {
    let sum = 0
    for (let message = GetMessage(); message; message = GetMessage()) if (message.message === WM_MOUSEWHEEL) sum += (HIWORD(message.wParam) << 16) >> 16
    return Math.sign(sum)
  }`

test('mouse and keyboard of the page', async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch())
  if (!browser) return
  try {
    const { outputFiles } = await build({ stdin: { contents: both, resolveDir: fileURLToPath(new URL('.', import.meta.url)) }, bundle: true, format: 'iife', target: 'es2022', write: false })
    const page = await browser.newPage()
    await page.setContent('<!doctype html><canvas width="800" height="600" tabindex="0"></canvas>')
    await page.addScriptTag({ content: outputFiles[0]!.text })
    const keys = (): Promise<string[]> => page.evaluate('keys()')
    const wheel = (): Promise<number> => page.evaluate('wheel()')
    /** Turns the wheel, and waits until the page has heard it. */
    const turn = async (): Promise<void> => {
      const heard = await page.evaluateHandle(() => ({ it: new Promise<void>(resolve => addEventListener('wheel', () => void setTimeout(resolve), { once: true, capture: true })) }))
      await page.mouse.wheel(-120, 0)
      await heard.evaluate(({ it }) => it)
    }

    await context.test('a key that the engine has not fetched when the window loses the keys does not stay down', async () => {
      await page.keyboard.down('Alt')
      await page.evaluate(() => dispatchEvent(new Event('blur')))
      await page.keyboard.up('Alt')
      deepEqual(await keys(), [])
      await page.keyboard.press('Alt')
      deepEqual(await keys(), ['KEY_LALT down', 'KEY_LALT up'])
    })

    await context.test('the wheel zooms with shift held too, where the browser calls it a sideways one', async () => {
      await page.mouse.move(100, 100)
      await turn()
      deepEqual(await wheel(), 0)
      await page.keyboard.down('Shift')
      await turn()
      deepEqual(await wheel(), 1)
    })
  } finally {
    await browser.close()
  }
})

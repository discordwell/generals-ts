// What the page tells the engine of mouse and keyboard where no comparison with the original can see it: the browser's side, src/browser/input-page.ts and input.ts together.

import { deepEqual } from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const { chromium } = await import('playwright')
const file = (path: string): string => JSON.stringify(fileURLToPath(new URL(`../../src/${path}`, import.meta.url)))

/** Both sides in one page. keys(), wheel(), buttons() and place() give what the engine would fetch now, and size is that of its picture. */
const both = `
  import { DIDEVICEOBJECTDATA, DInput, DirectInputKeyboard, G, GetMessage, HIWORD, KeyDefType, WM_CHAR, WM_MBUTTONDOWN, WM_MBUTTONUP, WM_MOUSEWHEEL, WinMainFile, WinUser } from ${file('engine/all.ts')}
  import { attachInput } from ${file('browser/input-page.ts')}
  import { startInput } from ${file('browser/input.ts')}
  const handlers = new Map()
  const link = { send: (kind, data) => handlers.get(kind)?.(data), on: (kind, handler) => void handlers.set(kind, handler) }
  WinMainFile.isWinMainActive = true
  window.size = [800, 600]
  G.TheDisplay = { getWidth: () => size[0], getHeight: () => size[1] }
  // What has been typed by the time the engine hears of a key, as it does at once in a game over a network
  window.typed = null
  startInput(link, () => {
    if (!typed) return
    for (let message = GetMessage(); message; message = GetMessage()) if (message.message === WM_CHAR) typed.push(message.wParam)
    typed.push('key')
  })
  window.input = attachInput(link, document.querySelector('canvas'))
  window.buttons = () => {
    const names = new Map([[WM_MBUTTONDOWN, 'middle down'], [WM_MBUTTONUP, 'middle up']])
    const list = []
    for (let message = GetMessage(); message; message = GetMessage()) if (names.has(message.message)) list.push(names.get(message.message))
    return list
  }
  window.place = () => {
    const point = {}
    WinUser.user32.GetCursorPos(point)
    return [point.x, point.y]
  }
  window.americanKeyboard = () => {
    G.TheKeyboard = new DirectInputKeyboard()
    G.TheKeyboard.initKeyNames()
    keys()
  }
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
    const attach = async (page: import('playwright').Page): Promise<void> => {
      await page.setContent('<!doctype html><style>body { margin: 0 } canvas { display: block; object-fit: contain }</style><canvas width="800" height="600" tabindex="0"></canvas>')
      await page.addScriptTag({ content: outputFiles[0]!.text })
    }
    const page = await browser.newPage()
    await attach(page)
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

    await context.test('two fingers that part on a Mac zoom in Safari as in other browsers, and the page stays as it is', async () => {
      const pinch = (...scales: number[]): Promise<boolean[]> => page.evaluate(scales => scales.map((scale, i) => !dispatchEvent(Object.assign(new Event(i === 0 ? 'gesturestart' : 'gesturechange', { cancelable: true }), { scale }))), scales)
      await page.evaluate('wheel()')
      deepEqual(await pinch(1, 1.1, 1.3), [true, true, true])
      deepEqual(await wheel(), 1)
      await pinch(1, 0.7)
      deepEqual(await wheel(), -1)
      await pinch(1, 1.1, 0.95)
      deepEqual(await wheel(), 0)
    })

    await context.test('two fingers on a computer that shows few pictures a second do not zoom by a whole notch with each of them', async () => {
      await page.evaluate(async () => {
        for (let i = 0; i < 3; i++) {
          await new Promise(resolve => setTimeout(resolve, 60))
          dispatchEvent(new WheelEvent('wheel', { deltaY: -10 }))
        }
      })
      deepEqual(await wheel(), 0)
    })

    await context.test('what goes down in the game goes up over a dialog of the page too', async () => {
      await page.mouse.move(100, 100)
      await page.mouse.down({ button: 'middle' })
      await page.keyboard.down('ArrowDown')
      await page.evaluate(() => {
        const dialog = document.body.appendChild(document.createElement('dialog'))
        for (const kind of ['keyup', 'mouseup']) dialog.addEventListener(kind, event => event.stopPropagation())
        dialog.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%'
        dialog.showModal()
      })
      await keys()
      await page.evaluate('buttons()')
      await page.keyboard.up('ArrowDown')
      await page.mouse.up({ button: 'middle' })
      deepEqual(await keys(), ['KEY_DOWN up'])
      deepEqual(await page.evaluate('buttons()'), ['middle up'])
      await page.evaluate(() => document.querySelector('dialog')!.remove())
    })

    await context.test('the engine has the mouse where the page has it, also while one of them has the picture of another size already', async () => {
      const place = (): Promise<number[]> => page.evaluate('place()')
      await page.mouse.move(100, 450)
      deepEqual(await place(), [100, 450])
      // The page is lower, and shows the old picture between two bars.
      await page.evaluate(`document.querySelector('canvas').style.cssText = 'width: 800px; height: 480px'; input.refit()`)
      deepEqual(await place(), [25, 562])
      await page.evaluate('size = [800, 480]')
      await page.mouse.move(200, 400)
      deepEqual(await place(), [150, 400])
      await page.evaluate(`document.querySelector('canvas').height = 480; input.refit()`)
      deepEqual(await place(), [200, 400])
    })

    await context.test('a mouse that is no longer inside the picture scrolls nothing until it moves', async () => {
      await page.mouse.move(300, 700)
      await page.evaluate(`size = [800, 640]; const canvas = document.querySelector('canvas'); canvas.height = 640; canvas.style.height = '640px'; input.refit()`)
      await page.evaluate(`dispatchEvent(new MouseEvent('mousemove', { clientX: 300, clientY: 700 }))`) // Chromium says it again by itself.
      deepEqual(await page.evaluate('place()[1] > 600 && place()[1] < 640 - 3'), true)
      await page.mouse.move(300, 701)
      deepEqual(await page.evaluate('place()'), [300, 639])
    })

    await context.test('the character of a key comes before the key: Enter opens the line for words, and is not written into it', async () => {
      await page.evaluate('void (typed = [])')
      await page.keyboard.press('Enter')
      await page.keyboard.press('a')
      deepEqual(await page.evaluate('typed'), [13, 'key', 'key', 97, 'key', 'key'])
      await page.evaluate('void (typed = null)')
      await keys()
    })
    await context.test('a letter is the one that stands on the key, on every keyboard', async () => {
      await page.evaluate('americanKeyboard(); document.querySelector("canvas").focus()')
      const type = (key: string, code: string): Promise<void> => page.evaluate(init => ['keydown', 'keyup'].forEach(kind => document.activeElement!.dispatchEvent(new KeyboardEvent(kind, { ...init, bubbles: true }))), { key, code })
      await type('z', 'KeyY') // German
      await type('y', 'KeyY')
      await type('\u044f', 'KeyZ') // Russian
      deepEqual(await keys(), ['KEY_Z down', 'KEY_Z up', 'KEY_Y down', 'KEY_Y up', 'KEY_Z down', 'KEY_Z up'])
    })
    await context.test('Ctrl and a digit make a group where a plus or a minus stands on that key, and elsewhere Ctrl and these signs are themselves alone', async () => {
      await page.keyboard.down('Control')
      await keys()
      const type = (key: string, code: string, shiftKey = false): Promise<void> => page.evaluate(init => ['keydown', 'keyup'].forEach(kind => document.activeElement!.dispatchEvent(new KeyboardEvent(kind, { ...init, ctrlKey: true, bubbles: true }))), { key, code, shiftKey })
      await type('-', 'Digit6') // French
      await type('+', 'Digit1') // Czech
      deepEqual(await keys(), ['KEY_6 down', 'KEY_6 up', 'KEY_1 down', 'KEY_1 up'])
      await type('-', 'Equal') // Turkish
      await type('+', 'Minus') // Swedish
      await type('+', 'Digit1', true) // Swiss
      deepEqual(await keys(), ['KEY_MINUS down', 'KEY_MINUS up', 'KEY_EQUAL down', 'KEY_EQUAL up', 'KEY_EQUAL down', 'KEY_EQUAL up'])
      await page.keyboard.up('Control')
      await keys()
    })
    await context.test('who speaks French is not taken for somebody with a French keyboard when his letters say otherwise', async () => {
      const quebec = await browser.newPage({ locale: 'fr-CA' })
      await quebec.addInitScript(`Object.defineProperty(navigator, 'keyboard', { value: undefined })`) // Firefox and Safari
      await quebec.goto('about:blank')
      await attach(quebec)
      await quebec.evaluate('americanKeyboard(); document.querySelector("canvas").focus()')
      await quebec.keyboard.press('q')
      deepEqual(await quebec.evaluate('keys()'), ['KEY_Q down', 'KEY_Q up'])
      const french = { key: 'a', code: 'KeyQ', bubbles: true }
      await quebec.evaluate(init => ['keydown', 'keyup'].forEach(kind => document.activeElement!.dispatchEvent(new KeyboardEvent(kind, init))), french)
      deepEqual(await quebec.evaluate('keys()'), ['KEY_Q down', 'KEY_Q up']) // As in the original, which goes by the place.
    })
  } finally {
    await browser.close()
  }
})

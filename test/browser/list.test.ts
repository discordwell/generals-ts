// The list beside a match of many armies (src/rust/match/list.ts) in a real page: it has keys, and so has the chat.

import { deepEqual } from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import { UNTOLD } from '../../src/warmap/person.ts'
import type { ToList } from '../../src/rust/match/match.ts'
import { startOrSkip } from './start.ts'

const { chromium } = await import('playwright')
const list = fileURLToPath(new URL('../../src/rust/match/list.ts', import.meta.url))

test('who writes to the others in a match of many armies does not move the camera with his letters', async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch())
  if (!browser) return
  context.after(() => browser.close())
  const { outputFiles } = await build({ stdin: { contents: `export * from ${JSON.stringify(list)}`, resolveDir: '.' }, bundle: true, write: false, format: 'iife', globalName: 'List', target: 'esnext' })
  const page = await browser.newPage()
  await page.addScriptTag({ content: outputFiles[0]!.text })
  const said = await page.evaluate(untold => {
    const { watchMatch } = (window as unknown as { List: typeof import('../../src/rust/match/list.ts') }).List, sent: unknown[] = []
    let hear = (_: ToList): void => {}
    watchMatch({ send: (_, data) => void sent.push(data), on: (_, handler) => void (hear = handler as typeof hear) }, document.body, new AbortController().signal)
    const standings = [1, 2].map(number => ({ number, colour: 0, army: '', units: 1, buildings: 1, beaten: 0, isAlive: true, isSeen: false, isMine: false, isAttacking: false, ...untold }))
    return [true, false].map(isTyping => {
      hear({ standings, isWatching: true, isFollowing: false, isCovered: false, isTyping, fights: [], line: null, frame: 30 })
      const before = document.querySelector('.armies')!.className
      for (const code of ['KeyF', 'KeyL']) dispatchEvent(new KeyboardEvent('keydown', { code }))
      return [sent.splice(0).length, document.querySelector('.armies')!.className === before]
    })
  }, UNTOLD)
  deepEqual(said, [[0, true], [1, false]])
})

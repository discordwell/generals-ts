// The balance sets that somebody has written (src/browser/page/sets.ts) in a real page: what the browser keeps of them.

import { deepEqual } from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import { startOrSkip } from './start.ts'

const { chromium } = await import('playwright')
const sets = fileURLToPath(new URL('../../src/browser/page/sets.ts', import.meta.url))

test('a set that is chosen from the list stays as it was written, whatever was written last', async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch())
  if (!browser) return
  context.after(() => browser.close())
  const { outputFiles } = await build({ stdin: { contents: `export * from ${JSON.stringify(sets)}`, resolveDir: '.' }, bundle: true, write: false, format: 'iife', globalName: 'Sets', target: 'esnext' })
  const page = await browser.newPage()
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }))
  await page.goto('http://sets.test/')
  await page.addScriptTag({ content: outputFiles[0]!.text })
  const kept = await page.evaluate(() => {
    const { writeSet, ownSets } = (window as unknown as { Sets: typeof import('../../src/browser/page/sets.ts') }).Sets, handlers = new Map<string, (data: never) => void>()
    // The worker looks at a text and says what it is: its name is the text here.
    const link: Parameters<typeof writeSet>[0] = {
      on: (kind, handler) => void handlers.set(kind, handler),
      send(kind, data) {
        if (kind !== 'set') return
        const { text, isTaken } = data as { text: string; isTaken: boolean }
        handlers.get('set')?.({ set: { name: text, version: '1', sign: '', what: [], text }, pro: '', mistakes: [], notes: [], isTaken } as never)
      },
    }
    for (const text of ['one', 'two']) {
      const dialog = writeSet(link, text, false, () => {})
      dialog.querySelector<HTMLButtonElement>('.main')!.click()
    }
    link.send('set', { text: ownSets().find(({ name }) => name === 'one')!.text, isTaken: true, isTest: false }) // As the list of the rules does it
    return ownSets().map(({ name, text }) => [name, text])
  })
  deepEqual(kept.sort(), [['one', 'one'], ['two', 'two']])
})

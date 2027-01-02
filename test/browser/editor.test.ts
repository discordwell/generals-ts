// The page of the editor (src/browser/page/edit/edit.ts) without an engine: whoever asks it for the lists gets empty ones.

import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const { chromium } = await import('playwright')
const file = (path: string): string => JSON.stringify(fileURLToPath(new URL(`../../src/${path}`, import.meta.url)))

const page = `
  import { Editor } from ${file('browser/page/edit/edit.ts')}
  let hears
  const answers = { lists: { is: 'lists', maps: [], kinds: [], sides: [], names: { lists: {}, armies: [], soldiers: {} }, grounds: [], roads: [] }, open: { is: 'open' } }
  const link = { on: (_, listener) => void (hears = listener), send: (_, { do: wish }) => answers[wish] && setTimeout(() => hears(answers[wish]), 10) }
  new Editor(link, document.querySelector('canvas'), false, { zeroHour: null, generals: null })`

test('what the editor says stands below the map, also behind the list of maps', async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch())
  if (!browser) return
  try {
    const { outputFiles } = await build({ stdin: { contents: page, resolveDir: fileURLToPath(new URL('.', import.meta.url)), loader: 'ts' }, bundle: true, format: 'esm', target: 'es2022', write: false, define: { ALIKE: '""' } })
    const tab = await browser.newPage(), press = (name: string) => tab.getByRole('button', { name, exact: true }).click()
    await tab.route('http://localhost/**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas width="400" height="300"></canvas>' })) // A browser keeps something only for a page with an address.
    await tab.goto('http://localhost/')
    await tab.addScriptTag({ content: outputFiles[0]!.text, type: 'module' })
    await press('Learn it in five minutes')
    await press('What happens')
    await press('Ambush')
    await tab.locator('.edit .below').getByText('Click where they hide.').waitFor({ timeout: 5000 })
  } finally {
    await browser.close()
  }
})

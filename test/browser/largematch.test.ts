// The large match in the menu of a skirmish (src/rust/match/offer.ts) in a real page, with a worker that only answers.

import { deepEqual, equal, match, ok } from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import type { LargeMenu, PlacesOfMap } from '../../src/browser/page/largeseat.ts'
import { startOrSkip } from './start.ts'

const { chromium } = await import('playwright')
const file = (name: string): string => JSON.stringify(fileURLToPath(new URL(`../../src/${name}`, import.meta.url)))
type Link = import('../../src/browser/link.ts').Link
interface Parts { foldAway: typeof import('../../src/browser/page/more.ts').foldAway; offerMatch: typeof import('../../src/rust/match/offer.ts').offerMatch; placesFrom: typeof import('../../src/browser/page/places.ts').placesFrom }
interface Window { Parts: Parts; sent: [kind: string, data: unknown][]; say(kind: string, data: unknown): void }

test('a match of many is offered in the menu, opens by itself with its map, and the large button means it once something was chosen for it', async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch())
  if (!browser) return
  context.after(() => browser.close())
  const { outputFiles } = await build({ stdin: { contents: `export * from ${file('rust/match/offer.ts')}; export * from ${file('browser/page/more.ts')}; export * from ${file('browser/page/places.ts')}`, resolveDir: '.' }, bundle: true, write: false, format: 'iife', globalName: 'Parts', target: 'esnext' })
  const page = await browser.newPage()
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<div class="beside"></div>' }))
  await page.goto('http://match.test/')
  await page.addScriptTag({ content: outputFiles[0]!.text })
  await page.evaluate(() => {
    const here = window as unknown as Window, handlers = new Map<string, (data: never) => void>(), { foldAway, offerMatch, placesFrom } = here.Parts
    here.sent = []
    here.say = (kind, data) => handlers.get(kind)?.(data as never)
    const link: Link = {
      on: (kind, handler) => void handlers.set(kind, handler),
      send(kind, data) {
        here.sent.push([kind, data])
        const count = kind === 'places' ? Number(/\d+/.exec((data as { path: string }).path)![0]) : 0, teams = (data as { teams: number } | undefined)?.teams ?? 0
        if (kind === 'places') here.say('places', { path: (data as { path: string }).path, ratio: 1, numbers: { size: 4, at: Array.from({ length: count }, (_, i) => ({ x: i / count, y: 0.5 })) }, colors: Array(count).fill(0xff0000), teams: teams ? Array.from({ length: count }, (_, i) => Math.floor(i * teams / count)) : [], picture: null } satisfies PlacesOfMap)
      },
    }
    offerMatch(foldAway(document.querySelector<HTMLElement>('.beside')!), link, placesFrom(link), 1, () => {})
  })
  const menu = (chosen: string | null): Promise<void> => page.evaluate(menu => (window as unknown as Window).say('large menu', menu), {
    maps: [['a', 16], ['b', 16], ['c', 32], ['d', 64]].map(([name, places]) => ({ path: `${name}${places}`, folder: `${name}`, name: `Map ${name}`, places: Number(places) })), chosen, isOriginal: false,
  } satisfies LargeMenu)
  const sent = (kind: string): Promise<unknown[]> => page.evaluate(kind => (window as unknown as Window).sent.filter(it => it[0] === kind).map(it => it[1]), kind)
  const block = page.locator('.large'), fold = page.locator('.fold'), value = (label: string): Promise<string> => block.getByLabel(label, { exact: true }).inputValue(), isOpen = (): Promise<boolean> => fold.evaluate(it => (it as HTMLDetailsElement).open)
  ok(!(await block.isVisible()))

  await menu(null)
  equal(await isOpen(), false, 'nobody has asked for it')
  deepEqual(await block.getByLabel('Armies', { exact: true }).locator('option').allTextContents(), ['16', '32', '64'])
  await menu('c32')
  ok(await isOpen(), 'the window of the game has eight rows, and he wants more')
  deepEqual([await value('Armies'), await value('Map')], ['32', 'c'])
  match(await fold.locator('summary').textContent() ?? '', /32 armies/)
  await page.waitForFunction(() => document.querySelectorAll('.places b').length === 32)
  deepEqual(await sent('large meant'), [], 'whoever only takes a map still has the eight rows behind the large button')

  await block.getByLabel('Teams', { exact: true }).selectOption('4')
  await block.getByLabel('Computers', { exact: true }).selectOption('hard')
  await block.locator('.places b').nth(8).click()
  match(await block.locator('.places b').nth(9).getAttribute('title') ?? '', /Team B/)
  equal(await block.locator('.places b.near').count(), 8, 'those of his team stand out, and he himself too')
  equal((await sent('large meant')).at(-1), true)
  await block.getByRole('button', { name: 'Play', exact: true }).click()
  deepEqual((await sent('large match')).at(-1), { count: 32, map: 'c', level: 'hard', teams: 4, me: 9 })
  await page.evaluate(() => (window as unknown as Window).say('large meant', undefined))
  equal((await sent('large match')).length, 2, 'the large button of the game begins it too')
  await block.getByLabel('Armies', { exact: true }).selectOption('16')
  deepEqual(await block.getByLabel('Map', { exact: true }).locator('option').allTextContents(), ['Map a', 'Map b'], 'only maps that have so many places')
  await block.getByRole('button', { name: 'Watch', exact: true }).click()
  deepEqual((await sent('large match')).at(-1), { count: 16, map: 'a', level: 'hard', teams: 4, me: 0 })
  await fold.locator('summary').click()
  await page.waitForFunction(() => (window as unknown as Window).sent.filter(([kind]) => kind === 'large meant').at(-1)![1] === false)
})

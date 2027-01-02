// The page of the editor (src/browser/page/edit/edit.ts) without an engine: whoever asks it for the lists gets short ones. The mouse and the keys are true ones.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { test, type TestContext } from 'node:test'
import type { Locator, Page } from 'playwright'
import type { Editor } from '../../src/browser/page/edit/edit.ts'
import type { Draft } from '../../src/editor/campaignwork.ts'
import type { Change } from '../../src/editor/doc.ts'
import { openPack, unpackFile } from '../../src/packs/pack.ts'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const { chromium, firefox } = await import('playwright')
const file = (path: string): string => JSON.stringify(fileURLToPath(new URL(`../../src/${path}`, import.meta.url)))

const page = `
  import { Editor } from ${file('browser/page/edit/edit.ts')}
  import { say, THEN } from ${file('editor/blanks.ts')}
  import { NEW } from ${file('editor/patterns.ts')}
  import { setCount } from ${file('editor/people.ts')}
  let hears
  const kind = (name, sort) => ({ name, title: 'A ' + name, side: 'One', sort, room: 10, isBuilt: true })
  const army = (name, title) => ({ name, title, side: name.slice(7), isPlayed: true })
  const answers = {
    lists: { is: 'lists', maps: [], kinds: [kind('Man', 'INFANTRY'), kind('Cart', 'VEHICLE'), kind('House', 'STRUCTURE')], sides: ['One'], names: { lists: {}, armies: [army('FactionAmerica', 'The blue ones'), army('FactionGLA', 'The red ones')], soldiers: { One: 'Man' } }, grounds: [], roads: [] },
    open: { is: 'open' },
  }
  const link = { on: (_, listener) => void (hears = listener), send: (_, { do: wish }) => answers[wish] && setTimeout(() => hears(answers[wish]), 10) }
  Object.assign(globalThis, { editor: new Editor(link, document.querySelector('canvas'), false, { zeroHour: null, generals: null }), say, THEN, NEW, setCount })`
declare const editor: Pick<Editor, 'doc' | 'choose'> & { panel: { now: { draft: Draft; show(script: number): void; turn(card: string): void } } }
declare const say: (...words: unknown[]) => unknown
declare const THEN: unknown
declare const NEW: object
declare const setCount: (...words: unknown[]) => Change[]

const ADDRESS = 'https://editor.test/'
async function openEditor(context: TestContext, name: 'chromium' | 'firefox', act: (tab: Page, press: (name: string) => Promise<void>) => Promise<void>): Promise<void> {
  const browser = await startOrSkip(context, name, () => ({ chromium, firefox })[name].launch())
  if (!browser) return
  try {
    const script = async (contents: string): Promise<string> => (await build({ stdin: { contents, resolveDir: fileURLToPath(new URL('.', import.meta.url)), loader: 'ts' }, bundle: true, format: 'esm', target: 'es2022', write: false, define: { ALIKE: '"alike.js"' } })).outputFiles[0]!.text
    const tab = await browser.newPage({ viewport: { width: 1280, height: 1000 } }), press = (name: string): Promise<void> => tab.getByRole('button', { name, exact: true }).click()
    tab.setDefaultTimeout(15_000)
    const wrong: string[] = []
    tab.on('pageerror', error => wrong.push(String(error)))
    // A browser keeps something only for a page with an address, and what is not for this machine alone has a link for others.
    await tab.route(`${ADDRESS}**`, async route => route.fulfill(route.request().url().endsWith('alike.js') ? { contentType: 'text/javascript', body: await script(`import ${file('browser/page/edit/alikeworker.ts')}`) } : {
      contentType: 'text/html', body: '<!doctype html><style>body { margin: 0; --plate: #222; --edge: #555; --mark: #fc6; --dim: #999; color: #eee }</style><canvas width="1280" height="1000"></canvas>',
    }))
    await tab.goto(ADDRESS)
    await tab.addScriptTag({ content: await script(page), type: 'module' })
    await press('Learn it in five minutes')
    await tab.locator('.edit[data-state=open]').waitFor()
    await act(tab, press)
    assert.deepEqual(wrong, [])
  } finally {
    await browser.close()
  }
}

test('what the editor says stands below the map, also behind the list of maps', context => openEditor(context, 'chromium', async (tab, press) => {
  await press('What happens')
  await press('Ambush')
  await tab.locator('.edit .below').getByText('Click where they hide.').waitFor()
}))

// ---- The class of a fault of 2 January 2027: a field that somebody leaves says what he wrote, the panels were drawn anew at that in the middle of his click, and the click and all that he typed next went to nothing.

/** Two men and a cart in a group, a house, an area, and a script with sentences that have words and a number */
const fill = (tab: Page): Promise<{ house: number; area: number; script: number; group: number }> => tab.evaluate(() => {
  const { doc } = editor, newId = (): number => doc.newId(), { map } = doc, side = [...map.sides.values()].find(({ props }) => props.playerName === 'Enemy')!, [house, area, script, group] = [newId(), newId(), newId(), newId()] as [number, number, number, number]
  doc.do('All', [
    { in: 'things', was: null, is: { id: house, name: 'House', x: 400, y: 400, z: 0, angle: 0, flags: 0, props: { originalOwner: 'teamEnemy', objectName: 'Mill' } } },
    { in: 'areas', was: null, is: { id: area, name: 'Market', layer: '', number: 1, isWater: true, isRiver: false, riverStart: 0, points: [[0, 0], [99, 0], [99, 99]].map(([x = 0, y = 0]) => ({ x, y, z: 7 })) } },
    { in: 'teams', was: null, is: { id: group, props: { teamName: 'Wolves', teamOwner: 'Enemy', teamIsSingleton: true } } },
    { in: 'scripts', was: null, is: { ...NEW, id: script, side: side.id, folder: 0, at: 0, name: 'They talk', then: [say(THEN, 'SET_COUNTER', 'sheep', 3), say(THEN, 'SET_COUNTER', 'goats', 4), say(THEN, 'MOVE_TEAM_TO', 'Wolves', ''), say(THEN, 'DISPLAY_TEXT', '')] } as never },
  ])
  doc.do('Men', setCount(map, newId, 'Wolves', 'Man', 2, [500, 500]))
  doc.do('Carts', setCount(map, newId, 'Wolves', 'Cart', 1, [500, 500]))
  return { house, area, script, group }
})
/** Each of the places where one writes, and what opens it */
const PLACES: readonly (readonly [name: string, open: (tab: Page, press: (name: string) => Promise<void>, ids: Awaited<ReturnType<typeof fill>>) => Promise<unknown>])[] = [
  ['the map', async (tab, press) => { await press('Map'); await tab.evaluate(() => editor.choose({ things: [], areas: [] })) }],
  ['a thing', async (tab, press, { house }) => { await press('Map'); await tab.evaluate(id => editor.choose({ things: [id], areas: [] }), house) }],
  ['a way point', async (tab, press) => { await press('Map'); await tab.evaluate(() => editor.choose({ things: [[...editor.doc.map.things.values()].find(({ props }) => 'waypointID' in props)!.id], areas: [] })) }],
  ['water', async (tab, press, { area }) => { await press('Map'); await tab.evaluate(id => editor.choose({ things: [], areas: [id] }), area) }],
  ['who is in it', async (tab, press) => { await press('What happens'); await tab.evaluate(() => editor.panel.now.turn('side Enemy')) }],
  ['a group', async (tab, press, { group }) => { await press('What happens'); await tab.evaluate(id => editor.panel.now.turn(`group ${id}`), group) }],
  ['a script', async (tab, press, { script }) => { await press('What happens'); await tab.evaluate(id => editor.panel.now.show(id), script) }],
  ['a campaign', async (tab, press) => { await press('Campaign'); await tab.getByText('Begin a campaign').or(tab.getByText('Add this map')).waitFor(); if (await tab.getByText('Begin a campaign').count() > 0) await press('Begin a campaign') }],
]
const FIELDS = '.edit > :is(.left, .right) :is(input:not([type=checkbox], [type=search], [type=color], [type=range], [type=file]), textarea)'
const ALL = ':is(input:not([type=range], [type=file]), textarea, select, button, summary):not(:disabled)'
/** Until all is drawn that waits for it */
const drawn = (tab: Page): Promise<unknown> => tab.evaluate(() => new Promise(done => setTimeout(() => setTimeout(done, 5), 5)))
/** In the middle, with a button that goes down and comes up */
async function hit(tab: Page, one: Locator): Promise<void> {
  const where = (): Promise<readonly [number, number] | null> => one.evaluate(one => {
    one.scrollIntoView({ block: 'nearest' })
    const { x, y, width, height } = one.getBoundingClientRect()
    return one.isConnected ? [x + width / 2, y + height / 2] as const : null
  })
  let [x, y] = [0, 0]
  for (let at = await where(); ; at = await where()) if (at) { [x, y] = at; break } // It may be drawn anew between the question and the answer.
  await tab.mouse.move(x, y)
  await tab.mouse.down()
  await drawn(tab)
  await tab.mouse.up()
  await drawn(tab)
}
const write = async (tab: Page, text: string): Promise<void> => { await tab.keyboard.press('ControlOrMeta+a'); await tab.keyboard.type(text) }
const isNumber = (one: Locator): Promise<boolean> => one.evaluate(one => (one as HTMLInputElement).type === 'number')

for (const browser of ['chromium', 'firefox'] as const) {
  test(`whoever writes in one field and clicks on anything else hits it, and what he wrote counts: ${browser}`, context => openEditor(context, browser, async (tab, press) => {
    const ids = await fill(tab)
    // A click arrives where the button went down, or it is written down here. What it would do is no matter.
    await tab.evaluate(() => {
      let down: Element | null = null
      const what = ({ target }: Event): Element | null => target instanceof Element ? target.closest('button, input, select, textarea, summary') : null
      const all = globalThis as unknown as { hits: string[]; isTrying: boolean }
      all.hits = []
      addEventListener('pointerdown', event => { down = what(event) }, true)
      addEventListener('click', event => {
        if (!all.isTrying) return
        all.hits.push(down !== null && what(event) === down && down.isConnected ? 'hit' : 'lost')
        event.stopImmediatePropagation()
        event.preventDefault()
      }, true)
    })
    /** What is there to click on, or to write in: the n-th of them, and where */
    const spot = (where: string, n: number): Promise<{ x: number; y: number; html: string; value: string; kind: string } | null> => tab.evaluate(([where, n]) => {
      const one = [...document.querySelectorAll<HTMLInputElement>(where)].filter(one => one.checkVisibility())[n]
      one?.scrollIntoView({ block: 'nearest' })
      const { x = 0, y = 0, width = 0, height = 0 } = one?.getBoundingClientRect() ?? {}
      return one ? { x: x + width / 2, y: y + height / 2, html: one.outerHTML.slice(0, 160), value: one.value, kind: one.localName === 'input' ? one.type : one.localName } : null
    }, [where, n] as const)
    const click = async ({ x, y }: { x: number; y: number }): Promise<void> => {
      await tab.mouse.move(x, y)
      await tab.mouse.down()
      await drawn(tab)
      await tab.mouse.up()
      await drawn(tab)
    }
    const trying = (is: boolean): Promise<void> => tab.evaluate(is => void Object.assign(globalThis, { isTrying: is }), is)
    let n = 0
    const seen = new Set<string>()
    for (const [name, open] of PLACES) {
      await open(tab, press, ids)
      await drawn(tab)
      // What is on the left and above is the same for all places of a tab.
      const panel = (await tab.locator('.edit .top [aria-pressed=true]').textContent())!, all = `.edit > :is(${seen.has(panel) ? '.right' : '.top, .left, .right'}) ${ALL}`
      let count = 0
      while (await spot(FIELDS, count)) count++
      seen.add(panel)
      assert.ok(count > 0, `there is something to write in at ${name}`)
      await trying(true)
      for (let to = 0; ; to += browser === 'chromium' ? 1 : 3) { // Until there is no more: Undo and the like come and go.
        const from = (await spot(FIELDS, to % count))!
        await click(from)
        const words = from.kind === 'number' ? String(10 + n++ % 80) : `w${n++}`
        await write(tab, words)
        const goal = await spot(all, to)
        if (!goal) break
        const says = `${name}: from ${from.html} to ${goal.html}`, isSelf = await tab.evaluate(([x, y]) => document.activeElement === document.elementFromPoint(x, y), [goal.x, goal.y] as const), steps = await tab.evaluate(() => { Object.assign(globalThis, { hits: [] }); return editor.doc.at })
        if (!isSelf) {
          await click(goal)
          if (goal.kind === 'select') await tab.keyboard.press('Escape')
          else assert.deepEqual(await tab.evaluate(() => (globalThis as unknown as { hits: string[] }).hits), ['hit'], says)
          assert.equal((await spot(FIELDS, to % count))?.value, words, `what he wrote, ${says}`)
          if (/number|text/.test(goal.kind)) {
            const there = (): Promise<string> => tab.evaluate(() => (document.activeElement as HTMLInputElement).value), old = await there()
            await tab.keyboard.type(goal.kind === 'number' ? '7' : 'z')
            assert.equal((await there())?.length, old.length + 1, `what he wrote next, ${says}`)
          }
          assert.ok(await tab.evaluate(() => editor.doc.at) - steps <= 1, `one step for one change, ${says}`)
        }
        await tab.evaluate(() => (document.activeElement as HTMLElement).blur())
        await drawn(tab)
      }
      await trying(false)
    }
  }))

  test(`what a button does is done to what was written a moment before: ${browser}`, context => openEditor(context, browser, async (tab, press) => {
    const ids = await fill(tab), open = async (name: string): Promise<void> => { await PLACES.find(([one]) => one === name)![1](tab, press, ids); await drawn(tab) }, field = (name: string): Locator => tab.locator('.edit > :is(.left, .right) label.field', { hasText: new RegExp(`^${name}`) }).locator('input').first()
    const fillIn = async (one: Locator, text: string): Promise<void> => { await hit(tab, one); await write(tab, text) }

    await open('a thing')
    await fillIn(field('Name'), 'Old mill')
    await hit(tab, tab.getByLabel('Has power'))
    await fillIn(field('Health'), '55')
    await hit(tab, tab.getByLabel('Can be sold'))
    await fillIn(field('Turned to'), '90')
    await hit(tab, tab.getByRole('button', { name: 'Undo' }))
    const { props, angle } = await tab.evaluate(id => editor.doc.map.things.get(id)!, ids.house)
    assert.deepEqual([props.objectName, props.objectPowered, props.objectInitialHealth, props.objectUnsellable, angle], ['Old mill', false, 55, true, 0])

    await fillIn(field('Name'), 'New mill')
    await tab.keyboard.press('Enter')
    await tab.keyboard.press('1') // One for the map again
    await drawn(tab)
    assert.equal(await field('Name').inputValue(), 'New mill')

    await open('a group')
    await fillIn(tab.locator('.group').getByLabel('Name'), 'Dogs')
    await hit(tab, tab.getByRole('button', { name: 'And others' }))
    await hit(tab, tab.locator('.group .pick button', { hasText: 'House' }).or(tab.locator('.group .pick button', { hasText: 'Cart' })).first())
    assert.deepEqual(await tab.evaluate(() => [...editor.doc.map.things.values()].filter(({ props }) => props.originalOwner === 'Dogs').map(({ name }) => name).sort()), ['Cart', 'Cart', 'Man', 'Man'])

    await open('a script')
    await press('Ambush') // It asks for a place, and he wants something else.
    await hit(tab, tab.locator('.sentence button.blank', { hasText: /^3$/ }))
    assert.equal(await tab.locator('.edit .map').getAttribute('data-tool'), 'choose')
    await fillIn(tab.locator('.filling input'), '33')
    await hit(tab, tab.locator('.sentence', { hasText: 'goats' }).getByTitle('Take it out'))
    await fillIn(tab.getByPlaceholder('A note'), 'They count')
    await hit(tab, tab.getByLabel('easy'))
    await hit(tab, tab.locator('.sentence', { hasText: 'which text' }).locator('button.blank'))
    await tab.keyboard.type('Who goes there?')
    await hit(tab, tab.getByRole('button', { name: 'Copy' }))
    const scripts = await tab.evaluate(() => [...editor.doc.map.scripts.values()].map(({ comment, easy, then }) => JSON.stringify([comment, easy, then.map(({ name, blanks }) => [name, ...blanks.map(blank => 'text' in blank ? blank.text || blank.int : '')])])))
    assert.equal(scripts.length, 2)
    assert.equal(scripts[0], scripts[1])
    assert.match(scripts[0]!, /^\["They count",false,\[\["SET_COUNTER","sheep",33\],\["MOVE_TEAM_TO",/)
    assert.deepEqual(await tab.evaluate(() => [...editor.doc.map.texts.values()].map(({ text }) => text)), ['Who goes there?'])

    await open('a campaign')
    await press('Add this map')
    await fillIn(field('By'), 'Somebody')
    await hit(tab, tab.getByLabel('Money'))
    await fillIn(field('In a sentence'), 'aaaaaaaaaaaa')
    await hit(tab, tab.getByTitle('Earlier'))
    await fillIn(tab.getByLabel('Briefing'), 'It is night.')
    await fillIn(tab.locator('.right').getByLabel('Name'), 'The bridge')
    await hit(tab, tab.locator('.left ol button').nth(1))
    const draft = (): Promise<Draft> => tab.evaluate(() => editor.panel.now.draft), { author, says, missions: [first, second] } = await draft()
    assert.deepEqual([author, says, first!.name, first!.briefing.text, first!.carries.money, second!.name], ['Somebody', 'aaaaaaaaaaaa', 'The bridge', 'It is night.', true, 'My first mission'])

    // He goes on where he has clicked, in the middle of a word too.
    await fillIn(field('By'), 'Anybody')
    const { x, y, height } = (await field('In a sentence').boundingBox())!
    await tab.mouse.click(x + 9, y + height / 2)
    await drawn(tab)
    await tab.keyboard.type('Z')
    await fillIn(field('By'), 'Nobody')
    assert.match((await draft()).says, /^a{0,2}Za+$/)

    // And from a field straight to the friend who gets it
    await fillIn(field('In a sentence'), 'Hold the bridge.')
    const [download] = await Promise.all([tab.waitForEvent('download'), hit(tab, tab.getByRole('button', { name: 'Give it to a friend' }))]), { pack, mistakes } = openPack(await unpackFile(new Uint8Array(readFileSync(await download.path()))))
    assert.deepEqual([mistakes, pack?.author, pack?.says, pack?.campaign?.missions.size], [[], 'Nobody', 'Hold the bridge.', 2])
    await tab.locator('dialog').getByText(`${ADDRESS}?pack=sent`).waitFor()
    await tab.locator('dialog').getByText(download.suggestedFilename()).waitFor()
    if (process.env.SHOT) await tab.screenshot({ path: process.env.SHOT })
    await press('Good')
  }))

  test(`from field to field with Tab and back: ${browser}`, context => openEditor(context, browser, async (tab, press) => {
    const ids = await fill(tab)
    for (const [name, open] of PLACES) for (const key of ['Tab', 'Shift+Tab'] as const) {
      await open(tab, press, ids)
      await drawn(tab)
      const fields = tab.locator(`${FIELDS}:visible`), count = await fields.count(), many = await tab.locator(`.edit ${ALL}:visible`).count(), said = new Map<number, string>()
      await hit(tab, fields.nth(key === 'Tab' ? 0 : count - 1))
      const where = (): Promise<number> => fields.evaluateAll(all => all.indexOf(document.activeElement as HTMLElement))
      for (let step = 0; step < many && said.size < count; step++) {
        const at = await where()
        if (at >= 0) {
          assert.ok(!said.has(at), `${name}: ${key} comes to field ${at} twice`)
          const words = await isNumber(fields.nth(at)) ? String(20 + at) : `${name} ${key} ${at}`
          await write(tab, words)
          said.set(at, words)
        }
        await tab.keyboard.press(key)
        await drawn(tab)
        assert.ok(await tab.evaluate(() => document.activeElement !== document.body), `${name}: ${key} loses its place behind field ${at}`)
      }
      assert.equal(said.size, count, `${name}: ${key} comes to each field`)
      await tab.evaluate(() => (document.activeElement as HTMLElement).blur())
      await drawn(tab)
      assert.deepEqual(await fields.evaluateAll(all => all.map(one => (one as HTMLInputElement).value)), [...said].sort(([a], [b]) => a - b).map(([, words]) => words), `${name}: ${key}`)
    }
  }))
}

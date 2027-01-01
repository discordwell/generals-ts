// The editor of maps in a browser without a window, as somebody uses it: opens a map of the game, puts things there, moves them, takes all back, plays the mission and comes back to the same place.
//
//   node tools/editpages.ts FOLDER [--out .audit/edit] [--map NAME] [--rust 0] [--enhance 213]
//
// FOLDER holds Zero Hour and Generals. Pictures of what was seen go to --out.

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Editor } from '../src/browser/page/edit/edit.ts'
import { openGame } from './play.ts'

declare const editor: Editor

const { positionals: [folder = ''], values } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', default: '.audit/edit' }, map: { type: 'string', default: '' }, rust: { type: 'string' }, enhance: { type: 'string' }, size: { type: 'string', default: '1280x800' } } })
mkdirSync(values.out, { recursive: true })
const [width = 1280, height = 800] = values.size.split('x').map(Number)
const began = performance.now(), since = (): string => `${((performance.now() - began) / 1000).toFixed(1)} s`
const game = await openGame(folder, { edit: true, width, height, rust: values.rust, enhance: values.enhance, onMessage: text => console.log(`  page: ${text}`) })
const { page } = game
const shot = async (name: string): Promise<void> => {
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(values.out, `${name}.png`) })
}
/** What the document says */
const said = (): Promise<{ things: number; areas: number; links: number; at: number; camera?: unknown }> => page.evaluate(() => ({ things: editor.doc.map.things.size, areas: editor.doc.map.areas.size, links: editor.doc.map.links.size, at: editor.doc.at }))

try {
  await page.locator('.edit .open').waitFor({ timeout: 120_000 })
  console.log(`${since()}: the list of maps`)
  await shot('1-maps')
  const maps = page.locator('.edit .open section').nth(1).locator('li button')
  const wanted = values.map ? maps.filter({ hasText: values.map }).first() : maps.filter({ hasText: 'Mission' }).first()
  console.log(`opens ${(await wanted.textContent())!.replace(/Mission$|\d+ players$/, '')}`)
  await wanted.click()
  const isOpen = (): Promise<unknown> => page.waitForFunction(() => document.querySelector<HTMLElement>('.edit')?.dataset.state === 'open', null, { timeout: 120_000 })
  await isOpen()
  console.log(`${since()}: the map stands there`)
  await shot('2-open')
  const before = await said(), middle = { x: width * 0.5, y: height * 0.5 }

  // A thing of the list, three times
  await page.locator('.edit input[type=search]').fill('tank')
  await page.locator('.edit .kinds h3', { hasText: 'Vehicles' }).locator('+ button').click()
  for (const [dx, dy] of [[-60, 40], [40, 60], [90, -30]] as const) await page.mouse.click(middle.x + dx, middle.y + dy)
  await page.waitForFunction(at => editor.doc.at >= at, before.at + 3)
  assert.equal((await said()).things, before.things + 3, 'three things more')
  await shot('3-put')

  // A box around them, and one of them away to the right
  await page.keyboard.press('1')
  await page.mouse.move(middle.x - 120, middle.y - 90)
  await page.mouse.down()
  await page.mouse.move(middle.x + 150, middle.y + 120, { steps: 6 })
  await page.mouse.up()
  await shot('4-chosen')
  await page.keyboard.press('Escape')
  await page.mouse.move(middle.x + 40, middle.y + 60)
  await page.mouse.down()
  await page.mouse.move(middle.x + 120, middle.y + 100, { steps: 8 })
  await page.mouse.up()
  await page.waitForFunction(at => editor.doc.at === at, before.at + 4)
  assert.equal(await page.evaluate(() => editor.doc.deeds.at(-1)!.changes.length), 1, 'only the one that he took hold of has moved')
  await shot('5-moved')

  // A way and an area
  await page.keyboard.press('2')
  for (const [dx, dy] of [[-200, 150], [-60, 160], [80, 180]] as const) await page.mouse.click(middle.x + dx, middle.y + dy)
  await page.keyboard.press('3')
  for (const [dx, dy] of [[-180, -160], [-20, -170], [0, -60], [-190, -50]] as const) await page.mouse.click(middle.x + dx, middle.y + dy)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  const after = await said()
  assert.equal(after.areas, before.areas + 1, 'one area more')
  assert.equal(after.links, before.links + 2, 'two ways more')
  await shot('6-way-and-area')

  // All back, and all again
  for (let n = after.at; n-- > before.at;) await page.keyboard.press('Control+z')
  await page.waitForTimeout(500)
  const back = await said()
  assert.deepEqual(back, before, 'all is as it was')
  await shot('7-undone')
  for (let n = before.at; n++ < after.at;) await page.keyboard.press('Control+Shift+z')
  assert.deepEqual(await said(), after, 'all is there again')

  // The mission, and back
  const pressed = performance.now()
  await page.keyboard.press('F5')
  const frame = (): Promise<unknown> => page.evaluate(() => (window as unknown as { ask(code: string): Promise<unknown> }).ask('(logic => logic.isInGame() && !logic.isLoadingMap() && !logic.isGamePaused() ? logic.getFrame() : -1)(Engine.G.TheGameLogic)'))
  for (let now: unknown = -1; !(typeof now === 'number' && now > 60); now = await frame()) {
    assert.ok(performance.now() - pressed < 120_000, `the mission does not begin: ${now}`)
    await page.waitForTimeout(200)
  }
  console.log(`the mission runs ${((performance.now() - pressed) / 1000).toFixed(1)} s after the key`)
  await shot('8-played')
  const left = performance.now()
  await page.keyboard.press('F5')
  await page.waitForFunction(() => !document.querySelector('.edit')!.classList.contains('playing'), null, { timeout: 120_000 })
  console.log(`back in ${((performance.now() - left) / 1000).toFixed(1)} s`)
  assert.deepEqual(await said(), after, 'the map is as he left it')
  await shot('9-back')

  // The list again, and what is his is there as he left it, with every step back
  await page.getByRole('button', { name: 'Maps' }).click()
  await page.locator('.edit .open section').first().locator('li button').first().click()
  await isOpen()
  await page.waitForFunction(at => editor.doc.at === at, after.at, { timeout: 60_000 })
  assert.deepEqual(await said(), after, 'the browser has kept it')
  for (let n = after.at; n-- > 0;) await page.keyboard.press('Control+z')
  assert.deepEqual(await said(), before, 'and every step back')
  console.log(`${since()}: all as it should be`)
} finally {
  await shot('last').catch(() => {})
  await game.close()
}

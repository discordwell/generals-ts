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
import type * as EngineModule from '../src/engine/all.ts'

declare const editor: Editor
declare const Engine: typeof EngineModule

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
  // At most one defence for each player there
  await page.locator('.edit .right .field', { hasText: 'Limit' }).locator('select').selectOption('defences')
  await page.locator('.edit .right .field', { hasText: 'At most' }).locator('input').fill('1')
  await page.keyboard.press('Tab')
  await page.waitForFunction(() => [...editor.doc.map.areas.values()].some(({ name }) => /^Limit 1 defences: ./.test(name)), null, { timeout: 5000 })
  await shot('6-way-and-area')

  // The ground: a hill, a hole, paint with what is there and with something new
  const isSame = async (): Promise<void> => {
    await page.waitForTimeout(600)
    const sum = `(...lists) => lists.map(list => { let sum = 7; for (const one of list) sum = Math.imul(sum, 31) + one | 0; return sum })`
    const shown = await page.evaluate(code => (window as unknown as { ask(code: string): Promise<unknown> }).ask(code), `(map => (${sum})(map.getDataPtr(), map.m_tileNdxes, map.m_blendTileNdxes, map.m_extraBlendTileNdxes, map.m_cliffInfoNdxes, map.m_cellCliffState))(Engine.G.TheTerrainRenderObject.getMap())`)
    const has = await page.evaluate(sum => { const { heights, tiles, blends, thirds, cliffs, closed } = editor.doc.map.ground; return (eval(sum) as (...lists: unknown[]) => number[])(heights, tiles, blends, thirds, cliffs, closed) }, sum)
    assert.deepEqual(shown, has, 'the picture has the ground of the map')
  }
  const hold = async (key: string, dx: number, dy: number, seconds: number, toX = dx, toY = dy): Promise<void> => {
    await page.keyboard.press(key)
    const { at } = await said()
    await page.mouse.move(middle.x + dx, middle.y + dy)
    await page.mouse.down()
    for (let n = 1; n <= 10; n++) {
      await page.mouse.move(middle.x + dx + (toX - dx) * n / 10, middle.y + dy + (toY - dy) * n / 10)
      await page.waitForTimeout(seconds * 100)
    }
    await page.mouse.up()
    await page.waitForFunction(at => editor.doc.at > at, at)
  }
  await page.getByRole('button', { name: 'Ground' }).click()
  await page.locator('.edit .swatches canvas').first().waitFor()
  await page.locator('.edit .map').focus()
  await hold('1', 60, 80, 2)
  await isSame()
  await shot('10-hill')
  await hold('5', -150, 150, 0.5, 60, 80)
  await hold('3', -120, 30, 1, -40, 60)
  await isSame()
  await page.locator('.edit .swatches button').nth(3).click()
  await hold('6', -200, 60, 1, 150, 200)
  await isSame()
  await shot('11-painted')
  const textures = await page.evaluate(() => editor.doc.map.ground.textures.length)
  await page.locator('.edit .swatches h3', { hasText: 'Snow' }).first().locator('+ div button').first().click()
  await page.locator('.edit .map').focus()
  await hold('6', 120, 120, 0.5, 220, 60)
  assert.equal(await page.evaluate(() => editor.doc.map.ground.textures.length), textures + 1)
  await page.waitForTimeout(3000)
  await isSame()
  await shot('12-snow')
  const grounded = await said()
  while ((await said()).at > after.at) await page.keyboard.press('Control+z')
  await page.waitForTimeout(3000)
  await isSame()
  await shot('13-flat-again')
  while ((await said()).at < grounded.at) await page.keyboard.press('Control+Shift+z')
  await page.waitForTimeout(3000)
  await isSame()
  while ((await said()).at > after.at) await page.keyboard.press('Control+z')
  await page.waitForTimeout(3000)
  await page.getByRole('button', { name: 'Things' }).click()
  console.log(`${since()}: the ground goes up and down`)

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
  await page.waitForTimeout(2500) // Where a processor draws, the picture is behind.
  await shot('8-played')
  const left = performance.now()
  await page.keyboard.press('F5')
  await page.waitForFunction(() => !document.querySelector('.edit')!.classList.contains('playing'), null, { timeout: 120_000 })
  console.log(`back in ${((performance.now() - left) / 1000).toFixed(1)} s`)
  assert.deepEqual(await said(), after, 'the map is as he left it')
  await page.waitForTimeout(2500)
  await shot('9-back')

  // The list again, and what is his is there as he left it, with every step back
  await page.getByRole('button', { name: 'Maps' }).click()
  await page.locator('.edit .open section').first().locator('li button').first().click()
  await isOpen()
  await page.waitForFunction(at => editor.doc.at === at, after.at, { timeout: 60_000 })
  assert.deepEqual(await said(), after, 'the browser has kept it')
  for (let n = after.at; n-- > 0;) await page.keyboard.press('Control+z')
  assert.deepEqual(await said(), before, 'and every step back')

  // Another name, kept like all else
  await page.locator('.edit .map').focus()
  await page.keyboard.press('Escape')
  await page.locator('.edit .right label.field:has(> span:text-is("Name")) input').fill('Called otherwise')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Maps', exact: true }).click()
  await page.locator('.edit .open').getByText('Called otherwise').first().waitFor()

  // An example to take apart: its map, its campaign, and nothing is missing in it
  await page.getByRole('button', { name: 'Take "Two Wolves" apart' }).click()
  await page.waitForFunction(() => editor.doc.map.scripts.size > 15 && document.querySelector<HTMLElement>('.edit')?.dataset.state === 'open', null, { timeout: 120_000 })
  await page.locator('.edit .saga li').getByText('Two Wolves').first().waitFor()
  await shot('19-example')
  await page.getByRole('button', { name: 'What happens', exact: true }).click()
  await page.waitForTimeout(500)
  assert.equal(await page.locator('.edit .lacks li, .edit .lack').count(), 0, 'nothing is missing in it')
  await shot('19-what-happens')
  await page.getByRole('button', { name: 'Maps', exact: true }).click()

  // A new map out of a few choices, and on it a stroke of each kind
  await page.getByRole('button', { name: 'New map' }).click()
  await page.locator('dialog.newmap').getByLabel('Ambushes').selectOption('3')
  await page.locator('dialog.newmap').getByLabel('Name').fill('Three ambushes')
  await shot('20-new')
  await page.getByRole('button', { name: 'Make it' }).click()
  await page.waitForFunction(() => editor.doc.deeds.length === 0 && document.querySelector<HTMLElement>('.edit')?.dataset.state === 'open', null, { timeout: 120_000 })
  const made = await page.evaluate(() => ({ things: editor.doc.map.things.size, scripts: editor.doc.map.scripts.size, areas: editor.doc.map.areas.size }))
  console.log(`${since()}: a new map with ${made.things} things, ${made.areas} areas and ${made.scripts} scripts`)
  assert.ok(made.things > 300 && made.areas >= 4 && made.scripts >= 4)
  await shot('21-made')
  for (let n = 0; n < 9; n++) await page.mouse.wheel(0, 120)
  await page.waitForTimeout(1500)
  await shot('22-from-above')
  await page.getByRole('button', { name: 'Ground' }).click()
  await page.locator('.edit .map').focus()
  const line = async (key: string, spots: readonly (readonly [number, number])[]): Promise<void> => {
    const { at } = await said()
    await page.keyboard.press(key)
    for (const [dx, dy] of spots) await page.mouse.click(middle.x + dx, middle.y + dy)
    await page.keyboard.press('Enter')
    await page.waitForFunction(at => editor.doc.at === at + 1, at)
    await page.waitForTimeout(1500)
  }
  await line('7', [[-260, 120], [-60, 60], [120, 140], [300, 60]])
  await line('8', [[-200, -40], [-60, 110], [60, 260]])
  await hold('9', 60, -40, 1, 200, -90)
  await hold('0', -160, 190, 0.3, -60, 200)
  await page.waitForTimeout(1500)
  await isSame()
  // Each bridge of the map is one for the engine, and seen at once.
  const bridges = async (): Promise<void> => {
    const inMap = await page.evaluate(() => [...editor.doc.map.things.values()].filter(({ flags }) => flags & 0x10).length)
    const inGame = await game.ask(() => {
      const { G } = Engine, all = G.TheTerrainRenderObject!.m_bridgeBuffer!
      let known = 0
      for (let one = G.TheTerrainLogic!.getFirstBridge(); one; one = one.getNext()) known++
      return { known, seen: all.m_bridges.slice(0, all.m_numBridges).filter(one => one!.m_enabled).length }
    })
    console.log(`${since()}: ${inMap} bridges on the map, ${JSON.stringify(inGame)} in the engine`)
    assert.deepEqual(inGame, { known: inMap, seen: inMap })
  }
  await bridges()
  await shot('23-strokes')
  const drawn = await said()
  for (let n = 0; n < 4; n++) await page.keyboard.press('Control+z')
  await page.waitForTimeout(1500)
  await isSame()
  await bridges()
  assert.equal((await said()).at, drawn.at - 4)
  await page.keyboard.press('F5')
  const before2 = performance.now()
  for (let now: unknown = -1; !(typeof now === 'number' && now > 60); now = await frame()) {
    assert.ok(performance.now() - before2 < 120_000, `the new mission does not begin: ${now}`)
    await page.waitForTimeout(200)
  }
  await page.waitForTimeout(3000)
  await shot('24-played')
  await page.keyboard.press('F5')
  await page.waitForFunction(() => !document.querySelector('.edit')!.classList.contains('playing'), null, { timeout: 120_000 })
  console.log(`${since()}: all as it should be`)
} finally {
  await shot('last').catch(() => {})
  await game.close()
}

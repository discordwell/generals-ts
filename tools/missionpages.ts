// Makes a small mission with the editor, as somebody does who sees it for the first time, in a browser without a window: who is in it, an ambush, won and lost, a text of his own. Then it plays it.
//
//   node tools/missionpages.ts FOLDER [--out .audit/mission] [--map NAME] [--rust 0]
//
// FOLDER holds Zero Hour and Generals. Pictures of what was seen go to --out.

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Editor } from '../src/browser/page/edit/edit.ts'
import { openGame } from './play.ts'

declare const editor: Editor

const { positionals: [folder = ''], values } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', default: '.audit/mission' }, map: { type: 'string', default: '' }, rust: { type: 'string' }, size: { type: 'string', default: '1280x800' } } })
mkdirSync(values.out, { recursive: true })
const [width = 1280, height = 800] = values.size.split('x').map(Number)
const began = performance.now(), since = (): string => `${((performance.now() - began) / 1000).toFixed(1)} s`
const game = await openGame(folder, { edit: true, width, height, rust: values.rust, onMessage: text => console.log(`  page: ${text}`) })
const { page } = game
let shots = 0
const shot = async (name: string): Promise<void> => {
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(values.out, `${++shots}-${name}.png`) })
}
const lacks = (): Promise<string[]> => page.locator('.edit .lack').evaluateAll(all => all.map(one => one.firstChild!.textContent!))
/** What the scripts say, in the words that stand on the screen */
const sentences = (): Promise<string[]> => page.locator('.edit .right .sentence').evaluateAll(all => all.map(one => [...one.childNodes].filter(node => node.nodeType === 3 || (node as Element).classList.contains('blank')).map(node => node.textContent).join('')))
const button = (name: string | RegExp) => page.locator('.edit').getByRole('button', { name, exact: typeof name === 'string' })
const middle = { x: width * 0.48, y: height * 0.5 }

try {
  await page.locator('.edit .open').waitFor({ timeout: 120_000 })
  const maps = page.locator('.edit .open section').nth(1).locator('li button')
  const wanted = values.map ? maps.filter({ hasText: values.map }).first() : maps.filter({ hasText: '2 players' }).first()
  await wanted.click()
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.edit')?.dataset.state === 'open', null, { timeout: 120_000 })
  console.log(`${since()}: the map stands there`)

  await button('What happens').click()
  await shot('nothing-yet')
  console.log('still missing:', await lacks())
  await button('Add you').click()
  await page.locator('.edit .pick .list button', { hasText: 'USA' }).first().click()
  await button('Add an enemy').click()
  await page.locator('.edit .pick .list button', { hasText: 'GLA' }).first().click()
  await shot('who')

  await button('Ambush').click()
  await page.mouse.click(middle.x + 180, middle.y - 130)
  await page.waitForTimeout(200)
  await page.mouse.click(middle.x - 60, middle.y + 80)
  await page.locator('.edit .right .sentence').first().waitFor()
  await shot('ambush')
  console.log('the ambush says:', await sentences())

  // Ten of them, and other words
  await page.locator('.edit .group .who input').first().fill('10')
  await page.keyboard.press('Enter')
  await page.locator('.edit .sentence button.blank', { hasText: 'They were waiting' }).click()
  await page.locator('.edit .filling textarea').fill('It is a trap!')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => [...editor.doc.map.texts.values()].some(({ text }) => text === 'It is a trap!'))
  await shot('ten')
  assert.equal(await page.evaluate(() => [...editor.doc.map.things.values()].filter(({ props }) => props.originalOwner === 'Ambush 1').length), 10, 'ten in the group')

  await button('Lost: nobody of yours is left').first().click()
  await button('Won: nobody of theirs is left').first().click()
  await shot('won')
  await button('All of the mission').click()
  await shot('mission')
  console.log('still missing:', await lacks())

  // Somebody who is his: three cars where the camera is
  await button('Map').click()
  await page.locator('.edit .left select').selectOption({ label: 'You' })
  await page.locator('.edit .left input[type=search]').fill('humvee')
  await page.locator('.edit .kinds h3', { hasText: 'Vehicles' }).locator('+ button').click()
  for (const [dx, dy] of [[-160, 150], [-120, 170], [-80, 190]] as const) await page.mouse.click(middle.x + dx, middle.y + dy)
  await page.keyboard.press('1')
  await button('What happens').click()
  await button('At your first unit').click()
  await shot('whole')
  assert.deepEqual(await lacks(), [], 'nothing is missing')
  console.log(`${since()}: made with ${await page.evaluate(() => editor.doc.at)} steps`)
} finally {
  await shot('last').catch(() => {})
  await game.close()
}

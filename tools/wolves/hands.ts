// The editor (docs/editor.md) in a browser without a window, and hands that use its buttons and its map as somebody does: pull a stroke, put things down, write a sentence. tools/wolves/make.ts makes a mission with them.

import { mkdirSync } from 'node:fs'
import type { Editor } from '../../src/browser/page/edit/edit.ts'
import type * as EngineModule from '../../src/engine/all.ts'
import { openGame } from '../play.ts'
declare const editor: Editor
declare const Engine: typeof EngineModule
type Spot = readonly [number, number]
type Fill = string | number | null | { text: string }
/** A sentence by words of its name, and what goes into its blanks: null leaves one as it is. */
export type Say = readonly [find: string, ...Fill[]]
export async function openEditor(folder: string, out: string) {
  mkdirSync(out, { recursive: true })
  const game = await openGame(folder, { edit: true, width: 1400, height: 900, onMessage: text => console.log(`  page: ${text}`) }), { page } = game
  let shots = 0
  const button = (name: string) => page.locator('.edit').getByRole('button', { name, exact: true })
  const shot = async (name: string): Promise<void> => { await page.waitForTimeout(1200); await page.screenshot({ path: `${out}/${String(++shots).padStart(2, '0')}-${name}.png` }) }
  const isOpen = (): Promise<unknown> => page.waitForFunction(() => document.querySelector<HTMLElement>('.edit')?.dataset.state === 'open', null, { timeout: 180_000 })
  await page.locator('.edit .open').waitFor({ timeout: 180_000 })
  const look = async ([x, y]: Spot, zoom?: number): Promise<void> => {
    await page.evaluate(([x, y]) => editor.lookAt(x!, y!), [x, y])
    if (zoom) await game.ask(zoom => void Engine.G.TheTacticalView!.setZoom(zoom), zoom)
    await page.waitForTimeout(350)
  }
  /** Where a place of the map is in the picture now */
  const on = async ([x, y]: Spot): Promise<Spot> => game.ask(([x, y]) => {
    const { Coord3D, ICoord2D, G } = Engine, screen = new ICoord2D(0, 0)
    G.TheTacticalView!.worldToScreenTriReturn(new Coord3D(x!, y!, G.TheTerrainLogic!.getGroundHeight(x!, y!)), screen)
    return [screen.x, screen.y] as const
  }, [x, y])
  const steps = (): Promise<number> => page.evaluate(() => editor.doc.at)
  const click = async (spot: Spot): Promise<void> => { await look(spot); const [x, y] = await on(spot); await page.mouse.move(x, y); await page.waitForTimeout(80); await page.mouse.click(x, y) }
  const done = async (at: number, what: string): Promise<void> => { await page.waitForFunction(at => editor.doc.at > at, at, { timeout: 30_000 }).catch(() => { throw new Error(`nothing came of it: ${what}`) }); await page.waitForTimeout(250) }
  const tab = async (name: string): Promise<void> => { await button(name).click(); await page.waitForTimeout(150) }
  const slide = async (key: string, value: number): Promise<void> => { await page.locator(`.edit input[data-key=${key}]`).evaluate((input: HTMLInputElement, value) => { input.value = String(value); input.dispatchEvent(new Event('input')) }, value) }
  const line = async (what: 'River' | 'Road', spots: readonly Spot[]): Promise<void> => {
    const at = await steps()
    await button(what).click()
    for (const spot of spots) await click(spot)
    await page.keyboard.press('Enter')
    await done(at, what)
    await page.waitForTimeout(1200)
  }
  /** Holds the button down along these places */
  const hold = async (what: string, spots: readonly Spot[], seconds: number, radius: number, strength = 0.5): Promise<void> => {
    const at = await steps()
    await slide('radius', radius)
    await slide('strength', strength)
    await button(what).click()
    const middle: Spot = [spots.reduce((sum, [x]) => sum + x, 0) / spots.length, spots.reduce((sum, [, y]) => sum + y, 0) / spots.length]
    await look(middle, 1.6)
    for (const [i, spot] of spots.entries()) {
      const [x, y] = await on(spot)
      await page.mouse.move(x, y, { steps: 5 })
      await page.waitForTimeout(120)
      if (i === 0) await page.mouse.down()
      await page.waitForTimeout(seconds * 1000 / spots.length)
    }
    await page.mouse.up()
    await done(at, what)
    await page.waitForTimeout(300)
  }
  /** Puts things down one by one. `whose` as it stands in the list. */
  const put = async (whose: string, name: string, spots: readonly Spot[]): Promise<void> => {
    await tab('Map')
    await button('Things').click()
    await page.locator('.edit .left select').first().selectOption({ label: whose })
    await page.locator('.edit .left input[type=search]').fill(name)
    await page.locator(`.edit .kinds button[title="${name}"]`).first().click()
    for (const spot of spots) { const at = await steps(); await click(spot); await done(at, `${name} at ${spot}`) }
    await page.keyboard.press('Escape')
  }
  const area = async (name: string, corners: readonly Spot[]): Promise<void> => {
    await tab('Map'); await button('Things').click()
    const at = await steps()
    await button('Area').click()
    for (const spot of corners) await click(spot)
    await page.keyboard.press('Enter')
    await done(at, name)
    await page.locator('.edit .right label.field:has(> span:text-is("Name")) input').fill(name)
    await page.keyboard.press('Enter')
    await done(at + 1, `${name}, its name`)
    await page.keyboard.press('1')
  }
  /** A way through these places. Its points are called after it. */
  const way = async (name: string, spots: readonly Spot[]): Promise<void> => {
    await tab('Map'); await button('Things').click()
    await button('Way').click()
    for (const spot of spots) { const at = await steps(); await click(spot); await done(at, `${name} at ${spot}`) }
    await page.keyboard.press('Escape'); await page.keyboard.press('1')
    await click(spots[0]!)
    await page.waitForTimeout(200)
    const at = await steps()
    await page.locator('.edit .right label.field:has(> span:text-is("Name of its way")) input').fill(name)
    await page.keyboard.press('Enter')
    await done(at, `${name}, its name`)
  }
  const happens = async (): Promise<void> => { await tab('What happens') }
  const mission = async (): Promise<void> => { await happens(); if (await button('All of the mission').count()) await button('All of the mission').click() }
  const fill = async (sentence: number, blank: number, value: Fill): Promise<void> => {
    if (value === null) return
    const at = await steps(), blanks = page.locator('.edit .right .sentence').nth(sentence).locator('button.blank')
    if (await blanks.nth(blank).getAttribute('aria-pressed') !== 'true') await blanks.nth(blank).click()
    await blanks.nth(blank).and(page.locator('[aria-pressed=true]')).waitFor() // It is drawn a moment after the click.
    const box = page.locator('.edit .right .filling').first()
    if (typeof value === 'object') { await box.locator('textarea').fill(value.text); await page.keyboard.press('Enter') }
    else if (await box.locator('.pick input').count()) { await box.locator('.pick input').fill(String(value)); await page.keyboard.press('Enter') }
    else if (await box.locator('input').count()) { await box.locator('input').first().fill(String(value)); await page.keyboard.press('Enter') }
    else await box.getByRole('button', { name: String(value), exact: true }).click()
    await page.waitForTimeout(120)
    if (await steps() === at && await page.locator('.edit .right .filling').count()) await page.keyboard.press('Escape')
  }
  /** A script: what it is called, when, and then. Each row of `when` is one 'or'. */
  const script = async (name: string, when: readonly (readonly Say[])[], then: readonly Say[]): Promise<void> => {
    await happens()
    await button('Something of your own').click()
    // Its name first: the texts in it are called after it.
    const title = page.locator('.edit .right .title')
    await title.fill(name)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)
    let sentence = 0
    const add = async (opener: string | null, [find, ...fills]: Say): Promise<void> => {
      if (opener && !await page.locator('.edit .right .filling.pick input').count()) await page.locator('.edit .right button.more', { hasText: opener }).last().click()
      const at = await steps(), search = page.locator('.edit .right .filling.pick input').first()
      await search.fill(find)
      await page.keyboard.press('Enter')
      await done(at, find)
      for (const [i, value] of fills.entries()) await fill(sentence, i, value)
      sentence++
    }
    for (const [row, all] of when.entries()) for (const [i, one] of all.entries()) await add(row === 0 && i === 0 ? 'say when' : i === 0 ? 'or when' : 'and when', one)
    for (const one of then) await add('one more sentence', one)
    await page.waitForTimeout(150)
  }
  const sentences = (): Promise<string[]> => page.locator('.edit .right .sentence').evaluateAll(all => all.map(one => [...one.childNodes].filter(node => node.nodeType === 3 || (node as Element).classList.contains('blank')).map(node => node.textContent).join('')))
  const lacks = (): Promise<string[]> => page.locator('.edit .lack').evaluateAll(all => all.map(one => one.firstChild!.textContent!))
  /** A way point alone */
  const point = async (name: string, spot: Spot): Promise<void> => {
    await tab('Map'); await button('Things').click(); await look(spot, 1.5); await button('Way').click()
    const at = await steps(); await click(spot); await done(at, `${name} at ${spot}`)
    await page.keyboard.press('Escape'); await page.keyboard.press('1'); await click(spot); await page.waitForTimeout(200)
    const now = await steps()
    await page.locator('.edit .right label.field:has(> span:text-is("Name")) input').fill(name); await page.keyboard.press('Enter')
    await done(now, `${name}, its name`)
  }
  const fillIn = async (name: string, value: string): Promise<void> => { await page.locator(`.edit .right label.field:has(> span:text-is("${name}")) input`).first().fill(value); await page.keyboard.press('Enter'); await page.waitForTimeout(200) }
  /** Chooses all that stands in a box. */
  const box = async ([x0, y0]: Spot, [x1, y1]: Spot, zoom: number): Promise<void> => {
    await tab('Map'); await button('Things').click(); await page.keyboard.press('1')
    await look([(x0 + x1) / 2, (y0 + y1) / 2], zoom)
    const a = await on([x0, y1]), b = await on([x1, y0])
    await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 5 }); await page.mouse.up()
    await page.waitForTimeout(300)
  }
  /** What stands in a box becomes a group of this name. Gives how many are in it. */
  const group = async (name: string, from: Spot, to: Spot): Promise<number> => {
    await box(from, to, 2.4)
    await button('Make a group of them').click()
    await fillIn('Group', name)
    return page.evaluate(name => [...editor.doc.map.things.values()].filter(({ props }) => props.originalOwner === name).length, name)
  }
  return { page, game, button, shot, isOpen, look, steps, done, click, tab, slide, line, hold, put, area, way, point, box, group, fillIn, mission, script, sentences, lacks }
}

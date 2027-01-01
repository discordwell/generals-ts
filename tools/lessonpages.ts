// The five minutes of docs/five-minutes.md in a browser without a window: the nine steps with mouse and keys, as the card says them, and then the mission is played and won.
//
//   node tools/lessonpages.ts FOLDER [--out .audit/lesson] [--rust 0] [--generals]
//
// FOLDER holds Zero Hour and Generals. --generals: with the first game. Pictures of each step go to --out.

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Editor } from '../src/browser/page/edit/edit.ts'
import { LESSON } from '../src/editor/lesson.ts'
import { openGame } from './play.ts'

declare const editor: Editor
declare const Engine: typeof import('../src/engine/all.ts')

const { positionals: [folder = ''], values } = parseArgs({ allowPositionals: true, options: { out: { type: 'string', default: '.audit/lesson' }, rust: { type: 'string' }, generals: { type: 'boolean', default: false } } })
mkdirSync(values.out, { recursive: true })
const began = performance.now(), since = (): string => `${((performance.now() - began) / 1000).toFixed(1)} s`
const game = await openGame(folder, { edit: true, width: 1280, height: 800, rust: values.rust, ...values.generals && { isGenerals: true }, onMessage: text => console.log(`  page: ${text}`) }), { page } = game
const button = (name: string) => page.locator('.edit').getByRole('button', { name, exact: true }).first()
const clicks = async (...spots: readonly (readonly [x: number, y: number])[]): Promise<void> => {
  for (const [x, y] of spots) {
    await page.mouse.click(x, y)
    await page.waitForTimeout(250)
  }
}
/** The card says that `step` of them are done, and nothing else has to be done for it. */
async function done(step: number): Promise<void> {
  await page.locator(`.edit .lesson[data-step="${step}"]`).waitFor({ timeout: 20_000 })
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(values.out, `${step}.png`) })
  console.log(`${since()}: ${LESSON[step - 1]?.says ?? 'the card is there'}`)
}

try {
  await page.locator('.edit .open').waitFor({ timeout: 120_000 })
  await button('Learn it in five minutes').click()
  await page.waitForFunction(() => document.querySelector<HTMLElement>('.edit')?.dataset.state === 'open', null, { timeout: 120_000 })
  await page.mouse.move(620, 420)
  for (let n = 0; n < 8; n++) {
    await page.mouse.wheel(0, 120)
    await page.waitForTimeout(150)
  }
  await done(0)
  await button('Ground').click()
  await button('River').click()
  await clicks([640, 130], [620, 300], [640, 470], [620, 700])
  await page.keyboard.press('Enter')
  await done(1)
  await button('Road').click()
  await clicks([290, 480], [450, 470], [800, 480], [960, 470])
  await page.keyboard.press('Enter')
  await done(2)
  await button('Village').click()
  await clicks([860, 340])
  await done(3)
  await button('Things').click()
  await page.locator('.edit .left select').selectOption({ label: 'You' })
  await page.locator('.edit .left input[type=search]').fill('humvee')
  await page.locator('.edit .kinds h3', { hasText: 'Vehicles' }).locator('+ button').click()
  await clicks([300, 560], [350, 560], [400, 560], [300, 610], [350, 610])
  await done(4)
  await button('What happens').click()
  await button('Ambush').click()
  await clicks([760, 640], [520, 470])
  await done(5)
  await page.locator('.edit .group .who input').first().fill('10')
  await page.keyboard.press('Enter')
  await done(6)
  await button('Won: somebody gets there').click()
  await clicks([880, 470])
  await done(7)
  await page.locator('.edit .lack').getByRole('button', { name: 'Lost: nobody of yours is left' }).click()
  await done(8)

  assert.ok(await page.locator('.edit .left').evaluate(left => left.scrollWidth <= left.clientWidth), 'nothing on the left is wider than its place')

  await page.keyboard.press('F5')
  for (const end = performance.now() + 120_000; !await game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 30);) {
    assert.ok(performance.now() < end, 'the mission begins')
    await page.waitForTimeout(250)
  }
  const goal = await page.evaluate(() => {
    const { points } = [...editor.doc.map.areas.values()].find(({ name }) => name === 'Won 1')!
    return { x: points.reduce((sum, { x }) => sum + x, 0) / points.length, y: points.reduce((sum, { y }) => sum + y, 0) / points.length }
  })
  await game.ask(({ x, y }) => {
    const { Coord3D, G, GameMessage_Type, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, group = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
    group.appendBooleanArgument(true)
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getControllingPlayer() === me && it.isKindOf(KindOfType.KINDOF_VEHICLE)) group.appendObjectIDArgument(it.getID())
    G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_ATTACKMOVETO).appendLocationArgument(new Coord3D(x, y, 0))
  }, goal)
  await page.waitForTimeout(8000)
  await page.screenshot({ path: join(values.out, 'played.png') })
  await page.waitForFunction(() => !document.querySelector('.edit')!.classList.contains('playing'), null, { timeout: 240_000 })
  await done(9)
  const title = await page.locator('.edit .over h3').textContent()
  console.log(title)
  assert.match(title!, /won\)$/)
  console.log(`${since()}: learnt`)
} finally {
  await page.screenshot({ path: join(values.out, 'last.png') }).catch(() => {})
  await game.close()
}

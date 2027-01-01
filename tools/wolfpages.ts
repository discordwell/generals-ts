// "Two Wolves" (packs/wolves) in a browser without a window, as somebody plays it who has got its address: the title, what stands before the mission, the mission itself to its end, the score, and the list again.
//
//   node tools/wolfpages.ts FOLDER [--who careful] [--seed 1] [--until won] [--level Medium] [--rust 0] [--every 40] [--size 1280x800] [--out .audit/wolves]
//
// FOLDER holds Zero Hour and Generals. --who and --seed: a player of tools/packs/wolves.ts. --until won: how it has to end, else any end will do. Two people play it with
//   node tools/crew.ts FOLDER --pack wolves --packs packs --armies 2 --robot tools/packs/wolflead.js

import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type * as EngineModule from '../src/engine/all.ts'
import type { Robot } from './packs/robots.ts'
import { type WolfPlayer, wolfRobot } from './packs/wolves.ts'
import { openGame } from './play.ts'

declare const Engine: typeof EngineModule
declare const robot: Robot

const { positionals: [folder = ''], values } = parseArgs({ allowPositionals: true, options: {
  who: { type: 'string', default: 'careful' }, seed: { type: 'string', default: '1' }, until: { type: 'string' }, level: { type: 'string' }, rust: { type: 'string' }, every: { type: 'string', default: '40' }, size: { type: 'string', default: '1280x800' }, out: { type: 'string', default: '.audit/wolves' },
} })
if (!folder) throw new Error('usage: node tools/wolfpages.ts FOLDER')
mkdirSync(values.out, { recursive: true })
const [width = 1280, height = 800] = values.size.split('x').map(Number)
const game = await openGame(folder, { width, height, rust: values.rust, asked: { pack: 'examples/wolves' }, packs: resolve('packs'), onMessage: text => console.log(`  page: ${text}`) }), { page } = game
const began = performance.now(), since = (): string => `${((performance.now() - began) / 1000).toFixed(1)} s`
let shots = 0
const shot = async (name: string): Promise<void> => void await page.screenshot({ path: join(values.out, `${String(++shots).padStart(2, '0')}-${name}.png`) })
const until = async (what: string, is: () => Promise<boolean>, seconds = 120): Promise<void> => {
  for (const end = performance.now() + seconds * 1000; !await is(); await page.waitForTimeout(200)) if (performance.now() > end) throw new Error(`After ${seconds} s still not: ${what}`)
}
const title = (): Promise<string | null> => page.locator('.campaign h2').textContent()
const press = (name: string): Promise<void> => page.locator('.campaign').getByRole('button', { name, exact: true }).click()
interface Stand { second: number; isOn: boolean; men: number; foes: number; did: Record<string, number> }
const look = (): Promise<Stand> => game.ask(() => {
  const { G, KindOfType, Relationship } = Engine, logic = G.TheGameLogic!, me = G.ThePlayerList!.getLocalPlayer()!
  if (!logic.isInGame() || logic.isInShellGame()) return { second: 0, isOn: false, men: 0, foes: 0, did: robot.did }
  robot.look(me)
  let men = 0, foes = 0
  for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (!it.isEffectivelyDead() && (it.isKindOf(KindOfType.KINDOF_INFANTRY) || it.isKindOf(KindOfType.KINDOF_VEHICLE))) {
    if (it.getControllingPlayer() === me) men++
    else if (me.getRelationship(it.getTeam()) === Relationship.ENEMIES) foes++
  }
  return { second: Math.round(logic.getFrame() / 30), isOn: true, men, foes, did: robot.did }
})
/** What stands on the button of the score, or nothing as long as there is none */
const score = (isPressed: boolean): Promise<string> => game.ask(isPressed => {
  const { G, GadgetGameMessage, NAMEKEY } = Engine, id = NAMEKEY('ScoreScreen.wnd:ButtonContinue'), button = G.TheWindowManager!.winGetWindowFromId(null, id)
  if (!button || button.winIsHidden()) return ''
  if (isPressed) G.TheWindowManager!.winSendSystemMsg(button.winGetOwner(), GadgetGameMessage.GBM_SELECTED, button, id)
  return button.winGetText()
}, isPressed)

try {
  await until('the campaign', () => page.locator('.campaign:not([hidden])').isVisible())
  await page.waitForTimeout(800)
  await shot('title')
  if (values.level) await page.locator('.campaign').getByText(values.level, { exact: true }).first().click()
  if (await page.locator('.campaign textarea, .campaign img').count() === 0) await press('Begin')
  await page.waitForTimeout(500)
  assert.equal(await title(), 'Two Wolves')
  await shot('before')
  await press('Begin')
  await until('the mission', () => game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 20))
  // Orders go the way of a click: into the stream of messages, and from there to whoever has the logic.
  await game.evaluate(`void (self.robot = (${wolfRobot})(Engine, (player, order, words) => {
    const message = Engine.G.TheMessageStream.appendMessage_GameMessage_Type(order)
    for (const word of words) typeof word === 'boolean' ? message.appendBooleanArgument(word) : word instanceof Engine.Coord3D ? message.appendLocationArgument(word) : message.appendObjectIDArgument(word.id)
  }, ${JSON.stringify(values.who satisfies string as WolfPlayer)}, ${Number(values.seed)}))`)
  console.log(`${since()}: it begins`)
  let next = 0, now = await look()
  for (const end = performance.now() + 1_200_000; now.isOn && await score(false) === ''; now = await look()) {
    if (performance.now() > end) throw new Error('no end after twenty minutes')
    if (now.second >= next) {
      next = now.second + Number(values.every)
      console.log(`${since()}: second ${now.second}, ${now.men} of ours, ${now.foes} of theirs`)
      await shot(`second-${now.second}`)
    }
    await page.waitForTimeout(400)
  }
  console.log(Object.entries(now.did).map(([what, at]) => `  ${at} ${what}`).join('\n'))
  await until('the score', async () => await score(false) !== '')
  await page.waitForTimeout(2500)
  await shot('score')
  const end = await game.ask(() => Engine.G.TheCampaignManager!.isVictorious() ? 'won' : 'lost')
  console.log(`${since()}: ${end}. The button of the score says "${await score(true)}"`)
  await until('the campaign again', () => page.locator('.campaign:not([hidden])').isVisible())
  await page.waitForTimeout(500)
  await shot('after')
  console.log(`${since()}: ${await page.locator('.campaign').innerText().then(text => text.replaceAll(/\s+/g, ' ').slice(0, 200))}`)
  if (values.until) assert.equal(end, values.until)
} finally {
  await shot('last').catch(() => {})
  await game.close()
}

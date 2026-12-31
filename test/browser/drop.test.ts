// A folder that is dropped onto the start page, as Chromium hands it over.

import { equal } from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { chromium } = await import('playwright')
const { serve } = await import('../../tools/page.ts')

const ARCHIVES = ['INI', 'Window', 'W3D', 'Textures', 'Terrain', 'Maps', 'Gensec', 'Music']

test('at a plain address, where whoever plays in the house opens the page, a dropped folder is read too', async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch({ args: ['--host-resolver-rules=MAP house.test 127.0.0.1', '--enable-unsafe-swiftshader'] }))
  if (!browser) return
  const { address, server } = await serve(0)
  const folder = mkdtempSync(join(tmpdir(), 'drop-'))
  context.after(async () => {
    await browser.close()
    server.close()
    server.closeAllConnections()
    rmSync(folder, { recursive: true })
  })
  const games = join(folder, 'steamapps', 'common', 'both')
  mkdirSync(join(games, 'ZH_Generals'), { recursive: true })
  for (const name of ARCHIVES) {
    writeFileSync(join(games, `${name}ZH.big`), 'x')
    writeFileSync(join(games, 'ZH_Generals', `${name}.big`), 'x')
  }
  const page = await browser.newPage()
  const ended = new Promise<never>((_, reject) => page.on('crash', () => reject(new Error('the browser has ended the page'))))
  await page.goto(address.replace('localhost', 'house.test'))
  await page.locator('#choose').waitFor()
  equal(await page.evaluate(() => isSecureContext), false)
  const { x, y } = (await page.locator('#area').boundingBox())!
  const session = await page.context().newCDPSession(page)
  const drop = async (): Promise<void> => {
    for (const type of ['dragEnter', 'dragOver', 'drop'] as const) await session.send('Input.dispatchDragEvent', { type, x: x + 20, y: y + 20, data: { items: [], files: [folder], dragOperationsMask: 1 } })
    await page.locator('#play').waitFor({ timeout: 10_000 })
  }
  await Promise.race([drop(), ended])
})

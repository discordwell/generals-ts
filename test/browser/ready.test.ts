// The page "Are you ready?" (src/browser/page/ready.ts) without a real copy: it says what is wrong, and never that somebody is ready who is not. With a real one a battle runs in it.

import { equal, match } from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { missingArchives } from '../../src/browser/page/folders.ts'
import { startOrSkip } from './start.ts'

const { chromium } = await import('playwright')
const { serve } = await import('../../tools/page.ts')

test('a guest whose files are broken is told so, and is not ready', async context => {
  const folder = mkdtempSync(join(tmpdir(), 'ready-'))
  for (const game of ['zeroHour', 'generals'] as const) {
    mkdirSync(join(folder, game))
    for (const name of missingArchives(game, [])) writeFileSync(join(folder, game, name), 'x')
  }
  context.after(() => rmSync(folder, { recursive: true }))
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch({ args: ['--enable-unsafe-swiftshader'] }))
  if (!browser) return
  const { address, server } = await serve(0)
  context.after(async () => {
    await browser.close()
    server.close()
    server.closeAllConnections()
  })
  const page = await browser.newPage()
  await page.goto(`${address.replace('localhost', '127.0.0.1')}goabcde#ready-1-2`)
  await page.locator('#folder').setInputFiles(folder)
  const check = page.locator('#play')
  await check.waitFor()
  equal(await check.innerText(), 'Check my computer')
  await check.click()
  await page.locator('.check h2', { hasText: 'Not yet.' }).waitFor({ timeout: 90_000 })
  const rows = await page.locator('.check li').allInnerTexts()
  match(rows.find(row => row.startsWith('Your game'))!, /Damaged: Gensec\.big, GensecZH\.big, /)
  match(rows.find(row => row.startsWith('Your line'))!, /Good: \d+ ms/)
  match(rows.find(row => row.startsWith('A large battle'))!, /The game does not run/)
  equal(await page.locator('.check button').count(), 0)
})

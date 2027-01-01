// Browsers that keep something from a page. With all cookies blocked it has no storage at all, and the question for it is an error. And Firefox can hand out noise in place of what the page has drawn.

import { equal, match } from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { chromium, firefox } = await import('playwright')
const { serve } = await import('../../tools/page.ts')

const ARCHIVES = ['INI', 'Window', 'W3D', 'Textures', 'Terrain', 'Maps', 'Gensec', 'Music']

test('without any storage the game is found and begins', async context => {
  const folder = mkdtempSync(join(tmpdir(), 'blocked-'))
  mkdirSync(join(folder, 'profile', 'Default'), { recursive: true })
  writeFileSync(join(folder, 'profile', 'Default', 'Preferences'), JSON.stringify({ profile: { default_content_setting_values: { cookies: 2 } } }))
  const browser = await startOrSkip(context, 'chromium', () => chromium.launchPersistentContext(join(folder, 'profile'), { channel: 'chromium', args: ['--enable-unsafe-swiftshader'] }))
  if (!browser) return
  const { address, server } = await serve(0)
  context.after(async () => {
    await browser.close()
    server.close()
    server.closeAllConnections()
    rmSync(folder, { recursive: true })
  })
  mkdirSync(join(folder, 'game'))
  for (const name of ARCHIVES) writeFileSync(join(folder, 'game', `${name}.big`), 'x')
  const page = await browser.newPage()
  await page.goto(address)
  equal(await page.evaluate(() => {
    try {
      return typeof localStorage
    } catch (error) {
      return (error as Error).name
    }
  }), 'SecurityError')
  await page.locator('#choose').waitFor({ timeout: 10_000 })
  await page.locator('#folder').setInputFiles(join(folder, 'game'))
  await page.locator('#first').click({ timeout: 10_000 })
  // These archives are none, and that is what the game says.
  await page.locator('#note', { hasText: /./ }).waitFor({ timeout: 60_000 })
  match(await page.locator('#note').innerText(), /^Damaged: Gensec\.big, INI\.big, /)
})

test('where a page cannot read what it has drawn, as in LibreWolf, it says so and begins no game without a readable word', async context => {
  const browser = await startOrSkip(context, 'firefox', () => firefox.launch({ firefoxUserPrefs: { 'privacy.resistFingerprinting': true } }))
  if (!browser) return
  const { address, server } = await serve(0)
  context.after(async () => {
    await browser.close()
    server.close()
    server.closeAllConnections()
  })
  const page = await browser.newPage()
  await page.goto(address)
  await page.locator('#note', { hasText: 'privacy.resistFingerprinting' }).waitFor({ timeout: 20_000 })
  equal(await page.locator('#choose').isDisabled(), true)
})

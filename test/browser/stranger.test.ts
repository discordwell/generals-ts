// What the start page says to somebody who knows nothing, when something is not as it should be: always what it is and what to do, and the same whether he has chosen a folder or the program on his machine has found it (tools/host).

import { deepEqual, doesNotMatch, equal, match, notDeepEqual } from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { findGames, type Game, missingArchives, NO_GAME } from '../../src/browser/page/folders.ts'
import { GIVES, MADE_FOR, NAME, OURS } from '../../src/name.ts'
import { writeBig } from '../../tools/guests/big.ts'
import { shareFiles } from '../../tools/host/files.ts'
import { startOrSkip } from './start.ts'

const { chromium, devices } = await import('playwright')
const { filesIn, serve } = await import('../../tools/page.ts')

const gameIn = (folder: string, game: Game): string[] => [...missingArchives(game, []), 'Data/Scripts/SkirmishScripts.scb'].map(name => `${folder}/${name}`)
const ZERO_HOUR = gameIn('Zero Hour', 'zeroHour'), GENERALS = gameIn('Generals', 'generals')
const COPIES = {
  'only Zero Hour': ZERO_HOUR,
  'only Generals': GENERALS,
  'without models': [...ZERO_HOUR.filter(path => !path.endsWith('W3DZH.big')), ...GENERALS],
  'saved games': ['Command and Conquer Generals Zero Hour Data/Options.ini'],
  'holidays': ['holiday.jpg'],
  'unpatched': [...ZERO_HOUR, 'Zero Hour/EnglishZH.big', ...GENERALS],
}

test('each copy that is not whole, in each way in which the page can come to it', async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch({ args: ['--enable-unsafe-swiftshader'] }))
  if (!browser) return
  const { address, server } = await serve(0)
  const root = mkdtempSync(join(tmpdir(), 'stranger-'))
  const closing: (() => void)[] = []
  context.after(async () => {
    await browser.close()
    for (const close of closing) close()
    server.close()
    server.closeAllConnections()
    rmSync(root, { recursive: true })
  })
  for (const [name, paths] of Object.entries(COPIES)) for (const path of paths) {
    mkdirSync(dirname(join(root, name, path)), { recursive: true })
    writeFileSync(join(root, name, path), path.endsWith('EnglishZH.big') ? writeBig([{ name: 'Data\\English\\generals.csf', content: 'x' }]) : path.endsWith('.big') ? writeBig([{ name: 'Art\\Textures\\x.dds', content: 'x'.repeat(40) }]) : path.endsWith('Options.ini') ? 'IPAddress = 0\n' : 'x')
  }

  const open = async (url: string) => {
    const page = await (await browser.newContext()).newPage()
    await page.addInitScript(`Object.defineProperty(navigator, 'platform', { get: () => 'Win32' })`)
    await page.goto(url)
    return page
  }
  /** What the line says in the end: another sentence may come behind the first. */
  const line = async (page: Awaited<ReturnType<typeof open>>): Promise<string> => {
    await page.locator('#note', { hasText: /^(?!Looking)./ }).waitFor()
    await page.waitForTimeout(700)
    return page.locator('#note').innerText()
  }
  const chosen = async (copy: keyof typeof COPIES, url = address): Promise<string> => {
    const page = await open(url)
    await page.locator('#choose').waitFor()
    await page.locator('#folder').setInputFiles(join(root, copy))
    return line(page)
  }
  const found = async (copy: keyof typeof COPIES): Promise<string> => {
    const games = findGames(filesIn(join(root, copy)))
    for (const game of ['zeroHour', 'generals'] as const) games[game] = games[game]?.filter(({ path }) => /^[^/]+\.big$/i.test(path)) ?? null // As tools/host/games.ts hands them out.
    const share = await shareFiles(games, new URL(address).origin)
    closing.push(() => share.close())
    return line(await open(`${address}#${share.ticket()}`))
  }

  for (const way of [chosen, found]) {
    match(await way('only Zero Hour'), /^Zero Hour needs Generals too\./)
    match(await way('without models'), /^Missing: W3DZH\.big\./)
    match(await way('only Generals'), /^Only Generals is here\./)
  }
  const room = `${address.replace('localhost', '127.0.0.1')}goabcde`
  match(await chosen('only Generals', room), /^This room plays Zero Hour, and only Generals was found\. Choose /)
  match(await chosen('holidays'), /^No game in that folder\. .*steamapps\\common/)
  match(await chosen('saved games'), /^Added: Zero Hour medals\. .*steamapps\\common/)

  // What a visitor reads first: our name and what it is for, and above it the sentence of Electronic Arts.
  const fresh = await open(address)
  equal(await fresh.title(), NAME)
  equal(await fresh.getByRole('heading', { name: NAME, exact: true }).isVisible(), true)
  equal(await fresh.locator('#madeFor').innerText(), MADE_FOR)
  equal(await fresh.locator('#gives').innerText(), GIVES)
  equal((await fresh.locator('#start').innerText()).startsWith('EA has not endorsed and does not support this product.'), true)
  equal((await (await fetch(new URL('app.webmanifest', address))).json() as { name: string }).name, NAME)

  const played = await open(address)
  await played.locator('#folder').setInputFiles(join(root, 'only Generals'))
  await played.locator('#ownOpen').click()
  await played.locator('#ownNote', { hasText: /^Nothing is saved yet\. Add / }).waitFor()
  // A browser that translates the page puts its own words into the buttons. The first click on Delete asks all the same.
  await played.locator('#ownFiles').setInputFiles(join(root, 'saved games', COPIES['saved games'][0]!))
  const remove = played.locator('#ownList button').last()
  await remove.evaluate(button => void (button.innerHTML = '<font>Löschen</font>'))
  await remove.click()
  await played.waitForTimeout(300)
  equal(await remove.innerText(), 'Sure?')
  await remove.click()
  await played.locator('#ownNote', { hasText: /^Nothing is saved yet\. Add / }).waitFor()

  // The program has looked everywhere and found nothing.
  const page = await open(`${address}#${NO_GAME}`)
  match(await line(page), /^No game was found on this computer\. .*Find my game/)
  doesNotMatch(page.url(), /~/)
  // Whoever has bought it there hears where it lies.
  await page.locator('#noFiles').click()
  match(await page.locator('#help').innerText(), /C:\\Program Files \(x86\)\\Steam\\steamapps\\common/)
  await page.keyboard.press('Escape')

  // While the browser's own window is open, and behind Cancel.
  const asked = await open(address)
  await asked.evaluate(`window.showDirectoryPicker = () => new Promise((_, reject) => { window.cancel = () => reject(new DOMException('', 'AbortError')) })`)
  await asked.locator('#choose').click()
  match(await line(asked), /press Cancel there/)
  await asked.evaluate('window.cancel()')
  await asked.locator('#note', { hasText: 'choose it once more and press Upload' }).waitFor()

  // A copy from the discs plays alone and in no room, and a guest hears it before he loads the game.
  match(await chosen('unpatched', room), /^Your Zero Hour seems to lack its last patch, 1\.04, which this room needs\. Where is it\?$/)
  const byHimself = await open(address)
  await byHimself.locator('#folder').setInputFiles(join(root, 'unpatched'))
  await byHimself.locator('#play').waitFor()
  await byHimself.waitForTimeout(700)
  equal(await byHimself.locator('#note').innerText(), '')
  // The window goes by the game that runs in it, and behind it by both again.
  await byHimself.locator('#play').click()
  await byHimself.waitForFunction(name => document.title === name, OURS.zeroHour)
  await byHimself.locator('#start').waitFor()
  equal(await byHimself.title(), NAME)

  // Friends send the link to a telephone first. Nobody can play there, and the program of the game is not fetched over its line.
  const scripts = (page: Awaited<ReturnType<typeof open>>): Promise<string[]> => page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name).filter(name => /\/(worker|rust)\b/.test(name)))
  const phone = await (await browser.newContext(devices['Pixel 7'])).newPage()
  await phone.goto(room)
  match(await line(phone), /^This game runs on a computer, not on a phone or a tablet\. Open this link there\.\s+Copy link$/)
  deepEqual(await scripts(phone), [])
  // Where the phone has a window for it he sends the link to himself. He reads that before he presses Find my game, which leads to nothing there, also when he holds it sideways.
  const sideways = await (await browser.newContext(devices['Pixel 7 landscape'])).newPage()
  await sideways.addInitScript('navigator.share = async what => void (window.sent = what)')
  await sideways.goto(room)
  match(await line(sideways), /Open this link there\.\s+Send link$/)
  await sideways.locator('#note button').click()
  deepEqual(await sideways.evaluate('window.sent'), { title: NAME, url: room })
  // The same without a room, where one line more stands above it.
  for (const url of [room, address]) {
    await sideways.goto(url)
    await line(sideways)
    const { y, height } = (await sideways.locator('#note').boundingBox())!
    equal(y + height <= sideways.viewportSize()!.height && y + height <= (await sideways.locator('#choose').boundingBox())!.y, true)
  }
  notDeepEqual(await scripts(played), [])

  // A laptop whose browser shows all at 150 %: what one has to press is in sight, on the page and in its windows.
  const low = await (await browser.newContext({ viewport: { width: 911, height: 440 } })).newPage()
  const isInSight = (css: string): Promise<boolean> => low.locator(css).evaluate(button => {
    const { top, bottom } = button.getBoundingClientRect()
    return top >= 0 && bottom <= innerHeight
  })
  await low.goto(address)
  await low.locator('#choose').waitFor()
  equal(await isInSight('#choose'), true)
  await low.locator('#folder').setInputFiles(join(root, 'only Generals'))
  await low.locator('#choices').click()
  equal(await isInSight('#settings .main'), true)
  // The list of the extra keys is there as long as they are.
  await low.locator('#keys').waitFor()
  await low.locator('[name=moreKeys]').uncheck()
  equal(await low.locator('#keys').isVisible(), false)

  // Somebody has opened the page in the unpacked folder by a double click.
  const file = join(root, 'index.html')
  writeFileSync(file, await (await fetch(address)).text())
  const alone = await open(pathToFileURL(file).href)
  match(await line(alone), /host\.cmd.*host\.sh/)
  equal(await alone.locator('#choose').isVisible(), false)
})

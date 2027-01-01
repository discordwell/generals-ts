// Each shape in which people have the game (shapes.ts): what the page says to it, whether it plays, and whether a room takes it beside a plain copy.
//
//   node tools/guests/copies.ts FOLDER [NAME ...]    FOLDER holds both games, whole. Without names it tries all
//   --texts FOLDER    the texts of other languages (shapes.ts, translate)
//   --rust 1          the logic is the engine in Rust
//   --game            then a robot plays a whole game with each, by mouse, from the start page to the score screen (tools/robot.ts). Behind -- stand more words for it
//   --make FOLDER     only makes the one NAME there, for other tools
//   --place FOLDER    where the copies are made: on the same disk as the games
//
// It needs a real copy, so it runs at home and never at GitHub.

import { spawn } from 'node:child_process'
import { mkdirSync, realpathSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { chromium, type Page } from 'playwright'
import { serve } from '../page.ts'
import { Copy, type Shape, SHAPES } from './shapes.ts'

const { values: options, positionals: [from, ...given] } = parseArgs({ allowPositionals: true, options: { texts: { type: 'string' }, rust: { type: 'string' }, game: { type: 'boolean', default: false }, make: { type: 'string' }, place: { type: 'string' } } })
if (!from) throw new Error('usage: node tools/guests/copies.ts FOLDER [NAME ...], see the head of this file')
const more = process.argv.includes('--') ? process.argv.slice(process.argv.indexOf('--') + 1) : []
const wanted = given.filter(name => !more.includes(name))
if (options.make) {
  SHAPES[wanted[0] ?? 'Steam']!.make(new Copy(from, resolve(options.make)), options.texts && resolve(options.texts))
  process.exit()
}
const place = join(resolve(options.place ?? dirname(realpathSync(from))), `copy-${process.pid}`), pictures = 'build/copies'
mkdirSync(pictures, { recursive: true })

const { address, server } = await serve(0)
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const words = options.rust ? `?rust&threads=${options.rust}` : ''

interface Seen {
  said: string
  /** What a room compares. Null: it did not play. */
  files: string | null
  faults: string[]
}
async function look(page: Page, name: string, shape: Shape): Promise<Seen> {
  const faults: string[] = []
  page.on('pageerror', error => faults.push(String(error).slice(0, 300)))
  page.on('console', message => message.type() === 'error' && faults.push(message.text().slice(0, 300)))
  await page.goto(address + words, { timeout: 300_000 }) // A machine with much to do builds the page for long.
  await page.waitForFunction('window.isStarted')
  await page.setInputFiles('#folder', place)
  await page.waitForFunction(`document.querySelector('#area').ariaBusy === 'false'`, null, { timeout: 120_000 })
  await page.waitForTimeout(2000) // The line about the copy comes behind the search.
  const said = (await page.locator('#note').innerText()).replaceAll('\n', ' ')
  if (shape.presses) await page.locator('#note button', { hasText: shape.presses }).click()
  if (!(await page.locator('#play').isVisible())) return { said, files: null, faults }
  await page.locator('#play').click()
  const end = await page.waitForFunction(`!document.querySelector('#start').hidden && 'stopped' || document.querySelector('#progress').hidden && 'plays'`, null, { timeout: 400_000 }).then(handle => handle.jsonValue(), () => 'nothing for long')
  if (end !== 'plays') return { said: `${said} [${end}: ${await page.locator('#note').innerText()}]`, files: null, faults: [...faults, String(await page.evaluate('window.failure ?? ""')).split('\n')[0]!] }
  const files = await page.evaluate(`ask('(async () => { while (!Engine.G.TheWritableGlobalData?.m_iniCRC) await new Promise(done => setTimeout(done, 200)); return Engine.ownFiles() })()')`) as string
  // Past the films, and then a window with many words in it.
  for (let i = 0; i < 60 && !(await page.evaluate(`ask('Engine.G.TheShell.isShellActive() && !Engine.G.TheDisplay.isMoviePlaying() && Engine.G.TheShell.top() !== null')`)); i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(1000)
  }
  await page.evaluate(`ask('void Engine.G.TheShell.push("Menus/SkirmishGameOptionsMenu.wnd")')`)
  // The window slides in, slowly on a machine that has much to do.
  await page.waitForFunction(`ask('!!Engine.SkirmishGameOptionsMenuFile?.parentSkirmishGameOptions && Engine.G.TheTransitionHandler.isFinished()')`, null, { timeout: 60_000, polling: 1000 }).catch(() => {})
  await page.waitForTimeout(4000)
  await page.screenshot({ path: join(pictures, `${name.replaceAll(/[^a-z]+/gi, '-')}.png`) })
  return { said, files, faults }
}

/** The last words of the robot: how the game ended, and what he would call a fault. */
const playWhole = (name: string): Promise<string[]> => new Promise(done => {
  const child = spawn(process.execPath, ['tools/robot.ts', place, '--by-hand', ...(SHAPES[name]!.presses ? ['--mods'] : []), '--out', join(pictures, name.replaceAll(/[^a-z]+/gi, '-')), ...(options.rust ? ['--rust', options.rust] : []), ...more], { stdio: ['ignore', 'pipe', 'inherit'] })
  const lines: string[] = []
  createInterface(child.stdout).on('line', line => lines.push(line))
  child.on('close', status => done([...lines.filter(line => /^army |kinds of faults|^  \d+ times|^not there yet|Error|time is up|has ended/.test(line)).map(line => line.slice(0, 400)), `ended with ${status}`]))
})

let plain: string | null = null
let hasFailed = false
for (const name of ['Steam', ...(wanted.length > 0 ? wanted : Object.keys(SHAPES)).filter(name => name !== 'Steam')]) {
  const shape = SHAPES[name]
  if (!shape) throw new Error(`no shape has the name ${name}: ${Object.keys(SHAPES).join(', ')}`)
  shape.make(new Copy(from, place), options.texts && resolve(options.texts))
  const context = await browser.newContext({ viewport: { width: 1000, height: 640 } }), { said, files, faults } = await look(await context.newPage(), name, shape)
  await context.close()
  plain ??= files
  const wrong = [
    !(shape.says ?? /^$/).test(said) && 'says something else',
    (files === null) !== (shape.isStopped ?? false) && (files === null ? 'does not play' : 'plays'),
    files !== null && (files !== plain) !== (shape.isOther ?? false) && `a room would ${files === plain ? '' : 'not '}take it`,
  ].filter(Boolean)
  hasFailed ||= wrong.length > 0
  console.log(`${wrong.length > 0 ? 'NO ' : 'yes'} ${name}: ${wrong.join(', ') || 'as it should be'} | says "${said}" | ${files ?? 'not played'}${faults.length > 0 ? ` | ${[...new Set(faults)].slice(0, 3).join(' / ')}` : ''}`)
  if (options.game && files !== null) for (const line of await playWhole(name)) console.log(`      ${line}`)
}
await browser.close()
server.close()
rmSync(place, { recursive: true, force: true })
process.exitCode = hasFailed ? 1 : 0

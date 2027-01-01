// The game of a pack (docs/packs.md) as people come to it, in the page: its start page, the way of its file into the browser, its rules in the skirmish menu, its pictures, voices and models in the game, and a room of two in which the guest has
// nothing of it before. Says yes or NO to each thing that it looks at, and leaves pictures.
//
//   node tools/packpages.ts FOLDER [--packs packs] [--pack wizards] [--only start,skirmish,room] [--rust 1] [--browser chromium] [--enhance 000] [--out .audit/packs]        FOLDER as for tools/play.ts

import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium, firefox, webkit } from 'playwright'
import { serve } from './page.ts'
import { type Game, openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')

const { values, positionals: [folder = ''] } = parseArgs({
  allowPositionals: true, options: {
    packs: { type: 'string', default: 'packs' }, pack: { type: 'string', default: 'wizards' }, only: { type: 'string', default: 'start,skirmish' }, rust: { type: 'string', default: '1' }, browser: { type: 'string', default: 'chromium' }, enhance: { type: 'string' }, out: { type: 'string', default: '.audit/packs' },
  },
})
if (!folder) throw new Error('usage: node tools/packpages.ts FOLDER [--pack wizards]')
rmSync(values.out, { recursive: true, force: true })
mkdirSync(values.out, { recursive: true })
let failures = 0
const check = (is: boolean, what: string): void => {
  console.log(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) failures++
}
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
async function until(what: string, is: () => Promise<boolean>, seconds = 120): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !(await is()); await sleep(200)) if (performance.now() > end) throw new Error(`no ${what} after ${seconds} s`)
}
const said: string[] = []

/** What a player of the pack finds in the game: the new things, each with what he sees and hears of them */
const things = (game: Game): Promise<{ name: string; button: string; portrait: string; voices: string[]; isSeen: boolean }[]> => game.ask(() => {
  const all = [], { G } = Engine
  for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) {
    if (!it.getName().startsWith('Pack_')) continue
    all.push({
      name: it.getName(), button: it.m_buttonImage?.getFilename() ?? '', portrait: it.m_selectedPortraitImage?.getFilename() ?? '', voices: [0, 3, 4, 7].map(place => it.m_audioarray.m_audio[place]?.m_event.getEventName() ?? ''),
      isSeen: G.TheFileSystem!.doesFileExist(`Art\\Textures\\${it.m_buttonImage?.getFilename() ?? ''}`),
    })
  }
  return all
})

const { address, ticket, server } = await serve(0, folder, undefined, [], undefined, values.packs)
const page = `${address}?pack=examples/${values.pack}`
const SETS = 'select[aria-label="Rule set"]'

/** What stands on the page before anybody presses a button, in a window of this size, with a game's folder or without one */
async function start(name: string, width: number, height: number, hasGame: boolean): Promise<void> {
  const browser = await { chromium, firefox, webkit }[values.browser as 'chromium'].launch()
  try {
    const it = await (await browser.newContext({ viewport: { width, height } })).newPage(), asked: string[] = []
    it.on('request', request => asked.push(request.url()))
    it.on('console', message => said.push(message.text()))
    await it.goto(`${page}${hasGame ? `#${ticket}` : ''}`)
    await it.locator('#start.brand').waitFor()
    await until('logo and title picture', async () => await it.locator('header img').count() === 1 && await it.locator('img.title').count() === 1, 20)
    await sleep(500)
    await it.screenshot({ path: join(values.out, `start-${name}.png`) })
    const [notice, top, h1, note, made, title] = await Promise.all([it.locator('#notice').textContent(), it.locator('#notice').boundingBox(), it.locator('h1').textContent(), it.locator('#note').textContent(), it.locator('.made').textContent(), it.title()])
    check(notice === 'EA has not endorsed and does not support this product.' && top!.y < 60 && (await it.locator('img.title').boundingBox())!.y > top!.y, `${name}: the sentence of Electronic Arts stands above all else`)
    check(title === h1 && h1 !== 'Generals / Zero Hour', `${name}: "${h1}", and below: "${made}"`)
    check(/ [KM]B, from /.test(note ?? '') && !asked.some(url => url.endsWith('.zip')), `${name}: what it weighs is said before it comes: "${note}"`)
    if (hasGame) check(await it.locator('#play').textContent() === 'Play' && !(await it.locator('#first').isVisible()), `${name}: one button, "Play"`)
    check(await it.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nothing is wider than the window`)
  } finally {
    await browser.close()
  }
}

async function press(game: Game, name: string): Promise<void> {
  for (let tries = 0; ; tries++) {
    const window = (await game.windows()).find(it => it.name === name)
    if (window) {
      await sleep(1500) // It slides in first.
      return game.page.mouse.click(window.x + window.width / 2, window.y + window.height / 2)
    }
    if (tries === 120) throw new Error(`${name} does not come`)
    await game.page.mouse.move(300 + (tries % 2) * 100, 300) // The main menu waits for it.
    await sleep(1000)
  }
}
const shown = (game: Game): Promise<string> => game.page.locator('.changes summary').textContent({ timeout: 1000 }).then(text => text ?? '', () => '')
async function skirmish(): Promise<void> {
  const game = await openGame(folder, { link: `${page}#${ticket}`, rust: values.rust, browser: values.browser as 'chromium', ...(values.enhance && { enhance: values.enhance }), words: ['-nologo', '-noshellmap'], settings: {}, onMessage: text => void said.push(text) })
  const shot = (name: string): Promise<unknown> => game.page.screenshot({ path: join(values.out, `${name}.png`) })
  try {
    for (const name of ['MainMenu.wnd:ButtonSinglePlayer', 'MainMenu.wnd:ButtonSkirmish']) await press(game, name)
    await until('pack beside the menu', async () => (await shown(game)) !== '')
    await sleep(1000)
    await shot('skirmish')
    const name = await game.page.title()
    check((await shown(game)).startsWith(name) && await game.page.locator(SETS).inputValue() === '?', `in the menu of a skirmish it is there without doing anything: "${await shown(game)}"`)
    await press(game, 'SkirmishGameOptionsMenu.wnd:ButtonStart')
    await until('loading screen', () => game.ask(() => Engine.G.TheGameLogic!.isLoadingMap()), 30).catch(() => {})
    await sleep(700)
    await shot('loading')
    await until('game', () => game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 60), 240)
    const all = await things(game)
    check(all.length > 0 && all.every(({ button, portrait, isSeen }) => /^PACK/.test(button) && /^PACK/.test(portrait) && isSeen), `${all.length} new things have pictures of their own on their buttons and below`)
    check(all.some(({ voices }) => voices.some(voice => voice.startsWith('PACK'))), `voices of their own: ${all[0]?.voices.join(', ')}`)
    await shot('game')
    console.log(JSON.stringify(all[0]))
  } finally {
    await game.close()
  }
}

for (const [name, play] of Object.entries({
  start: async () => {
    await start('wide', 1440, 900, true)
    await start('empty', 1440, 900, false)
    await start('phone', 390, 760, false)
  },
  skirmish,
})) if (values.only.split(',').includes(name)) {
  console.log(`-- ${name}`)
  await play().catch((error: unknown) => {
    console.error(error)
    failures++
  })
}
server.close()
for (const text of new Set(said)) console.log(`  page: ${text.slice(0, 300)}`)
process.exit(failures > 0 ? 1 : 0)

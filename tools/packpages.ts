// The game of a pack (docs/packs.md) as people come to it, in the page: its start page, the way of its file into the browser, its rules in the skirmish menu, its pictures, voices and models in the game, and a room of two in which the guest has
// nothing of it before. Says yes or NO to each thing that it looks at, and leaves pictures.
//
//   node tools/packpages.ts FOLDER [--packs packs] [--pack wizards] [--only start,github,mine,sent,skirmish,room] [--rust 1] [--browser chromium] [--enhance 000] [--out .audit/packs]        FOLDER as for tools/play.ts

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium, firefox, type Page, webkit } from 'playwright'
import { NAME } from '../src/name.ts'
import { packFile } from '../src/packs/pack.ts'
import { filesOf } from './pack.ts'
import { packFiles, serve } from './page.ts'
import { type Game, openGame } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')

const { values, positionals: [folder = ''] } = parseArgs({
  allowPositionals: true, options: {
    packs: { type: 'string', default: 'packs' }, pack: { type: 'string', default: 'wizards' }, only: { type: 'string', default: 'start,skirmish' }, rust: { type: 'string', default: '1' }, browser: { type: 'string', default: 'chromium' }, enhance: { type: 'string' }, wait: { type: 'string', default: '12' }, out: { type: 'string', default: '.audit/packs' },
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
    check(title === h1 && h1 !== NAME, `${name}: "${h1}", and below: "${made}"`)
    check(/ [KM]B, from /.test(note ?? '') && !asked.some(url => url.endsWith('.zip')), `${name}: what it weighs is said before it comes: "${note}"`)
    if (hasGame) check(await it.locator('#play').textContent() === 'Play' && !(await it.locator('#first').isVisible()), `${name}: one button, "Play"`)
    check(await it.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nothing is wider than the window`)
  } finally {
    await browser.close()
  }
}

/** From the repository of an author, which this browser takes for GitHub's: what it asks there, what it does with a file that is not the one that was promised, and a second visit without any line. */
async function github(): Promise<void> {
  const files = new Map([...packFiles(values.packs)].filter(([name]) => name.startsWith(`pack-${values.pack}-`)).map(([name, bytes]) => [name.slice(`pack-${values.pack}-`.length), Buffer.from(bytes)]))
  const browser = await { chromium, firefox, webkit }[values.browser as 'chromium'].launch()
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } }), asked: { file: string; referer: string }[] = []
    let isOpen = true, isOther = false
    await context.route('https://raw.githubusercontent.com/**', route => {
      const url = new URL(route.request().url()), file = url.pathname.replace('/some-body/wizard.wars/HEAD/', '')
      asked.push({ file, referer: route.request().headers().referer ?? '' })
      const bytes = files.get(file)
      if (!isOpen) return route.abort()
      if (!bytes) return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } })
      return route.fulfill({ body: isOther && file.endsWith('.zip') ? Buffer.concat([bytes.subarray(0, -1), Buffer.of(1)]) : bytes, headers: { 'access-control-allow-origin': '*' } })
    })
    const visit = async (pack: string): Promise<Page> => {
      const it = await context.newPage()
      await it.goto(`${address}?pack=${pack}#${ticket}`)
      return it
    }
    const nowhere = await visit('some-body/nothing')
    await until('word about a pack that is not there', async () => /There is no pack at some-body\/nothing/.test(await nowhere.locator('#note').textContent() ?? ''), 20)
    check(true, `an address without a pack says so: "${await nowhere.locator('#note').textContent()}"`)
    await nowhere.close()

    const it = await visit('some-body/wizard.wars')
    await it.locator('#start.brand img.title').waitFor()
    check(/^\d.* MB, from github\.com\/some-body\/wizard\.wars$/.test(await it.locator('#note').textContent() ?? ''), `what it weighs, and from where: "${await it.locator('#note').textContent()}"`)
    check(await it.locator('.made a').getAttribute('href') === 'https://github.com/some-body/wizard.wars', 'at the foot its name leads to its author')
    isOther = true
    await it.locator('#play').click()
    await until('word about a file that is another one', async () => /did not come/.test(await it.locator('#note').textContent() ?? ''), 30)
    check(await it.locator('#start').isVisible(), `a file with another sum is not played: "${await it.locator('#note').textContent()}"`)
    isOther = false
    await it.locator('#play').click()
    await until('game', async () => (await it.locator('#stage').isVisible()) && (await it.locator('#progress').isHidden()), 120)
    check(asked.every(({ referer }) => referer === ''), `it is asked for ${asked.length} files, and never hears from which page: ${[...new Set(asked.map(({ file }) => file))].join(', ')}`)
    await it.close({ runBeforeUnload: false })

    const before = asked.length
    isOpen = false
    const again = await visit('some-body/wizard.wars')
    await again.locator('#start.brand').waitFor()
    await sleep(500)
    check(!/MB/.test(await again.locator('#note').textContent() ?? ''), 'the next time it is here already, also when GitHub does not answer')
    await again.locator('#play').click()
    await until('game', async () => (await again.locator('#stage').isVisible()) && (await again.locator('#progress').isHidden()), 120)
    check(!asked.slice(before).some(({ file }) => file.endsWith('.zip')), 'and is played without any line')
  } finally {
    await browser.close()
  }
}

/** The door for authors, ?pack=mine: a folder and a ZIP of his own disk, one of them broken. */
async function mine(): Promise<void> {
  const browser = await { chromium, firefox, webkit }[values.browser as 'chromium'].launch(), source = join(values.packs, values.pack), broken = join(values.out, 'broken'), zip = join(values.out, 'mine.zip')
  try {
    cpSync(source, broken, { recursive: true })
    writeFileSync(join(broken, 'pack.json5'), readFileSync(join(source, 'pack.json5'), 'utf8').replace('says:', 'sayz:'))
    writeFileSync(zip, packFile(filesOf(source)))
    const it = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), asked: string[] = []
    await it.addInitScript(() => delete window.showDirectoryPicker)
    it.on('request', request => asked.push(request.url()))
    it.on('console', message => said.push(message.text()))
    await it.goto(`${address}?pack=mine#${ticket}`)
    const choose = async (name: string, path: string): Promise<void> => {
      const choosing = it.waitForEvent('filechooser')
      await it.locator('#note button', { hasText: name }).click()
      await (await choosing).setFiles(path)
    }
    await it.locator('#note button', { hasText: 'Open ZIP' }).waitFor()
    await it.screenshot({ path: join(values.out, 'mine-empty.png') })
    await choose('Open folder', broken)
    await it.locator('dialog .wrong').first().waitFor()
    check(/pack\.json5, line \d+: .*sayz.*says\?/.test(await it.locator('dialog .wrong').first().textContent() ?? ''), `a mistake is told by file and line: "${await it.locator('dialog .wrong').first().textContent()}"`)
    await it.screenshot({ path: join(values.out, 'mine-mistake.png') })
    await it.locator('dialog[open] .main').click()
    await choose('Open ZIP', zip)
    await it.locator('#start.brand img.title').waitFor()
    await it.screenshot({ path: join(values.out, 'mine.png') })
    check(await it.title() !== NAME && !(await it.locator('dialog[open]').count()), `the ZIP is a game at once: "${await it.title()}"`)
    await choose('Open folder', source)
    await sleep(1000)
    check(await it.locator('header img').count() === 1 && await it.locator('.made').count() === 1 && await it.locator('.says').count() === 1, 'and chosen once more it stands there once')
    await it.locator('#play').click()
    await it.locator('#stage').waitFor()
    await until('game', async () => (await it.locator('#progress').isHidden()), 120)
    check(!asked.some(url => /githubusercontent|pack-/.test(url)), 'Play begins it, and nobody was asked for anything of it over the net')
  } finally {
    await browser.close()
  }
}

/** The door for a friend, ?pack=sent: the file that he has got, and the next evening without it. And who drops it onto the usual page comes to the same place. */
async function sent(): Promise<void> {
  const browser = await { chromium, firefox, webkit }[values.browser as 'chromium'].launch(), zip = resolve(values.out, 'sent.zip')
  try {
    writeFileSync(zip, packFile(filesOf(join(values.packs, values.pack))))
    const newPage = async (words: string): Promise<Page> => {
      const it = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
      it.on('console', message => said.push(message.text()))
      await it.goto(`${address}${words}#${ticket}`)
      return it
    }
    const it = await newPage('?pack=sent'), note = it.locator('#note')
    await note.getByText('Or drop it onto this page').waitFor()
    await it.screenshot({ path: join(values.out, 'sent-empty.png') })
    const choosing = it.waitForEvent('filechooser')
    await it.locator('#play', { hasText: 'Open the file you were sent' }).click()
    await (await choosing).setFiles(zip)
    await it.locator('#start.brand').waitFor()
    const name = await it.title()
    await sleep(500)
    await it.reload()
    await it.locator('#start.brand').waitFor()
    check(name !== NAME && await it.title() === name, `a friend opens the file, and it is there again the next evening: "${name}", ${await note.textContent()}`)
    await it.screenshot({ path: join(values.out, 'sent.png') })
    await it.locator('#play').click()
    await until('game', async () => (await it.locator('#stage').isVisible()) && (await it.locator('#progress').isHidden()), 120)
    check(true, 'and he plays it')
    if (existsSync(join(values.packs, values.pack, 'campaign.json5'))) {
      const friends = it.locator('.campaign button', { hasText: 'With friends' })
      await until('list of missions', async () => await friends.isVisible() || (await it.keyboard.press('Escape'), false)) // Behind the films
      await friends.click()
      const room = it.locator('section.crew'), chosen = room.locator('select').first()
      await room.waitFor({ timeout: 60_000 })
      check(await chosen.evaluate(select => (select as HTMLSelectElement).selectedOptions[0]?.text) === name && await it.getByRole('button', { name: 'Copy link' }).first().isVisible(), `"With friends" is a room with his campaign in it: ${await chosen.locator('option').count()} campaigns, and a link`)
      await sleep(1500)
      await it.screenshot({ path: join(values.out, 'sent-friends.png') })
      const friend = await newPage(new URL(it.url()).pathname.slice(1)), his = friend.locator('section.crew select').first()
      await friend.locator('#play', { hasText: 'Join' }).click()
      await his.waitFor({ timeout: 120_000 })
      await until('campaign of the room', async () => await his.evaluate(select => (select as HTMLSelectElement).selectedOptions[0]?.text) === name, 60)
      check(true, 'who comes by the link of that room has the campaign from the host, and has opened no file')
      await friend.close({ runBeforeUnload: false })
    }
    await it.close({ runBeforeUnload: false })

    const stranger = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
    await stranger.goto(`${address}?pack=sent`)
    await stranger.locator('#note button', { hasText: 'Open it' }).waitFor()
    await stranger.screenshot({ path: join(values.out, 'sent-stranger.png') })
    check(await stranger.locator('#choose').isVisible(), `who has no folder of the game here yet is asked for both: "${await stranger.locator('#note').textContent()}"`)

    if (values.browser !== 'chromium') return // Playwright drops files into no other one.
    const plain = await newPage(''), session = await plain.context().newCDPSession(plain)
    await plain.locator('#play').waitFor()
    for (const type of ['dragEnter', 'dragOver', 'drop'] as const) await session.send('Input.dispatchDragEvent', { type, x: 640, y: 400, data: { items: [], files: [zip], dragOperationsMask: 1 } })
    await plain.locator('#start.brand').waitFor()
    await sleep(500)
    await plain.reload()
    await plain.locator('#start.brand').waitFor()
    check(await plain.title() === name, 'dropped onto the usual page it stays too')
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
const play = (game: Game): Promise<{ map: string; cash: number; seats: string; title: string }> => game.ask(() => {
  const { G, GadgetStaticTextGetText, NAMEKEY } = Engine, it = G.TheLAN?.GetMyGame() ?? G.TheSkirmishGameInfo!
  return {
    map: it.getMap(), cash: it.getStartingCash().countMoney(), seats: [0, 1, 2, 3, 4, 5, 6, 7].map(i => it.getConstSlot(i)!).map(slot => (slot.isHuman() ? 'H' : slot.isAI() ? 'C' : slot.getState() === Engine.SlotState.SLOT_OPEN ? 'O' : 'X') + (slot.isOccupied() ? slot.getTeamNumber() : '')).join(' '),
    title: GadgetStaticTextGetText(G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY(`${G.TheLAN ? 'Lan' : 'Skirmish'}GameOptionsMenu.wnd:StaticTextTitle`))),
  }
})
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
    console.log(`    ${JSON.stringify(await play(game))}`)
    check((await play(game)).title === name, 'and the menu goes by its name')
    await press(game, 'SkirmishGameOptionsMenu.wnd:ButtonStart')
    // The worker answers nothing while it loads, but its pictures come.
    for (let i = 1; i <= 6; i++) {
      await sleep(350)
      await shot(`loading-${i}`)
    }
    await until('game', () => game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 60), 240)
    const all = await things(game)
    // Whoever comes by events alone has none.
    const seen = all.filter(({ button }) => /^PACK/.test(button))
    check(seen.length > 0 && seen.every(({ portrait, isSeen }) => /^PACK/.test(portrait) && isSeen), `${seen.length} of ${all.length} new things have pictures of their own on their buttons and below`)
    check(all.some(({ voices }) => voices.some(voice => voice.startsWith('PACK'))), `voices of their own: ${all[0]?.voices.join(', ')}`)
    await shot('game')
    if (values.rust === '0') {
      // All of this side's, side by side before his base, as they come out of nowhere in this engine alone.
      const placed = await game.ask(() => {
        const { Coord3D, G, KindOfType } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, base = [...function* () { for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) yield it }()].find(it => it.getControllingPlayer() === me && it.isKindOf(KindOfType.KINDOF_COMMANDCENTER))!
        const names: string[] = [], { x, y } = base.getPosition()!
        for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) if (it.getName().startsWith('Pack_') && it.getDefaultOwningSide() === me.getSide()) names.push(it.getName())
        const all = names.length > 0 ? names : [...new Set([...function* () { for (let it = G.TheThingFactory!.firstTemplate(); it; it = it.friend_getNextTemplate()) if (it.getName().startsWith('Pack_')) yield it.getName() }()])].slice(0, 5)
        all.forEach((name, i) => {
          const thing = G.TheThingFactory!.newObject(G.TheThingFactory!.findTemplate(name)!, me.getDefaultTeam()!)!, at = new Coord3D(x + 25 * (i - all.length / 2), y - 130, 0)
          at.z = G.TheTerrainLogic!.getGroundHeight(at.x, at.y)
          thing.setPosition(at)
          thing.setOrientation(-Math.PI / 2)
        })
        G.TheTacticalView!.lookAt(new Coord3D(x, y - 130, 0))
        G.TheTacticalView!.setZoom(0.45)
        return all
      })
      // The better graphics have much to do first, and here a processor draws.
      await sleep(Number(values.wait) * 1000)
      await shot('models')
      check(placed.length > 0, `${placed.join(', ')} stand there`)
    }
  } finally {
    await game.close()
  }
}

// ---- a room of two: the guest comes by a link without the pack, and has nothing of it

async function room(): Promise<void> {
  const games: Game[] = [], shot = (i: number, name: string): Promise<unknown> => games[i]!.page.screenshot({ path: join(values.out, `${name}.png`) })
  const isInRoom = (game: Game): Promise<boolean> => game.ask(() => typeof Engine !== 'undefined' && Engine.LANGameOptionsMenuFile.parentLanGameOptions !== null && Engine.G.TheLAN !== null)
  try {
    for (const i of [0, 1]) {
      const code = i === 0 ? '' : await games[0]!.ask(() => Engine.G.TheLAN!.m_lobby.room!.code)
      const game = await openGame(folder, { link: `${i === 0 ? page : `${address}${code}`}#${ticket}`, rust: values.rust, browser: values.browser as 'chromium', line: `${address.replace(/^http/, 'ws')}line`, words: ['-noshellmap', '-quickstart'], settings: {}, isCardIdle: false, onMessage: text => void said.push(`${i === 0 ? 'host' : 'guest'}: ${text}`) })
      games.push(game)
      await until('engine', () => game.ask(() => typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)))
      if (i === 0) await game.ask(() => Engine.enterRoom(''))
      await until('room', () => isInRoom(game))
      if (i === 0) await until('pack in the room', () => game.ask(() => (Engine.G.TheLAN!.m_lobby.room?.values.get('pack') ?? '') !== ''))
    }
    const [host, guest] = games as [Game, Game]
    check(await host.page.locator('.changes .logo').count() === 1, `the host makes a room, and the pack is in it: "${await shown(host)}"`)
    await until('pack at the guest', () => guest.ask(() => Engine.G.TheLAN!.GetMyGame()!.getConstSlot(1)!.hasMap()), 60)
    await until('logo at the guest', async () => await guest.page.locator('.changes .logo').count() === 1, 20)
    await sleep(500)
    await shot(1, 'room-guest')
    writeFileSync(join(values.out, 'windows.txt'), (await guest.windows()).map(({ name, text }) => `${name} ${text}`).join('\n'))
    check(await shown(guest) === await shown(host), `the guest gets it from the host without doing anything: "${await shown(guest)}"`)
    await until('pack in his browser', () => guest.page.evaluate(() => new Promise<boolean>(done => {
      const opening = indexedDB.open('generals-ts packs')
      opening.onsuccess = () => {
        const asking = opening.result.transaction('sizes').objectStore('sizes').count()
        asking.onsuccess = () => done(asking.result === 1)
      }
    })), 20)
    check(true, 'and it stays in his browser')
    console.log(`    ${JSON.stringify(await play(guest))}`)
    // A third one looks for a room.
    await host.ask(() => Engine.G.TheLAN!.RequestListing(true))
    const third = await openGame(folder, { link: `${address}#${ticket}`, rust: '0', browser: values.browser as 'chromium', line: `${address.replace(/^http/, 'ws')}line`, words: ['-nologo', '-noshellmap'], settings: {}, onMessage: () => {} })
    games.push(third)
    for (const name of ['MainMenu.wnd:ButtonMultiplayer', 'MainMenu.wnd:ButtonOnline']) await press(third, name)
    await until('list of rooms', () => third.ask(() => [...Engine.WOLLobbyMenuFile.shown?.values() ?? []].length > 0), 30)
    await sleep(2500)
    await shot(2, 'list')
    check(await third.ask(() => [...Engine.WOLLobbyMenuFile.shown!.values()][0]!.values.get('pack') !== ''), 'in the list of open rooms it is the room of a pack')
    await games.pop()!.close()
    await guest.ask(() => Engine.G.TheLAN!.RequestAccept())
    await sleep(1000)
    await host.ask(() => Engine.G.TheLAN!.RequestGameStart())
    await Promise.all(games.map(game => until('game', () => game.ask(() => Engine.G.TheGameLogic!.isInGame() && !Engine.G.TheGameLogic!.isInShellGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 60), 240)))
    const [his, mine] = [await things(host), await things(guest)]
    check(mine.length > 0 && JSON.stringify(mine) === JSON.stringify(his), `both see and hear the same ${mine.length} new things`)
    await shot(1, 'room-game')
  } catch (error) {
    for (const i of games.keys()) await shot(i, `stuck-${i}`).catch(() => {})
    throw error
  } finally {
    for (const game of games) await game.close()
  }
}

for (const [name, play] of Object.entries({
  start: async () => {
    await start('wide', 1440, 900, true)
    await start('empty', 1440, 900, false)
    await start('phone', 390, 760, false)
  },
  github, mine, sent, skirmish, room,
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

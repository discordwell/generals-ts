// A match of more than eight against computers, as somebody comes to it who has read nothing: from the start page by clicks alone. He takes a map for more than eight from the list, sees where everybody begins, and the menu shows him the rest
// (src/rust/match/offer.ts). Says yes or NO of each step, with a picture, and ends with 1 when something was NO.
//
//   node tools/largealone.ts FOLDER [--map "The Long Thirst"] [--size 1440x900,1280x720,1024x600] [--level hard] [--teams 4] [--place 20] [--watch] [--button] [--again] [--seconds 60] [--threads 4] [--card] [--out .audit/largealone]
//
// --seconds: so many of the match he looks on, by the clock of the match. --until menu: he begins none. --button: he presses the large button of the game's own menu, which means this match once he has chosen something for it. --again: then he leaves the match by its menu, and begins another one.

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import type { Worker } from 'playwright'
import { type Game, openGame } from './play.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType

const { values: options, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    map: { type: 'string', default: 'The Long Thirst' }, size: { type: 'string', default: '1440x900' }, level: { type: 'string' }, teams: { type: 'string' }, place: { type: 'string' }, watch: { type: 'boolean', default: false }, button: { type: 'boolean', default: false }, again: { type: 'boolean', default: false }, card: { type: 'boolean', default: false },
    seconds: { type: 'string', default: '60' }, threads: { type: 'string' }, until: { type: 'string', default: 'minute' }, out: { type: 'string', default: '.audit/largealone' },
  },
})
if (!folder) throw new Error('usage: node tools/largealone.ts FOLDER [options], see the head of this file')
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
const check = (is: boolean, what: string): void => {
  console.log(`${is ? 'yes' : 'NO '} ${what}`)
  if (!is) process.exitCode = 1
}

/** A place in the picture of the game, as a place on the page */
async function onPage(game: Game, x: number, y: number): Promise<[number, number]> {
  return game.page.locator('#stage canvas').first().evaluate((canvas, [x, y]) => {
    const { width, height, clientWidth, clientHeight } = canvas as HTMLCanvasElement, scale = Math.min(clientWidth / width, clientHeight / height), { left, top } = canvas.getBoundingClientRect()
    return [left + (clientWidth - width * scale) / 2 + x! * scale, top + (clientHeight - height * scale) / 2 + y! * scale] as [number, number]
  }, [x, y])
}
async function click(game: Game, x: number, y: number): Promise<void> {
  const { mouse } = game.page, [left, top] = await onPage(game, x, y)
  await mouse.move(left, top, { steps: 4 })
  await sleep(300)
  await mouse.click(left, top)
}
/** Where a window of the game is that can be seen, or null */
const placeOf = (engine: Worker, name: string): Promise<{ x: number; y: number; width: number; height: number } | null> => engine.evaluate(name => {
  const window = typeof Engine === 'undefined' ? null : Engine.G.TheWindowManager?.winGetWindowFromId(null, Engine.NAMEKEY(name)) ?? null
  for (let it = window; it; it = it.winGetParent()) if (it.winIsHidden()) return null
  if (!window) return null
  const [x, y, width, height] = [Engine.ref(0), Engine.ref(0), Engine.ref(0), Engine.ref(0)]
  window.winGetScreenPosition(x, y)
  window.winGetSize(width, height)
  return { x: x.value, y: y.value, width: width.value, height: height.value }
}, name)
/** Presses a button of the game's windows, once it is there. The main menu waits for a move of the mouse. */
async function press(game: Game, name: string, engine = game.worker): Promise<void> {
  for (let tries = 0; tries < 180; tries++) {
    if (await placeOf(engine, name)) {
      await sleep(1500) // It slides in first.
      const { x, y, width, height } = (await placeOf(engine, name))!
      return click(game, x + width / 2, y + height / 2)
    }
    await game.page.mouse.move(300 + (tries % 2) * 100, 300)
    await sleep(1000)
  }
  throw new Error(`there is no ${name}`)
}
/** Where a map stands in the list that is open, or null while one has to scroll */
const rowOf = (game: Game, map: string): Promise<{ x: number; y: number } | null> => game.ask(map => {
  const list = Engine.SkirmishMapSelectMenuFile.mapList!, [x, y, width, height] = [Engine.ref(0), Engine.ref(0), Engine.ref(0), Engine.ref(0)]
  list.winGetScreenPosition(x, y)
  list.winGetSize(width, height)
  for (let down = 8; down < height.value - 8; down += 4) {
    const row = Engine.ref(-1), column = Engine.ref(-1)
    Engine.GadgetListBoxGetEntryBasedOnXY(list, x.value + 40, y.value + down, row, column)
    if (row.value >= 0 && String(Engine.GadgetListBoxGetItemData(list, row.value)).includes(`\\${map.toLowerCase()}.map`)) return { x: x.value + 40, y: y.value + down + 4 }
  }
  return null
}, map)

interface Picture { tiles: number; letter: number; overlap: number; isInside: boolean }
/** Of a picture of the places that is seen: how many numbers, how large they are, and how many lie over each other */
const pictureIn = (game: Game, within: string): Promise<Picture | null> => game.page.evaluate(within => {
  const picture = [...document.querySelectorAll<HTMLElement>(`${within} .places`)].find(it => it.getClientRects().length > 0)
  if (!picture) return null
  const tiles = [...picture.querySelectorAll('b')], all = tiles.map(it => it.getBoundingClientRect()), { left, top, right, bottom } = picture.getBoundingClientRect()
  let overlap = 0
  for (const [i, a] of all.entries()) for (const b of all.slice(0, i)) if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) overlap++
  return { tiles: tiles.length, letter: tiles[0] ? Number.parseFloat(getComputedStyle(tiles[0]).fontSize) : 0, overlap, isInside: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight }
}, within)

async function playOnce(size: string): Promise<void> {
  const [width, height] = size.split('x').map(Number) as [number, number], out = join(options.out, size)
  mkdirSync(out, { recursive: true })
  console.log(`== ${size}`)
  const game = await openGame(folder!, { width, height, isByHand: true, isAsPlayed: true, hasCard: options.card, rust: options.threads, words: [], onMessage: text => { if (!/GL Driver|GPU stall|swiftshader/i.test(text)) console.log(`  [page] ${text.slice(0, 300)}`) } })
  const { page } = game, shot = (name: string): Promise<void> => game.shot(join(out, `${name}.png`)), block = page.locator('.large')
  try {
    // The films of the start
    for (let tries = 0; tries < 120 && !(await game.ask(() => typeof Engine !== 'undefined' && !!Engine.G.TheShell?.isShellActive() && !Engine.G.TheDisplay!.isMoviePlaying()).catch(() => false)); tries++) {
      await page.keyboard.press('Escape')
      await sleep(1000)
    }
    await press(game, 'MainMenu.wnd:ButtonSinglePlayer')
    await press(game, 'MainMenu.wnd:ButtonSkirmish')
    await press(game, 'SkirmishGameOptionsMenu.wnd:ButtonSelectMap')
    await sleep(2000)
    check(!(await block.isVisible()), 'the menu of a skirmish has no more in it than before')
    let row = await rowOf(game, options.map)
    const list = (await placeOf(game.worker, 'SkirmishMapSelectMenu.wnd:ListboxMap'))!, [x, y] = await onPage(game, list.x + 60, list.y + list.height / 2)
    await page.mouse.move(x, y)
    for (let tries = 0; !row && tries < 200; tries++) {
      await page.mouse.wheel(0, 120)
      await sleep(80)
      row = await rowOf(game, options.map)
    }
    if (!row) throw new Error(`the list has no ${options.map}`)
    await click(game, row.x, row.y)
    await sleep(2500)
    await shot('1-list')
    const beside = await pictureIn(game, '.inList')
    check(beside !== null && beside.tiles > 8, `beside the list one sees all ${beside?.tiles} places`)
    check(beside !== null && beside.letter >= 7 && beside.overlap === 0 && beside.isInside, `their numbers are ${beside?.letter.toFixed(1)} points high, and ${beside?.overlap} lie over each other`)
    const small = page.locator('.inList .places'), heightOf = async (): Promise<number> => (await small.boundingBox())!.height, height1 = await heightOf()
    await small.hover()
    await sleep(600)
    check(await heightOf() > height1 * 1.5, 'the picture is larger while the mouse rests on it')
    await shot('1-larger')
    await press(game, 'SkirmishMapSelectMenu.wnd:ButtonOK')
    await sleep(2500)
    const count = beside?.tiles ?? 0, value = (label: string): Promise<string> => block.getByLabel(label, { exact: true }).inputValue()
    check(await block.isVisible(), 'then the menu shows by itself how one plays with so many')
    check((await value('Armies')) === String(count) && (await value('Map')) === options.map, `with this map, and ${await value('Armies')} armies`)
    const box = await block.boundingBox()
    check(box !== null && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, `all of it lies in the window: ${JSON.stringify(box)}`)
    const more = await pictureIn(game, '.large')
    check(more !== null && more.tiles === count && more.overlap === 0 && more.letter >= 8, `its picture has the ${more?.tiles} places too, in letters of ${more?.letter.toFixed(1)} points`)
    console.log(`    it says: ${await page.locator('.large .bears').textContent()}`)
    if (options.level) await block.getByLabel('Computers', { exact: true }).selectOption(options.level)
    if (options.teams) await block.getByLabel('Teams', { exact: true }).selectOption(options.teams)
    if (options.place) await block.locator('.places b').nth(Number(options.place) - 1).click()
    await sleep(1500)
    await shot('2-more')
    if (options.until === 'menu') return
    const begun = performance.now()
    if (options.button) await press(game, 'SkirmishGameOptionsMenu.wnd:ButtonStart')
    else await block.getByRole('button', { name: options.watch ? 'Watch' : 'Play', exact: true }).click()
    const head = page.locator('.armies header')
    await head.waitFor({ timeout: 300_000 })
    console.log(`    from the click to the match: ${((performance.now() - begun) / 1000).toFixed(1)} s`)
    let engine: Worker | null = null
    for (const one of page.workers()) if (/[?&]armies=/.test(one.url())) engine = one
    if (!engine) throw new Error('no worker has the match')
    await shot('3-begun')
    const now = (): Promise<{ seconds: number; alive: number; players: number; map: string; me: number; teams: number; steps: number; isPlaying: boolean }> => engine.evaluate(() => {
      const { G } = Engine, list = G.ThePlayerList!, all = Array.from({ length: list.getPlayerCount() }, (_, i) => list.getNthPlayer(i)!).filter(it => it.isPlayableSide()), game = G.TheSkirmishGameInfo!, slots = Array.from({ length: Engine.MAX_SLOTS }, (_, i) => game.getSlot(i)!)
      return {
        seconds: G.TheGameLogic!.getFrame() / 30, players: all.length, alive: all.filter(it => !it.m_isPlayerDead).length, map: game.getMap(), me: slots.findIndex(it => it.isHuman()) + 1,
        teams: new Set(slots.filter(it => it.isOccupied()).map(it => it.getTeamNumber()).filter(team => team >= 0)).size, steps: (globalThis as unknown as { rust?: { steps: number } }).rust?.steps ?? 0, isPlaying: G.TheGameLogic!.isInSkirmishGame(),
      }
    })
    const first = await now(), at = performance.now()
    check(first.isPlaying && first.players === count && first.map.toLowerCase().includes(options.map.toLowerCase()), `${first.players} armies on ${first.map}`)
    check(first.me === (options.watch ? 0 : Number(options.place ?? 1)), options.watch ? 'he watches' : `he is number ${first.me}`)
    check(first.teams === Number(options.teams ?? 0), `${first.teams} teams`)
    for (let last = first; last.seconds < first.seconds + Number(options.seconds) && performance.now() - at < Number(options.seconds) * 4000 + 60_000; last = await now()) await sleep(1000)
    const last = await now(), speed = (last.seconds - first.seconds) * 1000 / (performance.now() - at)
    await shot('4-minute')
    check(last.alive > count / 2, `after ${last.seconds.toFixed()} s ${last.alive} still play, at ${Math.round(speed * 100)} % of full speed on this machine${options.card ? '' : ', where the processor draws'}`)
    console.log(`    the list: ${(await head.textContent())?.slice(0, 120)}`)
    if (!options.again) return
    await page.keyboard.press('Escape')
    await press(game, 'QuitMenu.wnd:ButtonExit', engine)
    await press(game, 'QuitMessageBox.wnd:ButtonYes', engine)
    await press(game, 'ScoreScreen.wnd:ButtonOk', engine)
    await sleep(4000)
    // The score leads back to the menu from which a match was begun, or to the first one.
    if (!(await placeOf(engine, 'SkirmishGameOptionsMenu.wnd:ButtonStart'))) {
      // While the menu still fades in its buttons are there and do nothing.
      do await press(game, 'MainMenu.wnd:ButtonSinglePlayer', engine)
      while (await sleep(3000), !(await placeOf(engine, 'MainMenu.wnd:ButtonSkirmish')))
      await press(game, 'MainMenu.wnd:ButtonSkirmish', engine)
    }
    const summary = page.locator('.fold summary')
    await summary.waitFor({ timeout: 60_000 })
    await sleep(2000)
    if (!(await block.isVisible())) await summary.click()
    check((await value('Map')) === options.map && (!options.teams || (await value('Teams')) === options.teams), `back in the menu he finds what he had: ${await value('Armies')} armies on ${await value('Map')}, teams ${await value('Teams')}`)
    await shot('5-again')
    await block.getByRole('button', { name: 'Play', exact: true }).click()
    await head.waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => {})
    await head.waitFor({ timeout: 300_000 })
    await shot('6-another')
    check(/^\d+ of \d+ left/.test((await head.textContent()) ?? ''), `another match begins: ${(await head.textContent())?.slice(0, 40)}`)
  } catch (error) {
    check(false, `it goes on: ${String(error).slice(0, 600)}`)
    await shot('end').catch(() => {})
  } finally {
    await game.close()
  }
}
for (const size of options.size.split(',')) await playOnce(size)
process.exit()

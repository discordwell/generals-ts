// A robot goes through the blind trial of the page (src/browser/page/blind.ts, ?blind) as a player does: plays A and B, leaves one by its button and one by the game's menu, answers, and begins the next round. Of each match it asks the engine itself
// how many steps a second it had, and holds both against each other: the clock, the pictures, how long they load, all that the page shows, says and keeps, and the milliseconds from a click to the picture in which the unit moves.
//
//   node tools/blindtrial.ts FOLDER [--rounds 3] [--seconds 20] [--clicks 30] [--foes 1] [--drawn] [--shots FOLDER]
//   node tools/blindtrial.ts FOLDER --rounds 12 --seconds 0 --clicks 0      how long both load, and nothing else
//
// FOLDER as for tools/play.ts. Without --drawn the card draws nothing, and costs nothing. It ends with 1 when something is not as it should be.

import { mkdirSync } from 'node:fs'
import { loadavg } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium, type Worker } from 'playwright'
import type { Turns } from '../src/browser/pictureclock.ts'
import type { Player } from '../src/browser/d3d8play.ts'
import { serve } from './page.ts'

declare const Engine: typeof import('../src/engine/all.ts')
/** In the engine's worker */
declare const rust: { steps: number; isPlaying: boolean }, unit: number, base: [x: number, y: number], told: Told[]
/** In the worker that draws */
declare const player: Player, turns: Turns, drawn: Drawn[]

/** A tape: when the engine made it, its number, and where the unit stands in it */
type Told = [at: number, frame: number, x: number, y: number, angle: number]
/** A picture: when it was made, of which tape, and how far from the one before to that one */
type Drawn = [at: number, frame: number, phase: number]

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: {
  rounds: { type: 'string', default: '3' }, seconds: { type: 'string', default: '20' }, clicks: { type: 'string', default: '30' }, foes: { type: 'string', default: '1' }, drawn: { type: 'boolean', default: false }, shots: { type: 'string' },
} })
if (!folder) throw new Error('usage: node tools/blindtrial.ts FOLDER [--rounds 3] [--seconds 20] [--clicks 30] [--foes 1] [--drawn] [--shots FOLDER]')
const WIDTH = 1280, HEIGHT = 800
/** In a few seconds one frame more or less is a percent, and the first pictures come unevenly. */
const isLong = Number(values.seconds) >= 10
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const now = (): number => performance.timeOrigin + performance.now()
const middle = (list: number[], part = 0.5): number => Math.round(list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? NaN)
async function until(what: string, is: () => Promise<boolean>, seconds = 120): Promise<void> {
  for (const end = now() + seconds * 1000; !(await is().catch(() => false)); await sleep(50)) if (now() > end) throw new Error(`no ${what} after ${seconds} s`)
}
const wrong: string[] = []
const hold = (is: boolean, what: string): void => { if (!is) (wrong.push(what), console.log(`WRONG: ${what}`)) }

const { address, ticket, server } = await serve(0, resolve(folder))
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const page = await (await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT } })).newPage()
let heard: string[] = []
page.on('console', message => { if (!/swiftshader|GPU stall/i.test(message.text())) heard.push(message.text()) })
page.on('pageerror', error => heard.push(String(error)))
if (!values.drawn) await page.addInitScript(() => void Object.assign(window, { hasEyes: true, isBlind: true }))
await page.addInitScript(() => {
  const presses: number[] = []
  addEventListener('mouseup', () => presses.push(performance.timeOrigin + performance.now()), true)
  Object.assign(window, { presses })
  localStorage.setItem('generals-ts settings', '{"showClock":true}') // What it shows may not tell it either.
})
await page.goto(`${address}?blind#${ticket}`)
const shot = async (name: string): Promise<void> => void (values.shots && (mkdirSync(values.shots, { recursive: true }), await page.screenshot({ path: join(values.shots, `${name}.png`) })))
const button = (name: string) => page.getByRole('button', { name, exact: true })
const isBack = (): Promise<boolean> => page.locator('#start').isVisible()

/** Runs in the engine's worker: chooses the player's builder, sends him out of the base, where a click would choose something else, and writes down where he stands in each tape. */
function watchUnit(): boolean {
  const { Coord3D, G, GameMessage_Type, KindOfType, Region3D } = Engine, me = G.ThePlayerList!.getLocalPlayer()!, list = G.TheGameLogic!
  let builder = list.getFirstObject()
  while (builder && !(builder.getControllingPlayer() === me && builder.isKindOf(KindOfType.KINDOF_DOZER))) builder = builder.getNextObject()
  if (!builder) return false
  const id = builder.getID(), { x, y } = builder.getPosition()!, map = new Region3D(), told: Told[] = [], display = G.TheDisplay!, { DRAW } = display
  G.TheInGameUI!.deselectAllDrawables()
  const message = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
  message.appendBooleanArgument(true)
  message.appendObjectIDArgument(id)
  G.TheInGameUI!.selectDrawable(builder.getDrawable()!)
  G.TheTerrainLogic!.getExtent(map)
  const left = (map.lo.x + map.hi.x) / 2 - x, up = (map.lo.y + map.hi.y) / 2 - y, far = 250 / Math.hypot(left, up), goal = new Coord3D(x + left * far, y + up * far, 0)
  goal.z = G.TheTerrainLogic!.getGroundHeight(goal.x, goal.y)
  G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DO_MOVETO).appendLocationArgument(goal)
  display.DRAW = () => {
    DRAW.call(display)
    const Row = list.findObjectByID(id)?.getDrawable()?.getTransformMatrix().Row as ArrayLike<number> | undefined
    if (Row) told.push([performance.timeOrigin + performance.now(), G.TheFramePacer!.m_ran, Row[3]!, Row[7]!, Math.atan2(Row[4]!, Row[0]!) * 10])
  }
  Object.assign(self, { unit: id, base: [x, y], told })
  return true
}
const isMoving = (): boolean => Engine.G.TheGameLogic!.findObjectByID(unit)!.getAIUpdateInterface()!.isMoving()
const isOut = (): boolean => {
  const { x, y } = Engine.G.TheGameLogic!.findObjectByID(unit)!.getPosition()!
  return Math.hypot(x - base[0], y - base[1]) > 100
}
/** Runs in the worker that draws. */
function watchPictures(): void {
  const drawn: Drawn[] = [], { draw } = player
  player.draw = function (...words) {
    draw.apply(this, words)
    const frame = this.tape?.time?.frame
    if (frame !== undefined) drawn.push([performance.timeOrigin + performance.now(), frame, turns.phase])
  }
  Object.assign(self, { drawn })
}

interface Match { steps: number; loaded: number; clock: number; pictures: number; seen: number[]; shows: string }
async function play(letter: string, round: number): Promise<Match> {
  const clicked = now()
  await button(letter).click()
  const engine = (): Worker => page.workers().find(one => /\/worker\b/.test(one.url()))!, painter = (): Worker => page.workers().find(one => /\/picture\b/.test(one.url()))!
  const ask = <T>(question: () => T): Promise<T> => engine().evaluate(question)
  await until('game', () => ask(() => Engine.G.TheGameLogic!.isInSkirmishGame() && !Engine.G.TheGameLogic!.isLoadingMap() && Engine.G.TheGameLogic!.getFrame() > 0))
  const loaded = now() - clicked
  await until('first second', () => ask(() => Engine.G.TheGameLogic!.getFrame() > 60))
  hold(await ask(watchUnit), 'there is no builder')
  await painter().evaluate(watchPictures)
  const frame = (): Promise<[number, number]> => ask(() => [Engine.G.TheGameLogic!.getFrame(), performance.now()])
  const pace = async (seconds: number): Promise<{ clock: number; pictures: number }> => {
    const [from, began] = await frame(), before = await painter().evaluate(() => drawn.length)
    await sleep(seconds * 1000)
    const [to, ended] = await frame(), after = await painter().evaluate(() => drawn.length)
    return { clock: (to - from) / (ended - began) * 100000 / 30, pictures: (after - before) / (ended - began) * 1000 }
  }
  const { clock, pictures } = Number(values.seconds) > 0 ? await pace(Number(values.seconds)) : { clock: 100, pictures: 0 }
  const steps = await ask(() => (rust.isPlaying ? rust.steps : -1))
  const shows = await page.evaluate(() => [document.title, location.href, document.body.innerText, ...Object.entries({ ...localStorage, ...sessionStorage }).filter(([name]) => !/^read |graphics$/.test(name)).map(entry => entry.join(': ')), ...[...document.querySelectorAll('#stage *')].map(({ tagName, id, className }) => `${tagName} ${id} ${className}`)].join('\n'))
  await shot(`round-${round}-${letter}`)

  const seen: number[] = []
  if (Number(values.clicks) > 0) {
    await until('unit in its place', async () => (await ask(isOut)) && !(await ask(isMoving)))
    await ask(() => Engine.G.TheTacticalView!.lookAt(Engine.G.TheGameLogic!.findObjectByID(unit)!.getPosition()!))
    await sleep(1000)
    await page.evaluate(() => void ((window as unknown as { presses: number[] }).presses.length = 0))
    for (let i = 0; i < Number(values.clicks); i++) {
      await page.mouse.click(WIDTH / 2 + 90 * Math.cos(i * 2.4), HEIGHT * 0.37 + 55 * Math.sin(i * 2.4), { delay: 40 })
      await sleep(900 + 73 * (i % 7))
      await until('end of the way', async () => !(await ask(isMoving)), 20)
      await sleep(200)
    }
    const presses = await page.evaluate(() => (window as unknown as { presses: number[] }).presses), places = await ask(() => told), all = await painter().evaluate(() => drawn)
    for (const press of presses) {
      const stood = places.findLast(([at]) => at <= press)!, moved = places.find(([at, , ...place]) => at > press && Math.hypot(place[0] - stood[2], place[1] - stood[3], place[2] - stood[4]) > 0.01)
      const shown = moved && all.find(([at, frame, phase]) => at > press && (frame > moved[1] || (frame === moved[1] && phase > 0.02)))
      if (shown && shown[0] - press < 500) seen.push(shown[0] - press)
    }
  }
  return { steps, loaded, clock, pictures, seen, shows }
}
async function leave(letter: string): Promise<void> {
  if (letter === 'A') await button('Leave A').click()
  else {
    const engine = page.workers().find(one => /\/worker\b/.test(one.url()))!
    const press = async (name: string): Promise<void> => {
      let at: [number, number] | null = null
      await until(name, async () => (at = await engine.evaluate(name => {
        const window = Engine.G.TheWindowManager!.winGetWindowFromId(null, Engine.NAMEKEY(name)), [x, y, w, h] = [Engine.ref(0), Engine.ref(0), Engine.ref(0), Engine.ref(0)]
        if (!window || window.winIsHidden() || !window.winGetEnabled()) return null
        window.winGetScreenPosition(x, y)
        window.winGetSize(w, h)
        return [x.value + w.value / 2, y.value + h.value / 2] as [number, number]
      }, name)) !== null, 20)
      await sleep(500)
      await page.mouse.click(...at!, { delay: 60 })
    }
    await page.keyboard.press('Escape', { delay: 60 })
    await press('QuitMenu.wnd:ButtonExit')
    await press('QuitMessageBox.wnd:ButtonYes').catch(() => press('MessageBox.wnd:ButtonYes'))
  }
  await until('start page', isBack, 30)
}

const seenWith = new Map<number, number[]>([[30, []], [60, []]]), loadedWith = new Map<number, number[]>([[30, []], [60, []]])
let sixty = 0
try {
  await button('A').waitFor({ timeout: 120_000 })
  await page.locator('.blind select').nth(1).selectOption(values.foes)
  for (let round = 1; round <= Number(values.rounds); round++) {
    const matches: Record<string, Match> = {}
    for (const letter of round % 2 ? ['A', 'B'] : ['B', 'A']) {
      hold(await button('A felt better').isDisabled(), 'an answer is possible before both were played')
      heard = []
      const match = matches[letter] = await play(letter, round)
      seenWith.get(match.steps)?.push(...match.seen)
      loadedWith.get(match.steps)?.push(match.loaded)
      match.shows += `\n${heard.join('\n')}`
      await leave(letter)
      console.log(`round ${round}, ${letter}: ${match.steps} steps, loaded in ${(match.loaded / 1000).toFixed(1)} s, clock ${match.clock.toFixed(1)} %, ${match.pictures.toFixed(1)} pictures a second${match.seen.length ? `, ${match.seen.length} clicks seen after ${middle(match.seen)} ms, 95 of 100 within ${middle(match.seen, 0.95)}` : ''}, load ${loadavg()[0]!.toFixed(1)}`)
      hold(!isLong || (match.clock > 99 && match.clock < 101), `${letter} ran at ${match.clock.toFixed(1)} %`)
    }
    const { A, B } = matches as { A: Match; B: Match }
    hold(A.steps + B.steps === 90, `A had ${A.steps} steps and B ${B.steps}`)
    hold(!isLong || Math.abs(A.pictures - B.pictures) < 2, `${A.pictures.toFixed(1)} and ${B.pictures.toFixed(1)} pictures a second`)
    // The time is another one. Left out is what each game finds out anew, whatever its steps: which files it has read, and how much of the better graphics the card bears.
    const plain = (match: Match, letter: string): string[] => match.shows.replaceAll(`Leave ${letter}`, 'Leave').replace(/\d\d:\d\d · [\d:]+ · \d+ fps/g, 'the clock').split('\n')
    const [a, b] = [plain(A, 'A'), plain(B, 'B')], told = [...a.filter(line => !b.includes(line)), ...b.filter(line => !a.includes(line))]
    console.log(told.length === 0 ? `  what the page shows, says and keeps is the same in both: ${a.length} lines` : `  only in one of them:\n${told.map(line => `    ${line.slice(0, 300)}`).join('\n')}`)
    hold(told.length === 0, 'the page shows, says or keeps something in one of them that it does not in the other')
    await shot(`round-${round}-both-played`)
    hold(!/thought/.test(await page.locator('.blind').innerText()), 'it is told before the answer')
    // It likes A, then B, then cannot tell.
    const answer = ['A', 'B', null][(round - 1) % 3]!
    await button(answer === null ? 'I could not tell' : `${answer} felt better`).click()
    const says = await page.locator('.blind').innerText(), which = A.steps === 60 ? 'A' : 'B'
    console.log(`  ${says.replace(/\s*\n\s*/g, ' | ')}`)
    hold(says.includes(`In ${which} the game thought 60 times`), 'the page names the wrong one')
    if (answer === which) sixty++
    await shot(`round-${round}-answered`)
    await page.getByRole('button', { name: /^(Next|One more) round$/ }).click()
  }
  for (const [steps, seen] of seenWith) if (seen.length) console.log(`${steps} steps: ${seen.length} clicks, seen after ${middle(seen)} ms in the middle, ${Math.round(seen.reduce((sum, ms) => sum + ms, 0) / seen.length)} in the mean, 95 of 100 within ${middle(seen, 0.95)}`)
  for (const [steps, loaded] of loadedWith) console.log(`${steps} steps: loaded in ${loaded.toSorted((a, b) => a - b).map(ms => (ms / 1000).toFixed(1)).join(' ')} s`)
  console.log(`it liked 60 in ${sixty} rounds; the browser has kept ${await page.evaluate(() => localStorage.getItem('generals-ts blind'))}`)
} catch (error) {
  await shot('stopped').catch(() => {})
  console.log(heard.slice(-10).join('\n'))
  throw error
} finally {
  await browser.close()
  server?.close()
}
console.log(wrong.length === 0 ? 'ALL AS IT SHOULD BE' : `${wrong.length} WRONG`)
process.exit(wrong.length === 0 ? 0 : 1)

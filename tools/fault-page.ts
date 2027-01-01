// Plays the game of a fault again in the page: tools/fault.ts.

import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Details, type FaultFile, fromBase64, type Log, type Place } from '../src/browser/page/faultfile.ts'
import type { Draw, Watched } from '../src/browser/page/faultplay.ts'
import type { States } from '../src/browser/page/faultstate.ts'
import type { Played } from './fault-here.ts'
import { type Game, openGame } from './play.ts'

/** What the worker of a served page has in its global object. */
declare const Engine: typeof import('../src/engine/all.ts')
declare const Replay: typeof import('../src/browser/page/faultplay.ts').Replay
declare let replay: InstanceType<typeof Replay>

/** The first random number of a round that is another one there. */
function compareDraws(here: readonly Draw[], page: readonly Draw[]): void {
  const at = here.findIndex(({ text }, i) => text !== page[i]?.text)
  if (at < 0 && here.length === page.length) return console.log(`The ${here.length} random numbers of that round are the same without a screen and in the page.`)
  const i = at < 0 ? here.length : at
  console.log(`Random number ${i} of that round is another one. Without a screen: ${here[i]?.text ?? 'none'}, ${here[i]?.from ?? ''}\nIn the page: ${page[i]?.text ?? 'none'}, ${page[i]?.from ?? ''}`)
}

/** So many rounds before the picture are drawn, for smoke and what moves by the picture. */
const SEEN = 100

/** Runs in the worker. The page stands still from here on, and playOn() makes the rounds. */
function beginInWorker({ log, watched }: { log: Log; watched: Watched }): void {
  const { G } = Engine
  Engine.WinMainFile.IsIconic = true
  // The menu comes first, without the maker's film, and goes when the game begins.
  G.TheWritableGlobalData!.m_playIntro = false
  G.TheWritableGlobalData!.m_afterIntro = true
  while (G.TheShell!.top() === null) G.TheGameEngine!.update()
  if (log.begin.kind === 'load') G.TheShell!.hideShell() // A new game does it itself, for a saved one the menu does.
  Object.assign(self, { replay: new Replay(log, watched) })
  // Nobody sees the way there, but windows come and go by the picture.
  const display = G.TheDisplay!
  const draw = display.draw.bind(display)
  let count = 0
  display.draw = () => {
    if (count++ % 20 === 0) draw()
  }
}

/** Runs in the worker for a second at most. Says whether it has arrived. */
function playOn(last: number): boolean {
  const end = performance.now() + 1000
  while (performance.now() < end) {
    if (replay.rounds >= last || replay.parting) return true
    Engine.G.TheGameEngine!.update()
  }
  return false
}

/** Runs in the worker. From here on there are pictures, and the control bar has time to show what is selected. */
function select(selected: Details['selected']): void {
  const { G } = Engine
  delete (G.TheDisplay as { draw?: () => void }).draw
  G.TheInGameUI!.deselectAllDrawables()
  for (const { id } of selected) {
    const drawable = G.TheGameLogic!.findObjectByID(id)?.getDrawable()
    if (drawable) G.TheInGameUI!.selectDrawable(drawable)
  }
}

/** Runs in the worker. */
function lookAt({ x, y, z, angle, pitch, zoom }: Place): void {
  const at = new Engine.ViewLocation()
  at.init(x, y, z, angle, pitch, zoom)
  Engine.G.TheTacticalView!.setLocation(at)
}

/** Runs in the page: ours, theirs, and the difference. */
async function layBeside(theirs: string): Promise<{ ours: string; sheet: string }> {
  const ours = document.querySelector('canvas')!
  const other = new Image()
  other.src = `data:image/png;base64,${theirs}`
  await other.decode()
  const sheet = document.createElement('canvas')
  const { width, height } = other
  sheet.width = width * 3
  sheet.height = height
  const pen = sheet.getContext('2d')!
  pen.drawImage(ours, 0, 0, width, height)
  pen.drawImage(other, width, 0)
  pen.drawImage(ours, 2 * width, 0, width, height)
  pen.globalCompositeOperation = 'difference'
  pen.drawImage(other, 2 * width, 0)
  pen.globalCompositeOperation = 'lighter'
  for (let times = 0; times < 2; times++) pen.drawImage(sheet, 2 * width, 0, width, height, 2 * width, 0, width, height)
  const bytesOf = (canvas: HTMLCanvasElement): string => canvas.toDataURL('image/png').split(',')[1]!
  return { ours: bytesOf(ours), sheet: bytesOf(sheet) }
}

/** Goes through the rounds that were watched to the first in which a part of the state is another one. */
async function compareStates(here: States, game: Game): Promise<void> {
  const page = new Map(await game.worker.evaluate(() => replay.states.sums()))
  for (const [round, parts] of here.sums()) {
    const theirs = new Map(page.get(round))
    if (theirs.size === 0) continue
    const others = parts.filter(([name, sum]) => theirs.get(name) !== sum).map(([name]) => name)
    for (const [name] of parts) theirs.delete(name)
    if (others.length === 0 && theirs.size === 0) continue
    const list = (names: string[]): string => `${names.slice(0, 12).join(', ')}${names.length > 12 ? ` and ${names.length - 12} more` : ''}`
    console.log(`Behind round ${round} the page has another ${list(others)}`)
    if (theirs.size > 0) console.log(`  only the page has ${list([...theirs.keys()])}`)
    for (const name of others.slice(0, 8)) {
      const a = here.bytesOf(round, name)
      const b = await game.worker.evaluate(({ round, name }) => replay.states.bytesOf(round, name), { round, name })
      const writes = here.writesOf(round, name)
      console.log(`  ${name}: ${a.length} bytes without a screen, ${b.length} in the page${writes ? '' : `. --watch ${round}-${round} says who writes them`}`)
      let told = 0
      for (let at = 0; at < Math.max(a.length, b.length) && told < 8; at++) {
        if (a[at] === b[at]) continue
        const i = writes ? writes.findLastIndex(write => write.at <= at) : -1
        const [from, to] = writes ? [writes[i]!.at, writes[i + 1]?.at ?? a.length] : [at - (at % 4), at - (at % 4) + 4]
        const [ours, others] = [a.slice(from, to), b.slice(from, to)].map(bytes => Buffer.from(bytes))
        const textOf = (bytes: Buffer): string => `${bytes.toString('hex')}${bytes.length === 4 ? ` (${bytes.readInt32LE()}, ${bytes.readFloatLE()})` : ''}`
        console.log(`    byte ${from}: ${textOf(ours!)} and ${textOf(others!)}${writes ? ` by ${writes[i]!.by}` : ''}`)
        told++
        at = to - 1
      }
    }
    return
  }
  console.log('In the rounds that were watched all is the same without a screen and in the page.')
}

/** `parted` is the run without a screen. When that has parted from the player's, the page plays to the same round. */
export async function playInPage(file: FaultFile, log: Log, folder: string, before: number, out: string, watched: Watched, parted: Played): Promise<void> {
  const { details } = file
  const last = parted.round === null ? log.end.rounds - before : parted.round + 1
  const said = new Set<string>()
  const game = await openGame(folder, {
    rust: '0', draw: 'old', // Each round has its picture then.
    width: details?.width || 1024, height: details?.height || 768, words: ['-noshellmap', '-quickstart'], fast: true, isGenerals: file.isGenerals, settings: { ...file.browser.settings, pictures: 30 },
    onMessage(text) {
      if (!said.has(text) && said.size < 40) console.log(`[page] ${text.slice(0, 1000)}`)
      said.add(text)
    },
  })
  try {
    await game.until(0)
    await game.worker.evaluate(beginInWorker, { log, watched })
    const playTo = async (round: number): Promise<void> => {
      while (!(await game.worker.evaluate(playOn, round)));
    }
    const { camera } = log.end
    await playTo(last - SEEN)
    await game.worker.evaluate(select, details?.selected ?? [])
    if (camera) await game.worker.evaluate(lookAt, camera)
    await playTo(last)
    const { rounds, frame, parting } = await game.worker.evaluate(() => ({ rounds: replay.rounds, frame: Engine.G.TheGameLogic!.getFrame(), parting: replay.parting }))
    console.log(parting ? `In the page of here it parts in round ${parting.round}, frame ${parting.frame}: ${parting.what}.` : `In the page of here ${rounds} rounds up to frame ${frame} are the same as in the player's.`)
    if (parted.round !== null && rounds === parted.round + 1) compareDraws(parted.draws, await game.worker.evaluate(() => replay.draws()))
    if (watched[0] !== Infinity) await compareStates(parted.states, game)
    if (camera) await game.worker.evaluate(lookAt, camera) // A script may have led it away.
    await game.worker.evaluate(() => Engine.G.TheGameClient!.UPDATE())
    await new Promise(resolve => setTimeout(resolve, 500)) // The picture is on its way from the worker.
    const { ours, sheet } = await game.page.evaluate(layBeside, file.picture)
    writeFileSync(join(out, 'ours.png'), fromBase64(ours))
    writeFileSync(join(out, 'sheet.png'), fromBase64(sheet))
    console.log(`${join(out, 'sheet.png')}: ours, theirs, the difference`)
  } finally {
    await game.close()
  }
}

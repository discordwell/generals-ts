// What a player sees from the click on Start until ten seconds into the game: when each picture came, how long the longest gap between two was, and what both workers did in the gaps.
//
//   node tools/firstpictures.ts FOLDER [options]
//
// FOLDER as for tools/play.ts.
//   --map NAME          the folder of a map. More of them with a comma between are played one after the other on the same page
//   --again             each one twice, as when a player begins the same game once more
//   --slots LIST, --rust 1, --settings best, --size 1366x768, --enhance 213, --draw old, --card    as for tools/play.ts
//   --room 2            in a room of so many pages on this machine, each with a browser of its own
//   --machine           behind --room: a machine plays the match for all, and the pages only show it (docs/hosted.md)
//   --shell             with the battle behind the menu, as a player has it who has not come by the link of a room: the card knows most of its programs from there
//   --original          by the rules Original
//   --saved 900         the game is played so many frames in another page and saved there, and here it is loaded
//   --seconds 10        so long behind the first picture of the game is looked at
//   --slow              on two slow processors (tools/laptop/slowcores.ts)
//   --idle              the card draws nothing and builds no programs: what our own code costs
//   --chosen 3          so many seconds the map stands chosen in the menu before the click, as it does for a player
//   --least 250         gaps longer than so many milliseconds are told one by one, the first twelve
//   --limit 500         for a test: a longer gap than so many milliseconds is a NO, and the program ends with 1
//   --profile NAME      also NAME-engine.cpuprofile and NAME-screen.cpuprofile, and the functions of each gap
//   --out FILE          all numbers, for a program
//
// A picture is counted when the page has it. As soon as the first one of the game is seen the player's builder is sent away, and it is told when he moves.

import { writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { parseArgs } from 'node:util'
import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../src/engine/large.ts'
import { BEST } from '../src/browser/page/settings.ts'
import { USUAL } from '../src/browser/page/which.ts'
import type { chooseSkirmish as ChooseSkirmish, startSkirmish as StartSkirmish, Skirmish } from '../src/browser/page/skirmish.ts'
import { describe, listenToEngine, listenToPage, listenToScreen, type Drawn, type Heard, type Rehearsed } from './firstpictures/listen.ts'
import { makeReady, openRoom, start } from './firstpictures/room.ts'
import { below } from './laptop/processes.ts'
import { SlowCores } from './laptop/slowcores.ts'
import { partOfLaptop } from './laptop/speed.ts'
import { type Game, type GameOptions, openGame, type Profile } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const startSkirmish: typeof StartSkirmish
declare const chooseSkirmish: typeof ChooseSkirmish

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    map: { type: 'string', default: 'Tournament Desert' }, slots: { type: 'string', default: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CM,-1,-1,-1,-1' }, again: { type: 'boolean', default: false }, rust: { type: 'string' }, settings: { type: 'string', default: 'best' }, size: { type: 'string', default: '1366x768' },
    enhance: { type: 'string' }, draw: { type: 'string' }, card: { type: 'boolean', default: false }, original: { type: 'boolean', default: false }, saved: { type: 'string' }, seconds: { type: 'string', default: '10' }, slow: { type: 'boolean', default: false }, idle: { type: 'boolean', default: false }, chosen: { type: 'string', default: '3' },
    shell: { type: 'boolean', default: false }, room: { type: 'string' }, machine: { type: 'boolean', default: false }, limit: { type: 'string' }, least: { type: 'string', default: '250' }, profile: { type: 'string' }, out: { type: 'string' },
  },
})
if (!folder) throw new Error('usage: node tools/firstpictures.ts FOLDER [options], see the head of this file')
const [width, height] = values.size.split('x').map(Number), sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
const machine: { slow: SlowCores | null } = { slow: null }
const options: GameOptions = {
  isAsPlayed: true, isDrawn: true, words: values.shell ? [] : ['-noshellmap', '-quickstart'], width: width!, height: height!, rust: values.rust, draw: values.draw, enhance: values.enhance, hasCard: values.card, isCardIdle: values.idle,
  settings: values.settings === 'best' ? BEST : JSON.parse(values.settings) as Partial<typeof BEST>, onMessage: text => console.log(`[page] ${text.slice(0, 400)}`),
  ...(values.slow && { onBrowser: async () => void (machine.slow ??= new SlowCores(2, partOfLaptop(), () => below(process.pid).map(({ id }) => id))) }),
}
const room = values.room ? await openRoom(folder, Number(values.room), options, values.machine) : null, games = room?.games ?? [await openGame(folder, options)]
declare const toldByEngine: Heard
const SAVED = 'firstpictures.sav'
/** The file of this game behind so many frames, in base 64 */
async function saved(skirmish: Skirmish, frames: number): Promise<string> {
  const game = await openGame(folder!, { ...options, isDrawn: false, isCardIdle: true, skirmish, fast: true })
  try {
    await game.until(frames)
    return await game.ask(async name => {
      const { G, SaveFileType, XferDisk } = Engine, state = G.TheGameState!
      state.saveGame(name, name, SaveFileType.SAVE_FILE_TYPE_NORMAL)
      const bytes = XferDisk.files.get(state.getFilePathInSaveDirectory(name))!
      return new Promise<string>(done => {
        const reader = new FileReader()
        reader.onload = () => done((reader.result as string).replace(/^.*,/, ''))
        reader.readAsDataURL(new Blob([bytes.slice()]))
      })
    }, SAVED)
  } finally {
    await game.close()
  }
}
let isBad = false
const all: object[] = []
try {
  for (const game of games) {
    while (!(await game.ask(() => {
      Engine.GameClient.isMovieAbortRequested = () => true
      return Boolean(Engine.G.TheShell?.top()) && (!Engine.G.TheWritableGlobalData!.m_shellMapOn || Engine.G.TheGameLogic!.isInShellGame() && Engine.G.TheGameLogic!.getFrame() > 90)
    }))) await sleep(200)
    await game.page.evaluate(listenToPage)
    await game.evaluate(`void (globalThis.toldByEngine = (${listenToEngine})())`)
    await game.screen()?.evaluate(listenToScreen)
  }
  for (const map of values.map.split(',')) for (let time = 0; time < (values.again && !room ? 2 : 1); time++) {
    const skirmish: Skirmish = { map, seed: 1, slots: values.slots, cash: 10000, speed: 30, rules: values.original ? RULES_ORIGINAL : RULES_LARGE_BATTLES }
    if (values.saved && time === 0) {
      await games[0]!.ask(async ({ name, file }) => {
        Engine.XferDisk.files.set(Engine.G.TheGameState!.getFilePathInSaveDirectory(name), new Uint8Array(await (await fetch(`data:;base64,${file}`)).arrayBuffer()))
      }, { name: SAVED, file: await saved(skirmish, Number(values.saved)) })
    }
    if (room) await makeReady(games, skirmish, Number(values.chosen))
    else await games[0]!.ask(async ({ skirmish, seconds }) => {
      const { G, GameMessage_Type } = Engine, logic = G.TheGameLogic!
      if (logic.isInGame() && !logic.isInShellGame()) G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
      while (logic.isInGame() && !logic.isInShellGame()) await new Promise(done => setTimeout(done, 30))
      for (const until = performance.now() + 1000 * seconds; performance.now() < until;) {
        const info = chooseSkirmish(skirmish)
        Engine.chooseMap(info.getMap(), info)
        await new Promise(done => setTimeout(done, 30))
      }
    }, { skirmish, seconds: Number(values.chosen) })
    const load = loadavg()[0]!
    const play = async (): Promise<void> => {
      await Promise.all(games.map(game => game.ask(() => toldByEngine.clicked())))
      if (room) await start(games)
      else if (values.saved) await games[0]!.ask(name => {
        const state = Engine.G.TheGameState!, info = new Engine.AvailableGameInfo()
        info.filename = name
        state.getSaveGameInfoFromFile(state.getFilePathInSaveDirectory(name), info.saveGameInfo)
        state.loadGame(info)
      }, SAVED)
      else await games[0]!.ask(skirmish => startSkirmish(skirmish), skirmish)
      await Promise.all(games.map(game => game.ask(seconds => toldByEngine.seen(seconds), Number(values.seconds))))
    }
    if (values.profile) {
      const [game] = games as [Game], profiles: [Profile | null, Profile | null] = [null, null]
      let isDone = (): void => {}
      const done = new Promise<void>(resolve => void (isDone = resolve)), ofScreen = game.screen() ? game.profile(() => done, true) : Promise.resolve(null)
      await sleep(500)
      profiles[0] = await game.profile(play)
      isDone()
      profiles[1] = await ofScreen
      for (const [at, name] of ['engine', 'screen'].entries()) if (profiles[at]) writeFileSync(`${values.profile}-${name}${time}.cpuprofile`, JSON.stringify(profiles[at]))
    } else await play()
    for (const [who, game] of games.entries()) {
      const engine = await game.ask(() => toldByEngine.told())
      const { drawn, rehearsed } = (await game.screen()?.evaluate(() => (globalThis as unknown as { toldByScreen(): { drawn: Drawn[]; rehearsed: Rehearsed[] } }).toldByScreen())) ?? { drawn: [], rehearsed: [] }
      const shown = await game.page.evaluate(() => (globalThis as unknown as { toldByPage(): number[] }).toldByPage())
      const { text, longest, numbers } = describe({ engine, drawn, rehearsed, shown }, Number(values.seconds), Number(values.least))
      console.log(`\n${map}${values.saved ? `, loaded from frame ${values.saved}` : ''}${time ? ', once more' : ''}${room ? `, player ${who} of ${games.length}` : ''}, ${(values.rust ? values.rust !== '0' : USUAL === 'rust') ? 'Rust' : 'TypeScript'}${values.slow ? ', two slow processors' : ''}, load ${load.toFixed(1)}:\n${text}`)
      all.push({ map, time, who, load, ...numbers, engine, drawn, rehearsed, shown })
      if (!values.limit || longest <= Number(values.limit)) continue
      isBad = true
      console.log(`NO: ${longest.toFixed(0)} ms without a picture, ${values.limit} are allowed`)
    }
  }
} finally {
  if (values.out) writeFileSync(values.out, JSON.stringify(all))
  for (const game of games) await game.close()
  room?.close()
  await machine.slow?.end()
}
process.exit(isBad ? 1 : 0)

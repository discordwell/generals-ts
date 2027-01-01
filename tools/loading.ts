// Where the time goes from the click on Start to the first picture of the game, in the page and in a browser without a window.
//
//   node tools/loading.ts FOLDER [options]
//
// FOLDER holds Zero Hour and Generals.
//   --map NAME              the folder of a map, for a skirmish. More of them with a comma between are loaded one after the other on the same page
//   --mission CAMPAIGN MISSION    in one word with a space between, by the names in Campaign.ini. Its film is ended at once
//   --slots LIST            as for tools/play.ts. Four players if nothing is said
//   --again                 each one twice, as when a player begins the same game once more
//   --wait SECONDS          so long the player looks at the menu before he clicks. 1 if nothing is said
//   --chosen SECONDS        so long the map and the players stand chosen in the menu before that, as a player has it: the game begins with its models then
//   --shell                 with the battle behind the menu, as a player has it
//   --rust 4, --draw old, --settings best, --large, --generals    as for tools/play.ts
//   --card                  with this machine's graphics card. Without it the processor draws, which takes its time in another worker
//   --idle                  the card draws nothing: only what our own code costs, with --draw old
//   --profile               also the functions that take the most time, by themselves and with all that they call. --inside NAME: only what this one calls
//   --screen                with --profile: of the worker that draws
//   --json                  one line for a program
//
// Times are of the wall. `busy` is the time in which the processor worked for the engine's worker, which counts on a machine that others use as well.

import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../src/engine/large.ts'
import type { chooseSkirmish as ChooseSkirmish, startSkirmish as StartSkirmish, Skirmish } from '../src/browser/page/skirmish.ts'
import { BEST, type Settings } from '../src/browser/page/settings.ts'
import { openGame, type Profile } from './play.ts'

declare const Engine: typeof import('../src/engine/all.ts')
declare const startSkirmish: typeof StartSkirmish
declare const chooseSkirmish: typeof ChooseSkirmish

/** What GameLogic.startNewGame has done when it says this number. */
const STEPS: [number, string][] = [
  [0, 'the old game goes, the loading screen comes'], [1, 'particles'], [2, 'the map: file, heights, blends, ground'], [12, 'sides'], [13, 'players'], [14, 'scripts'], [16, 'victory'], [17, 'radar'], [18, 'who sees what'],
  [19, 'water, roads, bridges'], [20, 'bridges as objects'], [21, 'the ground for path finding'], [80, 'objects of the map'], [90, 'first objects of the players'], [91, 'models read ahead'], [93, 'camera'], [100, 'who is near whom, computer players'], [101, 'first picture'],
]

interface Loaded {
  marks: [number, number][]
  end: number
  /** In milliseconds of the world, since the worker that draws has a clock of its own */
  endedAt: number
  pictures: number
  longest: number
  sum: string
}

/** Runs in the worker: the click, and then all until the first picture of the game. */
async function load(what: { skirmish?: Skirmish; mission?: string }): Promise<Loaded> {
  const { G, GameMessage_Type } = Engine, logic = G.TheGameLogic!, display = G.TheDisplay!
  let begun = performance.now()
  const now = (): number => performance.now() - begun
  const marks: [number, number][] = []
  const { updateLoadProgress } = logic, { draw } = display
  let pictures = 0, longest = 0, last = 0
  logic.updateLoadProgress = function (progress) {
    marks.push([progress, now()])
    updateLoadProgress.call(this, progress)
  }
  const isOver = new Promise<void>(resolve => {
    display.draw = function () {
      draw.call(this)
      pictures++
      longest = Math.max(longest, now() - last)
      last = now()
      if (marks.length > 0 && !logic.isLoadingMap() && logic.isInGame() && logic.getFrame() > 0) resolve()
    }
  })
  if (logic.isInGame() && !logic.isInShellGame()) {
    // The player goes back to the menu first.
    logic.clearGameData(false)
    await new Promise(done => setTimeout(done, 500))
    begun = performance.now()
  }
  if (what.skirmish) startSkirmish(what.skirmish)
  else {
    const [campaign, mission] = what.mission!.split(' ')
    const manager = G.TheCampaignManager!
    manager.setCampaignAndMission(campaign!, mission!)
    if (!manager.getCurrentMission()) throw new Error('there is no such mission')
    G.TheWritableGlobalData!.m_pendingFile = manager.getCurrentMap()
    const message = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)!
    for (const argument of [Engine.GAME_SINGLE_PLAYER, 1, 0]) message.appendIntegerArgument(argument)
  }
  await isOver
  Object.assign(logic, { updateLoadProgress })
  Object.assign(display, { draw })
  return { marks, end: now(), endedAt: performance.timeOrigin + performance.now(), pictures, longest, sum: `${logic.getObjectCount()} objects` }
}

/** Runs in the worker that draws: when each picture was done, and how long it took. */
function watchScreen(): void {
  const { player } = self as unknown as { player: { draw(phase: number): void } }, { draw } = player
  const drawn: [at: number, took: number][] = []
  player.draw = function (phase) {
    const begun = performance.now()
    draw.call(this, phase)
    const now = performance.now()
    drawn.push([performance.timeOrigin + now, now - begun])
  }
  Object.assign(self, { drawn })
}

/** Milliseconds by the name of the function: of its own, and with all that it calls. */
function functionsOf({ nodes, samples, timeDeltas }: Profile, inside?: string): { own: Map<string, number>; whole: Map<string, number>; all: number } {
  const byId = new Map(nodes.map(node => [node.id, node])), time = new Map<number, number>()
  samples.forEach((id, at) => time.set(id, (time.get(id) ?? 0) + (timeDeltas[at + 1] ?? 0) / 1000))
  const own = new Map<string, number>(), whole = new Map<string, number>()
  let all = 0
  const add = (map: Map<string, number>, name: string, ms: number): void => void map.set(name, (map.get(name) ?? 0) + ms)
  const walk = (id: number, above: string[], isInside: boolean): number => {
    const { callFrame, children = [] } = byId.get(id)!
    const name = `${callFrame.functionName || '(anonymous)'} ${callFrame.lineNumber + 1}`
    const isHere = isInside || callFrame.functionName === inside
    let sum = time.get(id) ?? 0
    if (isHere && !/^\((root|program|idle)\)/.test(name)) {
      add(own, name, sum)
      all += sum
    }
    for (const child of children) sum += walk(child, [...above, name], isHere)
    if (isHere && !above.includes(name)) add(whole, name, sum)
    return sum
  }
  walk(nodes[0]!.id, [], inside === undefined)
  return { own, whole, all }
}

const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    map: { type: 'string' }, mission: { type: 'string' }, slots: { type: 'string', default: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1:CE,-1,-1,-1,-1:CE,-1,-1,-1,-1' }, again: { type: 'boolean', default: false }, wait: { type: 'string', default: '1' }, chosen: { type: 'string' },
    shell: { type: 'boolean', default: false }, rust: { type: 'string' }, draw: { type: 'string' }, settings: { type: 'string', default: '{}' }, large: { type: 'boolean', default: false }, generals: { type: 'boolean', default: false },
    card: { type: 'boolean', default: false }, idle: { type: 'boolean', default: false }, profile: { type: 'boolean', default: false }, screen: { type: 'boolean', default: false }, inside: { type: 'string' }, json: { type: 'boolean', default: false }, lines: { type: 'string', default: '45' }, out: { type: 'string' },
  },
})
const [games] = positionals
if (!games) throw new Error('usage: node tools/loading.ts FOLDER --map NAME, see the head of this file')
const once = [...(values.map?.split(',') ?? []).map(map => ({ name: map, skirmish: { map, seed: 1, slots: values.slots, cash: 10000, speed: 30, rules: values.large ? RULES_LARGE_BATTLES : RULES_ORIGINAL } })), ...(values.mission ? [{ name: values.mission, mission: values.mission }] : [])]
const game = await openGame(games, {
  words: values.shell ? [] : ['-noshellmap', '-quickstart'], isCardIdle: values.idle, isDrawn: true, hasCard: values.card, draw: values.idle ? 'old' : values.draw, rust: values.rust, isGenerals: values.generals,
  settings: values.settings === 'best' ? BEST : (JSON.parse(values.settings) as Partial<Settings>), onMessage: text => console.log(`[page] ${text.slice(0, 500)}`),
})
try {
  while (!(await game.ask(() => {
    Engine.GameClient.isMovieAbortRequested = () => true
    return !!Engine.G.TheShell?.top() && (!Engine.G.TheWritableGlobalData!.m_shellMapOn || Engine.G.TheGameLogic!.isInShellGame() && Engine.G.TheGameLogic!.getFrame() > 30)
  }))) await sleep(200)
  await sleep(1000 * Number(values.wait))
  console.log((await game.times()).split('\n')[0])
  await game.screen()?.evaluate(watchScreen)
  for (const { name, ...what } of once) for (let time = 0; time < (values.again ? 2 : 1); time++) {
    let loaded!: Loaded
    if (values.chosen && 'skirmish' in what) await game.ask(async ({ skirmish, seconds }) => {
      const logic = Engine.G.TheGameLogic!
      if (logic.isInGame() && !logic.isInShellGame()) logic.clearGameData(false)
      for (const until = performance.now() + 1000 * seconds; performance.now() < until;) {
        const info = chooseSkirmish(skirmish)
        Engine.chooseMap(info.getMap(), info)
        await new Promise(done => setTimeout(done, 30))
      }
    }, { skirmish: what.skirmish, seconds: Number(values.chosen) })
    const work = async (): Promise<void> => {
      loaded = await game.ask(load, what)
      if (values.screen) await sleep(2000)
    }
    const profile = values.profile ? await game.profile(work, values.screen) : (await work(), null)
    const { marks, end, endedAt, pictures, longest, sum } = loaded
    let shown = ''
    if (game.screen()) {
      await sleep(1500)
      const drawn = await game.screen()!.evaluate<[number, number][]>('drawn.splice(0)')
      const first = drawn.find(([at, took]) => at - took >= endedAt)
      if (first) shown = `, on the screen after ${((end + first[0] - endedAt) / 1000).toFixed(2)} s (that picture took ${first[1].toFixed(0)} ms, the longest until then ${Math.max(...drawn.filter(([at]) => at <= first[0]).map(([, took]) => took)).toFixed(0)})`
    }
    if (values.json) console.log(JSON.stringify({ name, time, end, marks }))
    else {
      console.log(`\n${name}${time ? ', once more' : ''}: ${(end / 1000).toFixed(2)} s${shown}, ${sum}, ${pictures} pictures, the longest time without one ${(longest / 1000).toFixed(2)} s`)
      let from = 0
      let [at, step] = [0, 0]
      const all = [...marks, [101, end] as [number, number]]
      for (const [until, text] of STEPS) {
        while (at < all.length && all[at]![0] <= until) step = all[at++]![1]
        if (step - from >= 20) console.log(`  ${(step - from).toFixed(0).padStart(6)} ms  ${text}`)
        from = Math.max(from, step)
      }
    }
    if (profile) {
      if (values.out) writeFileSync(`${values.out}-${name.replaceAll(' ', '-')}-${time}.cpuprofile`, JSON.stringify(profile))
      const { own, whole, all } = functionsOf(profile, values.inside)
      const top = (map: Map<string, number>): string[] => [...map].sort((a, b) => b[1] - a[1]).slice(0, Number(values.lines)).map(([name, ms]) => `${ms.toFixed(0).padStart(6)} ${name}`)
      const [left, right] = [top(own), top(whole)]
      console.log(`busy ${all.toFixed(0)} ms. By themselves, and with all that they call:`)
      left.forEach((line, i) => console.log(`${line.slice(0, 60).padEnd(62)}${right[i] ?? ''}`))
    }
  }
} finally {
  await game.close()
}

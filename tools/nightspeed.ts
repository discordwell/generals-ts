// How fast the game goes where it is hardest, in the page, by its worst ten seconds and not by its middle (docs/large-battles.md, "When it is too much for the machine"): a second of the game has to take a second, whatever the picture does.
//
//   node tools/nightspeed.ts FOLDER [--only hackers,strikes,laptop,armies,late] [--threads 4] [--seconds N] [--enhance 000] [--note FILE] [--out FOLDER]      FOLDER as for tools/play.ts, and the worker alone: far --alone
//
//   hackers   10,000 who sit and earn, and beside them 1,000 against 1,000
//   strikes   200 superweapons fired in one frame, over two armies of 300
//   laptop    8 armies at war on Meridian, from minute 10 to 20, on two slow processors, the same as `tools/laptop.ts --slow`: a laptop of 2018, or --of 0.18 for an older one. It gets slow half a minute before it is measured
//   armies    64 armies, from minute 5 to 15
//   mission   --mission usa/mission05: a mission that nobody plays, from its second minute on, on the same laptop. What its scripts hold up counts as lost: --beats says when
//   late      64 armies most of an hour later: --from FILE, a state that `rust/x run line again "$(node tools/nightspeed.ts FOLDER --settings-of late)" steps=90000 state=FILE` has written
//
// --profile 10: what the page's worker does for so many seconds before that. --called: the page calls for each frame, as where there is one thread.
// --beats: for each ten seconds a line, and what each thread of the browser had of a processor.
// --note FILE: a line for each, with a line above the first that says what is what, and tabs between. Below full speed in the worst ten seconds it ends with 1, and when more than 2 % of its time was taken from a rented machine meanwhile: then the line is no figure. Nor is it when the match was over before half of the scene's seconds; what comes behind the end of a match is never counted.

import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { BEST } from '../src/browser/page/settings.ts'
import { RULES_LARGE_BATTLES } from '../src/engine/large.ts'
import { lookAtFight, middleOfMap, placeArmies, placeHackers } from './armies.ts'
import { below, threadsOf } from './laptop/processes.ts'
import { SlowCores } from './laptop/slowcores.ts'
import { LAPTOP, partOfLaptop, taken, takenSince } from './laptop/speed.ts'
import { describeProfile, type Game, openGame } from './play.ts'
import { fire, placeWeapons } from './superweapons.ts'

type EngineType = typeof import('../src/engine/all.ts')
declare const Engine: EngineType
declare const rust: import('../src/rust/logic.ts').RustLogic

const { values, positionals: [folder] } = parseArgs({ allowPositionals: true, options: {
  only: { type: 'string', default: 'hackers,strikes,laptop,armies' }, threads: { type: 'string', default: '4' }, seconds: { type: 'string' }, enhance: { type: 'string' }, note: { type: 'string' }, out: { type: 'string', default: '.audit' }, from: { type: 'string' }, size: { type: 'string', default: '1440x900' },
  'settings-of': { type: 'string' }, hackers: { type: 'string', default: '10000' }, army: { type: 'string', default: '1000' }, called: { type: 'boolean', default: false }, profile: { type: 'string' }, of: { type: 'string', default: String(LAPTOP) }, beats: { type: 'boolean', default: false }, mission: { type: 'string', default: 'usa/mission05' },
} })
if (!folder) throw new Error('usage: node tools/nightspeed.ts FOLDER [options], see the head of this file')
mkdirSync(values.out, { recursive: true })
const [width, height] = values.size.split('x').map(Number) as [number, number]
const sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))

/** A look at the clock of the game, each quarter of a second. `ruled` and `told`: the milliseconds of the longest frame since the last look, of the rules and of telling the page. `busy`: milliseconds of the rounds of the page's worker */
interface Look { at: number; frame: number; steps: number; tapes: number; ruled: number; told: number; frames: number; busy: number; longest: number; units: number; late: number; worked: number; telling: number; why: string; spared: string }
/** And what is on the screen: pictures so far, milliseconds of the processor for them, and what of the better graphics they have */
interface Seen { at: number; pictures: number; took: number; enhance: number }

/** In the engine's worker. `ran`: when each frame of the rules began, by their own clock where they have one, and how many steps a second it had. */
function watch(): void {
  const { G } = Engine, looks: Look[] = [], ran: [at: number, steps: number][] = [], { UPDATE } = rust, now = { ruled: 0, told: 0, longest: 0, busy: 0, late: 0, worked: 0, telling: 0 }, was = rust.onTook, { update } = G.TheGameEngine!
  // What comes behind the end of a match is not the match: nothing is counted from there on.
  let isOver = false
  const isPlayed = (): boolean => !(isOver ||= !G.TheGameLogic!.isInGame())
  rust.onTook = (ruled, told, late) => {
    was(ruled, told, late)
    if (!isPlayed()) return
    ran.push([performance.timeOrigin + rust.ranAt + late, rust.steps])
    now.late = Math.max(now.late, late)
    now.ruled = Math.max(now.ruled, ruled)
    now.told = Math.max(now.told, told)
    now.worked += ruled + told
    now.telling += told
  }
  // Where the page calls for each frame it is the call that counts.
  rust.UPDATE = function (isFollowed) {
    const begun = performance.timeOrigin + performance.now(), frame = G.TheGameLogic!.getFrame()
    UPDATE.call(this, isFollowed)
    if (isPlayed() && G.TheGameLogic!.getFrame() > frame) ran.push([begun, rust.steps])
  }
  G.TheGameEngine!.update = function () {
    const begun = performance.now()
    update.call(this)
    const took = performance.now() - begun
    now.busy += took
    now.longest = Math.max(now.longest, took)
  }
  let units = 0
  setInterval(() => {
    if (!isPlayed()) return
    if (looks.length % 20 === 0) {
      units = 0
      for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.isKindOf(Engine.KindOfType.KINDOF_INFANTRY) || it.isKindOf(Engine.KindOfType.KINDOF_VEHICLE)) units++
    }
    looks.push({ at: performance.timeOrigin + performance.now(), frame: G.TheGameLogic!.getFrame(), steps: rust.steps, tapes: 0, frames: 0, units, spared: (globalThis as unknown as { spared?: string }).spared ?? '0', why: `${rust.isFree ? '' : 'called '}${G.TheFramePacer!.isCoupled() ? 'coupled ' : ''}${G.TheGameLogic!.isGamePaused() ? 'paused ' : ''}${G.TheGameEngine!.isWaiting() ? 'waits ' : ''}`, ...now })
    Object.assign(now, { ruled: 0, told: 0, longest: 0, busy: 0, late: 0, worked: 0, telling: 0 })
  }, 250)
  Object.assign(globalThis, { looks, ran })
}
/** In the worker that draws. */
function watchScreen(): void {
  const { player } = self as unknown as { player: { draw(...words: unknown[]): void; enhance: number } }, { draw } = player, seen: Seen[] = []
  let pictures = 0, took = 0
  player.draw = function (...words) {
    const begun = performance.now()
    draw.apply(this, words)
    took += performance.now() - begun
    pictures++
  }
  setInterval(() => seen.push({ at: performance.timeOrigin + performance.now(), pictures, took, enhance: player.enhance }), 250)
  Object.assign(self, { seen })
}

interface Scene {
  threads?: string
  isSlow?: boolean
  seconds: number
  open: Partial<Parameters<typeof openGame>[1]>
  prepare(game: Game): Promise<void>
}
const skirmish = (map: string, slots: string) => ({ skirmish: { map, seed: 1, slots, cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES } })
const TWO = 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', middle = `(${middleOfMap})(Engine)`
const reveal = 'Engine.G.ThePartitionManager.revealMapForPlayerPermanently(Engine.G.ThePlayerList.getLocalPlayer().getPlayerIndex())'
/** A game into which something was put goes over to the rules as it stands, and then it has 30 steps a second until the machine has been idle for a while. */
const full = "void Engine.G.TheCommandList.appendMessage(Engine.messageOfSteps({ change: 'steps60' }))"
/** The camera stays where most fight. */
const followFight = (game: Game): Promise<unknown> => game.evaluate(`void setInterval(() => (${lookAtFight})(Engine), 2000)`)
const SCENES: Record<string, Scene> = {
  hackers: { seconds: 60, open: skirmish('Tournament Desert', TWO), async prepare(game) {
    await game.until(30)
    if (values.called) await game.evaluate('void (rust.rest(), rust.isCalled = true)')
    if (values.hackers !== '0') console.log(await game.evaluate<string>(`(said => (rust.again(), said))((${placeHackers})(Engine, ${Number(values.hackers)}, ${middle}))`))
    await game.evaluate(`void ((${placeArmies})(Engine, ${Number(values.army)}, ${middle}), Engine.G.TheTacticalView.lookAt(${middle}), rust.again())`)
    await game.evaluate(reveal)
    await game.until((await game.frame()) + 30)
    await game.evaluate(full)
    await game.until((await game.frame()) + 60)
    await followFight(game)
  } },
  strikes: { seconds: 40, open: skirmish('Meridian', 'HPlayer,0,0,TT,-1,3,-1,-1,1:CE,-1,2,-1,-1'), async prepare(game) {
    await game.until(30)
    await game.evaluate(`(${placeWeapons})(Engine, 200, ${middle}, 450)`)
    await game.until((await game.evaluate<number>('strike.ready')) - 60)
    await game.evaluate(`void ((${placeArmies})(Engine, 300, ${middle}), Engine.G.TheTacticalView.lookAt(${middle}), rust.again())`)
    await game.until((await game.evaluate<number>('strike.ready')) - 20)
    await game.evaluate(full)
    await game.until((await game.evaluate<number>('strike.ready')) + 5)
    await game.evaluate(`void (${fire})(Engine)`)
  } },
  // Its second processor is the second thread of the only core that is left beside the page and who draws.
  laptop: { threads: '', isSlow: true, seconds: 600, open: { asked: { cores: '4', engine: 'rust' }, ...skirmish('Meridian', ['HPlayer,0,0,TT,-1,-1,-1,-1,1', ...new Array<string>(7).fill('CM,-1,-1,-1,-1')].join(':')), width: 1366, height: 768 }, async prepare(game) {
    await game.until(30)
    await game.evaluate(reveal)
    await game.until(10 * 1800 - 900)
    await followFight(game)
  } },
  mission: { threads: '', isSlow: true, seconds: 120, open: { asked: { cores: '4', engine: 'rust' }, width: 1366, height: 768, words: ['-noshellmap', '-quickstart'] }, async prepare(game) {
    while (!(await game.evaluate<boolean>("typeof Engine !== 'undefined' && (Engine.G.TheShell?.isShellActive() ?? false)"))) await sleep(500)
    await sleep(3000)
    const [campaign, name] = values.mission.split('/')
    await game.evaluate(`void (() => {
      const { G, GameMessage_Type } = Engine, all = G.TheCampaignManager
      all.setCampaignAndMission('${campaign}', '${name}')
      all.setGameDifficulty(1)
      all.setRankPoints(0)
      G.TheShell.hideShell()
      G.TheWritableGlobalData.m_pendingFile = all.getCurrentMap()
      const order = G.TheMessageStream.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
      for (const number of [Engine.GAME_SINGLE_PLAYER, 1, 0, 30]) order.appendIntegerArgument(number)
      Engine.InitRandom(0)
    })()`)
    await game.until(60 * 30)
  } },
  armies: { seconds: 600, open: { asked: { armies: '64', seed: '1', map: 'Meridian' } }, prepare: game => game.until(5 * 1800) },
  late: { seconds: 600, open: { asked: { armies: '64', seed: '1', map: 'Meridian' } }, async prepare(game) {
    if (!values.from) throw new Error('late: --from FILE')
    await game.until(60)
    await game.evaluate(`void (globalThis.state = Uint8Array.from(atob(${JSON.stringify(readFileSync(values.from).toString('base64'))}), letter => letter.charCodeAt(0)), rust.goOn(state))`)
    await sleep(5000)
  } },
}

const SPAN = 10_000
/** Full speed is counted where it is made, by the rules' own clock: frames that have begun of those that were due. One more or less in ten seconds is a third of a percent. This limit stood before the first number by this clock. */
const FULL = 99.5
/** The worst ten seconds by that: how much of full speed, from when on, and with how many steps a second in the mean */
function worstOf(ran: readonly (readonly [at: number, steps: number])[]): { speed: number; at: number; steps: number } {
  let least = { speed: Infinity, at: ran[0]?.[0] ?? 0, steps: 0 }
  // A window begins with a frame or ends with one: so a halt is seen at its worst.
  const begins = ran.flatMap(([at]) => [at, at - SPAN]).filter(at => at >= ran[0]![0] && at + SPAN <= ran.at(-1)![0]).sort((a, b) => a - b)
  let from = 0, to = 0
  for (const begin of begins) {
    while (from < ran.length && ran[from]![0] < begin) from++
    while (to < ran.length && ran[to]![0] < begin + SPAN) to++
    const speed = (to - from) / (SPAN * 0.0003)
    if (speed < least.speed) least = { speed, at: begin, steps: ran.slice(from, to).reduce((sum, [, steps]) => sum + steps, 0) / Math.max(1, to - from) }
  }
  return least
}
/** The same as the page hears of it, which is some time after a frame has run, and not always equally late */
function worst(looks: readonly Look[]): { speed: number; from: number } {
  let least = { speed: Infinity, from: 0 }
  for (let i = 0, j = 0; i < looks.length; i++) {
    while (j < looks.length && looks[j]!.at - looks[i]!.at < SPAN) j++
    if (j >= looks.length) break
    const speed = (looks[j]!.frame - looks[i]!.frame) / (looks[j]!.at - looks[i]!.at) / 0.0003
    if (speed < least.speed) least = { speed, from: i }
  }
  return least
}
const a = (time: number): string => time.toFixed(1)
/** Over so many percent taken from the machine (tools/laptop/speed.ts) a time says nothing about the program. */
const MOST_TAKEN = 2
/** Milliseconds of the processor of each thread of the browser so far */
const spentBy = (): Map<number, { name: string; milliseconds: number }> => new Map(below(process.pid).flatMap(({ id, kind }) => [...threadsOf(id)].map(([thread, { name, milliseconds }]) => [thread, { name: `${kind} ${name} ${thread}`, milliseconds }] as const)))
const commit = (() => { try { return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim() } catch { return '?' } })()
let isRed = false
if (values['settings-of']) {
  const game = await openGame(folder, { isAsPlayed: true, width, height, rust: values.threads, isCardIdle: true, settings: {}, ...SCENES[values['settings-of']]!.open, onMessage: text => console.error(text) })
  await game.until(5)
  console.log(await game.evaluate<string>('Engine.GameInfoToAsciiString(Engine.G.TheGameInfo)'))
  await game.close()
  process.exit()
}
for (const name of values.only.split(',')) {
  const scene = SCENES[name]
  if (!scene) throw new Error(`there is no scene ${name}: ${Object.keys(SCENES).join(', ')}`)
  const threads = scene.threads ?? values.threads, part = scene.isSlow ? partOfLaptop(Number(values.of)) : 1
  const machine: { slow: SlowCores | null } = { slow: null }, missing = new Set<string>()
  const game = await openGame(folder, {
    isAsPlayed: true, width, height, rust: threads, isCardIdle: true, cardTakes: 4, pictures: 60, settings: { ...BEST }, enhance: values.enhance, ...scene.open,
    onMessage: text => {
      if (/^\s*$|Not there yet|DevTools/.test(text) || missing.has(text) || missing.size > 20) return
      missing.add(text)
      console.log(`[page] ${text.slice(0, 400)}`)
    },
  })
  try {
    await scene.prepare(game)
    if (values.called) await game.evaluate('void (rust.isCalled = true)')
    if (scene.isSlow) {
      machine.slow = new SlowCores(2, part, () => below(process.pid).map(({ id }) => id))
      await sleep(30_000)
    }
    const load = loadavg()[0]!
    await game.evaluate(`(${watch})()`)
    await game.screen()?.evaluate(watchScreen)
    const seconds = Number(values.seconds ?? scene.seconds), before = taken(), had = spentBy()
    if (values.profile) {
      const profile = await game.profile(Number(values.profile))
      if (profile) {
        writeFileSync(join(values.out, `${name}.cpuprofile`), JSON.stringify(profile))
        console.log(describeProfile(profile, Number(values.profile)))
      }
    }
    await sleep(1000 * seconds)
    const spent = [...spentBy()].map(([thread, { name, milliseconds }]) => ({ name, part: (milliseconds - (had.get(thread)?.milliseconds ?? 0)) / seconds / 10 })).filter(({ part }) => part >= 1).sort((a, b) => b.part - a.part)
    const lost = takenSince(before)
    const looks = JSON.parse(await game.evaluate<string>('JSON.stringify(looks)')) as Look[], seen = (await game.screen()?.evaluate('seen') ?? []) as Seen[]
    const ran = JSON.parse(await game.evaluate<string>('JSON.stringify(ran)')) as [number, number][], rules = worstOf(ran), heard = worst(looks), first = looks[0]!, last = looks.at(-1)!, lasted = (last.at - first.at) / 1000, isOver = lasted < seconds - 1, isShort = lasted < seconds / 2, isNone = lost > MOST_TAKEN || isShort, mean = (last.frame - first.frame) / (last.at - first.at) / 0.0003
    const between = (from: number, to: number): string => {
      const some = seen.filter(({ at }) => at >= from && at <= to), own = looks.filter(({ at }) => at >= from && at <= to), [one, two] = [some[0], some.at(-1)]
      if (!one || !two || one === two) return 'no pictures'
      return `${a((two.pictures - one.pictures) / (two.at - one.at) * 1000)} pictures a second of ${a((two.took - one.took) / (two.pictures - one.pictures))} ms, the page at work for ${a(own.reduce((sum, { busy }) => sum + busy, 0) / (to - from) * 100)} %, the rules for ${a(own.reduce((sum, { worked }) => sum + worked, 0) / (to - from) * 100)} % (telling ${a(own.reduce((sum, { telling }) => sum + telling, 0) / (to - from) * 100)}), their longest frame ${a(Math.max(...own.map(({ ruled }) => ruled)))} ms and its telling ${a(Math.max(...own.map(({ told }) => told)))}, at most ${a(Math.max(...own.map(({ late }) => late)))} late, the longest round ${a(Math.max(...own.map(({ longest }) => longest)))}`
    }
    // With what came right behind them: the frame that held up the last ones in there is told of when it has ended.
    const at = looks.findLast(look => look.at <= rules.at) ?? first, upTo = (looks.find(look => look.at > rules.at + SPAN + 250) ?? last).at, whole = (ran.length - 1) / (ran.at(-1)![0] - ran[0]![0]) / 0.0003, shown = (from: number): Seen | undefined => seen.find(it => it.at >= from), thirty = looks.filter(({ steps }) => steps === 30).length / looks.length * 100
    const given = `${isOver ? `the match was over after ${a(lasted)} s of ${seconds}${isShort ? ', too soon for a figure' : ''}; ` : ''}enhance ${shown(first.at)?.enhance.toString(16)} to ${shown(at.at + SPAN)?.enhance.toString(16)}, level ${looks.find(look => look.at >= at.at + SPAN)?.spared} of what gives way, ${looks.map(({ spared }) => spared).sort().at(-1)} at most, 30 steps for ${a(thirty)} % of the time`
    console.log(`${name}, ${threads || 'as many as it takes'} threads, ${last.units} units that the page knows, load ${a(load)}, ${a(lost)} % of its time taken from the machine${isOver ? `, the match was over after ${a(lasted)} s of ${seconds}` : ''}${isNone ? ': SO THIS IS NO FIGURE' : ''}${scene.isSlow ? `, each thread with ${part.toFixed(2)} of a processor` : ''}
  WORST TEN SECONDS ${a(rules.speed)} % with ${a(rules.steps)} steps a second by the clock of the rules, ${a((at.at - first.at) / 1000)} s after the beginning (the page heard of ${a(heard.speed)} % in its worst ones): ${between(at.at, upTo)}
  the whole ${a(whole)} % (heard of: ${a(mean)}): ${between(first.at, last.at)}
  ${given}`)
    const stood = looks.flatMap((look, i) => { const before = looks[i - 1]; return before && look.frame - before.frame < (look.at - before.at) * 0.015 ? [`${a((look.at - first.at) / 1000)}: ${look.frame - before.frame} frames in ${a(look.at - before.at)} ms ${look.why}`] : [] })
    if (stood.length > 0) console.log(`  it stood or went at less than half its speed ${stood.length} times: ${stood.slice(0, 12).join('; ')}`)
    if (values.beats) {
      console.log(`  of a processor: ${spent.map(({ name, part }) => `${name} ${a(part)} %`).join(', ')}`)
      for (let from = first.at; from + SPAN <= last.at; from += SPAN) console.log(`  ${a((from - first.at) / 1000)} s, ${a(ran.filter(([at]) => at >= from && at < from + SPAN).length / SPAN / 0.0003)} %, ${looks.find(look => look.at >= from)?.steps} steps, level ${looks.find(look => look.at >= from)?.spared}: ${between(from, from + SPAN)}`)
    }
    isRed ||= isNone || rules.speed < FULL
    if (values.note) {
      const head = 'time\tcommit\tscene\tthreads\tworst ten seconds, %\tsteps a second in them\tmean, %\tthe page heard of, worst and mean\tin the worst ones\tin the mean\tgiven way\tload\ttaken from the machine, %\n'
      if (!statSync(values.note, { throwIfNoEntry: false })?.size) appendFileSync(values.note, head)
      appendFileSync(values.note, `${new Date().toISOString().slice(0, 16)}Z\t${commit}\t${name}\t${threads}\t${a(rules.speed)}\t${a(rules.steps)}\t${a(whole)}\t${a(heard.speed)}, ${a(mean)}\t${between(at.at, upTo)}\t${between(first.at, last.at)}\t${given}\t${a(load)}\t${a(lost)}\n`)
    }
    await game.check()
  } catch (error) {
    isRed = true
    console.log(`${name}: NO: ${(error as Error).stack}`)
  } finally {
    await game.close().catch(() => {})
    await machine.slow?.end()
  }
}
process.exit(isRed ? 1 : 0)

/**
 * Plays skirmishes of computer players in the reference and in the port, frame beside frame, and writes a table of where the two part.
 *
 *   node judge/battles.ts <folder of results> --game <folder of Zero Hour, with Generals in ZH_Generals> --program <the reference's program> --libraries <its build folder>
 *        [--battles 0-185] [--slice 2/5] [--jobs 4] [--last 9000] [--every 30] [--again] [--trust] [--coverage <folder>] [--fault "700 draw"] [--port-fault "700 draw"]
 *   --recordings <folder> only writes the recordings of these battles there, for judge/port.ts and tools/original/play.sh
 *   --coverage <folder> plays the port alone and writes there which lines ran, for judge/coverage.ts
 *   node judge/battles.ts <folder of results> --table        writes the tables of docs/compared.md and docs/battles.md from the results
 *   --missions with both: every mission and challenge of the player's Campaign.ini and every other map for one player, with a camera that the scripts move. In the first round
 *     nobody plays, in the others somebody gives orders (judge/orders.ts). The table is docs/missions.md
 *   --generals with both: the first game, with its folder as --game and the reference built with tools/original/generals.patch
 *
 * A battle is a number: map, sides, strengths and seed follow from it (battleOf). Maps, players and sides have numbers here, since their names belong to the game.
 * The random numbers are compared in each frame, all blocks and objects in each 30th: to write them takes longer than to play. The results are one small file for each
 * battle. For the reference they keep one checksum for each frame, so the next version of the port is compared without playing the reference again. Where the two part, both
 * play once more and write every field and every random draw of the frames since they were last seen to be the same. --trust takes the checksums of another build of the
 * reference, too: for one that was changed in what it writes and not in how it plays.
 */
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, constants, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { type Difference, differences, differenceText, frameTexts, parseFrame, placeOf } from './compare.ts'
import type { Mission } from './battles-rules.ts'
import { addCoverage } from './coverage.ts'
import { recordingOf, type Skirmish, WATCHER } from './recording.ts'

interface Rules { maps: { name: string; players: number }[]; sides: number; missions: Mission[] }
interface Battle { number: number; group: string; mapNumber: number; sides: number[]; levels: string; last: number; skirmish?: Skirmish; mission?: { begin: string; orders: number } }

interface Result {
  battle: number; group: string; map: number; sides: number[]; levels: string; last: number
  /** Checksums of the reference's program and of the port's sources. */
  reference: string; port: string
  /** How many frames are the same from the first one on. */
  same: number
  /** The first difference: the frame, its cause as far as one frame shows it, and what differs in it. */
  parts?: { frame: number; cause: string; what: string[] }
  /** Where one of the two ended by itself. */
  stopped?: string
}

const GROUPS = {
  pairs: 'Every side against every other, two players',
  full: 'Every map, as many players as it holds',
  long: 'To the end of the battle, two players',
  mixed: 'Any mixture, two to eight players, also with more or less money',
}

/** What a battle's number stands for: 78 pairs of sides, every map once with all its places taken, 12 long ones, and then any mixture. */
function battleOf(number: number, rules: Rules, last: number): Battle {
  const { maps, sides: count } = rules
  const small = maps.flatMap((m, i) => m.players === 2 ? [i] : [])
  const pairs = Array.from({ length: count }, (_, a) => Array.from({ length: count - a }, (_, b) => [a, a + b])).flat() as [number, number][]
  const level = (n: number): string => 'EMH'[n % 3]!
  let group: keyof typeof GROUPS, mapNumber: number, sides: number[], levels: string, teams = false, cash: number | undefined, oneSuperweapon: boolean | undefined
  if (number < pairs.length) {
    group = 'pairs'
    mapNumber = small[number % small.length]!
    sides = pairs[number]!
    levels = level(number) + level(Math.floor(number / 3))
  } else if (number < pairs.length + maps.length) {
    group = 'full'
    mapNumber = number - pairs.length
    sides = Array.from({ length: Math.min(maps[mapNumber]!.players, 8) }, (_, i) => (number + i * 5) % count)
    levels = sides.map((_, i) => level(number + i)).join('')
    teams = number % 2 === 0
  } else if (number < pairs.length + maps.length + 12) {
    const n = number - pairs.length - maps.length
    group = 'long'
    mapNumber = small[(n * 5 + 2) % small.length]!
    sides = [n % count, (n * 5 + 3) % count]
    levels = n % 2 ? 'HE' : 'HH'
    last = Math.max(last, 40000)
  } else {
    group = 'mixed'
    const hash = createHash('md5').update(String(number)).digest()
    mapNumber = hash.readUInt16LE(0) % maps.length
    sides = Array.from({ length: 2 + hash[2]! % (Math.min(maps[mapNumber]!.players, 8) - 1) }, (_, i) => hash[3 + i]! % count)
    levels = sides.map((_, i) => level(hash[11]! + i * hash[12]!)).join('')
    teams = hash[13]! % 2 === 0
    cash = [5000, 10000, 20000, 50000][hash[14]! % 4]
    oneSuperweapon = hash[15]! % 2 === 0
  }
  const slots = sides.map((side, i) => `C${levels[i]},-1,${side + 2},-1,${teams && sides.length > 2 ? i % 2 : -1}`)
  // Eight computer players leave no place for somebody who watches.
  const watched = slots.length < 8
  return { number, group, mapNumber, sides, levels, last, skirmish: { map: maps[mapNumber]!.name, seed: 1000 + number, end: last + 50, slots: watched ? [WATCHER, ...slots] : slots, local: watched ? 0 : -1, cash, oneSuperweapon, isGenerals: values.generals } }
}

/** All missions, medium and without a player, then all again with the orders of somebody, in another strength each time. */
function missionOf(number: number, missions: Mission[], last: number): Battle {
  const mapNumber = number % missions.length, round = Math.floor(number / missions.length), level = [1, 0, 2][round % 3]!
  const { campaign, mission, begin } = missions[mapNumber]!
  return { number, group: 'missions', mapNumber, sides: [campaign, mission], levels: 'EMH'[level]!, last, mission: { begin: begin(level), orders: round } }
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  game: { type: 'string' }, program: { type: 'string' }, libraries: { type: 'string' }, battles: { type: 'string', default: '0-185' }, slice: { type: 'string', default: '1/1' },
  jobs: { type: 'string' }, last: { type: 'string', default: '9000' }, every: { type: 'string', default: '30' }, again: { type: 'boolean' }, trust: { type: 'boolean' }, coverage: { type: 'string' }, recordings: { type: 'string' }, fault: { type: 'string' }, 'port-fault': { type: 'string' },
  generals: { type: 'boolean', default: false }, missions: { type: 'boolean', default: false }, table: { type: 'boolean' }, list: { type: 'boolean' },
} })
const root = resolve(import.meta.dirname, '..')
const results = resolve(positionals[0] ?? (() => { throw new Error('which folder of results?') })())
const resultPath = (n: number): string => join(results, `${n}.json`)
const allResults = (): Result[] => readdirSync(results).filter(f => /^\d+\.json$/.test(f)).map(f => JSON.parse(readFileSync(join(results, f), 'utf8')) as Result).sort((a, b) => a.battle - b.battle)

if (values.table) {
  const { writeMissions, writeTables } = await import('./battles-table.ts')
  if (values.missions) writeMissions(allResults(), root, values.generals)
  else writeTables(allResults(), GROUPS, root, values.generals)
} else {
  await playAll()
}

async function playAll(): Promise<void> {
  const need = (name: 'game' | 'program' | 'libraries'): string => resolve(values[name] ?? (() => { throw new Error(`--${name} is missing`) })())
  const game = need('game'), program = need('program'), libraries = need('libraries')
  mkdirSync(results, { recursive: true })
  const every = Number(values.every), isGenerals = values.generals ? ['--generals'] : []
  const reference = createHash('sha256').update(readFileSync(program)).digest('hex').slice(0, 12)
  const sources = createHash('sha256')
  for (const file of readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).filter(f => /^(engine|formats)\/.*\.ts$/.test(f)).sort()) sources.update(file).update(readFileSync(join(root, 'src', file)))
  const port = sources.digest('hex').slice(0, 12)

  const { rulesOf } = await import('./battles-rules.ts')
  const rules: Rules = rulesOf(game, values.generals)
  const [from, to = from] = values.battles.split('-').map(Number) as [number, number?]
  const [slice, slices] = values.slice.split('/').map(Number) as [number, number]
  const battles = Array.from({ length: to! - from + 1 }, (_, i) => values.missions ? missionOf(from + i, rules.missions, Number(values.last)) : battleOf(from + i, rules, Number(values.last))).filter((_, i) => i % slices === slice - 1)
  if (values.list) return console.log(battles.map(b => `${b.number}: map ${b.mapNumber} (${b.mission ? `${b.mission.begin}), orders ${b.mission.orders}` : `${b.skirmish!.map}), ${b.skirmish!.slots.join(' ')}, seed ${b.skirmish!.seed}`}, to ${b.last}`).join('\n'))

  if (values.recordings) {
    mkdirSync(values.recordings, { recursive: true })
    return battles.forEach(b => b.skirmish && writeFileSync(join(values.recordings!, `${b.number}.rep`), recordingOf(b.skirmish)))
  }

  /** Starts a program that writes a dump to where `command` is told to. A named pipe takes it, so nothing of it lies on the disk. */
  function run(folder: string, name: string, command: (dump: string) => [string, string[], NodeJS.ProcessEnv]): { frames: AsyncGenerator<string>; ended: Promise<number>; log: string } {
    const dump = join(folder, name), log = `${dump}.log`
    execFileSync('mkfifo', [dump])
    const [file, args, env] = command(dump)
    const out = openSync(log, 'w')
    const child = spawn(file, args, { stdio: ['ignore', out, out], env: { ...process.env, ...env } })
    closeSync(out)
    const reader = spawn('cat', [dump], { stdio: ['ignore', 'pipe', 'ignore'] })
    const ended = new Promise<number>(done => child.on('close', code => {
      // Whoever ended before it opened the pipe leaves the reader waiting.
      try { closeSync(openSync(dump, constants.O_WRONLY | constants.O_NONBLOCK)) } catch {}
      done(code ?? -1)
    }))
    async function* frames(): AsyncGenerator<string> {
      let silence = setTimeout(() => {}, 0), complete = false
      try {
        for await (const text of frameTexts(reader.stdout)) {
          clearTimeout(silence)
          silence = setTimeout(() => child.kill(), 15 * 60_000)
          yield text
        }
        complete = true
      } finally {
        clearTimeout(silence)
        if (!complete) child.kill()
        reader.kill()
      }
    }
    return { frames: frames(), ended, log }
  }

  const sumOf = (text: string): number => createHash('md5').update(text.replace(/end\n$/, ''), 'latin1').digest().readUInt32LE(0)

  async function play(b: Battle, folder: string): Promise<Result> {
    const recording = join(folder, 'battle.rep')
    if (b.skirmish) writeFileSync(recording, recordingOf(b.skirmish))
    const { begin = '', orders = 0 } = b.mission ?? {}
    if (orders) execFileSync(process.execPath, [join(root, 'judge/orders.ts'), ...isGenerals, game, join(folder, 'orders'), begin.replace(/^mission /, ''), '--mission', '--seed', String(b.number), '--last', String(b.last), '--pace', '0.3'], { stdio: 'ignore' })
    const judge = (name: string, last: number, detail?: string) => run(folder, name, dump => [join(root, 'tools/original/play.sh'), [program, libraries, game, ...b.skirmish ? [recording] : []], {
      ...b.mission && { GENERALS_JUDGE_PLAY: begin, GENERALS_JUDGE_VIEW: '1', ...orders && { GENERALS_JUDGE_ORDERS: '/out/orders' } },
      GENERALS_JUDGE: dump, GENERALS_JUDGE_LAST: String(last), GENERALS_JUDGE_EVERY: String(every), GENERALS_JUDGE_CLIENT_DRAWS: '1', ...detail && { GENERALS_JUDGE_DETAIL: detail }, ...values.fault && { GENERALS_JUDGE_FAULT: values.fault } }])
    const played = (name: string, last: number, detail?: string) => run(folder, name, dump => [process.execPath, [join(root, 'judge/port.ts'), ...isGenerals, game, ...b.skirmish ? [recording] : ['--start', begin, '--view', ...orders ? ['--orders', join(folder, 'orders')] : []], '--last', String(last), '--every', String(every), '--client-draws', '--dump', dump,
      ...detail ? ['--detail', detail] : [], ...values['port-fault'] ? ['--fault', values['port-fault']] : []], values.coverage ? { NODE_V8_COVERAGE: join(folder, 'coverage') } : {}])

    // The battle, and then the reference: a battle whose map, sides or settings have changed is another one.
    const start = `${b.number}.${createHash('sha256').update(b.skirmish ? recordingOf({ ...b.skirmish, end: 0 }) : `${begin} ${orders} ${b.last}`).update(orders ? readFileSync(join(folder, 'orders')) : '').update(`${every} client`).update(values.fault ?? '').digest('hex').slice(0, 12)}.`
    const kept = join(results, `${start}${reference}.sums`)
    const usable = [kept, ...values.trust ? readdirSync(results).filter(f => f.startsWith(start) && f.endsWith('.sums')).map(f => join(results, f)) : []].find(f => existsSync(f) && (b.mission || statSync(f).size / 4 > b.last))
    const known = usable ? new Uint32Array(new Uint8Array(readFileSync(usable)).buffer) : null
    const other = played('port', b.last)
    const result: Result = { battle: b.number, group: b.group, map: b.mapNumber, sides: b.sides, levels: b.levels, last: b.last, reference, port, same: 0 }

    if (values.coverage) {
      for await (const _ of other.frames) result.same++
      await other.ended
      addCoverage(join(folder, 'coverage'), resolve(values.coverage), `slice-${slice}-${slices}`)
      return result
    }

    let parted = false, frame = 0
    const beside = async (sum: number): Promise<void> => {
      if (parted) return
      const got = await other.frames.next()
      if (!got.done) frame = Number(got.value.split(' ', 2)[1])
      if (!got.done && sumOf(got.value) === sum) return void result.same++
      parted = true
      if (got.done) {
        await other.ended
        result.stopped = `the port ends after frame ${frame}: ${lastWords(other.log)}`
      } else await other.frames.return(undefined)
    }
    if (known) {
      for (const sum of known.subarray(0, b.last + 1)) if (!parted) await beside(sum)
    } else {
      const judged = judge('reference', b.last)
      const sums: number[] = []
      for await (const text of judged.frames) {
        const sum = sumOf(text)
        sums.push(sum)
        await beside(sum)
      }
      if (await judged.ended === 0) writeFileSync(kept, Uint32Array.from(sums))
      else result.stopped = `the reference ends after frame ${sums.length}: ${lastWords(judged.log)}`
    }
    // A mission that is lost ends before its last frame, and it has to end in both.
    if (!parted && !result.stopped && result.same <= b.last && !(await other.frames.next()).done) result.stopped = `the reference ends after frame ${result.same}, and the port goes on`
    await other.frames.return(undefined)

    if (parted && !result.stopped) {
      // The frame before the last one with all objects was the same; the difference can have come in any frame since then.
      const from = Math.max(Math.ceil(frame / every) * every - every + 1, 0), detail = `${from}-${frame}`
      const a = judge('reference-detail', frame, detail), z = played('port-detail', frame, detail)
      for await (const text of a.frames) {
        const got = await z.frames.next()
        if (got.done) throw new Error(`the port does not come as far again: ${lastWords(z.log)}`)
        if (!text.startsWith('frame ') || Number(text.split(' ', 2)[1]) < from || result.parts) continue
        const one = parseFrame(text), wrong = differences(one, parseFrame(got.value))
        if (wrong.length) result.parts = { frame: one.number, cause: causeOf(wrong, program), what: wrong.slice(0, 12).map(d => differenceText(d, program)) }
      }
      await z.frames.return(undefined)
      if (!result.parts) throw new Error(`frames ${detail} are the same when they are played again`)
      result.same = result.parts.frame
    }
    return result
  }

  let next = 0
  await Promise.all(Array.from({ length: Number(values.jobs ?? Math.ceil(availableParallelism() / 2)) }, async () => {
    for (let b; (b = battles[next++]);) {
      if (!values.again && existsSync(resultPath(b.number))) {
        const old = JSON.parse(readFileSync(resultPath(b.number), 'utf8')) as Result
        if (old.reference === reference && old.port === port && old.last === b.last) continue
      }
      const start = performance.now(), folder = mkdtempSync(join(tmpdir(), 'battle-'))
      try {
        const r = await play(b, folder)
        if (!values.coverage && !values.fault && !values['port-fault']) writeFileSync(resultPath(b.number), JSON.stringify(r, null, 1))
        console.log(`${b.number}: ${r.same} of ${r.last} frames the same, ${((performance.now() - start) / 1000).toFixed(0)} s${r.parts ? `\n   ${r.parts.cause}\n   ${r.parts.what.slice(0, 5).join('\n   ')}` : ''}${r.stopped ? `\n   ${r.stopped}` : ''}`)
      } catch (e) {
        console.log(`${b.number}: FAILED: ${(e as Error).stack}`)
      } finally {
        rmSync(folder, { recursive: true, force: true })
      }
    }
  }))
}

/** What a program that broke down said last. */
function lastWords(log: string): string {
  const lines = readFileSync(log, 'latin1').split('\n').filter(l => l.trim())
  const at = lines.findLastIndex(l => /^(\w*Error|.*Error:)/.test(l))
  return (at === -1 ? lines.slice(-2) : lines.slice(at, at + 4)).map(l => l.trim().replace(/file:\/\/\S*\//, '')).join(' ').slice(0, 400)
}

/** The first difference in a few words, without a name out of the game's files: the random draw that is odd, or else the field. */
function causeOf(wrong: Difference[], program: string): string {
  const field = (line: string): string => {
    const at = /^\. [^@ ]*?([^.@ ]*)@(\w+\.ts):(\d+) /.exec(line)
    if (!at) return line.split(' ')[1] ?? line
    const above = readFileSync(join(root, 'src/engine', at[2]!), 'utf8').split('\n').slice(0, Number(at[3])), source = above.at(-1)!.trim()
    // The class in whose text the line stands: at run time it is called by the name of the heir.
    const owner = above.map(l => /^(?:export )?(?:abstract )?class (\w+)/.exec(l)?.[1]).findLast(name => name) ?? at[2]
    return `${owner}.${at[1]}: ${/\bm_\w+/.exec(source)?.[0] ?? `\`${source.slice(0, 60)}\``}`
  }
  const draw = wrong.find(d => d.part === 'random numbers' && d.place)
  if (draw) {
    const who = (line: string | undefined): string => line?.split(' ')[1] ?? 'nobody'
    const [one, two] = [who(draw.first), who(draw.second)]
    return `random number drawn by ${one} in the reference, by ${two} in the port`
  }
  const d = wrong.find(d => d.place && d.second?.startsWith('. '))
  if (d) return field(d.second!)
  const only = wrong.find(d => d.first === undefined || d.second === undefined)
  if (only) return `an object that only the ${only.first === undefined ? 'port' : 'reference'} has`
  const part = wrong[0]?.part ?? 'nothing in the second run'
  const bytes = wrong[0]?.first && /^\. ([0-9a-f]+) /.exec(wrong[0].first)
  return bytes ? placeOf(program, bytes[1]!) : part.replace(/^object .*/, 'an object')
}

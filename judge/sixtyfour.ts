/**
 * Whole matches of many computers, everybody against everybody, from the first dozer to the last one alive, in the Rust engine: a line for each, who has won and when, what a frame took, the worst second with the units that lived then, and the memory at the end.
 *
 *   node judge/sixtyfour.ts <folder of Zero Hour, with Generals in ZH_Generals> [--seeds 1-10] [--maps "Meridian,Lantern City"] [--count 64] [--levels MH] [--steps 30] [--threads 8] [--jobs 1] [--minutes 120] [--to FOLDER] [--watch] [--beat 20]
 *   node judge/sixtyfour.ts <folder of Zero Hour> --same "native 1,native 8,page 4" [--seeds 1] [--minutes 20] [--flip 20000]
 *
 * --beat 20 beats somebody each 20 seconds from the fourth minute on, without a fight: so a match is over soon, for whoever looks for what goes wrong when somebody is beaten.
 * A match that stops is played once more from its last whole minute, by a program that knows its lines, and says where it was.
 * A match is a seed and a map: the first seed plays on the first map, the next on the next. --to keeps what each has said, minute by minute, and --watch shows it while they play.
 * --same plays each match in all these ways, which have to come to the same after every 1,000 frames. With --flip one bit of the state turns over in that frame in the last way, and the first sum behind it has to tell.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { withOurMaps } from './ourmaps.ts'

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  seeds: { type: 'string', default: '1-10' }, maps: { type: 'string', default: 'Meridian,Lantern City' }, count: { type: 'string', default: '64' }, levels: { type: 'string', default: 'MH' }, steps: { type: 'string', default: '30' },
  threads: { type: 'string', default: '8' }, jobs: { type: 'string', default: '1' }, minutes: { type: 'string', default: '120' }, to: { type: 'string' }, same: { type: 'string' }, flip: { type: 'string' }, watch: { type: 'boolean', default: false }, beat: { type: 'string' },
} })
if (!game) throw new Error('usage: node judge/sixtyfour.ts <folder of Zero Hour> [--seeds 1-10]')
const WAYS: Record<string, string> = { native: 'run', node: 'node', page: 'page' }
const folder = withOurMaps(game), first = join(folder, 'ZH_Generals'), env = { ...process.env, FAST: process.env.FAST ?? '1', RUST_BACKTRACE: '1', ZEROHOUR: folder, GENERALS: existsSync(first) ? first : '' }
const [from, to = from] = values.seeds.split('-').map(Number) as [number, number?], maps = values.maps.split(',')
const matches = Array.from({ length: to! - from + 1 }, (_, i) => ({ seed: from + i, map: maps[i % maps.length]! }))

interface Said { end: string; sums: string[]; text: string }
async function play({ seed, map }: typeof matches[number], way: string, threads: string, flip?: string, from?: string): Promise<Said> {
  const kept = join(folder, `${map}-${seed}-${way}-${threads}.state`), isNative = way === 'native'
  const words = ['everybody', `count=${values.count}`, `map=${map}`, `seed=${seed}`, `levels=${values.levels}`, `steps=${values.steps}`, `last=${Number(values.minutes) * 60 * Number(values.steps)}`, `every=${60 * Number(values.steps)}`, 'long=yes', `threads=${threads}`, ...flip ? [`flip=${flip}`] : [], ...values.beat ? [`beat=${values.beat}`] : [], ...from ? [`from=${from}`] : isNative ? [`keep=${kept}`] : []]
  const program = spawn(resolve(import.meta.dirname, '../rust/x'), [WAYS[way]!, 'start', ...words], { env: { ...env, THREADS: threads, ...from && { FAST: '' } }, stdio: ['ignore', 'pipe', 'pipe'] })
  let text = '', errors = '', shown = 0
  program.stdout.setEncoding('utf8').on('data', (more: string) => {
    text += more
    for (let end = text.indexOf('\n', shown); end >= 0; shown = end + 1, end = text.indexOf('\n', shown)) {
      const line = text.slice(shown, end)
      if (values.watch && / min[,:] |^END /.test(line)) console.log(`${map} ${seed}: ${line}`)
    }
  })
  program.stderr.setEncoding('utf8').on('data', (more: string) => { errors += more })
  const status = await new Promise<number | null>(done => program.on('close', done)), name = `${map.replaceAll(' ', '-')}-${seed}`
  if (values.to) {
    mkdirSync(values.to, { recursive: true })
    writeFileSync(join(values.to, `${name}-${way}-${threads}${from ? '-again' : ''}.txt`), text + errors)
  }
  const lines = text.split('\n'), end = lines.find(line => line.startsWith('END '))?.slice(4)
  const last = lines.findLast(line => / min, frame /.test(line)) ?? 'before the first minute', stop = errors.slice(Math.max(0, errors.indexOf('panicked at'))).split('\n')
  // What it says, and the lines of ours that it was in
  const why = [...stop.slice(0, 2), ...stop.filter(line => / at \.\//.test(line)).slice(0, 12).map(line => line.trim())].join('\n  ')
  if (!end && !from && isNative && existsSync(kept)) return { ...await play({ seed, map }, way, threads, flip, kept), text }
  return { end: end ? `${end}${from ? ', WHEN IT WENT ON FROM ITS LAST MINUTE, and the first time it stopped' : ''}` : `STOPPED (${status}) behind ${last}: ${why}`, sums: lines.filter(line => line.startsWith('sum ')), text }
}

let isGood = true
try {
  if (values.same) {
    const ways = values.same.split(',').map(way => way.trim().split(' ') as [string, string])
    for (const match of matches) {
      const all: Said[] = []
      for (const [i, [way, threads]] of ways.entries()) {
        all.push(await play(match, way, threads, i === ways.length - 1 ? values.flip : undefined))
        console.log(`${match.map} ${match.seed}, ${way} on ${threads}: ${all.at(-1)!.end}`)
      }
      const [one, ...others] = all as [Said, ...Said[]]
      for (const [i, other] of others.entries()) {
        const at = one.sums.findIndex((sum, n) => sum !== other.sums[n]), isSame = at < 0 && one.sums.length === other.sums.length && one.sums.length > 0
        const isHoped = values.flip && i === others.length - 1 ? one.sums[at]?.split(' ')[1] === String((Math.floor(Number(values.flip) / 1000) + Number(Number(values.flip) % 1000 > 0)) * 1000) : isSame
        isGood &&= isHoped
        console.log(`${isHoped ? 'yes' : 'NO '} ${match.map} ${match.seed}: ${ways[0]!.join(' ')} and ${ways[i + 1]!.join(' ')} ${isSame ? `are the same in all ${one.sums.length} sums` : `part before ${one.sums[at] ?? 'the end'}`}`)
      }
    }
  } else {
    const waiting = [...matches]
    await Promise.all(Array.from({ length: Number(values.jobs) }, async () => {
      for (let match = waiting.shift(); match; match = waiting.shift()) {
        const { end } = await play(match, 'native', values.threads)
        isGood &&= / has won /.test(end)
        console.log(`${match.map} ${match.seed}: ${end}; load ${loadavg()[0]!.toFixed(1)}`)
      }
    }))
  }
} finally {
  rmSync(folder, { recursive: true, force: true })
}
process.exitCode = isGood ? 0 : 1

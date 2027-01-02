/**
 * How many there can be at full speed: of those who sit and earn, who stand on guard, who drive, who fight, and of a mix of them, as many as the rules work out in the time that they have, also in the worst ten seconds.
 * It writes docs/limits.md. Natively, as on the machine that plays a match for others, and nothing else may be at work there.
 *
 *   node judge/limits.ts <folder of Zero Hour, with Generals in ZH_Generals> [--only sits,guards,drives,fights,mix] [--threads 4,8] [--steps 60,30] [--seconds 30] [--map Meridian] [--file ROWS] [--write]
 *
 * --threads: with more than the machine has the work is done by one, and laid out on so many (`laid` of rust/limit): worked out and not measured, and it does not know that they share one memory.
 *   For 8 it came out a tenth better than 8 real ones, where nothing else was at work; with others beside it, it is worth nothing.
 * A rented machine loses time to others on the same hardware, and no program is told. A run from which more than 2 % of what it wanted was taken is played again, up to three times; where none was better the table says so.
 * So is one while which other programs used more than a twentieth of this machine, and when that goes on it ends: threads that wait for a processor make a third of the true number.
 * --file: a line for each number that was found, and those that stand there already are not looked for again: so the scenes can be measured on several machines. --write puts them into docs/limits.md.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { availableParallelism, cpus, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  only: { type: 'string', default: 'sits,guards,drives,fights,mix' }, threads: { type: 'string', default: '4,8' }, steps: { type: 'string', default: '60,30' }, seconds: { type: 'string', default: '30' }, map: { type: 'string', default: 'Meridian' },
  file: { type: 'string', default: '.audit/limits.tsv' }, write: { type: 'boolean', default: false },
} })
const root = resolve(import.meta.dirname, '..'), file = resolve(values.file), docs = join(root, 'docs/limits.md')

/** What of `count` units each scene is made of, in the words of rust/limit, how many to begin with for a millisecond, and how it is called in the table */
const SCENES: { [name: string]: { says: string; guess: number; words(count: number): string[] } } = {
  sits: { says: 'who sit and earn', guess: 4000, words: count => [`hackers=${count}`] },
  guards: { says: 'who stand on guard', guess: 400, words: count => [`guards=${count}`] },
  drives: { says: 'who drive', guess: 250, words: count => [`drives=${count}`] },
  fights: { says: 'who fight, half of them against the other half', guess: 200, words: count => [`armies=${Math.round(count / 2)}`] },
  mix: { says: 'of all kinds, as in the fortieth minute of a war of 64', guess: 400, words: count => [`hackers=${Math.round(count * MIX.sits)}`, `guards=${Math.round(count * MIX.stands)}`, `drives=${Math.round(count * MIX.goes)}`, `armies=${Math.round(count * MIX.fights / 2)}`, 'aside=2500'] },
}
/** What all 4,920 units of 64 computers were at behind their fortieth minute on Meridian, seed 7: `limit` says it */
const MIX = { sits: 0.15, stands: 0.43, goes: 0.38, fights: 0.04 }

interface Row { scene: string; steps: number; threads: number; count: number; ms: number; how: string; taken: number; on: string }
const rows = (): Row[] => (existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean) : []).map(line => {
  const [scene, steps, threads, count, ms, how, taken, on] = line.split('\t')
  return { scene: scene!, steps: Number(steps), threads: Number(threads), count: Number(count), ms: Number(ms), how: how!, taken: Number(taken), on: on! }
})
/** Of the time that the programs here wanted, in percent: what other machines on the same hardware had of it. More than this, and a figure is none. */
const MOST_TAKEN = 2
/** Of all the time of this machine, in percent: what programs had that are not ours */
const MOST_OTHERS = 5
/** In hundredths of a second, all processors together: what was wanted, what was taken of it, all that there was, and what our own programs had that have ended */
const processors = (): { wanted: number; taken: number; all: number; ours: number } => {
  const [user, nice, system, idle, waits, irq, softirq, taken] = (existsSync('/proc/stat') ? readFileSync('/proc/stat', 'utf8') : 'cpu 0 0 0 0 0 0 0 0').split('\n')[0]!.trim().split(/\s+/).slice(1).map(Number) as [number, number, number, number, number, number, number, number]
  const wanted = user + nice + system + irq + softirq + taken
  // cutime and cstime, counted behind the name, which may hold anything
  const own = existsSync('/proc/self/stat') ? readFileSync('/proc/self/stat', 'utf8').split(') ').at(-1)!.split(' ') : []
  return { wanted, taken, all: wanted + idle + waits, ours: Number(own[13] ?? 0) + Number(own[14] ?? 0) }
}

if (game) {
  const folder = mkdtempSync(join(tmpdir(), 'limits-'))
  try {
    for (const name of readdirSync(game, { recursive: true, encoding: 'utf8' })) {
      const from = resolve(game, name)
      if (!statSync(from, { throwIfNoEntry: false })?.isFile()) continue
      mkdirSync(dirname(join(folder, name)), { recursive: true })
      symlinkSync(from, join(folder, name))
    }
    cpSync(join(root, 'maps'), join(folder, 'Maps'), { recursive: true })
    mkdirSync(dirname(file), { recursive: true })
    const first = join(folder, 'ZH_Generals'), env = { ...process.env, FAST: '1', ZEROHOUR: folder, GENERALS: existsSync(first) ? first : '' }, has = availableParallelism()
    /** Milliseconds of a step in the worst ten seconds, and how much was taken from the machine meanwhile: of up to three runs the one that lost least */
    const measure = (scene: string, steps: number, threads: number, count: number): [ms: number, taken: number] => {
      const runs: [ms: number, taken: number][] = []
      for (let tries = 0; tries < 3 && !runs.some(([, taken]) => taken <= MOST_TAKEN); tries++) {
        const [ms, taken, others] = play(scene, steps, threads, count)
        if (others <= MOST_OTHERS) runs.push([ms, taken])
      }
      const best = runs.sort((a, b) => a[1] - b[1])[0]
      if (!best) throw new Error(`others are at work on this machine, with more than ${MOST_OTHERS} % of it: no figure can be had here now`)
      return best
    }
    const play = (scene: string, steps: number, threads: number, count: number): [ms: number, taken: number, others: number] => {
      const isLaid = threads > has
      const words = ['limit', `map=${values.map}`, `steps=${steps}`, `seconds=${values.seconds}`, 'slow=0', ...(isLaid ? [`laid=${threads}`] : []), ...SCENES[scene]!.words(count)]
      const before = processors()
      const { stdout, status } = spawnSync(join(root, 'rust/x'), ['run', ...words], { env: { ...env, THREADS: isLaid ? '1' : String(threads) }, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'inherit'] })
      // With `laid` there are two tables, and the second is that of so many threads.
      const worst = [...stdout.matchAll(/the worst ten seconds: ([\d.]+) ms/g)].at(-1)
      if (status !== 0 || !worst) throw new Error(`${words.join(' ')}: ended with ${status}\n${stdout.slice(-2000)}`)
      const after = processors(), taken = 100 * (after.taken - before.taken) / Math.max(1, after.wanted - before.wanted)
      const others = 100 * ((after.wanted - after.taken - after.ours) - (before.wanted - before.taken - before.ours)) / Math.max(1, after.all - before.all)
      console.log(`  ${scene}, ${count}, ${steps} steps, ${threads} threads: ${worst[1]} ms of ${(1000 / steps).toFixed(1)}; ${taken.toFixed(1)} % taken, ${others.toFixed(1)} % of the machine used by others`)
      return [Number(worst[1]), taken, others]
    }
    for (const scene of values.only.split(',')) {
      for (const threads of values.threads.split(',').map(Number)) {
        for (const steps of values.steps.split(',').map(Number)) {
          if (rows().some(row => row.scene === scene && row.threads === threads && row.steps === steps)) continue
          // What a step costs grows a little faster than how many there are, so each try begins where the last two would meet the line.
          const most = 1000 / steps, tried: [count: number, ms: number][] = []
          // Where fewer threads have been measured, more of them carry somewhat more.
          const fewer = rows().filter(row => row.scene === scene && row.steps === steps && row.threads < threads && row.count > 0).sort((a, b) => b.threads - a.threads)[0]
          let count = Math.round(fewer ? fewer.count * (threads / fewer.threads) ** 0.4 : SCENES[scene]!.guess * most * Math.min(threads, 8) / 8), best: [count: number, ms: number, taken: number] = [0, 0, 0]
          for (let tries = 0; tries < 6; tries++) {
            const [ms, taken] = measure(scene, steps, threads, count)
            tried.push([count, ms])
            if (ms <= most && count > best[0]) best = [count, ms, taken]
            if (ms <= most && ms > 0.93 * most) break
            const [above, below] = [tried.filter(([, ms]) => ms > most).sort((a, b) => a[0] - b[0])[0], tried.filter(([, ms]) => ms <= most).sort((a, b) => b[0] - a[0])[0]]
            const goal = 0.97 * most
            count = above && below ? below[0] + (above[0] - below[0]) * (goal - below[1]) / (above[1] - below[1]) : count * Math.min(4, Math.max(0.2, goal / ms))
            count = Math.round(count)
          }
          appendFileSync(file, `${[scene, steps, threads, best[0], best[1].toFixed(2), threads > has ? 'worked out' : 'measured', best[2].toFixed(1), `${has} processors, ${cpus()[0]?.model.trim() ?? 'unknown'}`].join('\t')}\n`)
        }
      }
    }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

if (values.write) {
  const all = rows(), steps = [...new Set(all.map(row => row.steps))].sort((a, b) => b - a), threads = [...new Set(all.map(row => row.threads))].sort((a, b) => a - b)
  const two = (count: number): string => { const digits = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(count, 1))) - 1); return (Math.floor(count / digits) * digits).toLocaleString('en-US') }
  const table = steps.flatMap(step => [
    `**${step} steps a second:** ${(1000 / step).toFixed(1)} ms for each`, '',
    `| | ${threads.map(count => `${count} threads`).join(' | ')} |`, `|---|${threads.map(() => '--:').join('|')}|`,
    ...Object.entries(SCENES).map(([scene, { says }]) => `| ${says} | ${threads.map(count => {
      const row = all.find(row => row.scene === scene && row.steps === step && row.threads === count)
      return row ? `${two(row.count)}${row.how === 'measured' ? '' : ' *'}${row.taken > MOST_TAKEN ? ' †' : ''}` : ''
    }).join(' | ')} |`), '',
  ])
  const text = readFileSync(docs, 'utf8'), [from, to] = ['<!-- the table -->\n', '<!-- its end -->'], at = text.indexOf(from) + from.length
  writeFileSync(docs, `${text.slice(0, at)}\nThe engine of ${new Date().toISOString().slice(0, 10)}, on ${[...new Set(all.map(row => row.on))].join(' and ')}. With a star: worked out from one thread. With a dagger: more than ${MOST_TAKEN} % of the time was taken from the machine in each run, so there may be more.\n\n${table.join('\n')}${text.slice(text.indexOf(to))}`)
}
if (!game && !values.write) throw new Error('usage: node judge/limits.ts <folder of Zero Hour> [--only sits,guards] [--threads 4,8] [--steps 60,30] [--file ROWS] [--write]')

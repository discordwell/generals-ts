// What a game costs a small computer: memory by process, and processor time by thread for a second of the game. Linux alone, with a real copy, so it runs at home and never at GitHub.
//
//   taskset -c 0,1 node tools/guests/weak.ts FOLDER MAP PLAYERS [--rust N] [--graphics upscaled] [--frames 300,3000] [--armies N] [--size 1366x768]
//
// With taskset the browser sees a machine of so many processors. All pictures lie in the memory of the process gpu here, since a processor draws: on a laptop without a card of its own they take the same memory of the machine.
// Processor time hardly depends on what else the machine does, unlike the milliseconds of a clock.

import { readdirSync, readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { openGame } from '../play.ts'
import { middleOfMap, placeArmies } from '../armies.ts'

const { positionals: [folder, map, players = '2'], values } = parseArgs({ allowPositionals: true, options: {
  rust: { type: 'string' }, graphics: { type: 'string', default: 'original' }, frames: { type: 'string', default: '300,3000' }, armies: { type: 'string', default: '0' }, size: { type: 'string', default: '1366x768' },
} })
if (!folder || !map) throw new Error('usage: weak.ts FOLDER MAP PLAYERS')

const text = (path: string): string => {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return '' // It has ended meanwhile.
  }
}
/** All processes below this one. */
function processes(): number[] {
  const parents = new Map(readdirSync('/proc').filter(name => /^\d+$/.test(name)).map(pid => [Number(pid), Number(/\) \S (\d+)/.exec(text(`/proc/${pid}/stat`))?.[1])]))
  const isBelow = (pid: number | undefined): boolean => pid !== undefined && (pid === process.pid || (pid > 1 && isBelow(parents.get(pid))))
  return [...parents.keys()].filter(pid => pid !== process.pid && isBelow(pid) && kindOf(pid) !== 'esbuild') // That one has made the page.
}
const kindOf = (pid: number): string => /--type=([\w-]+)/.exec(text(`/proc/${pid}/cmdline`))?.[1] ?? text(`/proc/${pid}/comm`).trim()
function memory(): string {
  const sums = new Map<string, number>()
  for (const pid of processes()) {
    // Also what a full machine has put out to disk.
    const size = [...text(`/proc/${pid}/smaps_rollup`).matchAll(/^(?:Swap)?Pss:\s+(\d+)/gm)].reduce((sum, [, size]) => sum + Number(size), 0) / 1024
    sums.set(kindOf(pid), (sums.get(kindOf(pid)) ?? 0) + size)
  }
  return `${[...sums].filter(([, size]) => size > 20).map(([kind, size]) => `${kind} ${size.toFixed(0)}`).join(', ')}, together ${[...sums.values()].reduce((a, b) => a + b, 0).toFixed(0)} MB`
}
/** Seconds of processor time so far, by process and thread. */
function threads(): Map<string, number> {
  const times = new Map<string, number>()
  for (const pid of processes()) {
    for (const task of (() => { try { return readdirSync(`/proc/${pid}/task`) } catch { return [] } })()) {
      const stat = text(`/proc/${pid}/task/${task}/stat`), [, name = '', rest = ''] = /\((.*)\) (.*)/.exec(stat) ?? [], parts = rest.split(' ')
      times.set(`${kindOf(pid)} ${name} ${task}`, (Number(parts[11]) + Number(parts[12])) / 100)
    }
  }
  return times
}

const [width, height] = values.size.split('x').map(Number) as [number, number]
const game = await openGame(folder, {
  width, height, rust: values.rust, settings: { graphics: values.graphics as 'original', pictures: 30 },
  skirmish: { map, seed: 1, slots: ['HPlayer,0,0,TT,-1,-1,-1,-1,1', ...new Array<string>(Number(players) - 1).fill('CM,-1,-1,-1,-1')].join(':'), cash: 10000, speed: 30, rules: 1 },
})
const say = async (title: string): Promise<void> => {
  const from = await game.frame(), before = threads()
  await game.until(from + 150)
  const frames = (await game.frame()) - from, all = [...threads()].map(([name, time]) => [name.replace(/ \d+$/, ''), (time - (before.get(name) ?? 0)) * 1000 / frames] as const).filter(([, time]) => time > 0.5).sort((a, b) => b[1] - a[1])
  console.log(`${title}: ${memory()}\n  processor time for a frame, ms: ${all.slice(0, 7).map(([name, time]) => `${name} ${time.toFixed(1)}`).join(', ')}`)
}
for (const frame of values.frames.split(',').map(Number)) {
  await game.until(frame)
  await say(`${map}, ${players} players, frame ${frame}${values.rust ? ', Rust' : ''}, ${values.graphics}`)
}
if (values.armies !== '0') {
  await game.evaluate(`void (middle => ((${placeArmies})(Engine, ${Number(values.armies)}, middle), Engine.G.TheTacticalView.lookAt(middle), globalThis.rust?.again()))((${middleOfMap})(Engine))`)
  await game.until((await game.frame()) + 90)
  await say(`and ${values.armies} more a side`)
}
await game.close()
process.exit()

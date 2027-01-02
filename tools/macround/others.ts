// Who else works on this machine while something is measured: the processors that all programs but our own have taken, by what `ps` says twice. An average of the system would have our own in it.

import { execFile } from 'node:child_process'
import { release } from 'node:os'
import { promisify } from 'node:util'

const run = promisify(execFile)

interface Process { parent: number; seconds: number }
export type Processes = Map<number, Process>

/** Lines of `ps -axo pid=,ppid=,time=`. Linux writes [days-]hours:minutes:seconds, a Mac minutes:seconds.hundredths. */
export function processesIn(text: string): Processes {
  const all: Processes = new Map()
  for (const [, pid, parent, days, time] of text.matchAll(/^\s*(\d+)\s+(\d+)\s+(?:(\d+)-)?([\d:.]+)\s*$/gm)) all.set(Number(pid), { parent: Number(parent), seconds: 86400 * Number(days ?? 0) + time!.split(':').reduce((sum, part) => 60 * sum + Number(part), 0) })
  return all
}
export const processes = async (): Promise<Processes> => processesIn((await run('ps', ['-axo', 'pid=,ppid=,time='], { maxBuffer: 1 << 26, timeout: 10_000 })).stdout)

/** This one and all that it has begun. */
export function familyOf(pid: number, all: Processes): Set<number> {
  const family = new Set([pid])
  for (let before = 0; before !== family.size;) {
    before = family.size
    for (const [each, { parent }] of all) if (family.has(parent)) family.add(each)
  }
  return family
}

/** Counts from its making on. */
export class Others {
  private last: Processes | null = null
  private at = 0
  private taken = 0
  private span = 0
  /** One whose parent has ended belongs to somebody else for the system. */
  readonly ours = new Set<number>()

  /** To be called every few seconds: one that comes and goes between two calls is not seen. */
  hear(all: Processes, now = performance.now()): void {
    for (const pid of familyOf(process.pid, all)) this.ours.add(pid)
    for (const pid of this.ours) if (!all.has(pid)) this.ours.delete(pid)
    if (this.last) {
      for (const [pid, { seconds }] of all) if (!this.ours.has(pid)) this.taken += Math.max(0, seconds - (this.last.get(pid)?.seconds ?? seconds))
      this.span += (now - this.at) / 1000
    }
    this.last = all
    this.at = now
  }
  /** Processors, in the middle since the beginning or since `begin` */
  get processors(): number { return this.span > 0 ? this.taken / this.span : 0 }
  begin(): void { this.taken = this.span = 0 }
}

/** How busy the graphics card of a Mac is, in hundredths, and whether it runs on its battery. Elsewhere nothing. */
export async function macSays(): Promise<string> {
  if (process.platform !== 'darwin') return ''
  const [card, power] = await Promise.all([run('ioreg', ['-r', '-d', '1', '-c', 'IOAccelerator']), run('pmset', ['-g', 'batt'])].map(said => said.then(({ stdout }) => stdout, () => '')))
  const busy = /"Device Utilization %"\s*=\s*(\d+)/.exec(card!)?.[1]
  return `${busy === undefined ? '' : `, and the graphics card was busy for ${busy} %`}${/Battery Power/.test(power!) ? '. IT RUNS ON ITS BATTERY: plug it in, or the numbers are those of a slower machine' : ''}`
}
export const nameOfSystem = async (): Promise<string> => process.platform === 'darwin' ? `macOS ${await run('sw_vers', ['-productVersion']).then(({ stdout }) => stdout.trim(), () => '?')}` : `${process.platform} ${release()}`

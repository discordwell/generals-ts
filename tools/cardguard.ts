// Ends a browser of ours before it takes too much memory of the graphics card. A page that made the card keep 51 GB has brought a whole Mac down, and neither `ps` nor the browser's own numbers had shown it.

import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)
/** Who does not answer in time may be held up by a machine that has no memory left. */
const LARGE = { maxBuffer: 1 << 26, timeout: 5000 }

/** This process and all that it has begun, with their command lines */
async function family(of = process.pid): Promise<{ pid: number; command: string }[]> {
  const { stdout } = await run('ps', ['-axo', 'pid=,ppid=,command='], LARGE), all = stdout.split('\n').flatMap(line => {
    const [, pid, parent, command] = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line) ?? []
    return pid ? [{ pid: Number(pid), parent: Number(parent), command: command! }] : []
  })
  const found = new Set([of])
  for (let before = 0; before !== found.size;) {
    before = found.size
    for (const { pid, parent } of all) if (found.has(parent)) found.add(pid)
  }
  return all.filter(({ pid }) => found.has(pid))
}
const isBrowser = ({ pid, command }: { pid: number; command: string }): boolean => pid !== process.pid && /chrom|firefox|webkit/i.test(command.split(' --')[0]!)
const isGraphics = ({ command }: { command: string }): boolean => command.includes('--type=gpu-process')

export interface Taken {
  /** Bytes of all processes of the browsers that this one has begun, and of those that draw. On a Mac what the card holds for them is in it, elsewhere what a processor draws with. */
  all: number
  graphics: number
  /** Of the graphics card of a Mac, by all programs together. Others give back and take, so nobody may be guarded by it. */
  system: number | null
}
const UNITS: Record<string, number> = { B: 1, K: 2 ** 10, M: 2 ** 20, G: 2 ** 30, T: 2 ** 40 }

/** Throws when it cannot be read. */
export async function taken(): Promise<Taken> {
  const browsers = (await family()).filter(isBrowser), sizes = new Map<number, number>()
  let system: number | null = null
  if (process.platform === 'darwin') {
    // `ps` and `footprint` leave out what the card holds.
    const [{ stdout: top }, { stdout: card }] = await Promise.all([run('top', ['-l', '1', '-stats', 'pid,mem'], LARGE), run('ioreg', ['-r', '-d', '1', '-c', 'IOAccelerator'], LARGE)])
    for (const [, pid, size, unit] of top.matchAll(/^\s*(\d+)\*?\s+([\d.]+)([BKMGT])[+-]?\s*$/gm)) sizes.set(Number(pid), Number(size) * UNITS[unit!]!)
    system = Math.max(0, ...[...card.matchAll(/"In use system memory"\s*=\s*(\d+)/g)].map(([, bytes]) => Number(bytes)))
    // One that ends between the two questions is no longer there to be asked.
    if (browsers.length > 0 && !browsers.some(({ pid }) => sizes.has(pid)) && (await family()).some(isBrowser)) throw new Error('top knows none of the processes of the browser')
  } else for (const { pid } of browsers) sizes.set(pid, await readFile(`/proc/${pid}/status`, 'utf8').then(text => 1024 * Number(/^VmRSS:\s+(\d+)/m.exec(text)?.[1] ?? 0), () => 0))
  const sum = (some: { pid: number }[]): number => some.reduce((sum, { pid }) => sum + (sizes.get(pid) ?? 0), 0)
  return { all: sum(browsers), graphics: sum(browsers.filter(isGraphics)), system }
}

/** What the two largest processes of the browser consist of, in the words of the system: on a Mac what the card holds, the browser's own pictures and ordinary memory each by itself. Empty where the system does not say it. */
export async function inside(largest = 12): Promise<string> {
  if (process.platform !== 'darwin') return ''
  const all = (await family()).filter(isBrowser).filter(({ command }) => /--type=(gpu-process|renderer)/.test(command)), texts: string[] = []
  for (const { pid, command } of all) {
    const kind = isGraphics({ command }) ? 'the one that draws' : 'a page with its workers'
    try {
      const { stdout } = await run('footprint', [String(pid)], { ...LARGE, timeout: 30_000 })
      // Its rows: dirty, clean, reclaimable, regions, category
      const rows = [...stdout.matchAll(/^\s*([\d.]+ [KMG]?B)\s+[\d.]+ [KMG]?B\s+[\d.]+ [KMG]?B\s+\d+\s+(.+)$/gm)].map(([, size, what]) => `${size} ${what!.trim()}`)
      texts.push(`${kind}: ${rows.slice(0, largest).join(', ') || stdout.slice(0, 400)}`)
    } catch (error) {
      texts.push(`${kind}: footprint says nothing of it (${String((error as { stderr?: string }).stderr || error).trim().slice(0, 200)})`)
    }
  }
  return texts.join('\n  ')
}

export class CardGuard {
  private readonly limit: number
  private readonly ended: (said: string) => void
  private readonly timer: ReturnType<typeof setInterval>
  private isAsking = false
  private isDone = false
  isOver = false
  now: Taken = { all: 0, graphics: 0, system: null }
  /** Of each the most that it has been */
  most: Taken = { all: 0, graphics: 0, system: null }

  /** Before the browser begins. Each second it asks what all of its processes have together. `ended` hears that it is over, when they have been killed for having more than `limit` bytes, or because nobody can see any more what they have. */
  constructor(limit: number, ended: (said: string) => void) {
    this.limit = limit
    this.ended = ended
    this.timer = setInterval(() => void this.look(), 1000)
  }
  private async look(): Promise<void> {
    if (this.isAsking) return
    this.isAsking = true
    try {
      const now = await taken(), { most } = this
      if (this.isDone) return
      this.now = now
      this.most = { all: Math.max(most.all, now.all), graphics: Math.max(most.graphics, now.graphics), system: now.system === null ? null : Math.max(most.system ?? 0, now.system) }
      if (now.all > this.limit) await this.kill(`the browser had ${gb(now.all)} GB, more than ${gb(this.limit)}: ${this.text}`)
    } catch (error) {
      if (!this.isDone) await this.kill(`what the browser has cannot be read: ${(error as Error).message}`)
    } finally {
      this.isAsking = false
    }
  }
  private async kill(why: string): Promise<void> {
    this.end()
    this.isOver = true
    // Whoever waits for an answer of the browser gets an error now, and must not end this program before it has looked whether all are gone.
    process.on('uncaughtException', () => {})
    for (const { pid } of (await family()).filter(isBrowser)) try { process.kill(pid, 'SIGKILL') } catch {}
    await new Promise(done => setTimeout(done, 1000))
    const left = (await family()).filter(isBrowser).length
    this.ended(`${why}. ${left === 0 ? 'It was ended, and none of its processes is left' : `${left} OF ITS PROCESSES ARE STILL THERE: end them by hand`}`)
  }
  /** What is in use now and was at most */
  get text(): string {
    const { now, most } = this
    return `all processes of the browser ${gb(now.all)} GB (at most ${gb(most.all)}), the one that draws ${gb(now.graphics)} (${gb(most.graphics)})${now.system === null ? '' : `, the card by all programs ${gb(now.system)} (${gb(most.system!)})`}`
  }
  /** From now on nobody is ended any more, and what was asked last does not count. */
  end(): void {
    this.isDone = true
    clearInterval(this.timer)
  }
}
const gb = (bytes: number): string => (bytes / 1e9).toFixed(2)

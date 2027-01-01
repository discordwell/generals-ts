// Ends a browser of ours before it takes too much memory of the graphics card. A page that made the card keep 51 GB has brought a whole Mac down, and neither `ps` nor the browser's own numbers had shown it.

import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** This process and all that it has begun, with their command lines */
async function family(of = process.pid): Promise<{ pid: number; command: string }[]> {
  const { stdout } = await run('ps', ['-axo', 'pid=,ppid=,command='], { maxBuffer: 1 << 26 }), all = stdout.split('\n').flatMap(line => {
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
const isGraphics = ({ command }: { command: string }): boolean => command.includes('--type=gpu-process')

/** Bytes of the graphics card that are in use: on a Mac what all programs have of it together. Where a processor draws the browser's graphics process has them in its own memory, so there it is that one's. */
export async function inUse(): Promise<number> {
  if (process.platform === 'darwin') {
    const { stdout } = await run('ioreg', ['-r', '-d', '1', '-c', 'IOAccelerator'], { maxBuffer: 1 << 26 })
    return Math.max(0, ...[...stdout.matchAll(/"In use system memory"\s*=\s*(\d+)/g)].map(([, bytes]) => Number(bytes)))
  }
  const sizes = await Promise.all((await family()).filter(isGraphics).map(({ pid }) => readFile(`/proc/${pid}/status`, 'utf8').then(text => 1024 * Number(/^VmRSS:\s+(\d+)/m.exec(text)?.[1] ?? 0), () => 0)))
  return sizes.reduce((sum, size) => sum + size, 0)
}

export class CardGuard {
  /** What was in use before the browser began. */
  private readonly before: number
  private readonly limit: number
  private readonly ended: (said: string) => void
  private readonly timer: ReturnType<typeof setInterval>
  private isAsking = false
  /** Bytes, more than at the beginning: now and at most */
  now = 0
  most = 0
  private constructor(before: number, limit: number, ended: (said: string) => void) {
    this.before = before
    this.limit = limit
    this.ended = ended
    this.timer = setInterval(() => void this.look(), 1000)
  }
  /** Before the browser begins. `ended` hears that it is over, when all browsers that this process has begun have been killed for having more than `limit` bytes. */
  static async begin(limit: number, ended: (said: string) => void): Promise<CardGuard> {
    return new CardGuard(process.platform === 'darwin' ? await inUse() : 0, limit, ended)
  }
  private async look(): Promise<void> {
    if (this.isAsking) return
    this.isAsking = true
    try {
      this.now = (await inUse()) - this.before
      this.most = Math.max(this.most, this.now)
      if (this.now <= this.limit) return
      this.end()
      for (const { pid, command } of await family()) if (pid !== process.pid && /chrom|firefox|webkit/i.test(command)) try { process.kill(pid, 'SIGKILL') } catch {}
      this.ended(`the browser had ${(this.now / 1e9).toFixed(1)} GB of the graphics card, more than ${(this.limit / 1e9).toFixed(1)}, and was ended`)
    } catch (error) {
      // Whoever cannot see it must not go on.
      this.end()
      this.ended(`the memory of the graphics card cannot be read: ${(error as Error).message}`)
    } finally {
      this.isAsking = false
    }
  }
  end(): void { clearInterval(this.timer) }
}

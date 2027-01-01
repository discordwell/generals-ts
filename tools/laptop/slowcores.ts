// Two slow processors out of a fast machine: no thread of the browser gets more than a part of one, and all together no more than that part of so many, and a third more, since each of the two counts as two. It takes nothing from whoever else is at work here. Linux, and somebody who may
// use sudo without a question: it goes by control groups, whose clock here is 5 ms, so a thread that has had its part waits that long at most.

import { spawn } from 'node:child_process'
import { threadsOf } from './processes.ts'

/** In microseconds. The kernel takes no part of less than a thousand, and says nothing when it is asked for one: then the period is longer. */
const PERIOD = 5000, LEAST = 1500
/** What a control group is told of so much of a processor: cpu.max */
const limitOf = (part: number): string => {
  const period = Math.round(Math.min(Math.max(PERIOD, LEAST / part), 1e6))
  return `${Math.round(period * part)} ${period}`
}
/** What two threads on one core do together, of what one does there: 1.2 to 1.3 is usual. */
const BOTH = 1.3
/** Threads with less than this, in milliseconds a second, share a part. */
const BUSY = 5
/** Milliseconds from one look to the next */
const LOOKS = 500

/**
 * What somebody gets so that in the long run he has no more than his part: the kernel lets go up to a millisecond more on each processor in each period, which was a quarter too much for a part of a third. What he had too much is taken from the next
 * half second.
 */
class Share {
  private owes = 0
  private given = 0
  private readonly tell: (limit: string) => void
  constructor(tell: (limit: string) => void) { this.tell = tell }
  /** He had `used` milliseconds of the processor in so many, and his part was this. */
  had(used: number, passed: number, part: number): void {
    this.owes = Math.min(Math.max(this.owes + used - part * passed, -0.1 * part * LOOKS), 4 * LOOKS)
    const next = Math.min(part, Math.max(part / 4, part - this.owes / LOOKS))
    if (Math.abs(next - this.given) < 0.03 * part) return
    this.given = next
    this.tell(limitOf(next))
  }
}

export class SlowCores {
  private part: number
  private readonly cores: number
  private readonly processes: () => number[]
  private readonly root: ReturnType<typeof spawn>
  private readonly folder = `/sys/fs/cgroup/old-laptop-${process.pid}`
  private readonly placed = new Set<number>()
  private readonly spent = new Map<number, number>()
  private readonly clock: ReturnType<typeof setInterval>
  private looked = performance.now()
  private readonly shares = new Map<number, Share>()
  private readonly all: Share

  /** `processes`: the numbers of those that are slowed down, asked again and again. */
  constructor(cores: number, part: number, processes: () => number[]) {
    this.part = part
    this.cores = cores
    this.processes = processes
    const { folder } = this
    this.all = new Share(limit => this.say(`echo '${limit}' > ${folder}/cpu.max`))
    // When this program ends, however it ends, its words end too, and then all goes back. A group can only go when nobody is in it any more, and a browser takes a moment to end. What an earlier run has left behind goes first: it is empty.
    this.root = spawn('sudo', ['-n', 'sh', '-c', `for old in /sys/fs/cgroup/old-laptop-*; do [ -d "$old" ] && [ ! -d "/proc/\${old##*-}" ] && { rmdir "$old"/*/; rmdir "$old"; }; done 2> /dev/null
      while read -r line; do eval "$line"; done 2> /dev/null
      for try in 1 2 3 4 5 6 7 8 9 10; do
        for each in $(cat ${folder}/cgroup.procs); do echo $each > /sys/fs/cgroup/cgroup.procs; done
        rmdir ${folder}/*/; rmdir ${folder} && break; sleep 0.5
      done 2> /dev/null`], { stdio: ['pipe', 'ignore', 'inherit'] })
    this.say(`echo '+cpu' > /sys/fs/cgroup/cgroup.subtree_control; mkdir ${folder}; echo '${limitOf(part * cores * BOTH)}' > ${folder}/cpu.max; mkdir ${folder}/rest; echo threaded > ${folder}/rest/cgroup.type; echo '+cpu' > ${folder}/cgroup.subtree_control`)
    this.clock = setInterval(() => this.look(), LOOKS)
  }
  private say(line: string): void { this.root.stdin!.write(`${line}\n`) }
  /** From now on another part: this machine has more or less to do than before, so that a second of it is worth another one. */
  set(part: number): void { this.part = part }

  /** Whoever works much gets a part of his own. */
  private look(): void {
    const now = performance.now(), passed = now - this.looked
    let sum = 0
    this.looked = now
    for (const id of this.processes()) {
      if (!this.placed.has(id)) {
        this.placed.add(id)
        this.say(`echo ${id} > ${this.folder}/cgroup.procs`)
      }
      for (const [thread, { milliseconds }] of threadsOf(id)) {
        const before = this.spent.get(thread) ?? milliseconds, own = `${this.folder}/${thread}`
        this.spent.set(thread, milliseconds)
        sum += milliseconds - before
        this.shares.get(thread)?.had(milliseconds - before, passed, this.part)
        if ((milliseconds - before) / passed * 1000 < BUSY || this.shares.has(thread)) continue
        this.shares.set(thread, new Share(limit => this.say(`echo '${limit}' > ${own}/cpu.max`)))
        this.say(`mkdir ${own}; echo threaded > ${own}/cgroup.type; echo '${limitOf(this.part)}' > ${own}/cpu.max; echo ${thread} > ${own}/cgroup.threads`)
      }
    }
    this.all.had(sum, passed, this.part * this.cores * BOTH)
  }
  /** When the browser has ended. */
  async end(): Promise<void> {
    clearInterval(this.clock)
    const isOver = new Promise(resolve => this.root.once('exit', resolve))
    this.root.stdin!.end()
    await isOver
  }
}

// Two slow processors out of a fast machine: no thread of the browser gets more than a part of one, and all together no more than that part of so many, and a third more, since each of the two counts as two. It takes nothing from whoever else is at work here. Linux, and somebody who may
// use sudo without a question: it goes by control groups, whose clock here is 5 ms, so a thread that has had its part waits that long at most.

import { spawn } from 'node:child_process'
import { threadsOf } from './processes.ts'

const PERIOD = 5000
/** What two threads on one core do together, of what one does there: 1.2 to 1.3 is usual. */
const BOTH = 1.3
/** Threads with less than this, in milliseconds a second, share a part. */
const BUSY = 5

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

  /** `processes`: the numbers of those that are slowed down, asked again and again. */
  constructor(cores: number, part: number, processes: () => number[]) {
    this.part = part
    this.cores = cores
    this.processes = processes
    const { folder } = this
    // When this program ends, however it ends, its words end too, and then all goes back. A group can only go when nobody is in it any more, and a browser takes a moment to end. What an earlier run has left behind goes first: it is empty.
    this.root = spawn('sudo', ['-n', 'sh', '-c', `for old in /sys/fs/cgroup/old-laptop-*; do [ -d "$old" ] && [ ! -d "/proc/\${old##*-}" ] && { rmdir "$old"/*/; rmdir "$old"; }; done 2> /dev/null
      while read -r line; do eval "$line"; done 2> /dev/null
      for try in 1 2 3 4 5 6 7 8 9 10; do
        for each in $(cat ${folder}/cgroup.procs); do echo $each > /sys/fs/cgroup/cgroup.procs; done
        rmdir ${folder}/*/; rmdir ${folder} && break; sleep 0.5
      done 2> /dev/null`], { stdio: ['pipe', 'ignore', 'inherit'] })
    this.say(`echo '+cpu' > /sys/fs/cgroup/cgroup.subtree_control; mkdir ${folder}; echo '${Math.round(PERIOD * part * cores * BOTH)} ${PERIOD}' > ${folder}/cpu.max; mkdir ${folder}/rest; echo threaded > ${folder}/rest/cgroup.type; echo '+cpu' > ${folder}/cgroup.subtree_control`)
    this.clock = setInterval(() => this.look(), 500)
  }
  private say(line: string): void { this.root.stdin!.write(`${line}\n`) }
  /** From now on another part: this machine has more or less to do than before, so that a second of it is worth another one. */
  set(part: number): void {
    this.part = part
    this.say(`echo '${Math.round(PERIOD * part * this.cores * BOTH)} ${PERIOD}' > ${this.folder}/cpu.max`)
    for (const thread of this.placed) if (thread < 0) this.say(`echo '${Math.round(PERIOD * part)} ${PERIOD}' > ${this.folder}/${-thread}/cpu.max`)
  }

  /** Whoever works much gets a part of his own. */
  private look(): void {
    const now = performance.now(), passed = (now - this.looked) / 1000
    this.looked = now
    for (const id of this.processes()) {
      if (!this.placed.has(id)) {
        this.placed.add(id)
        this.say(`echo ${id} > ${this.folder}/cgroup.procs`)
      }
      for (const [thread, { milliseconds }] of threadsOf(id)) {
        const before = this.spent.get(thread) ?? milliseconds, own = `${this.folder}/${thread}`
        this.spent.set(thread, milliseconds)
        if ((milliseconds - before) / passed < BUSY || this.placed.has(-thread)) continue
        this.placed.add(-thread)
        this.say(`mkdir ${own}; echo threaded > ${own}/cgroup.type; echo '${Math.round(PERIOD * this.part)} ${PERIOD}' > ${own}/cpu.max; echo ${thread} > ${own}/cgroup.threads`)
      }
    }
  }
  /** When the browser has ended. */
  async end(): Promise<void> {
    clearInterval(this.clock)
    const isOver = new Promise(resolve => this.root.once('exit', resolve))
    this.root.stdin!.end()
    await isOver
  }
}

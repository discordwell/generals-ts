// Where the relay that runs in a folder is told of a new version, and what keeps a second one out of that folder.

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { connect, createServer, type Server } from 'node:net'
import { dirname, join, resolve } from 'node:path'

/** Milliseconds between two looks at the door. */
const LOOK = 5000
/** So many seconds does whoever wants something wait for a door that is about to be made anew. */
const TRIES = LOOK / 1000 + 5

const nameOf = (folder: string): string => `generals-relay-${createHash('sha256').update(resolve(folder)).digest('hex').slice(0, 16)}`
/** A name of Linux without a file. The system gives it to one process at a time, takes it back with the end of that process, and no disk can lose it. Anybody on the machine may knock there, so it says nothing. */
const lockOf = (folder: string): string | null => (process.platform === 'linux' ? `\0${nameOf(folder)}` : null)

/**
 * The user's own folder in memory comes first. When a rented machine wakes up its disk may be laid back while the relay runs already, and then the file of a door on the disk is another one, behind which nobody stands.
 * Elsewhere, and in versions before this one, it lies in the relay's folder.
 */
function doorsOf(folder: string): string[] {
  const own = `/run/user/${process.getuid?.()}`
  return [...(existsSync(own) ? [join(own, nameOf(folder))] : []), join(folder, 'build/relay/door')]
}

const listen = (server: Server, at: string): Promise<void> => new Promise((resolve, reject) => server.once('error', reject).listen(at, resolve))
const isOpen = (at: string): Promise<boolean> => new Promise(done => {
  const socket = connect(at, () => done(true)).on('error', () => done(false))
  socket.end()
})
/** Null when nobody is there. */
const ask = (door: string, word: string): Promise<string | null> => new Promise(done => {
  let said = ''
  connect(door).on('data', piece => (said += piece)).on('error', () => done(null)).on('close', () => done(said || null)).end(word)
})

export class Door {
  /** Its file. */
  at = ''
  private readonly folder: string
  private readonly hear: (word: string) => Promise<string>
  private lock: Server | null = null
  private server: Server | null = null
  private timer: NodeJS.Timeout | undefined

  /** `hear` gets what somebody has said at the door, and gives the answer. */
  constructor(folder: string, hear: (word: string) => Promise<string>) {
    this.folder = folder
    this.hear = hear
  }

  /** Fails when another relay runs in this folder: the two would throw away each other's versions. */
  async open(): Promise<void> {
    const lock = lockOf(this.folder)
    const isTaken = new Error('A relay runs in this folder already.')
    if (lock) {
      await listen((this.lock = createServer(socket => socket.destroy())), lock).catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'EADDRINUSE') throw isTaken
      })
    }
    for (const door of doorsOf(this.folder)) if (await isOpen(door)) throw isTaken
    await this.make()
    this.timer = setInterval(() => void this.look(), LOOK)
  }

  /** Whether it still leads here. If not it is made anew. */
  async look(): Promise<void> {
    if (this.at === '' || !(await isOpen(this.at))) await this.make()
  }

  private async make(): Promise<void> {
    this.server?.close()
    for (const door of doorsOf(this.folder)) {
      const server = createServer({ allowHalfOpen: true }, socket => {
        let word = ''
        socket.on('error', () => {}).on('data', piece => (word += piece)).on('end', () => void (word === '' ? socket.end() : this.hear(word).then(said => socket.end(said))))
      })
      try {
        mkdirSync(dirname(door), { recursive: true })
        rmSync(door, { force: true })
        await listen(server, door)
      } catch {
        continue // The disk is full, or the folder is not there. The games go on, and the next look tries again.
      }
      this.server = server
      this.at = door
      return
    }
  }

  close(): void {
    clearInterval(this.timer)
    this.server?.close()
    this.lock?.close()
  }
}

/** Says something to the relay that runs in this folder, and gives its answer. Null when none runs there. */
export async function tell(folder: string, word: string): Promise<string | null> {
  const lock = lockOf(folder)
  for (let tries = 0; ; ++tries) {
    for (const door of doorsOf(folder)) {
      const said = await ask(door, word)
      if (said !== null) return said
    }
    // Without such a name nobody knows whether there is a relay that is about to make its door anew.
    if (lock ? !(await isOpen(lock)) : tries === TRIES) return null
    if (tries === TRIES) throw new Error(`a relay runs here, but does not answer at ${doorsOf(folder)[0]}. Start it again`)
    await new Promise(done => setTimeout(done, 1000))
  }
}

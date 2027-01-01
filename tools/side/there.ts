// Other machines, by their names for ssh.

import { type ChildProcessByStdio, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import type { Readable, Writable } from 'node:stream'
import { type Answer, type Asked, type Beat, type EyeOptions, MARK } from './eye.ts'

/** A line that is dead is noticed within some seconds, and nobody is there to type a password. */
const config = (): string[] => process.env.EVENING_SSH ? ['-F', process.env.EVENING_SSH] : []
const QUICK = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '-o', 'ServerAliveInterval=2', '-o', 'ServerAliveCountMax=3']
const AGAIN = 2000
/** In the home folder there: what needs.ts has brought. It comes before what the machine has itself. */
export const TOOLS = 'evening-tools'
const WAY = `export PATH="$HOME/${TOOLS}/bin:$PATH"`

function ended(child: ReturnType<typeof spawn>, what: string, seconds: number): Promise<void> {
  return new Promise((done, failed) => {
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      failed(new Error(`${what}: not done in ${seconds} s`))
    }, seconds * 1000)
    child.once('error', failed).once('close', code => {
      clearTimeout(timer)
      if (code === 0) done()
      else failed(new Error(`${what}: ${code === 255 ? 'cannot be reached by ssh' : `has ended with ${code}`}`))
    })
  })
}

/** Runs a script of bash there, and gives what it prints. What it says of faults goes to `hear`, or into the error. */
export async function on(name: string, script: string, { seconds = 60, hear, signal }: { seconds?: number; hear?: (line: string) => void; signal?: AbortSignal } = {}): Promise<string> {
  const child = spawn('ssh', [...config(), ...QUICK, name, 'bash -s'], { stdio: ['pipe', 'pipe', 'pipe'], ...(signal && { signal }) })
  let said = '', faults = ''
  child.stdout.on('data', piece => (said += String(piece)))
  if (hear) createInterface(child.stderr).on('line', hear)
  else child.stderr.on('data', piece => (faults = (faults + String(piece)).slice(-500)))
  child.stdin.on('error', () => {}).end(`${WAY}\n${script}`)
  await ended(child, name, seconds).catch((error: Error) => {
    throw new Error(faults.trim() ? `${error.message}: ${faults.trim()}` : error.message)
  })
  return said.trim()
}

/** Copies what is in a folder here into one in the home folder there, and it belongs to whoever signs in there. Who may look into that folder stays as it is. Where both have zstd it takes a few seconds for what a match needs, and with gzip up to half a minute, whatever the line bears. */
export async function send(folder: string, name: string, place: string, seconds = 1200): Promise<void> {
  const child = spawn('bash', ['-c', `set -o pipefail
there() { ssh \${EVENING_SSH:+-F "$EVENING_SSH"} -o BatchMode=yes -o ConnectTimeout=10 "$@"; }
how=-z; command -v zstd > /dev/null && there "$2" 'command -v zstd' > /dev/null && how=--zstd
tar -C "$1" $how -c . | there "$2" "mkdir -p $3 && tar -C $3 --no-same-owner --no-overwrite-dir $how -x"`, 'send', folder, name, place], { stdio: ['ignore', 'inherit', 'inherit'] })
  await ended(child, `${name}: to copy everything there`, seconds)
}

/** And back: what is in that folder there, when there is one. */
export async function bringHome(name: string, place: string, folder: string): Promise<void> {
  const child = spawn('bash', ['-c', 'set -o pipefail; ssh ${EVENING_SSH:+-F "$EVENING_SSH"} -o BatchMode=yes -o ConnectTimeout=10 "$1" "mkdir -p $2 && tar -C $2 -cz ." | tar -C "$3" -xz', 'bring', name, place, folder], { stdio: 'inherit' })
  await ended(child, `${name}: to fetch ${place}`, 600)
}

/** A program there, for as long as the line holds. */
export const lineTo = (name: string, words: string): Line => spawn('ssh', [...config(), ...QUICK, name, `${WAY}; ${words}`], { stdio: ['pipe', 'pipe', 'ignore'] })

const eye = Buffer.from(readFileSync(new URL('eye.ts', import.meta.url))).toString('base64')
type Line = ChildProcessByStdio<Writable, Readable, null>

/** Keeps an eye (eye.ts) on a machine, for as long as the program runs. */
export class Eye {
  private line: Line | null = null
  private isClosed = false
  private readonly name: string
  private readonly options: EyeOptions
  private readonly hear: (beat: Beat) => void
  private readonly answer: (asked: Asked) => Promise<Omit<Answer, 'answer'>>

  constructor(name: string, options: EyeOptions, hear: (beat: Beat) => void, answer: (asked: Asked) => Promise<Omit<Answer, 'answer'>>) {
    this.name = name
    this.options = options
    this.hear = hear
    this.answer = answer
    this.open()
  }
  private open(): void {
    const words = `exec node --disable-warning=ExperimentalWarning --input-type=module-typescript -e "$(echo ${eye} | base64 -d)" ${MARK} '${JSON.stringify(this.options)}'`
    const line: Line = this.line = lineTo(this.name, words)
    line.stdin.on('error', () => {})
    line.once('error', () => {}).once('close', () => void (this.isClosed || setTimeout(() => this.open(), AGAIN)))
    createInterface(line.stdout).on('line', text => {
      let said: Beat | Asked
      try {
        said = JSON.parse(text) as Beat | Asked
      } catch {
        return // Something that the shell of that machine says to everybody.
      }
      if (!('ask' in said)) return this.hear(said)
      const { ask } = said
      void this.answer(said).then(answer => line.stdin.write(`${JSON.stringify({ answer: ask, ...answer } satisfies Answer)}\n`))
    })
  }
  close(): void {
    this.isClosed = true
    this.line?.kill()
  }
}

/**
 * Two machines that nobody can call find each other over this computer: at its own port `near` each has the port `port` of the other one. When the line breaks it is made again. What an old one still holds there is ended first.
 */
export class Bridge {
  private readonly lines = new Map<string, ReturnType<typeof spawn>>()
  private isClosed = false
  private readonly near: number
  private readonly port: number

  constructor(one: string, other: string, port: number, near: number) {
    this.port = port
    this.near = near
    const here = 20_000 + Math.floor(Math.random() * 20_000)
    void this.hold(one, here, here + 1)
    void this.hold(other, here + 1, here)
  }
  /** `own`: the port here that leads to this machine, and `others` the one that leads to the other one. */
  private async hold(name: string, own: number, others: number): Promise<void> {
    while (!this.isClosed) {
      await on(name, `for pid in $(ss -Hltnp "sport = :${this.near}" | grep -o 'pid=[0-9]*' | cut -d= -f2); do grep -q sshd /proc/$pid/comm && kill $pid; done; true`).catch(() => {})
      const line = spawn('ssh', [...config(), ...QUICK, '-N', '-o', 'ExitOnForwardFailure=yes', '-L', `127.0.0.1:${own}:127.0.0.1:${this.port}`, '-R', `127.0.0.1:${this.near}:127.0.0.1:${others}`, name], { stdio: 'ignore' })
      this.lines.set(name, line)
      await new Promise<void>(done => line.once('error', () => done()).once('close', () => done()))
      if (!this.isClosed) await new Promise(done => setTimeout(done, AGAIN))
    }
  }
  close(): void {
    this.isClosed = true
    for (const line of this.lines.values()) line.kill()
  }
}

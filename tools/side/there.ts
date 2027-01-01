// Other machines, by their names for ssh.

import { type ChildProcessByStdio, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import type { Readable, Writable } from 'node:stream'
import { type Answer, type Asked, type Beat, type EyeOptions, MARK } from './eye.ts'

/** A line that is dead is noticed within some seconds, and nobody is there to type a password. */
const QUICK = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '-o', 'ServerAliveInterval=2', '-o', 'ServerAliveCountMax=3']
const AGAIN = 2000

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
  const child = spawn('ssh', [...QUICK, name, 'bash -s'], { stdio: ['pipe', 'pipe', 'pipe'], ...(signal && { signal }) })
  let said = '', faults = ''
  child.stdout.on('data', piece => (said += String(piece)))
  if (hear) createInterface(child.stderr).on('line', hear)
  else child.stderr.on('data', piece => (faults = (faults + String(piece)).slice(-500)))
  child.stdin.on('error', () => {}).end(script)
  await ended(child, name, seconds).catch((error: Error) => {
    throw new Error(faults.trim() ? `${error.message}: ${faults.trim()}` : error.message)
  })
  return said.trim()
}

/** Copies what is in a folder here into one in the home folder there. */
export async function send(folder: string, name: string, place: string, seconds = 1200): Promise<void> {
  const child = spawn('bash', ['-c', 'set -o pipefail; tar -C "$1" -cz . | ssh -o BatchMode=yes "$2" "mkdir -p $3 && tar -C $3 -xz"', 'send', folder, name, place], { stdio: ['ignore', 'inherit', 'inherit'] })
  await ended(child, `${name}: to copy everything there`, seconds)
}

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
    const line: Line = this.line = spawn('ssh', [...QUICK, this.name, words], { stdio: ['pipe', 'pipe', 'ignore'] })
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

// A browser as its maker ships it, driven by the program that its maker ships beside it (WebDriver). So nothing has to be installed on GitHub's machines, and Safari can be tried too.

import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'

export type Kind = 'chrome' | 'edge' | 'firefox' | 'safari'
const DRIVERS: Record<Kind, { program: string; /** GitHub says there where it lies. */ place?: string; name: string; options?: object }> = {
  chrome: { program: 'chromedriver', place: 'CHROMEWEBDRIVER', name: 'chrome' },
  edge: { program: 'msedgedriver', place: 'EDGEWEBDRIVER', name: 'MicrosoftEdge' },
  firefox: { program: 'geckodriver', place: 'GECKOWEBDRIVER', name: 'firefox' },
  safari: { program: 'safaridriver', name: 'safari' },
}

const freePort = (): Promise<number> => new Promise(resolve => {
  const server = createServer().listen(0, '127.0.0.1', () => {
    const { port } = server.address() as { port: number }
    server.close(() => resolve(port))
  })
})
const wait = (milliseconds: number): Promise<void> => new Promise(resolve => setTimeout(resolve, milliseconds))

/** How WebDriver names an element in its answers. */
const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf'

export class Browser {
  private readonly child: ChildProcess
  private readonly address: string
  private session = ''
  /** With its version, as it says itself. */
  name = ''

  private constructor(child: ChildProcess, address: string) {
    this.child = child
    this.address = address
  }

  /** Null where its driver is not there. `words` go to the browser itself, so without them it is as a stranger has it. */
  static async open(kind: Kind, words: string[] = []): Promise<Browser | null> {
    const { program, place, name } = DRIVERS[kind]
    const folder = place && process.env[place], file = process.platform === 'win32' ? `${program}.exe` : program
    const path = folder ? join(folder, file) : kind === 'safari' ? '/usr/bin/safaridriver' : file
    if (path.includes('/') && !existsSync(path)) return null
    const port = await freePort()
    const child = spawn(path, [...(kind === 'firefox' ? ['--port'] : kind === 'safari' ? ['-p'] : []), kind === 'chrome' || kind === 'edge' ? `--port=${port}` : String(port)], { stdio: 'ignore' })
    let isGone = false
    child.once('error', () => (isGone = true)).once('exit', () => (isGone = true))
    const browser = new Browser(child, `http://127.0.0.1:${port}`)
    const options = { chrome: 'goog:chromeOptions', edge: 'ms:edgeOptions', firefox: 'moz:firefoxOptions', safari: '' }[kind]
    for (let i = 0; i < 100 && !isGone; i++) {
      if (await fetch(`${browser.address}/status`).then(({ ok }) => ok, () => false)) break
      await wait(100)
    }
    if (isGone) return null
    try {
      const { sessionId, capabilities } = await browser.call<{ sessionId: string; capabilities: { browserName: string; browserVersion: string } }>('POST', '/session', {
        capabilities: { alwaysMatch: { browserName: name, unhandledPromptBehavior: 'accept', timeouts: { script: 120_000, pageLoad: 60_000 }, ...(words.length > 0 && options && { [options]: { args: words } }) } },
      })
      browser.session = `/session/${sessionId}`
      browser.name = `${capabilities.browserName} ${capabilities.browserVersion}`
      return browser
    } catch (error) {
      child.kill()
      throw error
    }
  }

  private async call<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: object, patience = 150_000): Promise<T> {
    const answer = await fetch(this.address + path, { method, ...(body && { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }), signal: AbortSignal.timeout(patience) })
    const { value } = await answer.json() as { value: T & { error?: string; message?: string } }
    if (!answer.ok) throw new Error(`${value.error}: ${value.message?.split('\n')[0]}`)
    return value
  }
  private order<T = null>(path: string, body: object = {}): Promise<T> {
    return this.call('POST', this.session + path, body)
  }

  go(url: string): Promise<null> { return this.order('/url', { url }) }
  /** `code` is the body of a function in the page. */
  run<T>(code: string, ...args: unknown[]): Promise<T> { return this.order('/execute/sync', { script: code, args }) }
  /** The same, and it may wait. */
  async wait<T>(code: string, ...args: unknown[]): Promise<T> {
    const { value, error } = await this.order<{ value: T; error?: string }>('/execute/async', { script: `const done = arguments[arguments.length - 1]; (async (...args) => { ${code} })(...arguments).then(value => done({ value }), error => done({ error: String(error) }))`, args })
    if (error !== undefined) throw new Error(error)
    return value
  }
  private async element(css: string): Promise<string> {
    return (await this.order<Record<string, string>>('/element', { using: 'css selector', value: css }))[ELEMENT]!
  }
  async click(css: string): Promise<void> { await this.order(`/element/${await this.element(css)}/click`) }
  async write(css: string, text: string): Promise<void> { await this.order(`/element/${await this.element(css)}/value`, { text }) }
  async picture(file: string): Promise<void> {
    // Without a graphics card some never answer.
    const shot = await this.call<string>('GET', `${this.session}/screenshot`, undefined, 20_000).catch(() => null)
    if (shot) writeFileSync(file, Buffer.from(shot, 'base64'))
  }
  /** Until the code, the body of a function, gives something else than null, for so many seconds at most. */
  async until<T>(code: string, seconds: number): Promise<T | null> {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(250)) {
      const value = await this.run<T | null>(code).catch(() => null)
      if (value !== null) return value
    }
    return null
  }
  async close(): Promise<void> {
    await this.call('DELETE', this.session).catch(() => {})
    this.child.kill()
  }
}

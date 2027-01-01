/**
 * The window of a stream (docs/streaming.md) with a war that was recorded: the page, the relay's end of it and the line between them are the real ones, and in the place of the machine that plays stands the file.
 *
 *   node judge/melee.ts <folder of Zero Hour> --map Meridian --count 64 --to FOLDER -- track=FOLDER/war.track      plays the war
 *   node tools/streamwindow.ts FOLDER/war.track [--at 10,40,80] [--size 1920x1080] [--show map,list] [--names 'Finn,Hanna'] [--behind picture.png] [--browser FILE] [--out .audit/streamwindow]
 *       a picture at each of these minutes, and what stands in the line. --names: of people, who have the first places. --late 180: so many seconds of the match behind, as with a host who plays. --behind: what the streaming program shows under it. --browser: another Chromium, such as one that is as old as that of a streaming program
 *   node tools/streamwindow.ts FOLDER/war.track --serve 8090 [--from 10]      stays, and says the address: for a real streaming program. The war goes at its own speed from this minute on
 */
import { createServer } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { Streaming } from '../src/net/streaming.ts'
import { piecesOf, readHead } from '../src/warmap/track.ts'
import { WebSocketLine } from './relay/websocket.ts'

const { values, positionals: [path] } = parseArgs({ allowPositionals: true, options: {
  at: { type: 'string', default: '10' }, size: { type: 'string', default: '1920x1080' }, show: { type: 'string' }, names: { type: 'string', default: '' }, behind: { type: 'string' }, browser: { type: 'string' }, out: { type: 'string', default: '.audit/streamwindow' }, serve: { type: 'string' }, from: { type: 'string', default: '0' }, late: { type: 'string', default: '0' },
} })
if (!path) throw new Error('usage: node tools/streamwindow.ts TRACK [--at 10,40]')
const { head: whole, seconds } = piecesOf(readFileSync(path)), KEY = 'ab'.repeat(16), source = join(import.meta.dirname, '../src/browser/stream'), names = values.names.split(',').filter(Boolean).map((name, slot) => ({ slot, name }))
/** A film has more points of the ground than the machine that plays says to a window. */
const GROUND = 640
function thinned(): Uint8Array {
  const { heights, ...rest } = readHead(whole), step = rest.ground / GROUND
  if (step <= 1) return whole
  const text = Buffer.from(JSON.stringify({ ...rest, ground: GROUND })), ground = Buffer.alloc(GROUND * GROUND * 2), length = Buffer.alloc(4)
  for (let row = 0; row < GROUND; row++) for (let column = 0; column < GROUND; column++) {
    const from = 2 * (Math.floor(row * step) * rest.ground + Math.floor(column * step))
    ground.set(heights.subarray(from, from + 2), 2 * (row * GROUND + column))
  }
  length.writeUInt32LE(text.length)
  return Buffer.concat([whole.subarray(0, whole.indexOf(10) + 1), length, text, ground])
}
const script = (await build({ entryPoints: [join(source, 'main.ts')], bundle: true, format: 'esm', target: 'chrome103', write: false })).outputFiles[0]!.text
// The time of the relay, which waits as long as it is told. Here it is run as fast as the pictures want it.
let now = 0
const streaming = new Streaming({ stream() {} }, () => new Map([[KEY, { match: 'war-1', late: Number(values.late) }]]), (_, key) => key === KEY)
const server = createServer(({ url = '' }, response) => void (url.includes('.js') ? response.writeHead(200, { 'content-type': 'text/javascript' }).end(script) : response.writeHead(200, { 'content-type': 'text/html' }).end(readFileSync(join(source, 'stream.html')))))
server.on('upgrade', (request, socket: Socket, head: Buffer) => {
  const line = new WebSocketLine(request, socket, head, 100, performance.now())
  line.onGone = () => streaming.closed(line)
  line.onMessage = bytes => streaming.receive(line, bytes)
  streaming.open(line, now)
})
await new Promise<void>(done => server.listen(Number(values.serve ?? 0), '127.0.0.1', done))
const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}/ab/stream${values.show ? `?show=${values.show}` : ''}#room.${KEY}`
let next = 0
streaming.hear('war-1', { ground: thinned() })
function pass(many: number): void {
  for (let left = many; left > 0 && next < seconds.length; left--) streaming.hear('war-1', { names, second: seconds[next++]! })
  streaming.step(now += 1000 * many)
}
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
if (values.serve) {
  pass(Number(values.from) * 60)
  console.log(address)
  setInterval(() => pass(1), 1000)
} else {
  const browser = await chromium.launch(values.browser ? { executablePath: resolve(values.browser) } : {}), [width, height] = values.size.split('x').map(Number) as [number, number]
  try {
    mkdirSync(values.out, { recursive: true })
    const page = await browser.newPage({ viewport: { width, height } })
    page.on('pageerror', error => console.log(`[page] ${error.message}`))
    page.on('console', message => message.type() === 'error' && console.log(`[page] ${message.text()}`))
    await page.goto(address)
    await sleep(1000)
    if (values.behind) await page.addStyleTag({ content: `html { background: url(data:image/png;base64,${readFileSync(resolve(values.behind)).toString('base64')}) center / cover !important }` })
    for (const minute of values.at.split(',').map(Number)) {
      // By so much the match has to be farther than what is shown.
      const end = Math.min(seconds.length, minute * 60 + Number(values.late)) - 15
      while (next < end) {
        pass(Math.min(60, end - next))
        await sleep(50)
      }
      // The trails are those of the last seconds at the speed of the match.
      for (let i = 0; i < 15; i++) {
        pass(1)
        await sleep(1000)
      }
      await page.screenshot({ path: join(values.out, `minute-${String(minute).padStart(3, '0')}.png`), omitBackground: true })
      console.log(`minute ${minute}: ${await page.evaluate(() => document.querySelector<HTMLElement>('.story')?.innerText.replace(/\s+/g, ' ') ?? 'no line')}`)
    }
  } finally {
    await browser.close()
    server.close()
  }
}

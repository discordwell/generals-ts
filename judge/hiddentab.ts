/**
 * What the workers of a page get while its tab lies in the background: where a player's page works the match out for all (docs/hosted.md), everybody hangs on that. It opens no browser itself, since one that a program steers says of each tab that it is in front.
 *
 *   node judge/hiddentab.ts [PORT]
 *
 * Open the address that it says, in the browser in question, and after half a minute another tab in front of it. Every ten seconds there is a line.
 */
import { createServer } from 'node:http'
import { ALONE } from '../tools/relay/server.ts'
import { isUpgrade, WebSocketLine } from '../tools/relay/websocket.ts'

/** What all write into: hidden or not, then how many waits there were, how many of them took longer than 50 and 250 ms, the longest, hundredths of a millisecond for a piece of work that is always the same, timers of a worker, and those of the page */
const script = `
const make = text => new Worker(URL.createObjectURL(new Blob([text], { type: 'text/javascript' })))
const room = new SharedArrayBuffer(64), all = new Int32Array(room), say = () => { all[0] = document.hidden ? 1 : 0 }
say()
document.addEventListener('visibilitychange', say)
setInterval(() => Atomics.add(all, 7, 1), 16)
make(\`onmessage = ({ data }) => {
  const all = new Int32Array(data), own = new Int32Array(new SharedArrayBuffer(4))
  for (let last = performance.now(); ;) {
    Atomics.wait(own, 0, 0, 16)
    const now = performance.now(), took = now - last
    last = now
    Atomics.add(all, 1, 1)
    if (took > 50) Atomics.add(all, 2, 1)
    if (took > 250) Atomics.add(all, 3, 1)
    if (took > all[4]) all[4] = took
    let x = 1
    for (let i = 0; i < 2e6; i++) x = Math.imul(x, 1103515245) + 12345 | 0
    Atomics.add(all, 5, (performance.now() - now) * 100 + (x === 7 ? 1 : 0))
  }
}\`).postMessage(room)
make('onmessage = ({ data }) => setInterval(() => Atomics.add(new Int32Array(data), 6, 1), 16)').postMessage(room)
make(\`onmessage = ({ data: { address, room } }) => {
  const line = new WebSocket(address), all = new Int32Array(room)
  let count = 0, worst = 0, last = performance.now(), since = last
  line.onmessage = () => {
    const now = performance.now()
    worst = Math.max(worst, now - last)
    last = now
    if (++count < 300) return
    line.send(new TextEncoder().encode(JSON.stringify({ all: [...all], count, worst, seconds: (now - since) / 1000 })))
    all.fill(0, 1)
    count = worst = 0
    since = now
  }
}\`).postMessage({ address: location.origin.replace('http', 'ws') + '/line', room })
document.body.textContent = 'Now open another tab, and leave this one where it is.'`

const server = createServer((_, response) => void response.writeHead(200, { 'content-type': 'text/html', ...ALONE }).end(`<!doctype html><title>In the background</title><body><script>${script.replaceAll('</', '<\\/')}</script>`))
server.on('upgrade', (request, socket, head) => {
  if (!isUpgrade(request)) return void socket.destroy()
  const line = new WebSocketLine(request, socket as never, head, 4096, performance.now()), name = /(Firefox|Chrome|Version)\/[\d.]+/.exec(String(request.headers['user-agent']))?.[0].replace('Version', 'Safari') ?? 'a browser'
  const clock = setInterval(() => line.send(new Uint8Array(100)), 33)
  line.onGone = () => clearInterval(clock)
  line.onMessage = bytes => {
    const { all: [isHidden, waits, long, longer, worst, work, timers, own], count, worst: gap, seconds } = JSON.parse(new TextDecoder().decode(bytes)) as { all: number[]; count: number; worst: number; seconds: number }
    const each = (count: number): string => (count / seconds).toFixed(0)
    console.log(`${name}, ${isHidden ? 'IN THE BACKGROUND' : 'in front'}: messages ${each(count)} a second (sent: 30), ${gap.toFixed(0)} ms between two at most; waits of 16 ms ${each(waits!)} a second, ${long} over 50 ms, ${longer} over 250, ${worst} at most; timers ${each(timers!)}, those of the page ${each(own!)}; the same work takes ${(work! / waits! / 100).toFixed(2)} ms`)
  }
})
server.listen(Number(process.argv[2] ?? 0), () => console.log(`http://localhost:${(server.address() as { port: number }).port}/`))

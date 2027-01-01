// What Safari itself does on a Mac, where no other browser of a test can say it: which keys with Command it keeps, what full screen and Escape do there, what stays of memory in a tab behind another, what the page may store.
// Nobody steers this Safari from inside: it is opened as a person opens it, the keys and the mouse are those of the system, and the page tells what it hears. NOTHING OF THE GAME COMES HERE.
//
//   node tools/guests/safari.ts [OUT]       on a Mac; for a program in a terminal macOS has to allow keys and clicks. GitHub's do (.github/workflows/safari.yml)

import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createServer, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join, resolve } from 'node:path'
import { ALONE } from '../relay/server.ts'

const root = resolve(import.meta.dirname, '../..'), out = resolve(process.argv[2] ?? '.audit/safari'), file = (path: string): string => JSON.stringify(join(root, 'src', path))
mkdirSync(out, { recursive: true })
const wait = (seconds: number): Promise<void> => new Promise(done => setTimeout(done, seconds * 1000))
const say = (what: string, answer: unknown): void => console.log(`${what}: ${typeof answer === 'string' ? answer : JSON.stringify(answer)}`)

/** The page: it has the game's own ears for keys and mouse, says all that comes out of them, and does what it is told. */
const page = `
  import { attachInput } from ${file('browser/input-page.ts')}
  import { keepFull } from ${file('browser/page/full.ts')}
  import { openStorage } from ${file('browser/storage.ts')}
  import { KeyDefType } from ${file('engine/enums.ts')}
  const who = new URLSearchParams(location.search).get('who'), names = new Map(Object.entries(KeyDefType).map(([name, key]) => [key, name.slice(4)]))
  const tell = text => void fetch('/heard?who=' + who, { method: 'POST', body: text, keepalive: true })
  Object.assign(window, { openStorage, tell })
  const canvas = document.querySelector('canvas')
  const handlers = new Map(), link = { on: (kind, take) => void handlers.set(kind, take), send: (_, { kind, key, isDown, button, action, notches }) => {
    if (kind === 'key') tell(names.get(key) + (isDown ? ' down' : ' up'))
    if (kind === 'button') tell(['left', 'middle', 'right'][button] + ' ' + action)
    if (kind === 'wheel') tell('wheel ' + notches)
  } }
  attachInput(link, canvas)
  const full = window.full = keepFull(() => document.body.requestFullscreen({ navigationUI: 'hide' }), canvas, new AbortController().signal)
  document.querySelector('#full').addEventListener('click', () => full.turn())
  document.addEventListener('fullscreenchange', () => tell(document.fullscreenElement ? 'FULL SCREEN' : 'NO FULL SCREEN'))
  document.addEventListener('visibilitychange', () => tell(document.hidden ? 'THE PAGE IS HIDDEN' : 'the page is seen again'))
  addEventListener('blur', () => tell('the page has lost the keys'))
  addEventListener('focus', () => tell('the page has the keys'))
  addEventListener('pagehide', () => tell('THE PAGE IS LEFT'))
  addEventListener('beforeunload', event => location.search.includes('asks') && event.preventDefault())
  for (const kind of ['gesturestart', 'gesturechange', 'gestureend']) addEventListener(kind, () => tell(kind))
  const AsyncFunction = (async () => {}).constructor
  ;(async () => {
    for (;;) {
      const answer = await fetch('/order?who=' + who).catch(() => null)
      if (!answer?.ok) { await new Promise(done => setTimeout(done, 300)); continue }
      const { id, code } = await answer.json(), said = await new AsyncFunction(code)().catch(error => 'NO: ' + error)
      await fetch('/answer?id=' + id, { method: 'POST', body: JSON.stringify(said ?? null) })
    }
  })()`

const { outputFiles } = await build({ stdin: { contents: page, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', target: 'es2022', write: false })
const html = `<!doctype html><meta charset="utf-8"><title>A page that listens</title><style>html, body { margin: 0; height: 100%; background: #234 } canvas { position: absolute; inset: 0; width: 100%; height: 100% } button { position: absolute; left: 40px; top: 40px; width: 200px; height: 60px }</style><canvas width="800" height="600" tabindex="0"></canvas><button id="full">Full screen</button><script type="module" src="/page.js"></script>`
const heard: string[] = [], orders = new Map<string, { id: number; code: string }[]>(), waiting = new Map<string, ServerResponse>(), answers = new Map<number, (said: unknown) => void>()
const server = createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url!, 'http://localhost'), who = searchParams.get('who') ?? ''
  let body = ''
  request.on('data', part => { body += part }).on('end', () => {
    const send = (type: string, text: string | Uint8Array): void => void response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', ...ALONE }).end(text)
    if (pathname === '/heard') return heard.push(who === 'game' ? body : `${who}: ${body}`), send('text/plain', '')
    if (pathname === '/answer') return answers.get(Number(searchParams.get('id')))?.(JSON.parse(body)), send('text/plain', '')
    if (pathname === '/order') {
      waiting.set(who, response)
      return give(who)
    }
    send(pathname === '/page.js' ? 'text/javascript' : 'text/html', pathname === '/page.js' ? outputFiles[0]!.contents : pathname === '/other' ? '<title>Another page</title>Another page' : html)
  })
}).listen(0, '127.0.0.1')
const address = await new Promise<string>(done => server.once('listening', () => done(`http://localhost:${(server.address() as AddressInfo).port}`)))
function give(who: string): void {
  const line = waiting.get(who), order = orders.get(who)
  if (!line || !order?.length) return
  waiting.delete(who)
  line.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', ...ALONE }).end(JSON.stringify(order.shift()))
}
let last = 0
/** `code` is the body of a function in the page that may wait. */
const run = <T>(code: string, who = 'game', patience = 60): Promise<T | 'no answer'> => {
  const id = ++last
  orders.set(who, [...(orders.get(who) ?? []), { id, code }])
  give(who)
  return Promise.race([new Promise<T>(done => answers.set(id, done as (said: unknown) => void)), wait(patience).then(() => 'no answer' as const)])
}

// The hands --------------------------------------------------------------------------------------------------------------------------------------------------

const script = (language: 'JavaScript' | 'AppleScript', text: string): string => {
  const { stdout, stderr } = spawnSync('osascript', ['-l', language, '-e', text], { encoding: 'utf8', timeout: 20_000 })
  if (stderr) console.log(`  the system says: ${stderr.trim().slice(0, 300)}`)
  return stdout.trim()
}
const KEYS: Record<string, number> = { A: 0, S: 1, D: 2, F: 3, Q: 12, W: 13, R: 15, 1: 18, '=': 24, '-': 27, '[': 33, N: 45, Tab: 48, Space: 49, Escape: 53, F10: 109, Left: 123 }
const HELD: Record<string, [code: number, flag: number]> = { Command: [55, 0x100000], Shift: [56, 0x20000], Option: [58, 0x80000], Control: [59, 0x40000] }
const EVENTS = `ObjC.import('CoreGraphics')
const post = (event, flags) => { if (flags !== undefined) $.CGEventSetFlags(event, flags); $.CGEventPost(0, event); delay(0.06) }
const key = (code, isDown, flags) => post($.CGEventCreateKeyboardEvent($(), code, isDown), flags)
const mouse = (kind, x, y, button, flags) => post($.CGEventCreateMouseEvent($(), kind, { x, y }, button), flags)\n`
/** 'Command Shift N' */
function press(words: string): void {
  const all = words.split(' '), held = all.slice(0, -1).map(name => HELD[name]!), flags = held.reduce((sum, [, flag]) => sum | flag, 0), code = KEYS[all.at(-1)!]!
  script('JavaScript', `${EVENTS}${held.map(([code]) => `key(${code}, true)`).join('\n')}\nkey(${code}, true, ${flags})\nkey(${code}, false, ${flags})\n${held.map(([code]) => `key(${code}, false)`).join('\n')}`)
}
/** At a place of the page */
async function click(x: number, y: number, { isRight = false, isControl = false } = {}): Promise<void> {
  const place = await run<number[]>('return [screenX, screenY + (document.fullscreenElement ? 0 : outerHeight - innerHeight)]')
  if (place === 'no answer') return
  const [X, Y] = [place[0]! + x, place[1]! + y], flags = isControl ? HELD.Control![1] : 0
  script('JavaScript', `${EVENTS}mouse(5, ${X - 5}, ${Y - 5}, 0)\nmouse(5, ${X}, ${Y}, 0)\nmouse(${isRight ? 3 : 1}, ${X}, ${Y}, ${isRight ? 1 : 0}, ${flags})\nmouse(${isRight ? 4 : 2}, ${X}, ${Y}, ${isRight ? 1 : 0}, ${flags})`)
}
const scroll = (pixels: number, sideways = 0): void => void script('JavaScript', `${EVENTS}for (let i = 0; i < 20; i++) post($.CGEventCreateScrollWheelEvent2($(), 0, 2, ${pixels}, ${sideways}, 0))`)
/** As from a link that somebody has sent: in a new tab of the window that is there. */
const open = (path: string): void => void spawnSync('open', ['-a', 'Safari', `${address}${path}`])
let pictures = 0
const shot = (): void => void spawnSync('screencapture', ['-x', '-t', 'jpg', join(out, `${++pictures}.jpg`)])
/** What the page hears of this, in words with the same next to each other counted. */
async function hears(what: string, act: () => unknown, seconds = 1.2): Promise<string[]> {
  heard.length = 0
  await act()
  await wait(seconds)
  const all = [...heard]
  say(what, all.join(', ') || 'nothing')
  return all
}

// What it can ------------------------------------------------------------------------------------------------------------------------------------------------

open('/other')
await wait(8)
open('/?who=game')
await wait(5)
say('browser', await run('return navigator.userAgent', 'game', 90))
say('this Mac', spawnSync('sh', ['-c', 'sw_vers -productVersion; sysctl -n hw.memsize machdep.cpu.brand_string'], { encoding: 'utf8' }).stdout.trim().replaceAll('\n', ', '))
say('screen', await run('return { screen: [screen.width, screen.height], free: [screen.availWidth, screen.availHeight], page: [innerWidth, innerHeight], points: devicePixelRatio, cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory ?? null }'))
say('what it has', await run(`return Object.fromEntries(Object.entries({ threads: crossOriginIsolated, 'keyboard.lock': navigator.keyboard?.lock, 'full screen': document.fullscreenEnabled, 'holds the mouse': document.body.requestPointerLock, 'stays awake': navigator.wakeLock, WebGPU: navigator.gpu, 'folder picker': window.showDirectoryPicker, GestureEvent: window.GestureEvent, 'move of a file': window.FileSystemFileHandle?.prototype.move }).map(([name, it]) => [name, Boolean(it)]))`))
say('pictures a second', await run(`let count = 0; const begun = performance.now(); for (; performance.now() - begun < 3000; count++) await new Promise(requestAnimationFrame); return Math.round(count / 3)`))
say('the card, from a worker', await run(`return new Promise(done => { const worker = new Worker(URL.createObjectURL(new Blob([\`
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2'), name = gl && gl.getExtension('WEBGL_debug_renderer_info')
  postMessage(gl && { card: gl.getParameter(name ? name.UNMASKED_RENDERER_WEBGL : gl.RENDERER), size: gl.getParameter(gl.MAX_TEXTURE_SIZE), samples: gl.getParameter(gl.MAX_SAMPLES), layers: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS), packed: gl.getSupportedExtensions().filter(name => /compress|timer|aniso|float|provoking/.test(name)) })\`]))); worker.onmessage = ({ data }) => done(data ?? 'no WebGL 2'); worker.onerror = ({ message }) => done(message) })`))
const STORES = `const kept = await openStorage(), { quota, usage } = await navigator.storage.estimate()
  let isLocal = false; try { localStorage.setItem('a', 'b'); isLocal = localStorage.getItem('a') === 'b' } catch {}
  if (!kept) return { files: false, localStorage: isLocal, quotaGB: quota / 1e9 }
  const speed = await new Promise(done => { const worker = new Worker(URL.createObjectURL(new Blob([\`(async () => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('running'), file = await folder.getFileHandle('tried', { create: true }), handle = await file.createSyncAccessHandle()
    const part = crypto.getRandomValues(new Uint8Array(65536)), begun = performance.now()
    for (let i = 0; i < 3200; i++) handle.write(part, { at: i * 65536 })
    handle.flush(); handle.close()
    const took = performance.now() - begun
    await folder.removeEntry('tried')
    postMessage(Math.round(209.7 / took * 1000) + ' MB a second')
  })().catch(error => postMessage(String(error)))\`]))); worker.onmessage = ({ data }) => done(data) })
  const long = await kept.files.getFileHandle('x'.repeat(255), { create: true }).then(() => true, String)
  return { files: true, localStorage: isLocal, quotaGB: Math.round(quota / 1e9), usage, 'for good': await navigator.storage.persisted(), 'for good when asked': await navigator.storage.persist(), writes: speed, 'names of 255 bytes': long }`
say('what it stores', await run(STORES))

// Keys and mouse ---------------------------------------------------------------------------------------------------------------------------------------------

script('AppleScript', 'tell application "Safari" to activate')
await wait(1)
await hears('a click on the picture', () => click(500, 400))
await hears('a click with Control', () => click(500, 400, { isControl: true }))
await hears('a click of the right button', () => click(500, 400, { isRight: true }))
await hears('two fingers up', () => scroll(12))
await hears('two fingers sideways', () => scroll(0, 30))
say('the page is where it was', await run('return [location.pathname, visualViewport.scale, scrollX, scrollY]'))
for (const keys of ['1', 'Control 1', 'Command 1', 'Command A', 'Command S', 'Command D', 'Command F', 'Command =', 'Command -', 'Command R', 'Command [', 'Command Left', 'Tab', 'Space', 'F10', 'Escape', 'Option 1']) {
  const all = await hears(keys, () => press(keys))
  if (!all.some(line => line.includes('HIDDEN') || line.includes('LEFT'))) continue
  shot()
  // The first tab is before this one.
  open('/?who=game')
  await wait(4)
  await click(500, 400)
}
shot()

// Full screen ------------------------------------------------------------------------------------------------------------------------------------------------

await hears('a click on Full screen', () => click(140, 70), 3)
say('the screen and the page then', await run('return { screen: [screen.width, screen.height], page: [innerWidth, innerHeight], isFull: document.fullscreenElement !== null }'))
shot()
await hears('1 there', () => press('1'))
await hears('Command 1 there', () => press('Command 1'))
await hears('Escape there', () => press('Escape'), 3)
await run('full.menu(true)')
await wait(1)
await run(`document.querySelector('canvas').addEventListener('mouseup', () => full.menu(false), { once: true })`)
await hears('the click that shuts the menu', () => click(500, 500), 3)
await hears('Escape once more', () => press('Escape'), 3)
await run('if (full.isFull) full.turn()')
await run(`document.querySelector('canvas').addEventListener('mouseup', () => document.querySelector('canvas').requestPointerLock()?.catch?.(error => tell('the mouse is not held: ' + error)), { once: true }); document.addEventListener('pointerlockchange', () => tell(document.pointerLockElement ? 'the mouse is held' : 'the mouse is free'))`)
await hears('a click that wants to hold the mouse', () => click(500, 500), 2)
shot()
await hears('Escape then', () => press('Escape'), 2)

// A window that keeps nothing ------------------------------------------------------------------------------------------------------------------------------------

press('Command Shift N')
await wait(3)
script('AppleScript', `tell application "System Events" to keystroke "${address}/?who=private" & return`)
await wait(5)
say('a private window', await run(STORES, 'private'))
shot()
press('Command W')
await wait(2)

// Memory of a tab behind another one: what WebKit publishes is 4 GB, and no more than nine tenths of what the Mac has (MemoryPressureHandler.cpp) ------------------------------------------------------

for (const gigabytes of [3, 5]) {
  const who = `of${gigabytes}`
  open(`/?who=${who}`)
  await wait(4)
  say(`a tab takes ${gigabytes} GB`, await run(`window.kept = []; for (let i = 0; i < ${gigabytes * 4}; i++) { const part = new Uint8Array(1 << 28); for (let at = 0; at < part.length; at += 65536) crypto.getRandomValues(part.subarray(at, at + 65536)); kept.push(part); await new Promise(done => setTimeout(done)) } return kept.length / 4`, who, 120))
  open('/other')
  for (let minute = 1; minute <= 3; minute++) {
    await wait(60)
    say(`and behind another tab, after ${minute} min`, await run(`return document.hidden ? kept.length / 4 + ' GB there' : 'in front'`, who, 20))
  }
  await run('kept.length = 0; window.close()', who, 5)
}
shot()
server.close()
process.exit(0)

// Is a stranger who fetches the download on a real Windows or Mac able to play? GitHub's machines try it each night: .github/workflows/guests.yml.
//
//   node tools/guests.ts ZIP [OUT]   unpacks it as the system does, starts it without Node.js, and opens the page in each browser that is there. OUT gets report.md and the pictures
//
// NOTHING OF THE GAME IS THERE: the folders that it makes up hold empty files with the names of the archives, so the page is followed up to where it asks for a real one.
// It installs and deletes folders and keys of the registry where shops put the game, so it refuses to run on anybody's own machine.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { arch, cpus, networkInterfaces, release, totalmem } from 'node:os'
import { join, resolve } from 'node:path'
import { Browser, type Kind } from './guests/browser.ts'
import { desktop, Host, install, Opener, places, type Place, remove, unpack, wait } from './guests/machine.ts'

const isOnGitHub = process.env.GITHUB_ACTIONS === 'true'
if (!isOnGitHub && process.env.GUESTS !== 'here') throw new Error('It makes up folders of the game on this machine and deletes them. GUESTS=here allows that.')
const [zip, out = 'build/guests'] = process.argv.slice(2)
if (!zip) throw new Error('usage: node tools/guests.ts ZIP [OUT]')
mkdirSync(out, { recursive: true })

const PORT = 8190
let faults = 0
const all: string[] = []
/** One part of the trial. Whoever has no account at GitHub reads notes and no logs, so each part is one note. */
async function part(name: string, work: (say: (isGood: boolean | null, what: string) => void) => Promise<void>): Promise<void> {
  const lines: string[] = []
  const say = (isGood: boolean | null, what: string): void => {
    if (isGood === false) faults++
    lines.push(`${isGood === null ? '   ' : isGood ? 'yes' : 'NO '} ${what}`)
    console.log(`${name}: ${lines.at(-1)}`)
  }
  const began = Date.now()
  await work(say).catch(error => say(false, `it broke off: ${String(error).slice(0, 1200)}`))
  say(null, `${((Date.now() - began) / 1000).toFixed(0)} s`)
  all.push(`## ${name}`, '', '```', ...lines, '```', '')
  const isBad = lines.some(line => line.startsWith('NO'))
  if (isOnGitHub) console.log(`::${isBad ? 'error' : 'notice'} title=${process.platform} ${arch()} - ${name.replace(/[,:]/g, '')}::${lines.join('\n').replaceAll('%', '%25').replaceAll('\n', '%0A')}`)
}

/** What a browser can do, asked in the page. */
const ABLE = `
  const gl = document.createElement('canvas').getContext('webgl2'), info = gl && gl.getExtension('WEBGL_debug_renderer_info')
  let threads = 'no'
  try { new WebAssembly.Memory({ initial: 1, maximum: 2, shared: true }); threads = WebAssembly.validate(Uint8Array.of(0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,4,1,3,1,1,10,11,1,9,0,65,0,254,16,2,0,26,11)) ? 'yes' : 'no atomics' } catch (error) { threads = String(error) }
  return { card: gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'no WebGL 2', isAlone: self.crossOriginIsolated === true, isSafe: isSecureContext, threads, gpu: !!navigator.gpu, cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory ?? null, picker: 'showDirectoryPicker' in window }`
interface Able { card: string; isAlone: boolean; isSafe: boolean; threads: string; gpu: boolean; cores: number; memory: number | null; picker: boolean }
/** What the start page shows, once it has made up its mind. */
const SHOWN = `
  if (!window.isStarted) return null
  const is = id => { const it = document.getElementById(id); return it.checkVisibility() && !it.disabled }, note = document.getElementById('note').innerText.trim()
  if (document.getElementById('start').hidden) return null
  const shown = { play: is('play'), first: is('first'), choose: is('choose'), note }
  return shown.play || shown.first || shown.choose || note ? shown : null`
interface Shown { play: boolean; first: boolean; choose: boolean; note: string }
const wordsOf = ({ play, first, choose, note }: Shown): string => `${[play && 'Play Zero Hour', first && 'Play Generals', choose && 'Find my game'].filter(Boolean).join(', ') || 'no button'}${note && `. It says: ${note}`}`

let folder = '', opener!: Opener
await part('unpacking it', async say => {
  folder = unpack(resolve(zip))
  say(true, `into ${folder}`)
  opener = new Opener()
})
if (!opener) process.exit(1)
const made = places()
const foundIn = (): string => {
  try {
    return (JSON.parse(readFileSync(join(folder, 'program/games.json'), 'utf8')) as string[]).join(' + ')
  } catch {
    return ''
  }
}
const isIn = (place: Place): boolean => [place.zeroHour, place.generals].every(path => foundIn().toLowerCase().includes(path.toLowerCase().replaceAll('/', process.platform === 'win32' ? '\\' : '/').replace(/[\\/]depot_\d+$/, '')))

await part('the machine', async say => {
  say(null, `${process.platform} ${release()} ${arch()}, ${cpus().length} x ${cpus()[0]?.model.trim()}, ${(totalmem() / 2 ** 30).toFixed(0)} GB`)
  say(null, `built from ${/Built from (\S+?)\.? /.exec(readFileSync(join(folder, 'README.md'), 'utf8'))?.[1] ?? '?'}`)
})

let code = ''
await part('the first start, without Node.js and without a game', async say => {
  const began = Date.now(), host = new Host(folder, opener.path(), ['--port', String(PORT)])
  const question = await host.says(/This needs Node\.js: (\d+) MB/, 20)
  say(question !== null, `it asks whether it may fetch Node.js${question ? ` (${question[1]} MB)` : `. It said: ${host.text.slice(-600)}`}`)
  const asked = Date.now()
  host.press('\r\n')
  const link = await host.says(/Link in this house:\s+(\S+)/, 180)
  say(link !== null, link ? `its window is there ${((Date.now() - asked) / 1000).toFixed(0)} s later, with a link` : `no window. It said: ${host.text.slice(-900)}`)
  const address = await opener.next(0, 100)
  say(address !== null, `the page is opened${address ? ` ${((Date.now() - began) / 1000).toFixed(0)} s after the start, with no game on this machine` : ' NOT'}`)
  say(foundIn() === '', `it finds no game${foundIn() && `, but it says ${foundIn()}`}`)
  desktop(join(out, 'screen-first.png'))
  say(await host.end(), 'Q ends it')
})

for (const place of made) {
  await part(`the files: ${place.name}`, async say => {
    install(place)
    try {
      const before = opener.count, began = Date.now(), host = new Host(folder, opener.path(), ['--port', String(PORT)])
      const address = await opener.next(before, 100)
      const took = ((Date.now() - began) / 1000).toFixed(1)
      say(address?.includes('#~') === true && isIn(place), `found after ${took} s${isIn(place) ? '' : `: ${foundIn() || 'nothing'}`}`)
      await host.end()
    } finally {
      remove(place)
    }
  })
}

// The first of the places again, for the browsers.
install(made[0]!)
const host = new Host(folder, opener.path(), ['--port', String(PORT)])
const first = opener.count
const link = await host.says(/Link in this house:\s+http:\/\/([^/\s]+)\/(\w+)/, 60)
code = link?.[2] ?? ''
await opener.next(first)
/** One more page with the games. */
const ticket = async (): Promise<string> => {
  const before = opener.count
  host.press('p')
  return await opener.next(before) ?? ''
}
const house = Object.values(networkInterfaces()).flat().find(address => address?.family === 'IPv4' && !address.internal)?.address

for (const kind of ['chrome', 'edge', 'firefox', ...(process.platform === 'darwin' ? ['safari'] : [])] as Kind[]) {
  await part(`${kind}`, async say => {
    const browser = await Browser.open(kind, process.env.BROWSER_WORDS?.split(' '))
    if (!browser) return say(null, 'is not on this machine')
    try {
      say(null, browser.name)
      await browser.go(await ticket())
      const shown = await browser.until<Shown>(SHOWN, 30)
      say(shown?.play === true && shown.first, `the page of whoever hosts: ${shown ? wordsOf(shown) : 'nothing'}`)
      const able = await browser.run<Able>(ABLE)
      say(able.card !== 'no WebGL 2', `it draws with ${able.card}`)
      say(able.isAlone, `the page is alone in its process, as threads need it`)
      say(able.threads === 'yes', `WebAssembly with threads${able.threads === 'yes' ? '' : `: ${able.threads}`}`)
      say(null, `${able.cores} processors, memory ${able.memory ?? 'not said'}, WebGPU ${able.gpu ? 'yes' : 'no'}, remembers a folder ${able.picker ? 'yes' : 'no'}`)
      await browser.picture(join(out, `${kind}-start.png`))
      desktop(join(out, `screen-${kind}.png`))
      for (const engine of ['', '?rust']) {
        await browser.go((await ticket()).replace('#~', `${engine}#~`))
        await browser.until(SHOWN, 30)
        await browser.click('#play')
        // The files are empty, so it has to end here and to say why.
        await wait(500)
        const after = await browser.until<Shown>(SHOWN, 60)
        say(after !== null && after.note !== '', `Play${engine && ' with ?rust'}, with files that are empty: ${after ? wordsOf(after) : 'nothing comes back'}`)
        await browser.picture(join(out, `${kind}-empty${engine && '-rust'}.png`))
      }

      if (!house) return say(null, 'no network here, so no page of a guest')
      await browser.go(`http://${house}:${PORT}/${code}`)
      const guest = await browser.until<Shown>(SHOWN, 30)
      say(guest?.choose === true, `the page of a guest by the address of the house: ${guest ? wordsOf(guest) : 'nothing'}`)
      const there = await browser.run<Able>(ABLE)
      say(null, `there ${there.isAlone ? 'with' : 'WITHOUT'} threads, ${there.isSafe ? '' : 'not '}a safe page for the browser`)
      const place = made[0]!
      await browser.write('#folder', place.zeroHour).then(async () => {
        await wait(1000)
        const chosen = await browser.until<Shown>(SHOWN, 20)
        say(chosen?.note !== '', `he chooses the folder of Zero Hour alone: ${chosen ? wordsOf(chosen) : 'nothing'}`)
      }, error => say(null, `a folder cannot be chosen by a program here: ${String(error).slice(0, 160)}`))
      await browser.picture(join(out, `${kind}-guest.png`))
    } finally {
      await browser.close()
    }
  })
}

await part('the link for everybody, by T', async say => {
  const from = host.text.length
  host.press('t')
  const found = await host.says(/Link for everybody:\s+(https:\S+)/, 120, from)
  say(found !== null, found ? 'there is a tunnel' : `no tunnel. It said: ${host.text.slice(from).slice(-400)}`)
  if (!found) return
  // Whoever asks for a new name before the world knows it is told for minutes that it is not there. So ask somebody else first.
  const began = Date.now(), after = (): string => `${((Date.now() - began) / 1000).toFixed(1)} s after the link`
  const isKnown = (): Promise<boolean> => fetch(`https://cloudflare-dns.com/dns-query?type=A&name=${new URL(found[1]!).hostname}`, { headers: { accept: 'application/dns-json' } }).then(async answer => (await answer.json() as { Answer?: unknown[] }).Answer !== undefined, () => false)
  let known = await isKnown()
  say(known, `its name is known to the world as soon as the link is shown`)
  while (!known && Date.now() - began < 60_000) {
    await wait(500)
    if (known = await isKnown()) say(null, `it is known ${after()}`)
  }
  let answer: Response | null = null, why = ''
  for (let i = 0; i < 30 && !answer?.ok; i++) {
    answer = await fetch(found[1]!).catch(({ cause }) => (why = String(cause?.code ?? cause), null))
    if (!answer?.ok) await wait(2000)
  }
  say(answer?.ok === true, answer?.ok ? `the page comes through it ${after()}, ${answer.headers.get('cross-origin-embedder-policy') ? 'with' : 'WITHOUT'} the heads that threads need` : `the page does not come through it: ${answer?.status ?? why}`)
})
await host.end()

await part("the system's usual browser", async say => {
  const real = new Host(folder, opener.path(true), ['--port', String(PORT)])
  await real.says(/Link in this house/, 30)
  await wait(20_000)
  desktop(join(out, 'screen-usual.png'))
  say(null, 'see screen-usual.png')
  await real.end()
})
remove(made[0]!)

writeFileSync(join(out, 'report.md'), `# ${process.platform} ${arch()}\n\n${faults} faults\n\n${all.join('\n')}`)
if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, all.join('\n'), { flag: 'a' })
console.log(`${faults} faults`)
process.exit(faults > 0 ? 1 : 0)

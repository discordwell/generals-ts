/**
 * A whole war as a picture that moves: our own map by its heights, a colour and a number for each army, units as points that leave a trail, a flash where somebody dies, a line from who attacks to whom, rings where superweapons strike. Nothing of the game's own pictures is in it.
 *
 *   node judge/melee.ts <folder of Zero Hour> --map Meridian --count 64 --to FOLDER -- track=FOLDER/war.track        plays it
 *   node tools/warmap.ts FOLDER/war.track --to war.mp4 [--seconds 90] [--rate 30] [--title "..."] [--line "..."]      needs ffmpeg
 *        --sweep FOLDER/war.sweep       also who searches the map for somebody who hides (`track=... sweep=FOLDER/war.sweep` when it is played)
 *   node tools/warmap.ts FOLDER/war.track --to picture.jpg --at 20                                                     one picture, of the 20th minute
 */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { Wars } from '../src/warmap/picture.ts'
import { readTrack, type Second, wordsOf } from '../src/warmap/track.ts'
import type { Squad } from './warmap/draw.ts'
import { fallsOf } from './warmap/falls.ts'

const { values, positionals: [path] } = parseArgs({ allowPositionals: true, options: {
  to: { type: 'string', default: 'war.mp4' }, seconds: { type: 'string', default: '90' }, rate: { type: 'string', default: '30' }, at: { type: 'string' }, title: { type: 'string' }, sweep: { type: 'string' }, line: { type: 'string', default: 'Every army for itself. One is left.' },
} })
if (!path) throw new Error('usage: node tools/warmap.ts TRACK --to war.mp4')
const track = readTrack(readFileSync(path)), { players, seconds, steps } = track

/** Steps of the golden angle, in three kinds of light: neighbours in number are far apart in colour. */
function colourOf(number: number): string {
  const hue = number * 137.508 % 360 / 60, [light, strong] = ([[1, 0.95], [1, 0.5], [0.8, 1]] as const)[number % 3]!
  return '#' + [5, 3, 1].map(n => Math.round(255 * light * (1 - strong * Math.max(0, Math.min((n + hue) % 6, 4 - (n + hue) % 6, 1)))).toString(16).padStart(2, '0')).join('')
}
/** By frame: of each squad whose it is, where it is and where it goes */
const squads = new Map((values.sweep ? readFileSync(values.sweep, 'utf8').trim().split('\n') : []).filter(Boolean).map(line => JSON.parse(line) as { frame: number; squads: Squad[] }).map(({ frame, squads }) => [frame, squads]))
const numberOf = new Map(players.map(({ player, number }) => [player, number]))
/** Who is still in the war in a second: whoever has not fallen for good */
const falls = fallsOf(players.map(({ player }) => player), seconds), fellAt = new Map(falls.map(({ player, at }) => [player, at]))
const livingIn = (at: number): number[] => players.map(({ player }) => player).filter(player => at < (fellAt.get(player) ?? Infinity))
/** Which seconds of the war go into each picture. All alike, but when few are left the last minute of each of them passes more slowly, a second to a picture, so that one sees the end. */
const FEW = 5, BEFORE = 45, BEHIND = 8
function cut(pictures: number): Second[][] {
  const alive = seconds.map((_, at) => livingIn(at).length), isSlow = seconds.map(() => false)
  alive.forEach((many, at) => { if (at && many < alive[at - 1]! && many < FEW) isSlow.fill(true, Math.max(0, at - BEFORE), at + BEHIND) })
  const slow = isSlow.filter(Boolean).length, fast = Math.max(1, (seconds.length - slow) / Math.max(1, pictures - slow)), parts: Second[][] = []
  for (let at = 0; at < seconds.length;) {
    const next = Math.min(seconds.length, isSlow[Math.floor(at)] ? Math.floor(at) + 1 : at + fast)
    parts.push(seconds.slice(Math.floor(at), Math.max(Math.floor(at) + 1, Math.floor(next))))
    at = next
  }
  return parts
}
const join6 = (all: Uint8Array[]): Uint8Array => Buffer.concat(all)

const winnerOf = (player: number): string => wordsOf(players.find(it => it.player === player)!.side)
/** Who has hit whom lately: it shines up with a blow and fades within a quarter of a minute of the picture's time. */
const wars = new Wars(), past: number[] = [], said: string[] = []
/** Of the seconds so many have been drawn. */
let seen = 0
function momentOf(part: Second[]): object {
  const last = part.at(-1)!, now = Math.max(seen, seconds.indexOf(last) + 1), alive = new Map(livingIn(now - 1).map(player => [player, 0]))
  for (let i = 0; i < last.things.length; i += 6) if (alive.has(last.things[i]!)) alive.set(last.things[i]!, alive.get(last.things[i]!)! + 1)
  wars.fade(1)
  for (const { hits } of part) wars.hear(hits)
  for (const { at, player, by, isLate } of falls) if (at >= seen && at < now) {
    const [name, other] = [numberOf.get(player), by === null ? null : numberOf.get(by)]
    said.push(other === null ? `${name} is gone` : isLate ? `${name} falls to a last shot of ${other}` : `${name} falls to ${other}`)
  }
  seen = now
  past.push(alive.size)
  const at = Math.floor(last.frame / steps), players = [...alive.keys()]
  return {
    clock: `${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`, wars: wars.now, alive: players, sizes: players.map(player => alive.get(player)!), said, past,
    squads: squads.get(last.frame) ?? [], share: last.frame / seconds.at(-1)!.frame, winner: alive.size === 1 ? winnerOf(players[0]!) : null,
    bytes: [last.things, join6(part.map(it => it.gone)), join6(part.map(it => it.strikes))].map(part => Buffer.from(part).toString('base64')),
  }
}

const script = await build({ entryPoints: [join(import.meta.dirname, 'warmap/draw.ts')], bundle: true, format: 'esm', target: 'esnext', write: false })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.route('http://war/**', route => route.request().url().endsWith('draw.js')
    ? route.fulfill({ contentType: 'text/javascript', body: script.outputFiles[0]!.text })
    : route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"><canvas width="1920" height="1080"></canvas>' }))
  await page.goto('http://war/')
  const war = { width: track.width, height: track.height, ground: track.ground, armies: players.map(({ player, number, x, y }) => ({ player, number, x, y, colour: colourOf(number) })), title: values.title ?? `${players.length} armies, one map`, line: values.line }
  await page.evaluate(`(async () => { window.bytesOf = text => Uint8Array.from(atob(text), c => c.charCodeAt(0)); window.war = await import('/draw.js'); war.begin(${JSON.stringify(war)}, bytesOf(${JSON.stringify(Buffer.from(track.heights).toString('base64'))})) })()`)
  const draw = async (moment: object, wanted: boolean): Promise<Buffer | null> => {
    const text = await page.evaluate(`(() => { const now = ${JSON.stringify(moment)}; [now.things, now.gone, now.strikes] = now.bytes.map(bytesOf); war.draw(now); return ${wanted} ? document.querySelector('canvas').toDataURL('image/jpeg', 0.95) : '' })()`) as string
    return wanted ? Buffer.from(text.slice(text.indexOf(',') + 1), 'base64') : null
  }
  if (values.at) {
    const until = Math.min(seconds.length, Math.round(Number(values.at) * 60))
    let picture: Buffer | null = null
    for (let i = 0; i < until; i++) {
      const moment = momentOf([seconds[i]!])
      if (i >= until - 40) picture = await draw(moment, i === until - 1)
    }
    writeFileSync(values.to, picture!)
  } else {
    const film = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', values.rate, '-i', '-', '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', values.to], { stdio: ['pipe', 'inherit', 'inherit'] })
    for (const part of cut(Number(values.seconds) * Number(values.rate))) {
      const picture = await draw(momentOf(part), true)
      if (!film.stdin.write(picture!)) await once(film.stdin, 'drain')
    }
    // The winner stays for four seconds.
    for (let i = 0; i < 4 * Number(values.rate); i++) {
      const picture = await draw(momentOf([{ ...seconds.at(-1)!, gone: new Uint8Array(), hits: new Uint8Array(), strikes: new Uint8Array() }]), true)
      if (!film.stdin.write(picture!)) await once(film.stdin, 'drain')
    }
    film.stdin.end()
    await once(film, 'close')
  }
} finally {
  await browser.close()
}
console.log(`${values.to}: ${(seconds.at(-1)!.frame / steps / 60).toFixed(1)} minutes of a war of ${players.length}, ${past.at(-1)} left`)

// The screen of a streamer without a graphics card (tools/streamer.ts): a screen of Xvfb, over it a film of the game in place of what the card would draw, and ffmpeg in place of a recording program. Each picture of that film, and each that the page
// has drawn, has its number in it as bars of black and white, so the film of the screen says by itself which of them its viewers see.

import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

export const WIDTH = 1920, HEIGHT = 1080
/** So many bars say a number: a white one, twelve bits with the lowest first, one for an odd number of white ones, a black and a white one. */
export const BARS = 16
const BITS = 12
/** Those of the page stand at the lower edge, which the film leaves free, and those of the film at its upper one. */
const FREE = 24, OF_FILM = 16
export const MANY = 1 << BITS

export const barsOf = (number: number): boolean[] => {
  const bits = Array.from({ length: BITS }, (_, i) => (number >> i & 1) === 1)
  return [true, ...bits, bits.filter(Boolean).length % 2 === 1, false, true]
}
/** Null where it is none. */
export function numberIn(bars: ArrayLike<number>): number | null {
  const is = Array.from(bars, light => light > 127), number = is.slice(1, BITS + 1).reduce((sum, bit, i) => sum + (bit ? 1 << i : 0), 0)
  return is.length === BARS && barsOf(number).every((bit, i) => bit === is[i]) ? number : null
}

/** The film with the bars of its pictures, as large as the screen but for the lower edge. */
export function prepare(film: string, to: string): void {
  if (existsSync(to)) return
  const wide = WIDTH / BARS, bar = (i: number, when: string): string => `drawbox=x=${i * wide}:y=0:w=${wide}:h=${OF_FILM}:color=white:t=fill${when && `:enable='${when}'`}`
  const bits = Array.from({ length: BITS }, (_, i) => `mod(floor(n/${2 ** i}),2)`)
  const filter = [`scale=${WIDTH}:${HEIGHT}`, `crop=${WIDTH}:${HEIGHT - FREE}:0:0`, `drawbox=x=0:y=0:w=${WIDTH}:h=${OF_FILM}:color=black:t=fill`, bar(0, ''), ...bits.map((bit, i) => bar(i + 1, bit)), bar(BITS + 1, `mod(${bits.join('+')},2)`), bar(BARS - 1, '')].join(',')
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-an', '-vf', filter, '-r', '60', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', to], { stdio: 'inherit' })
}

/** Shows its first seconds over the page, again and again. */
export async function project(film: string, display: string): Promise<ChildProcess> {
  const projector = spawn('python3', [join(import.meta.dirname, 'project.py'), film, display, String(WIDTH), String(HEIGHT - FREE), '240'], { stdio: ['ignore', 'pipe', 'inherit'] })
  await once(projector.stdout!, 'data')
  return projector
}

/** What a recording program does, with the settings that are usual for a stream: 60 pictures a second, x264 veryfast. `to`: a file, or an address beside it. */
export const record = (display: string, file: string, kilobits: number, line: string | null): ChildProcess => {
  const video = ['-c:v', 'libx264', '-preset', 'veryfast', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-b:v', `${kilobits}k`, '-maxrate', `${kilobits}k`, '-bufsize', `${2 * kilobits}k`, '-g', '120', '-c:a', 'aac', '-b:a', '160k']
  return spawn('ffmpeg', ['-v', 'error', '-stats', '-y', '-thread_queue_size', '1024', '-f', 'x11grab', '-framerate', '60', '-video_size', `${WIDTH}x${HEIGHT}`, '-i', `${display}+0,0`, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a', ...video, '-fps_mode', 'cfr', '-r', '60',
    ...(line ? ['-flags', '+global_header', '-f', 'tee', `[f=matroska]${file}|[f=flv:onfail=ignore]${line}`] : [file])], { stdio: ['pipe', 'ignore', 'pipe'] })
}

export interface Filmed {
  /** A second of the film, in the middle: so many pictures of the screen, and of the game, that are not the one before. 60 are all that there can be. */
  screen: number
  game: number
  /** The longest time in which the film shows one picture of the screen, in milliseconds */
  longest: number
  unread: number
}
/** What the viewers see of it, from `skip` seconds on. */
export function look(file: string, skip: number): Filmed {
  const row = (at: number, height: number): string => `crop=${WIDTH}:${height}:0:${at},scale=${BARS}:2:flags=area`
  const bytes = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(skip), '-i', file, '-map', '0:v', '-vf', `format=gray,split[a][b];[a]${row(4, 8)}[c];[b]${row(HEIGHT - FREE + 8, 8)}[d];[c][d]vstack`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 30 })
  const size = BARS * 4, count = Math.floor(bytes.length / size), numbers = (row: number): (number | null)[] => Array.from({ length: count }, (_, i) => numberIn(bytes.subarray(i * size + row * BARS, i * size + (row + 1) * BARS)))
  const screen = numbers(0), game = numbers(2), others = (list: (number | null)[]): number => list.filter((number, i) => i > 0 && number !== null && number !== list[i - 1]).length
  let longest = 1
  for (let i = 1, run = 1; i < count; i++) longest = Math.max(longest, run = screen[i] === screen[i - 1] ? run + 1 : 1)
  return { screen: others(screen) / count * 60, game: others(game) / count * 60, longest: longest * 1000 / 60, unread: screen.filter(number => number === null).length + game.filter(number => number === null).length }
}

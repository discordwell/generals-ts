// What tools/macround.ts measures on a Mac, the most important first. What nobody decides by is not here. A new one is an entry in PARTS: the calls of a tool, and how each number is found in what it prints. What a number should be stands beside it, and what the Mac gave the last time: write that
// anew when a round has been run.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readPng } from '../../judge/png.ts'

/** At most or at least so much. Without either the number only stands beside the others. */
export interface Aim { most?: number; least?: number }
export interface Row {
  label: string
  aims: Aim[]
  last: string
  /** From what the calls of its part have printed, one text for each, and the folder of its pictures. One that cannot be found is NaN. */
  read(texts: readonly string[], pictures: string): number[]
}
export interface Call {
  words: string[]
  /** Minutes that it takes on the Mac, and after which it is ended */
  usual: number
  limit: number
}
export interface Part { name: string; calls: Call[]; rows: Row[] }

const DESERT = 'Tournament Desert', LARGE = '2880x1800', HUMAN = 'HPlayer,0,0,TT,-1,-1,-1,-1,1', COMPUTER = ':CM,-1,-1,-1,-1'
/** What stands in the brackets of the pattern, as numbers */
export const found = (text = '', pattern: RegExp): number[] => (pattern.exec(text)?.slice(1) ?? [NaN]).map(Number)
const middle = (list: number[]): number => list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)] ?? NaN
/** The row of a table of tools/draw/light.ts: milliseconds of the card for a picture when one comes right behind the other, the middle of its measures. Its columns may touch, but each number there has one digit behind the point. */
export function lightOf(text = '', name: string): number {
  const line = text.split('\n').find(line => line.startsWith(name.padEnd(20))) ?? '', measures = line.match(/\d\.\d\/\d/g)?.length ?? 0
  return middle(measures === 0 ? [] : line.match(/\d+\.\d/g)!.slice(-measures).map(Number)) // Behind them stand two columns without a point.
}

const loading = (map: string, count: number, last: string, hasOther = false): { calls: Call[]; row: (at: number) => Row } => {
  const call = (...more: string[]): Call => ({ words: ['tools/firstpictures.ts', 'FOLDER', 'CARD', '--shell', '--again', '--seconds', '3', '--least', '9000', '--map', map, '--slots', HUMAN + COMPUTER.repeat(count), ...more], usual: 0.5, limit: 3 })
  const both = (text = ''): number[] => [0, 1].map(time => Number([...text.matchAll(/first picture of the game after ([\d.]+)/g)][time]?.[1] ?? NaN))
  return {
    calls: [call(), ...(hasOther ? [call('--rust', '0')] : [])],
    row: at => ({ label: `${map}, s: first, once more${hasOther ? ' | TypeScript' : ''}`, aims: [{ most: 3 }, { most: 1 }, ...(hasOther ? [{}, {}] : [])], last, read: texts => [...both(texts[at]), ...(hasOther ? both(texts[at + 1]) : [])] }),
  }
}
const MAPS = [
  loading('Meridian', 7, '1.91, 1.52 (TypeScript, 1 Jan)', true), loading('Lantern City', 7, '2.08, 1.94 (TypeScript, 1 Jan)', true), loading(DESERT, 1, '.79, .49 (TypeScript, 1 Jan)'),
  ...['Cinder Lake', 'Reedwater', 'Ring of Rivers', 'The Long Thirst', 'Whitehorn'].map(map => loading(map, 7, 'never')),
]

/** After some 95 seconds one of the two has nothing left, and the match is over. */
const evenly = (scene: string, size: string): Call => ({ words: ['tools/evenly.ts', 'FOLDER', 'CARD', '--screen', '120', '--seconds', '60', '--patience', scene === 'battle' ? '25' : '60', '--threads', '8', '--only', scene, '--size', size], usual: 2.2, limit: 5 })
const evenRow = (at: number, label: string, aims: Aim[], last: string): Row => ({
  label: `${label}: pictures a second, worst second, moves evenly %, speed %, steps, changes`, aims: [...aims, { least: 97 }, { least: 99 }, { least: 60 }, { most: 2 }], last,
  read: texts => {
    const text = texts[at] ?? '', gone = /gave way[^:]*(?:\([^)]*\))?[^:]*: (.*); at the end/.exec(text)?.[1]
    return [...found(text, /([\d.]+) pictures a second, ([\d.]+) in the worst/), ...found(text, /what moves[^\d]*([\d.]+) %/), ...found(text, /the game went at ([\d.]+) % with (\d+) steps/), gone === undefined ? NaN : gone === 'nothing' ? 0 : gone.split('; ').length]
  },
})

const weapons = (count: number, armies: string[], out: string): Call => ({ words: ['tools/hundred.ts', 'FOLDER', 'CARD', '--count', String(count), ...armies, '--threads', '8', '--size', LARGE, '--seconds', '25', '--out', `PICTURES/${out}`], usual: 2, limit: 6 })
const weaponsRow = (at: number, count: number, label: string, last: string): Row => ({
  label: `${count} superweapons${label}: struck, speed % and pictures in the slowest second`, aims: [{ least: count }, { least: 90 }, { least: 30 }], last,
  read: texts => {
    const text = texts[at] ?? '', all = [...text.matchAll(/, (\d+) struck,(?:.*; (\d+) more struck elsewhere)?/g)].map(([, here, elsewhere = 0]) => Number(here) + Number(elsewhere))
    return [all.length === 0 ? NaN : all.reduce((a, b) => a + b), ...found(text, /the slowest second: \d+ \| ([\d.]+)/), ...found(text, /the fewest pictures: \d+ \| [\d.]+ \| ([\d.]+)/)]
  },
})

/** Of the steps pace and times of tools/play.ts, the first or the second time */
const paceRow = (label: string, time: number, last: string): Row => ({
  label: `${label}: speed %, pictures a second, the card ms`, aims: [{ least: 97 }, { least: 55 }, { most: 16 }], last,
  read: ([text = '']) => [/speed of the game (\d+) %/g, /on the screen: ([\d.]+) pictures/g, /the card took middle ([\d.]+|NaN)/g].map(pattern => Number([...text.matchAll(pattern)][time]?.[1] ?? NaN)),
})
const wheel = Array.from({ length: 6 }, () => ['wheel 1440,500,1', 'sleep 1']).flat(), HEIGHT = 'eval `height ${Math.round(G.TheTacticalView.m_heightAboveGround)}`'
const play = (...words: string[]): string[] => ['tools/play.ts', 'FOLDER', 'CARD', '--large', '--settings', 'best', '--pictures', '60', '--size', LARGE, '--out', 'PICTURES', ...words]

const LANDS = [[DESERT, 'sand'], ['Winter Wolf', 'snow'], ['Ring of Rivers', 'green land with water'], ['Silent River', 'a town by night']] as const

export const PARTS: Part[] = [
  {
    name: 'memory',
    calls: ['4', '0'].map(rust => ({ words: ['tools/cardmemory.ts', 'FOLDER', '--map', DESERT, 'CARD', '--inside', '--at', '0,1,2', '--limit', '5', '--rust', rust], usual: 2.6, limit: 5 })),
    rows: [{
      label: 'memory of two players, GB: after 2 minutes, at most | TypeScript', aims: [{ most: 1.5 }, {}, {}, {}], last: '2.40, 3.63 (1 Jan)',
      read: texts => [0, 1].flatMap(at => found(texts[at], /minute 2 of the game.*?browser ([\d.]+) GB \(at most ([\d.]+)\)/)),
    }],
  },
  {
    name: 'ground',
    calls: [{ words: play('--map', 'Whiteout', '--ratio', '2', 'eval G.TheGameClient.adjustLOD(4)', 'wait 300', 'shot early', 'wait 3300', 'shot whiteout'), usual: 2.5, limit: 5 }],
    rows: [{ label: 'ground of Whiteout, textures turned down, after 2 minutes: black, of 100 points', aims: [{ most: 2 }], last: 'never (black was 30 and more)', read: (_, pictures) => [blackOf(join(pictures, 'whiteout.png'))] }],
  },
  { name: 'loading', calls: MAPS.flatMap(({ calls }) => calls), rows: MAPS.map(({ row }, i) => row(MAPS.slice(0, i).reduce((sum, { calls }) => sum + calls.length, 0))) },
  {
    name: 'models',
    calls: [{ words: ['tools/draw/light.ts', 'FOLDER', 'CARD', '--of', 'models', '--after', '600', '--size', '1920x1200', '--ratio', '1', '--out', 'PICTURES/models'], usual: 4, limit: 8 }],
    rows: [{
      label: 'our models, 1,000 a side, the card ms: ours : the game\'s own, ours, own, ours without light', aims: [{ most: 1.25 }, { most: 16 }, {}, {}], last: '1.56, 12.6, 8.1, 8.9 (2 Jan, busy)',
      read: ([text]) => { const [ours, own, unlit] = ['ours', "the game's own", 'no light on ours'].map(name => lightOf(text, name)) as [number, number, number]; return [ours / own, ours, own, unlit] },
    }],
  },
  {
    name: 'even',
    calls: [evenly('march', '1440x900'), evenly('battle', '1440x900'), evenly('battle', '3840x2160'), evenly('flight', '1440x900')],
    rows: [
      evenRow(0, 'units march', [{ least: 115 }, { least: 60 }], '105.8, 52, 98.3, 100, 60 (2 Jan)'), evenRow(1, '1,000 against 1,000', [{ least: 60 }, { least: 50 }], '67.1, 26, 97.4, 100, 60, 5 (2 Jan)'),
      evenRow(2, 'the same in 4K', [{ least: 60 }, { least: 50 }], '70.5, 58, 96.8, 100, 60 (2 Jan)'), evenRow(3, 'a script flies', [{ least: 115 }, { least: 60 }], '119.8, 114, 98.7, 100, 60 (2 Jan)'),
    ],
  },
  {
    name: 'weapons', calls: [weapons(201, [], '201'), weapons(192, ['--armies', '64', '--army', '10'], '64')],
    rows: [weaponsRow(0, 201, '', '201, 93, 49 (1 Jan)'), weaponsRow(1, 192, ' among 64 armies', 'never')],
  },
  {
    name: 'camera',
    calls: [{ words: play('--rust', '8', '--reach', '150', '--map', 'Meridian', 'armies 1000', 'wait 450', HEIGHT, 'pace 20 fight', 'times', 'shot usual', ...wheel, 'sleep 2', HEIGHT, 'pace 20 fight', 'times', 'shot highest'), usual: 2, limit: 6 }],
    rows: [
      paceRow('Meridian, 1,000 a side, usual camera', 0, '96, 60 (1 Jan)'), paceRow('the same from as high as it goes', 1, '96, 60 (1 Jan)'),
      { label: 'the camera went up: height before, behind', aims: [{ most: 400 }, { least: 540 }], last: '372, 558 (here)', read: ([text = '']) => [0, 1].map(time => Number([...text.matchAll(/^height (\d+)/gm)][time]?.[1] ?? NaN)) },
      { label: 'longest round when 2,000 are given their orders, ms', aims: [{ most: 1000 }], last: '10,100 (1 Jan)', read: ([text]) => found(text, /milliseconds of a round: .*?longest ([\d.]+)/) },
    ],
  },
  { name: 'tanks', calls: [{ words: play('--map', DESERT, '--ratio', '2', 'many block 1000', 'wait 30', 'pace 8', 'times', 'shot tanks'), usual: 1, limit: 4 }], rows: [paceRow('1,000 tanks that all drive', 0, 'never')] },
  {
    name: 'lands',
    calls: LANDS.map(([map]) => ({ words: ['tools/draw/light.ts', 'FOLDER', 'CARD', '--map', map, '--base', '324', '--only', '000', '--out', 'PICTURES/lands'], usual: 1.2, limit: 4 })),
    rows: LANDS.map(([, land], at) => ({ label: `300 a side on ${land}, Upscaled, the card ms | Original`, aims: [{ most: 16 }, {}], last: 'never', read: texts => ['324', '000 original'].map(name => lightOf(texts[at], name)) })),
  },
]

/** Of 100 points above the control bar those that are as good as black */
export function blackOf(file: string): number {
  const { width, height, rgb } = readPng(readFileSync(file)), most = Math.floor(height * 0.7) * width
  let black = 0
  for (let at = 0; at < 3 * most; at += 3) if (rgb[at]! + rgb[at + 1]! + rgb[at + 2]! < 24) black++
  return 100 * black / most
}

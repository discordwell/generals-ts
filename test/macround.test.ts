import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arrive, fresh, isOver, type Ten, titleOf, wordsOf } from '../src/browser/page/tencount.ts'
import { familyOf, Others, processesIn } from '../tools/macround/others.ts'
import { blackOf, lightOf, type Part, PARTS, type Row } from '../tools/macround/parts.ts'
import { MOST_LINES, type Result, scrub, textOf, wordFor } from '../tools/macround/text.ts'
import { writePng } from '../judge/png.ts'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const rowsOf = (name: string): Row[] => PARTS.find(part => part.name === name)!.rows
const read = (row: Row, ...texts: string[]): number[] => row.read(texts, '')

test('a page that finds a game still running counts that the browser has ended the one before', () => {
  const playing: Ten = { ...fresh(10), begun: 4, good: 3, running: { since: 1_000_000, alive: 1_015_400 } }
  const after = arrive(playing)
  assert.deepEqual(after.fell, [{ game: 4, second: 15 }])
  assert.equal(after.running, null)
  assert.deepEqual(arrive(after), after)
  assert.deepEqual(wordsOf(after).slice(0, 2), ['1 of 4', 'So many games have ended the page.'])
  assert.equal(titleOf(after, 'loading'), 'begun 4 of 10, ended by itself 1, good 3, stopped 0, now: loading')
})

test('ten games are over when the last one has ended, in whatever way', () => {
  assert.equal(isOver({ ...fresh(10), begun: 10, running: { since: 0, alive: 0 } }), false)
  assert.equal(isOver(arrive({ ...fresh(10), begun: 10, running: { since: 0, alive: 0 } })), true)
})

test('the numbers are found in what the tools print', () => {
  assert.deepEqual(read(rowsOf('memory')[0]!,
    'minute 1 of the game, 64 s here, all processes of the browser 2.63 GB (at most 3.63), the one that draws 1.28 (1.37)\nminute 2 of the game, 124 s here, all processes of the browser 2.40 GB (at most 3.63), the one that draws 1.18',
    'minute 2 of the game, 124 s here, all processes of the browser 1.10 GB (at most 1.20), the one'), [2.4, 3.63, 1.1, 1.2])
  const loads = 'Meridian, Rust, load 1.7:\n  map loaded after 6.96 s, first picture of the game after 8.01, the tenth after 8.24\n\nMeridian, once more, Rust, load 2.3:\n  map loaded after 7.88 s, first picture of the game after 8.96, the tenth'
  assert.deepEqual(read(rowsOf('loading')[0]!, loads, loads.replace('8.01', '4.5')), [8.01, 8.96, 4.5, 8.96])
  assert.deepEqual(read(rowsOf('even')[0]!, `march, a screen with 120, 4 threads, 1440x900:
  117.2 pictures a second, 105 in the worst one; 97.9 % came after as many turns as those around them
  the moment that a picture shows goes evenly in 99.1 %, stood 7 times and went back 0 times
  of 50848 steps of what moves 98.27 % were as long as they should be, 1.12 % too short, 0.40 % too long
  the game went at 100.3 % with 30 steps a second; a picture took the worker that draws 0.8 ms (95 of 100: 1.6), the card 4.1 (5.5)
  gave way (larger pictures were being made in 12.0 % of them): 5.5 s: graphics 320 > 321; 7.0 s: 120 > 60 pictures, for the card 7.1 ms; at the end 120 pictures, graphics 321`), [117.2, 105, 98.27, 100.3, 30, 2])
  assert.equal(read(rowsOf('even')[0]!, '  gave way: nothing; at the end 120 pictures, graphics 324').at(-1), 0)
  const fired = 'particle cannon: 67 fired, 67 of them were ready, 67 struck, the first after 2.5 s\nnuclear missile: 67 fired, 67 of them were ready, 60 struck, the first after 5.4 s, the last after 7.1 s, missiles that came down 57; 7 more struck elsewhere: the scripts of a computer come before all orders\nSCUD storm: 67 fired, 67 of them were ready, 67 struck, the first'
  assert.deepEqual(read(rowsOf('weapons')[0]!, `${fired}\nthe slowest second: 4 | 93 | 49 | 457.4\nthe fewest pictures: 2 | 103 | 26 | 446.1`), [201, 93, 26])
  const paced = (speed: number): string => `height ${speed}\nspeed of the game ${speed} %, 16.0 tapes a second, 55 ms from one to the next\non the screen: 59.5 pictures a second, 17 ms\nmilliseconds of a round: middle 35.6, 95 of 100 below 160.1, longest 12343.4 (600)\n; the card took middle 9.5, 95 of 100 below 14.1 for\n`
  assert.deepEqual(rowsOf('camera').map(row => read(row, paced(99) + paced(97))), [[99, 59.5, 9.5], [97, 59.5, 9.5], [99, 97], [12343.4]])
  assert.ok(read(rowsOf('camera')[0]!, 'the engine has stopped').every(Number.isNaN))
})

test('a row of the table of tools/draw/light.ts gives what a picture really costs, also where its columns touch', () => {
  const table = `ours                       1.7 1.4 1.4   NaN NaN NaN566.5 691.1 727.6 4.4/4.4 2.0/2.0 4.1/4.1621.6 1417.6 707.34252.0 5049.0 4843.312.8 12.0 12.6         0     3907/60
the game's own                 60.0 60.0       18 19     1.9 2.4         2.0/2.0 4.1/4.1 3.8 3.2   3.9 4.4         8.1 8.1         0     1035/10`
  assert.deepEqual([lightOf(table, 'ours'), lightOf(table, "the game's own"), lightOf(table, 'no light on ours')], [12.6, 8.1, NaN])
})

test('black ground is found, and the control bar is not looked at', () => {
  const folder = mkdtempSync(join(tmpdir(), 'macround-test-')), width = 20, height = 10, rgb = new Uint8Array(3 * width * height).fill(90)
  try {
    rgb.fill(0, 3 * width * 7) // The bar
    writeFileSync(join(folder, 'a.png'), writePng({ width, height, rgb }))
    assert.equal(blackOf(join(folder, 'a.png')), 0)
    rgb.fill(0, 0, 3 * 70)
    writeFileSync(join(folder, 'a.png'), writePng({ width, height, rgb }))
    assert.equal(blackOf(join(folder, 'a.png')), 50)
  } finally {
    rmSync(folder, { recursive: true })
  }
})

test('what others take is counted without our own, also of a browser whose parent has ended', () => {
  assert.deepEqual([...processesIn('    1     0 1-02:00:01\n  523   1   12:34.56\n').values()], [{ parent: 0, seconds: 93601 }, { parent: 1, seconds: 754.56 }])
  const all = (parent: number, mine: number, theirs: number): ReturnType<typeof processesIn> => processesIn(`${process.pid} 1 00:00:01\n70 ${parent} 00:00:${mine}\n80 1 00:00:${theirs}`), others = new Others()
  assert.deepEqual([...familyOf(process.pid, all(process.pid, 1, 1))], [process.pid, 70])
  others.hear(all(process.pid, 10, 10), 0)
  others.hear(all(1, 40, 16), 4000)
  assert.equal(others.processors, 1.5)
})

const part: Part = { name: 'weapons', calls: [], rows: [{ label: 'speed, pictures, beside it', aims: [{ least: 90 }, { least: 30 }, {}], last: '93, 49', read: () => [] }] }
const came = (numbers: (number | null)[], others = 0, why = ''): Record<string, Result> => ({ weapons: { numbers: [numbers], others, why } })
test('each number has one word', () => {
  const [row] = part.rows as [Row]
  assert.deepEqual([[93, 49, null], [93, 29, 1], [null, 29, 1], [93, null, 1], undefined].map(numbers => wordFor(row, numbers)), ['good', 'not good', 'not good', 'not tried', 'not tried'])
  assert.match(textOf([], [part], came([93, 49, 1])), /^good +\| weapons: .* \| 93, 49, 1 \| aim >= 90, >= 30, - \| last 93, 49 \| others 0\.0$/m)
  assert.match(textOf([], [part], came([93, 49, 1], 6)), /others 6\.0, NOT QUIET$/m)
  assert.match(textOf([], [part], came([null, null, null], 0, 'ended by its limit of 6 minutes')), /^not tried \| .* \| ended by its limit of 6 minutes \|/m)
})

test('the text has at most sixty lines, and no place or address in it', () => {
  const all = textOf(Array(20).fill('head') as string[], [...PARTS, ...PARTS], {}, ['foot'])
  assert.equal(all.split('\n').length, MOST_LINES)
  assert.ok(textOf(['a', 'b'], PARTS, {}, ['c']).split('\n').length <= MOST_LINES)
  assert.equal(scrub('no /somewhere/someone/games/x.big at http://127.0.0.1:8010/?ten#~1.ab, (/var/tmp/a/b) 192.0.2.7 said someone', ['someone']), 'no ... at ... (...) ... said ...')
})

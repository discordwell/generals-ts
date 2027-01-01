// The window of a stream at the relay (src/net/streaming.ts): who gets it, how late, and what of it the two sides mean.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readForWindow, Streaming, type Streamed, type Window } from '../src/net/streaming.ts'

const KEY = '0123456789abcdef0123456789abcdef', word = (text: string): Uint8Array => new TextEncoder().encode(text)
class Trial implements Window {
  readonly heard: string[] = []
  isOpen = true
  send(bytes: Uint8Array): void {
    const said = readForWindow(bytes)!
    this.heard.push(said.kind === 'room' ? `room ${said.isPlaying ? 'plays' : 'waits'}, ${said.late} s` : `${said.kind} ${said.bytes[0]}${said.kind === 'second' && said.names.length > 0 ? ` ${said.names.map(it => it.name).join()}` : ''}`)
  }
  close(): void { this.isOpen = false }
}
function trial(now: Streamed): { streaming: Streaming; asked: [string, boolean][]; open: (word?: string) => Trial; room: Streamed } {
  const asked: [string, boolean][] = [], room = { ...now }
  const streaming = new Streaming({ stream: (match, wantsGround) => void asked.push([match, wantsGround]) }, () => new Map([[KEY, room]]), (code, key) => code === 'abroom' && key === KEY)
  return {
    streaming, asked, room, open(say = `abroom.${KEY}`) {
      const window = new Trial()
      streaming.open(window, 0)
      streaming.receive(window, word(say))
      return window
    },
  }
}
const ground = (number: number): { ground: Uint8Array } => ({ ground: Uint8Array.of(number) })
const second = (number: number, ...people: string[]): { names: { slot: number; name: string }[]; second: Uint8Array } => ({ names: people.map((name, slot) => ({ slot, name })), second: Uint8Array.of(number) })

test('nobody gets anything who does not know the word of the room', () => {
  const { streaming, open } = trial({ match: 'm-1', late: 0 })
  streaming.hear('m-1', ground(1))
  streaming.step(0)
  const wrong = [`abroom.${'0'.repeat(32)}`, `other.${KEY}`, KEY, '', `abroom.${KEY}${'x'.repeat(200)}`].map(open)
  const silent = new Trial()
  streaming.open(silent, 0)
  streaming.hear('m-1', second(2))
  streaming.step(6000)
  for (const window of [...wrong, silent]) assert.deepEqual([window.isOpen, window.heard], [false, []])
  assert.deepEqual(open().heard, ['room plays, 0 s', 'ground 1', 'second 2'])
})

test('each second of the match comes as late as the host has said, and not a moment earlier', () => {
  const { streaming, open, room } = trial({ match: 'm-1', late: 180 }), window = open()
  streaming.hear('m-1', ground(1))
  for (let at = 0; at < 400; at++) {
    streaming.hear('m-1', second(at % 200))
    streaming.step(at * 1000)
    const last = window.heard.at(-1)
    assert.equal(last, at < 179 ? 'room plays, 180 s' : at === 179 ? 'ground 1' : `second ${(at - 180) % 200}`, `second ${at}`)
  }
  room.late = 300
  streaming.hear('m-1', second(7))
  streaming.step(400_000)
  assert.equal(window.heard.at(-1), 'room plays, 300 s', 'later than before: it stands until the time is there')
})

test('while the match stands in a pause the window stands too, and does not catch up with it', () => {
  const { streaming, open } = trial({ match: 'm-1', late: 60 }), window = open()
  streaming.hear('m-1', ground(1))
  for (let at = 0; at < 100; at++) {
    streaming.hear('m-1', second(at))
    streaming.step(at * 1000)
  }
  assert.equal(window.heard.at(-1), 'second 39')
  for (let at = 100; at < 1000; at++) streaming.step(at * 1000)
  assert.equal(window.heard.at(-1), 'second 39')
  streaming.hear('m-1', second(100))
  streaming.step(1_000_000)
  assert.equal(window.heard.at(-1), 'second 40')
})

test('of a match that is slow the window is as many seconds of the match behind', () => {
  const { streaming, open } = trial({ match: 'm-1', late: 60 }), window = open()
  streaming.hear('m-1', ground(1))
  for (let at = 0; at < 400; at++) {
    if (at % 2 === 0) streaming.hear('m-1', second(at / 2))
    streaming.step(at * 1000)
  }
  assert.equal(window.heard.at(-1), 'second 139', 'the match is at 199')
})

test('the end of a match comes as late as the rest, also when the next one has begun', () => {
  const { streaming, open, room, asked } = trial({ match: 'm-1', late: 10 }), window = open()
  streaming.step(0)
  streaming.hear('m-1', ground(1))
  for (const at of [1, 2, 3]) streaming.hear('m-1', second(at))
  room.match = 'm-2'
  streaming.step(4000)
  streaming.hear('m-1', second(9))
  streaming.hear('m-2', second(8)) // It has no ground yet.
  streaming.hear('m-2', ground(2))
  streaming.step(11_900)
  assert.deepEqual(window.heard, ['room plays, 10 s', 'ground 1'])
  streaming.step(13_000)
  assert.deepEqual(window.heard.slice(2), ['second 1', 'second 2'])
  for (let at = 20; at < 31; at++) streaming.hear('m-2', second(at))
  streaming.step(20_000)
  assert.deepEqual(window.heard.slice(4), ['second 3', 'ground 2', 'second 20'])
  assert.deepEqual(asked, [['m-1', true], ['m-2', true], ['m-2', false], ['m-2', false]])
})

test('a window that comes in the middle has the map at once, and people by their names', () => {
  const { streaming, open } = trial({ match: 'm-1', late: 5 })
  streaming.hear('m-1', ground(1))
  streaming.hear('m-1', second(3, 'Finn', 'Hanna'))
  for (let at = 0; at < 5; at++) streaming.hear('m-1', second(4))
  streaming.step(6500)
  assert.deepEqual(open().heard, ['room plays, 5 s', 'ground 1', 'second 3 Finn,Hanna'])
})

test('whoever opens it again and again has the last ones, and those before are closed', () => {
  const { streaming, open } = trial({ match: null, late: 0 })
  const all = Array.from({ length: 6 }, () => open())
  assert.deepEqual(all.map(({ isOpen }) => isOpen), [false, false, true, true, true, true])
  streaming.closed(all[5]!)
  streaming.step(0)
  assert.deepEqual(all.map(({ heard }) => heard.length), [0, 0, 1, 1, 1, 0])
})

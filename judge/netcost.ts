/**
 * What a game costs the lines of its players and of the relay, by the number of players. The real relay and the real clients play over invented lines in invented time and give the orders that people have given in recorded games.
 *
 *   node judge/netcost.ts FOLDER [--players 2,8,16,32,64] [--orders 200] [--minutes 5] [--lost 0] [--write]
 *
 * FOLDER has recordings (.rep). --orders: so many a minute for each player, the recorded ones being given faster or slower. 0: as fast as they were. --write puts the table into docs/multiplayer.md.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { Client } from '../src/net/client.ts'
import { SLOTS, USUAL_SLOTS } from '../src/net/protocol.ts'
import { Relay } from '../src/net/relay.ts'
import { dice, line, Robot, runRelay, World } from './lines.ts'
import { type Given, peopleOf } from './recordings.ts'

const SECOND = 1000
const FRAME = SECOND / 30

const { positionals: [folder], values } = parseArgs({
  allowPositionals: true,
  options: { players: { type: 'string', default: '2,8,16,32,64' }, orders: { type: 'string', default: '200' }, minutes: { type: 'string', default: '5' }, lost: { type: 'string', default: '0' }, write: { type: 'boolean', default: false } },
})
if (!folder) throw new Error('usage: node judge/netcost.ts FOLDER [--players 2,8] [--orders 200] [--minutes 5] [--lost 0] [--write]')

/** Pieces of what people have done. Each is given out once, as long as there are enough. */
class Hands {
  private readonly people: Given[][]
  private readonly random: () => number
  private pieces: Given[][] = []

  constructor(people: Given[][], random: () => number) {
    this.people = people
    this.random = random
  }
  take(): Given[] {
    const PIECE = 400
    if (this.pieces.length === 0) this.pieces = this.people.flatMap(orders => Array.from({ length: Math.floor(orders.length / PIECE) }, (_, i) => orders.slice(i * PIECE, (i + 1) * PIECE)))
    return this.pieces.splice(Math.floor(this.random() * this.pieces.length), 1)[0]!
  }
}

interface Cost {
  /** Bytes a second: of a player in the middle, and of the relay. */
  up: number
  down: number
  relayUp: number
  relayDown: number
  orders: number
  delay: number
}

function costOf(players: number, people: Given[][], aMinute: number, minutes: number, loss: number): Cost {
  const world = new World(players)
  const relay = new Relay(world.bytes, { connectionsOfAddress: SLOTS })
  runRelay(world, relay)
  const traffic = Array.from({ length: players }, () => ({ up: 0, down: 0 }))
  const robots: Robot[] = []
  for (let i = 0; i < players; ++i) {
    const code = robots[0]?.client.room?.code ?? ''
    const kind = { roundTrip: 30 + world.random() * 100, loss, jitter: 10, sockets: 3, traffic: traffic[i]! }
    robots.push(new Robot(world, new Client({ connect: line(world, relay, kind), code, token: world.bytes(16), name: `P${i}`, now: () => world.now, life: i }), {}, 0))
    world.runTo(world.now + SECOND)
    if (i === 0 && players > USUAL_SLOTS) robots[0]!.client.tell({ kind: 'slots', count: players })
  }
  for (const { client } of robots) client.ready()
  world.runTo(world.now + SECOND)
  robots[0]!.client.tell({ kind: 'start', isWithout: false })
  world.runTo(world.now + 10 * SECOND)

  const begin = world.now, end = begin + minutes * 60 * SECOND
  const hands = new Hands(people, dice(1))
  let orders = 0
  const play = (robot: Robot): void => {
    const piece = hands.take()
    const [first] = piece as [Given], length = (piece.at(-1)!.frame - first.frame + 1) * FRAME
    const pace = aMinute > 0 ? piece.length * 60 * SECOND / aMinute / length : 1
    for (const { frame, bytes } of piece) world.at(world.now + (frame - first.frame) * FRAME * pace, () => {
      if (world.now < begin || world.now >= end) return
      ++orders
      robot.give(bytes)
    })
    world.at(world.now + length * pace + 100, () => play(robot))
  }
  robots.forEach(play)
  world.runTo(begin + 20 * SECOND)
  const before = traffic.map(one => ({ ...one }))
  orders = 0
  world.runTo(end)
  const seconds = (end - begin) / SECOND - 20
  const costs = traffic.map(({ up, down }, i) => ({ up: (up - before[i]!.up) / seconds, down: (down - before[i]!.down) / seconds }))
  const middle = (values: number[]): number => values.toSorted((a, b) => a - b)[values.length >> 1]!
  const states = new Set(robots.map(({ states }) => states[Math.min(...robots.map(({ states }) => states.length)) - 1]))
  if (states.size !== 1) throw new Error('the players have not the same frames')
  return {
    up: middle(costs.map(({ up }) => up)), down: middle(costs.map(({ down }) => down)), relayUp: costs.reduce((sum, { down }) => sum + down, 0), relayDown: costs.reduce((sum, { up }) => sum + up, 0),
    orders: orders / seconds / players * 60, delay: middle(robots.flatMap(({ delays }) => delays)),
  }
}

const people = peopleOf(folder, 8)
const megabits = (bytes: number): string => (bytes * 8 / 1e6).toFixed(2)
const rows = ['| Players | Orders a minute, each | Up and down for a player, KB a second | The relay up, Mbit a second | and without the player who has it at home | The relay down | From an order to its frame, ms |', '|---|---|---|---|---|---|---|']
console.log(rows.join('\n'))
for (const players of values.players.split(',').map(Number)) {
  const { up, down, relayUp, relayDown, orders, delay } = costOf(players, people, Number(values.orders), Number(values.minutes), Number(values.lost) / 100)
  rows.push(`| ${players} | ${orders.toFixed(0)} | ${(up / 1000).toFixed(1)}, ${(down / 1000).toFixed(1)} | ${megabits(relayUp)} | ${megabits(relayUp * (players - 1) / players)} | ${megabits(relayDown)} | ${delay.toFixed(0)} |`)
  console.log(rows.at(-1))
}
if (values.write) {
  const file = fileURLToPath(new URL('../docs/multiplayer.md', import.meta.url))
  writeFileSync(file, readFileSync(file, 'utf8').replace(/(<!-- judge\/netcost.ts writes from here -->\n)[^]*(\n<!-- judge\/netcost.ts to here -->)/, (_, begin: string, end: string) => `${begin}\n${rows.join('\n')}\n${end}`))
}

// The host of a room for more than eight, without a page: for rehearsals over a relay whose page lets no tool look into it, such as one that stands for everybody. He makes the room, says its link, waits until all are there and ready, starts, and
// watches. He needs no files of the game: the maps are those of this repository.
//
//   node tools/roomhost.ts ADDRESS [--map Meridian] [--people 64] [--patience 300] [--hosted] [--matches 1]
//
//   --people N          he starts as soon as so many sit there and are ready
//   --patience SECONDS  or after so many without those who are not
//   --hosted            a machine plays for all (docs/hosted.md), if the relay has one
//   --pass WORD         with which the host gets it, where not everybody does (--pass in tools/relay.ts)
// tools/crowd.ts brings the people.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { abreast } from '../src/net/abreast.ts'
import { Client } from '../src/net/client.ts'
import { addressesIn, Ways } from '../src/net/either.ts'
import { ANTI_MAPHACK, COLORS, GAME, SLOTS } from '../src/net/protocol.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  map: { type: 'string', default: 'Meridian' }, people: { type: 'string', default: '64' }, patience: { type: 'string', default: '300' }, hosted: { type: 'boolean', default: false }, pass: { type: 'string', default: '' }, matches: { type: 'string', default: '1' },
} })
if (!given) throw new Error('usage: node tools/roomhost.ts ADDRESS [--map Meridian] [--people 64], see the head of this file')
const address = new URL(given), began = performance.now(), say = (text: string): void => console.log(`${((performance.now() - began) / 1000).toFixed(1).padStart(6)}  ${text}`)
/** As a page finds them: at the relay, and at the second one when there are two. */
const lines = addressesIn(await fetch(address).then(answer => answer.text()), address.href)

/** As the page reads it: beside the map lies what the game knows of it. */
const facts = readFileSync(join(import.meta.dirname, '../maps', values.map, 'MapCache.ini'), 'utf8')
const fact = (name: string): string => new RegExp(`^ *${name} = (\\d+)`, 'm').exec(facts)![1]!
const starts = Number(fact('numPlayers')), name = values.map.toLowerCase()

const token = crypto.getRandomValues(new Uint8Array(16))
const come = (): Client => new Client({ connect: new Ways(lines.map(line => abreast(line))).connect, code: '', token, name: 'Host' })
let client = come()
let hasRoom = false, game = 0, askedAt = -Infinity, isOn = false, over = 0, openedAt = 0, toldAt = 0, tries = 0, waitsUntil = 0
const clock = setInterval(() => {
  const now = performance.now()
  if (now < waitsUntil) return
  if (waitsUntil > 0) client = come()
  waitsUntil = 0
  client.step()
  for (const _ of client.events());
  const { room } = client
  if (client.closed) {
    say(`the room is closed: ${client.closed}`)
    // A relay that is short of time or memory makes no new rooms for a while.
    if (client.closed !== 'busy' || hasRoom || ++tries > 20) process.exit(1)
    waitsUntil = now + 3000
    return
  }
  if (!room) return
  if (!hasRoom) {
    hasRoom = true
    openedAt = now
    client.tell({ kind: 'slots', count: starts })
    for (const [name_, value] of Object.entries({
      cash: '10000', limit: '0', rules: '1', reach: '100', mapCRC: `${fact('fileCRC')} 0 0`, mapSize: fact('fileSize'), map: `maps\\${name}\\${name}.map`, [COLORS]: Array.from({ length: starts }, (_, i) => i).join(), ...(values.hosted && { [ANTI_MAPHACK]: '1' }),
    })) client.tell({ kind: 'set', place: GAME, name: name_, value })
    client.tell({ kind: 'move', from: room.me, to: SLOTS })
    // As his page does it: src/browser/page/pass.ts
    if (values.pass) void fetch(new URL(`/${room.code.slice(0, 2)}/room/${room.code}`, address), { headers: { seat: Buffer.from(token).toString('hex'), pass: values.pass } }).then(answer => answer.text(), String).then(said => say(`a machine for the word: ${said}`))
    say(`LINK ${new URL(`/${room.code}`, address).href}`)
  }
  const sitting = room.seats.filter(({ place, kind }) => place < SLOTS && kind === 'player'), ready = sitting.filter(({ isReady, isHere }) => isReady && isHere)
  if (now - toldAt > 15_000) {
    toldAt = now
    say(`${sitting.length} sit there, ${ready.length} are ready, ${room.seats.filter(({ place, isHere }) => place > SLOTS && isHere).length} watch; ${Math.round(client.roundTrip)} ms there and back${isOn ? `; game ${room.game}, for whom it waits: ${room.held?.slots.join(', ') || 'nobody'}, too slow: ${room.slow.join(', ') || 'nobody'}, ${Math.round(client.speed * 100)} % of full speed` : ''}`)
  }
  if (room.phase !== 'room') {
    if (!isOn) say(`match ${room.game} begins with ${sitting.length}`)
    isOn = true
    game = room.game
    return
  }
  if (isOn) {
    isOn = false
    openedAt = now
    say(`match ${game} is over`)
    client.leave()
    if (++over >= Number(values.matches)) {
      clearInterval(clock)
      client.quit()
      setTimeout(() => process.exit(), 500)
      return
    }
  }
  const isLate = now - openedAt > Number(values.patience) * 1000
  if (now - askedAt > 5000 && sitting.length > 0 && (ready.length >= Number(values.people) || (isLate && ready.length > 1))) {
    askedAt = now
    client.tell({ kind: 'start', isWithout: isLate })
  }
}, 15)

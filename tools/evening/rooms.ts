// The rooms of an evening for many, as on a rented machine (tools/evening.ts --rooms server): the relay with the page, and beside it the program that plays the match for all (docs/hosted.md). One version of it, without the door of tools/relay.ts before it.
//
//   node tools/evening/rooms.ts PAGE PORT FOLDER MACHINES KEY

import { readFileSync } from 'node:fs'
import { PlayingMachines } from '../relay/machines.ts'
import { HAS_MACHINES, Page, relayServer } from '../relay/server.ts'
import { Disk } from '../relay/shelf.ts'

const [dist, port, folder, machines, key] = process.argv.slice(2) as [string, string, string, string, string], SIGN = 'go'
const { server, rooms } = relayServer(new Page(dist, SIGN, HAS_MACHINES), { sign: SIGN, isProxied: true, hasList: true })
rooms.letPlay(new PlayingMachines(machines, readFileSync(key, 'utf8').trim()))
rooms.keepIn(new Disk(folder))
// A fault with one player must not end the games of all others.
process.on('uncaughtException', console.error)
server.listen(Number(port), '0.0.0.0', () => console.log(rooms.relay.stand()))

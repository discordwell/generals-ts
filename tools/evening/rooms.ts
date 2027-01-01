// The rooms of an evening for many, as on a rented machine (tools/evening.ts --rooms server): the relay with the page, and beside it the program that plays the match for all (docs/hosted.md). One version of it, without the door of tools/relay.ts before it.
//
//   node tools/evening/rooms.ts PAGE PORT FOLDER MACHINES KEY [second=https://B] [first=https://A] [own=https://A] [name=https://NAME] [files=ADDRESS] [pages=play]
//
// Without a machine ('') `pages=play` lets the page of a player play the match of his room. `second`, `first`, `own` and `name` are those of tools/relay.ts. `files`: where a page on this very machine gets the game.

import { readFileSync } from 'node:fs'
import { PlayingMachines } from '../relay/machines.ts'
import { HAS_MACHINES, Page, PAGES_PLAY, relayServer } from '../relay/server.ts'
import { Disk } from '../relay/shelf.ts'

const [dist, port, folder, machines, keyFile, ...words] = process.argv.slice(2) as [string, string, string, string, string, ...string[]], SIGN = 'go', key = readFileSync(keyFile, 'utf8').trim()
const { first, second, own, name, files, pages } = Object.fromEntries(words.map(word => [word.split('=')[0], word.slice(word.indexOf('=') + 1)])) as { [word: string]: string | undefined }
const other = first ?? second, page = new Page(dist, SIGN, machines ? HAS_MACHINES : pages ? PAGES_PLAY : '', '', { second: other, own, name }), { server, rooms } = relayServer(page, { sign: SIGN, isProxied: true, hasList: true, pages: [other, name].filter(page => page !== undefined) })
if (files) page.beside = files
if (machines) rooms.letPlay(new PlayingMachines(machines, key))
if (pages) rooms.letPagesPlay()
if (other) void rooms.keepBoth(new Disk(folder), other, key)
else rooms.keepIn(new Disk(folder))
// A fault with one player must not end the games of all others.
process.on('uncaughtException', console.error)
server.listen(Number(port), '0.0.0.0', () => console.log(rooms.relay.stand()))

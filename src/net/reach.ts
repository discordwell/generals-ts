// Before one of two relays (tools/relay/twin.ts) there may be a proxy that holds a WebSocket for as long as the relay behind it is dead, and says neither yes nor no. Meanwhile browsers open no other one to the same address of the network, and
// with whoever rents out machines both relays may stand behind one. So a dead first relay would keep its people from the second one. A plain question gets its no at once: it is asked before a line is opened.

import { LINES } from './abreast.ts'
import type { Connect, Transport } from './client.ts'
import { LARGEST_MESSAGE } from './websocket.ts'

/** Milliseconds: some times there and back to the other side of the world. */
const PATIENCE = 2500
/** What the start page asks for a room (ENTRY in tools/relay/server.ts), of a room that there is not: any answer will do. tools/relay/keeper.js knows this path too, since nobody else may answer in the place of a dead relay. */
const THERE = '/room/there'

async function answers(address: string, signal: AbortSignal): Promise<boolean> {
  const question = address.replace(/^ws/, 'http').replace(/\/(line|play\/[^/]*)$/, THERE)
  return fetch(question, { signal, cache: 'no-store', credentials: 'omit' }).then(answer => answer.ok, () => false)
}

/** For `addresses.map(...)`: where there are several each is asked before `connect` opens a line to it. Not the first one at the very beginning: from there the page has just come. */
export const reached = (connect: (address: string) => Connect) => (address: string, at: number, all: readonly string[]): Connect => {
  const opens = connect(address)
  if (all.length < 2) return opens
  let isNew = at === 0
  return events => {
    if (isNew) {
      isNew = false
      return opens(events)
    }
    let line: Transport | null = null, isOver = false
    const over = new AbortController(), timer = setTimeout(() => over.abort(), PATIENCE)
    void answers(address, over.signal).then(isThere => {
      clearTimeout(timer)
      if (isOver) return
      if (isThere) line = opens(events)
      else events.closed()
    })
    return {
      most: LARGEST_MESSAGE, repeats: LINES - 1,
      send(bytes) { line?.send(bytes) },
      close() {
        isOver = true
        over.abort()
        line?.close()
      },
    }
  }
}

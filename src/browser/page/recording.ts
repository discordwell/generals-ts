// The recordings of games against others also go to whoever hosts them, if he keeps them (tools/host/recordings.ts).

import { through } from '../../formats/zip.ts'
import type { Rooms } from './room.ts'

const placeOf = (address: string, game: string): URL => new URL(`recording/${game}`, address.replace(/^ws/, 'http'))
const seatOf = (token: readonly number[] | Uint8Array): string => Array.from(token, byte => byte.toString(16).padStart(2, '0')).join('')

/** `game`: the code of the room and the number of the game in it. It goes only when none is there that is as long. */
export async function sendRecording({ address, token }: Rooms, game: string, recording: Uint8Array, winners: readonly string[]): Promise<void> {
  // How many frames it has stands behind its first letters and two moments (startRecording in recorder.ts).
  const frames = new DataView(recording.buffer, recording.byteOffset).getUint32(14, true)
  const place = placeOf(address, game)
  const headers = { seat: seatOf(token), winners: encodeURIComponent(winners.join('\n')) }
  const packed = await new Response(new Blob([recording as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('gzip'))).blob()
  const isWanted = await fetch(`${place}?frames=${frames}`, { headers })
  if (isWanted.status === 200) await fetch(place, { method: 'POST', headers, body: packed })
}

/** It was sent by another player, and a few bytes can become gigabytes. An evening of sixty-four has some tens of megabytes. */
const LARGEST = 256 << 20

/** So often it is asked for, and so many seconds lie between: the others send theirs when their game is over too. */
const TIMES = 12
const PAUSE = 5

/** The whole recording of a game of which this page has not seen all: it came in the middle, and began with the state of another machine. Null when nobody has one. */
export async function fetchRecording({ address, token }: Rooms, game: string): Promise<Uint8Array | null> {
  for (let time = 0; time < TIMES; time++) {
    const answer = await fetch(placeOf(address, game), { headers: { seat: seatOf(token) } })
    if (answer.status === 200) return await through(new Uint8Array(await answer.arrayBuffer()), new DecompressionStream('gzip'), LARGEST).catch(error => (console.warn(error), null))
    if (answer.status !== 204) return null
    await new Promise(done => setTimeout(done, PAUSE * 1000))
  }
  return null
}

// The recordings of games against others also go to whoever hosts them, if he keeps them (tools/host/recordings.ts).

import type { Rooms } from './room.ts'

/** `game`: the code of the room and the number of the game in it. It goes only when none is there that is as long. */
export async function sendRecording({ address, token }: Rooms, game: string, recording: Uint8Array, winners: readonly string[]): Promise<void> {
  // How many frames it has stands behind its first letters and two moments (startRecording in recorder.ts).
  const frames = new DataView(recording.buffer, recording.byteOffset).getUint32(14, true)
  const place = new URL(`recording/${game}`, address.replace(/^ws/, 'http'))
  const headers = { seat: Array.from(token, byte => byte.toString(16).padStart(2, '0')).join(''), winners: encodeURIComponent(winners.join('\n')) }
  const packed = await new Response(new Blob([recording as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('gzip'))).blob()
  const isWanted = await fetch(`${place}?frames=${frames}`, { headers })
  if (isWanted.status === 200) await fetch(place, { method: 'POST', headers, body: packed })
}

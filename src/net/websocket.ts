// The line to the relay over a WebSocket: from a page, a worker or Node. Nothing is lost on it, but one lost packet of the network holds up all that come behind it.

import type { Connect } from './client.ts'

/** The largest packet, so that a long one does not hold up the others. */
export const LARGEST_MESSAGE = 0x4000

/** `address` begins with ws: or wss:. */
export const webSocket = (address: string): Connect => ({ opened, packet, closed }) => {
  const socket = new WebSocket(address)
  socket.binaryType = 'arraybuffer'
  socket.onopen = opened
  socket.onmessage = ({ data }) => {
    if (data instanceof ArrayBuffer) packet(new Uint8Array(data))
  }
  socket.onclose = closed
  return {
    most: LARGEST_MESSAGE,
    isReliable: true,
    send(bytes) {
      if (socket.readyState === WebSocket.OPEN) socket.send(bytes as Uint8Array<ArrayBuffer>)
    },
    close: () => socket.close(),
  }
}

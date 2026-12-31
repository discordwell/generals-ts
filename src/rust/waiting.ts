// Where helpers wait for a thread. It is memory that all share, and not a message, so every thread can start another one at once, also while the worker that began the program does not listen.

/** The number of the next thread. Behind it are three for each helper: how it stands, and the thread and its start that it shall take. */
const NEXT = 0
const FIRST = 1
const SIZE = 3
const BUSY = 0
const WAITS = 1
const CALLED = 2

export function waitingRoom(helpers: number): Int32Array {
  const size = (FIRST + helpers * SIZE) * 4
  const room = new Int32Array(helpers === 0 ? new ArrayBuffer(size) : new SharedArrayBuffer(size)) // A page that may not share has neither the one nor the other.
  room[NEXT] = 1
  return room
}

/** Starts a thread in a helper that waits, and gives its number. Null: all are busy. */
export function startIn(room: Int32Array, start: number): number | null {
  for (let at = FIRST; at < room.length; at += SIZE) {
    if (Atomics.compareExchange(room, at, WAITS, BUSY) !== WAITS) continue
    const thread = Atomics.add(room, NEXT, 1)
    room[at + 1] = thread
    room[at + 2] = start
    Atomics.store(room, at, CALLED)
    Atomics.notify(room, at)
    return thread
  }
  return null
}

/** Of a helper, from the moment on that it can take a thread. `isReady` is called when others see it wait. */
export function waitFor(room: Int32Array, place: number, isReady: () => void): { thread: number; start: number } {
  const at = FIRST + place * SIZE
  Atomics.store(room, at, WAITS)
  isReady()
  while (Atomics.load(room, at) !== CALLED) Atomics.wait(room, at, Atomics.load(room, at) === BUSY ? BUSY : WAITS)
  const [thread, start] = [room[at + 1]!, room[at + 2]!]
  Atomics.store(room, at, BUSY)
  return { thread, start }
}

/** Nothing holds up the program for so long while its machine is awake, in milliseconds. */
const ASLEEP = 5000

/**
 * performance.now() without the time in which this machine slept, such as the laptop of a host whose lid was shut: on Windows and macOS that clock goes on meanwhile. Nobody could come back in that time, so it shall count
 * against nobody, and no room shall be empty by it. It has to be asked at least once a second.
 */
export function awakeClock(clock: () => number = () => performance.now()): () => number {
  let last = clock(), slept = 0
  return () => {
    const now = clock()
    if (now - last > ASLEEP) slept += now - last
    last = now
    return now - slept
  }
}

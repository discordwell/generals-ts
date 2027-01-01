// What the relay says about a moment to come is by the clock of its machine, and somebody's own may be wrong by minutes.

let ahead = 0
let asked: Promise<void> | null = null

/** Each answer of a web server says what time it is there, also the one about a room that is none. With the code of a true one this would ask elsewhere for as long as the page does not know it. */
export function askClock(): void { asked ??= ask(new URL('room/clock', document.baseURI)) }
async function ask(path: URL): Promise<void> {
  const begun = Date.now(), answer = await fetch(path, { cache: 'no-store' }).catch(() => null), date = Date.parse(answer?.headers.get('date') ?? '')
  if (!Number.isNaN(date)) ahead = date + 500 - (begun + Date.now()) / 2
}
/** In milliseconds since 1970, as `starts` of a room. */
export const relayNow = (): number => Date.now() + ahead
export const secondsUntil = (at: number): number => Math.max(0, Math.ceil((at - relayNow()) / 1000))

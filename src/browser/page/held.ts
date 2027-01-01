// Which tab of this browser is which player. Two tabs in one room are two players, and whoever has closed his tab comes back to his seat from the next one: so a token is held for as long as its tab is there.

const LOCK = 'generals-ts seat '
/** Without HTTPS and not on this machine itself, as in a house, by the router or in a VPN, a page has no locks. Then the tabs ask each other, and one that is there answers at once. */
const isPlain = !globalThis.isSecureContext
/** Milliseconds in which it does. */
const ANSWERS = 300

const ask = (token: string): Promise<boolean> => new Promise(resolve => {
  const channel = new BroadcastChannel(LOCK), end = (is: boolean): void => {
    clearTimeout(timer)
    channel.close()
    resolve(is)
  }
  const timer = setTimeout(() => end(false), ANSWERS)
  channel.onmessage = ({ data }) => data === `here ${token}` && end(true)
  channel.postMessage(`who ${token}`)
})

/** Whether a tab is there with this token. */
export const isHeld = async (token: string): Promise<boolean> =>
  isPlain ? ask(token) : (await navigator.locks.query().catch(() => null))?.held?.some(({ name }) => name === LOCK + token) ?? false

/** Holds it until this page goes. False: another tab has it. */
export async function hold(token: string): Promise<boolean> {
  if (isPlain) {
    if (await ask(token)) return false
    const channel = new BroadcastChannel(LOCK)
    channel.onmessage = ({ data }) => data === `who ${token}` && channel.postMessage(`here ${token}`)
    return true
  }
  return new Promise(resolve => void navigator.locks.request(LOCK + token, { ifAvailable: true }, lock => {
    resolve(lock !== null)
    return lock === null ? undefined : new Promise(() => {})
  }).catch(() => resolve(true))) // No locks with all cookies blocked.
}

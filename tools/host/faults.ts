// What goes wrong in this program while the games go on. It stands in a file, and not in the window, which may be on film: a fault names folders of this machine, and with them mostly whoever it belongs to.

import { appendFileSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { isatty } from 'node:tty'
import { inspect } from 'node:util'

export const FAULTS = 'faults.log'
/** Bytes. What comes behind them is lost. */
const MOST = 1 << 20

/** Those of the last time lie beside it. */
export function forgetFaults(folder: string): void {
  try {
    renameSync(join(folder, FAULTS), join(folder, `last-${FAULTS}`))
  } catch {} // There were none.
}

/** From now on this thread says its faults there. Where nobody looks at a window, as in tests, they are shown too. */
export function keepFaults(folder: string, isShown = !isatty(2)): void {
  const file = join(folder, FAULTS), show = console.error
  console.error = (...what: unknown[]) => {
    if (isShown) show(...what)
    try {
      if ((statSync(file, { throwIfNoEntry: false })?.size ?? 0) < MOST) appendFileSync(file, `${new Date().toISOString()} ${what.map(one => (typeof one === 'string' ? one : inspect(one))).join(' ')}\n`, { mode: 0o600 })
    } catch {} // The disk is full.
  }
  process.removeAllListeners('warning').on('warning', warning => console.error(warning))
}

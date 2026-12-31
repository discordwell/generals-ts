// The desktop of the player's computer, to which the menu of recordings copies a file: here the browser saves it where it saves what is downloaded.

import { Desktop } from '../engine/all.ts'
import type { Link } from './link.ts'

export interface SavedFile {
  name: string
  content: Uint8Array<ArrayBuffer>
}

/** For the worker, before the engine starts. */
export function startDesktop(link: Link): void {
  Desktop.copy = (name, content) => link.send('save file', { name, content: Uint8Array.from(content) } satisfies SavedFile)
}

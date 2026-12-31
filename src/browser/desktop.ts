// The desktop of the player's computer, to which the menu of recordings copies a file: here the browser saves it where it saves what is downloaded.

import { Desktop } from '../engine/all.ts'
import type { Link } from './link.ts'

export interface SavedFile {
  name: string
  content: Uint8Array<ArrayBuffer>
}

export const saveOut = (link: Link, path: string, content: Uint8Array): void =>
  link.send('save file', { name: path.slice(path.lastIndexOf('\\') + 1), content: Uint8Array.from(content) } satisfies SavedFile)

/** For the worker, before the engine starts. */
export function startDesktop(link: Link): void {
  Desktop.copy = (name, content) => saveOut(link, name, content)
}

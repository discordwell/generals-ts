// desktop.ts, the part of the page.

import type { SavedFile } from './desktop.ts'
import type { Link } from './link.ts'

export function attachDesktop(link: Link): void {
  link.on<SavedFile>('save file', ({ name, content }) => saveFile(name, new Blob([content])))
}

export function saveFile(name: string, content: Blob): void {
  const url = URL.createObjectURL(content)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

// desktop.ts, the part of the page.

import type { SavedFile } from './desktop.ts'
import type { Link } from './link.ts'

export function attachDesktop(link: Link): void {
  link.on<SavedFile>('save file', ({ name, content }) => {
    const url = URL.createObjectURL(new Blob([content]))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = name
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  })
}

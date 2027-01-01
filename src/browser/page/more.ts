// A player sees few choices beside the window: "Rules" and, in a room, what makes it a room. All else has its good answer already and is folded away under "More". The owner's words of 2026-12-31.

export interface More {
  readonly plate: HTMLElement
  /** What is not as usual stands beside "More", so that nobody overlooks it. '' takes it away again. */
  say(what: string, text: string): void
  /** For something that somebody has to see before he goes on */
  open(): void
}

export function foldAway(corner: HTMLElement): More {
  const element = document.createElement('details')
  element.className = 'fold'
  const summary = document.createElement('summary')
  const plate = document.createElement('div')
  const unusual = new Map<string, string>()
  const write = (): void => void (summary.textContent = ['More', [...unusual.values()].filter(Boolean).join(', ')].filter(Boolean).join(': '))
  write()
  element.append(summary, plate)
  corner.append(element)
  return {
    plate,
    open: () => void (element.open = true),
    say(what, text) {
      unusual.set(what, text)
      write()
    },
  }
}

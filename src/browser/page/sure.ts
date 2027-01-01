// What the second click does, since the first one may have been a slip of the hand and it cannot be taken back, or not for all.

import { button } from './fault.ts'

/** So many milliseconds the question stands. */
const ASKS = 4000

export interface SureButton {
  readonly element: HTMLButtonElement
  name(text: string): void
}
export function sureButton(act: () => void, text = ''): SureButton {
  let isAsked: ReturnType<typeof setTimeout> | undefined
  const show = (): void => void (element.textContent = isAsked ? 'Sure?' : text)
  const element = button('', () => {
    const isSure = isAsked !== undefined
    clearTimeout(isAsked)
    isAsked = isSure ? undefined : setTimeout(() => {
      isAsked = undefined
      show()
    }, ASKS)
    show()
    if (isSure) act()
  })
  show()
  return {
    element,
    name(now) {
      text = now
      show()
    },
  }
}

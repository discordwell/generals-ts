// Full screen of a game that runs.

/** By one key full screen ends and the menu of the game opens, or shuts: so many milliseconds may be between the two. */
const ONE_KEY = 1000

export interface Full {
  /** Also while nothing but the menu of the game is between. */
  readonly isFull: boolean
  /** The player turns it on or off. */
  turn(): void
  /** That menu has opened, or is shut. */
  menu(isOpen: boolean): void
}

/**
 * Safari and Firefox keep Escape for themselves and end full screen with it, and in the game the same key opens the menu: after each look into it the player would sit in a window. So the click that shuts the menu, or the first
 * one behind it, brings full screen back, unless he has turned it off meanwhile. Chrome and Edge leave the key to the page (input-page.ts).
 */
export function keepFull(fill: () => Promise<void>, canvas: HTMLElement, signal: AbortSignal): Full {
  let comesBack = false, isTurnedOff = false, ended = -Infinity
  const again = (): void => {
    if (!comesBack || document.fullscreenElement) return
    void fill().then(() => { if (signal.aborted) void document.exitFullscreen() }, () => {}) // That click may have ended the game.
  }
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) comesBack = false
    else if (!isTurnedOff) ended = performance.now()
    isTurnedOff = false
  }, { signal })
  return {
    get isFull() { return comesBack || document.fullscreenElement !== null },
    turn() {
      if (comesBack) comesBack = false
      else if (document.fullscreenElement) {
        isTurnedOff = true
        void document.exitFullscreen()
      } else void fill().catch(console.warn)
    },
    menu(isOpen) {
      if (performance.now() - ended < ONE_KEY) comesBack = true
      ended = -Infinity
      if (!comesBack || isOpen) return
      again()
      canvas.addEventListener('click', again, { once: true, signal }) // Whoever shuts it with Escape has given the browser no click yet.
    },
  }
}

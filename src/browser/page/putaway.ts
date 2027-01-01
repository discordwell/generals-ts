// A browser that is short of memory throws away tabs that nobody has looked at for long. A room takes its players back (docs/multiplayer.md), but a game that somebody plays alone would be gone.

/** So long a tab is hidden before its game is saved, in milliseconds. Browsers wait for ten minutes and more. */
export const HIDDEN = 60_000

/** Calls `save` once whenever the page has been hidden for so long, or when the browser stops it sooner. */
export function watchPutAway(save: () => void, signal: AbortSignal, page: Pick<Document, 'hidden' | 'addEventListener'> = document): void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const end = (): void => {
    clearTimeout(timer)
    timer = undefined
  }
  const now = (): void => {
    if (timer === undefined) return // It is saved, or not hidden.
    end()
    save()
  }
  page.addEventListener('visibilitychange', () => {
    end()
    if (page.hidden) timer = setTimeout(now, HIDDEN)
  }, { signal })
  page.addEventListener('freeze', now, { signal })
  signal.addEventListener('abort', end)
}

/** Whether the browser has thrown this page away and made it anew. */
export const wasPutAway = (): boolean => (document as Document & { wasDiscarded?: boolean }).wasDiscarded ?? false

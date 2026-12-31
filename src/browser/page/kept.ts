// The small things that the browser keeps for this page. Where the player has blocked all cookies it keeps nothing, and the mere question is an error: then nothing was kept.

export interface Kept {
  get(key: string): string | null
  /** What was kept as JSON. Null also when it cannot be read. */
  read<T>(key: string): T | null
  /** Null takes it away. */
  set(key: string, value: string | null): void
  keys(): string[]
}

function keptIn(storage: () => Storage): Kept {
  const ask = <T>(act: (storage: Storage) => T): T | null => {
    try {
      return act(storage())
    } catch {
      return null
    }
  }
  return {
    get: key => ask(storage => storage.getItem(key)),
    read: <T>(key: string) => ask(storage => JSON.parse(storage.getItem(key) ?? 'null') as T | null),
    set: (key, value) => void ask(storage => (value === null ? storage.removeItem(key) : storage.setItem(key, value))),
    keys: () => ask(storage => Object.keys(storage)) ?? [],
  }
}

/** From one visit to the next. */
export const ofBrowser = keptIn(() => localStorage)
/** As long as the tab is there, also when the page is loaded again. */
export const ofTab = keptIn(() => sessionStorage)

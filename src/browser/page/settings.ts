// What the player can choose beside the game's own options, whose texts belong to the game. For each the original's behaviour is among the choices.

import type { Speakers } from '../speakers.ts'
import type { ComfortSettings } from './comfort.ts'

export interface Settings extends ComfortSettings {
  /** Larger pictures, rounder shapes and better light, as much of it as the card can bear: graphics.ts. */
  graphics: 'original' | 'upscaled'
  /** Pictures a second. Above 30 some come between the frames of the logic. */
  pictures: number
  /** Escape ends the film of the maker at the start too. */
  endFilms: boolean
  /** The mouse cannot leave the picture. */
  holdMouse: boolean
  /** What the player listens with. */
  speakers: Speakers
  /** The time, how long the game has lasted, and the pictures a second, in the corner. */
  showClock: boolean
}

/** What plays best. */
export const BEST: Settings = {
  graphics: 'original',
  pictures: 60,
  endFilms: true,
  camera: 'wide',
  wheel: 'quick',
  text: 'large',
  windows: 'middle',
  edge: 'always',
  textures: 'sharp',
  moreKeys: true,
  soundBehind: false,
  holdMouse: false,
  speakers: 'auto',
  showClock: false,
}
/** As it was in 2003. */
export const ORIGINAL: Settings = {
  graphics: 'original',
  pictures: 30,
  endFilms: false,
  camera: 'original',
  wheel: 'original',
  text: 'original',
  windows: 'original',
  edge: 'always',
  textures: 'original',
  moreKeys: false,
  soundBehind: false,
  holdMouse: false,
  speakers: 'auto',
  showClock: false,
}

const KEY = 'generals-ts settings'

function read(): Settings {
  try {
    return { ...BEST, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }
  } catch {
    return { ...BEST }
  }
}

/** A box that stands alone and is remembered. */
export function bindBox(box: HTMLInputElement): void {
  const key = `generals-ts ${box.id}`
  try {
    box.checked = localStorage.getItem(key) === 'true'
  } catch {} // As in read().
  box.addEventListener('change', () => {
    try {
      localStorage.setItem(key, String(box.checked))
    } catch {}
  })
}

/** The settings of the form, kept from one visit to the next. Each field has the name of what it sets. */
export function bindSettings(form: HTMLFormElement, onChange: (settings: Settings) => void): Settings {
  const settings = read()
  const fields = [...form.elements].filter((field): field is HTMLSelectElement | HTMLInputElement => field instanceof HTMLSelectElement || (field instanceof HTMLInputElement && field.type === 'checkbox'))
  const values = settings as unknown as Record<string, string | number | boolean>
  const show = (): void => {
    for (const field of fields) {
      if (field instanceof HTMLInputElement) field.checked = values[field.name] === true
      else field.value = String(values[field.name])
    }
  }
  const keep = (): void => {
    onChange(settings)
    try {
      localStorage.setItem(KEY, JSON.stringify(settings))
    } catch {} // They hold until the page is closed.
  }
  form.addEventListener('change', () => {
    for (const field of fields) values[field.name] = field instanceof HTMLInputElement ? field.checked : field.name === 'pictures' ? Number(field.value) : field.value
    keep()
  })
  form.addEventListener('click', ({ target }) => {
    const chosen = { best: BEST, original: ORIGINAL }[(target as HTMLElement).dataset.all ?? '']
    if (!chosen) return
    Object.assign(settings, chosen)
    show()
    keep()
  })
  show()
  return settings
}

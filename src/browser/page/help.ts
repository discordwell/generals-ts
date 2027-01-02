// The dialog behind "I don't have the files": how to get them on each system.

import { button } from './fault.ts'
import type { Finder } from './find.ts'
import { isHandheld } from './handheld.ts'
import { copyText } from './copytext.ts'

const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!

/** What Steam calls the parts of both games: for each the one that all languages share, and by language its number and its size on the disk in bytes, with those of the shared parts. As Steam tells them to its own program. */
const SHARED = { generals: { app: 2229870, depot: 2229871, size: 1277620579 }, zeroHour: { app: 2732960, depot: 2732961, size: 1870239158 } }
const LANGUAGES: readonly { name: string; tag: string; generals: readonly [number, number]; zeroHour: readonly [number, number] }[] = [
  { name: 'English', tag: 'en', generals: [2229872, 414914666], zeroHour: [2732962, 1069481942] },
  { name: 'German', tag: 'de', generals: [2229873, 1060929926], zeroHour: [2732963, 1757872211] },
  { name: 'French', tag: 'fr', generals: [2229874, 379799156], zeroHour: [2732964, 1059390443] },
  { name: 'Spanish', tag: 'es', generals: [2229878, 407776071], zeroHour: [2748391, 1227945278] },
  { name: 'Italian', tag: 'it', generals: [2229876, 411166595], zeroHour: [2732967, 1229308666] },
  { name: 'Polish', tag: 'pl', generals: [2229879, 414431071], zeroHour: [2732968, 1064675492] },
  { name: 'Portuguese (Brazil)', tag: 'pt', generals: [2237671, 414678393], zeroHour: [2732969, 1065325984] },
  { name: 'Korean', tag: 'ko', generals: [2229877, 414619082], zeroHour: [2732966, 1183927108] },
  { name: 'Chinese (traditional)', tag: 'zh', generals: [2229875, 414810677], zeroHour: [2732965, 1183021224] },
]

/** A line to be typed elsewhere, with a button that copies it. */
function line(text: string): HTMLElement {
  const words = document.createElement('code')
  words.translate = false
  if (text.startsWith('steam:')) words.append(Object.assign(document.createElement('a'), { href: text, textContent: text }))
  else words.textContent = text
  const copy = button('Copy', async () => {
    try {
      await copyText(text)
    } catch {
      return getSelection()?.selectAllChildren(words) // So that the player can do it.
    }
    copy.textContent = 'Copied'
    setTimeout(() => (copy.textContent = 'Copy'), 2000)
  })
  copy.setAttribute('aria-description', text)
  const row = document.createElement('div')
  row.className = 'line'
  row.append(words, copy)
  return row
}

export function bindHelp(finder: Finder): void {
  const dialog = element<HTMLDialogElement>('help')
  const system = element<HTMLSelectElement>('system')
  const language = element<HTMLSelectElement>('language')

  // Of whoever reads this on a telephone nobody knows what his computer is.
  system.value = /^Win/.test(navigator.platform) || isHandheld ? 'windows' : /^Mac/.test(navigator.platform) ? 'mac' : 'linux'
  const showSystem = (): void => {
    for (const part of dialog.querySelectorAll<HTMLElement>('[data-on]')) part.hidden = !part.dataset.on!.split(' ').includes(system.value)
  }
  system.addEventListener('change', showSystem)
  showSystem()

  language.append(...LANGUAGES.map(({ name, tag }) => new Option(name, tag)))
  language.value = LANGUAGES.find(({ tag }) => navigator.language.startsWith(tag))?.tag ?? 'en'
  const showLanguage = (): void => {
    const { generals, zeroHour } = LANGUAGES.find(({ tag }) => tag === language.value)!
    const parts = [[SHARED.generals, generals], [SHARED.zeroHour, zeroHour]] as const
    element('lines').replaceChildren(...parts.flatMap(([{ app, depot }, [own]]) => [line(`download_depot ${app} ${depot}`), line(`download_depot ${app} ${own}`)]))
    element('size').textContent = `${(parts.reduce((sum, [{ size }, [, own]]) => sum + size + own, 0) / 1e9).toFixed(1)} GB`
  }
  language.addEventListener('change', showLanguage)
  showLanguage()
  for (const place of dialog.querySelectorAll<HTMLElement>('[data-line]')) place.replaceWith(line(place.dataset.line!))

  element('noFiles').addEventListener('click', () => dialog.showModal())
  element('helpFind').addEventListener('click', () => {
    dialog.close()
    void finder.choose(system.value !== 'linux' || undefined) // Steam puts them into Program Files, and its console on a Mac into the Library: Chromium refuses both.
  })
}

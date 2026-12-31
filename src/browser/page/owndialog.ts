// The dialog with the player's own files (ownfiles.ts).

import { saveFile } from '../desktop-page.ts'
import { openStorage } from '../storage.ts'
import { button } from './fault.ts'
import type { GameFile } from './folders.ts'
import { filesOfInput } from './folders.ts'
import { gameName, inWords, type Kind, type OwnFile, ownFiles, removeOwn, takeIn, writeAll } from './ownfiles.ts'

const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!
const megabytes = (bytes: number): string => `${bytes < 1e5 ? '0.1' : (bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`

const TITLES: Record<Kind, string> = { Save: 'Saved games', Replays: 'Recordings', Maps: 'Maps', Record: 'Medals, wins and options' }
/** Less than this may not be enough for the next saved games. */
const LITTLE = 50e6

const titleOf = ({ kind, isGenerals, name, title }: OwnFile): string => (kind === 'Record' ? gameName(isGenerals) : kind === 'Maps' ? name : kind === 'Replays' ? `${/^0*\.rep$/i.test(name) ? 'the last game' : name.slice(0, -4)}${title && `, ${title}`}` : title || name)

async function saveOwn(file: OwnFile): Promise<void> {
  if (file.kind === 'Maps') saveFile(`${file.name}.zip`, await writeAll([file]))
  else if (file.kind === 'Record') saveFile(`${gameName(file.isGenerals)}, medals and options.zip`, await writeAll([file]))
  else saveFile(file.name, file.parts[0]!.file)
}

/** How safe the files are here. */
async function promise(): Promise<(string | HTMLElement)[]> {
  if (await openStorage() === null) return ['This browser keeps nothing for this page: they are gone when you close it. Save to your disk what you want to have again.']
  const { quota = Infinity, usage = 0 } = await navigator.storage.estimate()
  const words: (string | HTMLElement)[] = ['They lie in this browser, for this page alone. A private window forgets them when it closes. ', quota - usage < LITTLE ? 'There is hardly any room left for more. ' : '']
  if (await navigator.storage.persisted()) return [...words, 'The browser keeps them until you delete them, or its data of this page.']
  const ask = button('Ask it to keep them', async () => ask.replaceWith(await navigator.storage.persist() ? 'It keeps them now.' : 'It does not promise it. What you save to your disk is safe.'))
  ask.className = 'link'
  // https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
  return [...words, navigator.vendor === 'Apple Computer, Inc.' ? 'Safari deletes them after seven days on which you use it, but not this page. ' : 'The browser may delete them when the disk is nearly full. ', ask]
}

export function bindOwnFiles(): { show(): Promise<void>; take(files: readonly GameFile[]): ReturnType<typeof takeIn> } {
  const dialog = element<HTMLDialogElement>('own')
  const list = element('ownList')
  const line = element('ownLine')

  function row(file: OwnFile): HTMLElement {
    const words = document.createElement('span')
    words.textContent = titleOf(file)
    const more = document.createElement('small')
    more.textContent = `${file.time.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · ${megabytes(file.size)}${file.isGenerals && file.kind !== 'Record' ? ' · Generals' : ''}`
    const remove = button('Delete', () => {
      if (remove.textContent === 'Delete') return void (remove.textContent = 'Really delete')
      void removeOwn(file).then(show)
    })
    const save = button('Save to disk', () => void saveOwn(file))
    save.className = remove.className = 'link'
    const item = document.createElement('li')
    item.append(words, more, save, remove)
    return item
  }

  async function show(): Promise<void> {
    const files = await ownFiles()
    const counts = { Save: 0, Replays: 0, Maps: 0, Record: 0 }
    for (const { kind } of files) counts[kind]++
    line.textContent = files.length === 0 ? 'none here yet. Some from your disk can be chosen or dropped here too' : inWords(counts)
    element('ownPromise').replaceChildren(...await promise())
    element<HTMLButtonElement>('ownAll').disabled = files.length === 0
    list.replaceChildren(...(Object.keys(TITLES) as Kind[]).filter(kind => counts[kind] > 0).flatMap(kind => {
      const title = document.createElement('h3')
      title.textContent = TITLES[kind]
      const rows = document.createElement('ul')
      rows.append(...files.filter(file => file.kind === kind).map(row))
      return [title, rows]
    }))
  }

  async function take(files: readonly GameFile[]): ReturnType<typeof takeIn> {
    try {
      return await takeIn(files, question => confirm(question))
    } finally {
      await show()
    }
  }

  const answer = element('ownNote')
  element('ownOpen').addEventListener('click', () => {
    answer.textContent = ''
    void show().then(() => dialog.showModal())
  })
  element('ownAll').addEventListener('click', async () => saveFile(`generals-${new Date().toISOString().slice(0, 10)}.zip`, await writeAll(await ownFiles())))
  const chooser = element<HTMLInputElement>('ownFiles')
  element('ownBring').addEventListener('click', () => chooser.click())
  chooser.addEventListener('change', async () => {
    answer.textContent = 'Reading …'
    const words = await take(filesOfInput(chooser.files!)).then(({ words }) => words, (error: Error) => `That did not work: ${error.message}.`)
    answer.textContent = words || 'There was no saved game, no recording, no map and no medals in it.'
    chooser.value = '' // Or the same file could not be chosen twice.
  })
  return { show, take }
}

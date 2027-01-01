// The dialog with the player's own files (ownfiles.ts).

import { saveFile } from '../desktop-page.ts'
import { openStorage } from '../storage.ts'
import { button } from './fault.ts'
import type { GameFile } from './folders.ts'
import { gameName, type Kind, type OwnFile, ownFiles, removeOwn, takeIn, writeAll } from './ownfiles.ts'
import { filesOfInput } from './search.ts'
import { sureButton } from './sure.ts'

const element = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!
const megabytes = (bytes: number): string => `${bytes < 1e5 ? '0.1' : (bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`

const TITLES: Record<Kind, string> = { Save: 'Saved games', Replays: 'Recordings', Maps: 'Maps', Record: 'Medals' }

const titleOf = ({ kind, isGenerals, name, title }: OwnFile): string => (kind === 'Record' ? gameName(isGenerals) : kind === 'Maps' ? name : kind === 'Replays' ? `${/^0*\.rep$/i.test(name) ? 'Last game' : name.slice(0, -4)}${title && `, ${title}`}` : title || name)

async function saveOwn(file: OwnFile): Promise<void> {
  if (file.kind === 'Maps') saveFile(`${file.name}.zip`, await writeAll([file]))
  else if (file.kind === 'Record') saveFile(`${gameName(file.isGenerals)} medals.zip`, await writeAll([file]))
  else saveFile(file.name, file.parts[0]!.file)
}

function ask(question: string): Promise<boolean> {
  const dialog = element<HTMLDialogElement>('ask')
  element('question').textContent = question
  dialog.returnValue = ''
  dialog.showModal()
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue !== ''), { once: true }))
}

/** `take` returns what there is to say about it, and nothing when there was no file of these kinds. */
export function bindOwnFiles(): { take(files: readonly GameFile[]): Promise<string> } {
  const dialog = element<HTMLDialogElement>('own')
  const answer = element('ownNote')

  function row(file: OwnFile): HTMLElement {
    const title = titleOf(file)
    const words = document.createElement('span')
    words.textContent = title
    const more = document.createElement('small')
    more.textContent = `${file.time.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · ${megabytes(file.size)}${file.isGenerals && file.kind !== 'Record' ? ' · Generals' : ''}`
    const { element: remove } = sureButton(() => void removeOwn(file).then(show), 'Delete')
    const save = button('Save', () => void saveOwn(file))
    for (const act of [save, remove]) {
      act.className = 'link'
      act.setAttribute('aria-description', title)
    }
    const item = document.createElement('li')
    item.append(words, more, save, remove)
    return item
  }

  async function show(): Promise<void> {
    const files = await ownFiles()
    element('ownAll').hidden = files.length < 2
    element('ownList').replaceChildren(...(Object.keys(TITLES) as Kind[]).flatMap(kind => {
      const some = files.filter(file => file.kind === kind)
      if (some.length === 0) return []
      const title = document.createElement('h3')
      title.textContent = TITLES[kind]
      const rows = document.createElement('ul')
      rows.append(...some.map(row))
      return [title, rows]
    }))
    const isKept = await openStorage() !== null // Not in some private windows, nor for a guest whose link begins with http.
    if (files.length === 0) return void (answer.textContent = `Nothing is saved yet. Add brings saved games, recordings and maps from your disk.${isKept ? '' : ' What you save here is gone when you close the page.'}`)
    if (!isKept) answer.textContent = 'Kept only until you close the page.'
    // Firefox asks the player, and here it is clear what about. Others were asked when the game began.
    else if (navigator.vendor === '') void navigator.storage.persist()
  }

  async function take(files: readonly GameFile[]): Promise<string> {
    try {
      return await takeIn(files, ask)
    } catch (error) {
      console.warn(error)
      return (error as Error).name === 'QuotaExceededError' ? 'No room left in this browser.' : 'Cannot add that.'
    }
  }

  element('ownOpen').addEventListener('click', () => {
    answer.textContent = ''
    void show().then(() => dialog.showModal())
  })
  element('ownAll').addEventListener('click', async () => saveFile(`generals-${new Date().toISOString().slice(0, 10)}.zip`, await writeAll(await ownFiles())))
  const chooser = element<HTMLInputElement>('ownFiles')
  element('ownBring').addEventListener('click', () => chooser.click())
  chooser.addEventListener('change', async () => {
    const words = await take(filesOfInput(chooser.files!))
    chooser.value = '' // Or the same file could not be chosen twice.
    await show()
    answer.textContent = words || 'Nothing to add in there.'
  })
  return { take }
}

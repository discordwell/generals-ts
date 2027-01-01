// The start page as the game of a pack: its picture, logo, name, sentence and colours, what it weighs, who has made it and on what it builds. Without a pack this file does nothing, and the page is as it always was.
// 2026-12-31: the sentence of Electronic Arts stands at the top of every page, in its words, also here. Nothing of a pack comes before it, and its colours are checked so that it can be read (src/packs/brand.ts).

import { homeOf, type Shelf, type Version, weightOf } from '../../packs/address.ts'
import { type Colors, inkOn } from '../../packs/brand.ts'
import { pictureSize } from '../../formats/picturesize.ts'
import { PICTURE } from '../../packs/assets.ts'
import type { PackMark } from '../../engine/packmark.ts'
import { MOST } from '../../net/protocol.ts'
import { button } from './fault.ts'
import { keptPack, PackPlace } from './packs.ts'

type Bytes = Uint8Array<ArrayBuffer>

const STYLE = `
  html:has(#start.brand:not([hidden])) { background: var(--back) }
  .brand { --edge: color-mix(in srgb, var(--ink) 45%, var(--back)); --dim: color-mix(in srgb, var(--ink) 72%, var(--back)); color: var(--ink) }
  .brand button.main { background: var(--mark); border-color: var(--mark); color: var(--on) }
  .brand button.main:hover { background: color-mix(in srgb, var(--mark) 82%, var(--ink)) }
  .brand input[type=checkbox] { accent-color: var(--mark) }
  .brand #logo { display: none }
  .brand header { flex-direction: row !important; align-items: center; gap: 1rem !important; margin-bottom: 1.25rem !important }
  .brand header img { flex: none; height: 4rem; max-width: 12rem; object-fit: contain }
  .brand h1 { font-size: 2rem; overflow-wrap: anywhere }
  .brand .says { margin: .15rem 0 0; color: var(--dim); overflow-wrap: anywhere }
  .brand .title { display: block; width: 100%; max-height: 42dvh; aspect-ratio: 21 / 9; object-fit: cover; border-radius: .6rem; margin-bottom: 1.25rem }
  .brand #area.empty { min-height: 9rem; outline-color: var(--edge) }
  .brand footer .made { display: block; margin-bottom: .2rem }
`

/** A picture of a stranger, when its head says that it is one and not too large. The browser unpacks it outside of the page's own thread. */
export function pictureFor(bytes: Bytes | null | undefined): HTMLImageElement | null {
  const size = bytes && pictureSize(bytes)
  if (!size || size.width === 0 || size.height === 0 || size.width > PICTURE.side || size.height > PICTURE.side || size.width * size.height > PICTURE.points) return null
  const image = new Image()
  image.alt = ''
  image.decoding = 'async'
  image.src = URL.createObjectURL(new Blob([bytes as Bytes], { type: size.type }))
  image.addEventListener('load', () => URL.revokeObjectURL(image.src), { once: true })
  image.addEventListener('error', () => image.remove(), { once: true })
  return image
}

/** Who has made it, and on what it builds */
export const madeBy = ({ author, on, for: game }: Pick<Shelf, 'author' | 'on' | 'for'>, version: string): string => `${version} by ${author}, on ${on === '' ? '' : `${on}, on `}${game === 'both' ? 'Generals / Zero Hour' : game}`

function paint(start: HTMLElement, { mark, ink, back }: Colors): void {
  for (const [name, color] of Object.entries({ mark, ink, back, on: inkOn(mark) })) start.style.setProperty(`--${name}`, color)
  document.documentElement.style.setProperty('--back', back)
}

let logo: { name: string; bytes: Bytes } | null = null
/** Of the pack that is played, for beside the picture */
export const showLogo = (name: string, bytes: Bytes | undefined): void => void (logo = bytes ? { name, bytes } : null)
export function logoOf(name: string): HTMLImageElement[] {
  const image = logo?.name === name ? pictureFor(logo.bytes) : null
  if (!image) return []
  image.className = 'logo'
  Object.assign(image.style, { height: '1.5em', maxWidth: '6em', objectFit: 'contain', verticalAlign: '-.4em', marginRight: '.4em' })
  return [image]
}

/** The pack of a room that this player has not */
export interface PackWish extends PackMark { name: string; size: number }
/** From this browser, or from its author: at once when this page is the one of that pack, and else when it is too large for the way over the room, and the player says yes to what it weighs. Null: the host has to send it. */
export async function findPack({ address, sum, name, size }: PackWish, own: PackPage | null, ask: (words: string, act?: HTMLElement) => void): Promise<Bytes | null> {
  const kept = await keptPack(sum)
  if (kept || address === '') return kept
  const place = own?.place.address === address ? own.place : new PackPlace(address), isOwn = place === own?.place
  if (!isOwn && size <= MOST.file) return null
  if (!isOwn) await new Promise<void>(resolve => ask(`${name}: ${weightOf(size)}, from github.com/${address}.`, button('Get it', () => {
    ask('')
    resolve()
  })))
  const version = await place.shelf().then(({ versions }) => versions.find(version => version.sum === sum), () => undefined)
  return version ? place.pack(version) : null
}

/** What the rest of the page asks of it */
export class PackPage {
  readonly place: PackPlace
  shelf: Shelf | null = null
  /** Its name could not be read, or nobody answers there: in words */
  why = ''
  /** The one that is played. A room says which, and else it is the newest. */
  version: Version | null = null
  /** It lies in this browser already. */
  isHere = false
  private title: Bytes | null = null

  constructor(address: string) { this.place = new PackPlace(address) }

  async open(): Promise<void> {
    try {
      this.shelf = await this.place.shelf()
      this.version = this.shelf.versions[0]!
      this.isHere = await this.place.isHere(this.version)
    } catch (error) {
      this.why = (error as Error).message
    }
  }

  show(start: HTMLElement): void {
    const { shelf, version, place } = this
    if (!shelf || !version) return
    const style = document.createElement('style')
    style.textContent = STYLE
    document.head.append(style)
    document.title = shelf.name
    paint(start, shelf.colors)
    const header = start.querySelector('header')!, name = start.querySelector('h1')!
    name.textContent = shelf.name
    const words = document.createElement('div')
    name.replaceWith(words)
    words.append(name)
    if (shelf.says !== '') {
      const says = document.createElement('p')
      says.className = 'says'
      says.textContent = shelf.says
      words.append(says)
    }
    const made = document.createElement('span'), home = place.address.startsWith('examples/') ? document.createElement('span') : document.createElement('a')
    made.className = 'made'
    home.textContent = shelf.name
    if (home instanceof HTMLAnchorElement) Object.assign(home, { href: homeOf(place.address), target: '_blank', rel: 'noopener noreferrer' })
    made.append(home, ` ${madeBy(shelf, version.version)}.`)
    start.querySelector('footer')!.prepend(made)
    start.classList.add('brand')
    // They come behind the words, and nothing waits for them.
    if (shelf.logo) void place.file(shelf.logo).then(bytes => {
      const logo = pictureFor(bytes)
      if (logo) header.prepend(logo)
    })
    if (shelf.title) void place.file(shelf.title).then(bytes => {
      const title = pictureFor(bytes)
      if (!title) return
      this.title = bytes
      title.className = 'title'
      header.before(title)
    })
  }

  /** Its picture stands there while the game loads, until the first one of the game comes. What this gives takes it away. */
  dress(stage: HTMLElement): () => void {
    const size = this.title && pictureSize(this.title)
    if (!size) return () => {}
    const address = URL.createObjectURL(new Blob([this.title!], { type: size.type }))
    stage.style.background = `#000 url(${address}) center / cover no-repeat`
    return () => {
      stage.style.background = ''
      URL.revokeObjectURL(address)
    }
  }

  /** Whether one plays it with this game. As long as nobody knows, with both */
  isFor(game: 'zeroHour' | 'generals'): boolean { return this.shelf === null || this.shelf.for === 'both' || (this.shelf.for === 'Generals') === (game === 'generals') }

  /** What stands below the button: what comes over the line when he presses it */
  get line(): string {
    if (this.why !== '') return this.why
    return this.version && !this.isHere ? `${weightOf(this.version.size)}, from ${this.place.address.startsWith('examples/') ? 'this page' : `github.com/${this.place.address}`}` : ''
  }
  /** Null when it does not come. `tell` hears in words how far it is. */
  async get(tell: (words: string) => void): Promise<Bytes | null> {
    const { shelf, version } = this
    if (!shelf || !version) return null
    const bytes = await this.place.pack(version, have => tell(`${shelf.name}: ${weightOf(have)} of ${weightOf(version.size)}`))
    this.isHere ||= bytes !== null
    return bytes
  }
}

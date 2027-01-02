// The places of a map for more than eight, seen from above: each with the number that its army bears in the match, in its color. The small picture of the game's own windows has no room for 64 numbers, so the page has this one beside the list of
// maps, in the menu of a skirmish (src/rust/match/offer.ts) and in a room for many (manyroom.ts). Where the places lie says the worker (largeseat.ts).

import { textOn } from '../../warmap/lineview.ts'
import type { Link } from '../link.ts'
import type { PlacesInList, PlacesOfMap, PlacesWanted } from './largeseat.ts'

/** What there is to say of a place beside its number */
export interface Place {
  /** 0xrrggbb. Null: nobody has one there */
  color: number | null
  /** When the mouse rests on it */
  title: string
  isMine?: boolean
  /** Of his team */
  isNear?: boolean
  isOpen?: boolean
}

export const STYLE = `
  .places { container-type: inline-size; position: relative; overflow: hidden; background: #2a2922; user-select: none }
  .places canvas { position: absolute; inset: 0; object-fit: fill; filter: brightness(.75) }
  .places b { position: absolute; box-sizing: border-box; min-width: 1.45em; padding: 0 .08em; transform: translate(-50%, -50%); border-radius: .2em; box-shadow: 0 0 0 max(1px, .08em) #000c; font-size: min(var(--letter) * 1cqw, .85rem); font-weight: 700; line-height: 1.2; text-align: center; font-variant-numeric: tabular-nums }
  .places b.near { box-shadow: 0 0 0 max(1px, .14em) #fff }
  .places b.mine { z-index: 1; box-shadow: 0 0 0 max(2px, .24em) var(--mark) }
  .places b.open { opacity: .75 }
  .places.chooses b { cursor: pointer }
  .places.chooses b:hover, .places b.seen { z-index: 2; outline: max(2px, .2em) solid #fff }
  .inList { position: absolute; display: grid; align-items: center; justify-items: end }
  .inList .places { transform-origin: 100% 50%; transition: transform .15s .1s }
  .inList .places:hover { transform: scale(1.7); z-index: 1 }
`
export class PlacesPicture {
  readonly element = document.createElement('div')
  private readonly tiles: HTMLElement[] = []
  private map: PlacesOfMap | null = null
  /** `choose`: a click on a place, with its number from 0 on. `point`: the mouse is over one, and -1 over none any more */
  constructor(choose: ((place: number) => void) | null = null, point: (place: number) => void = () => {}) {
    this.element.className = choose ? 'places chooses' : 'places'
    this.element.addEventListener('click', ({ target }) => {
      const place = this.tiles.indexOf(target as HTMLElement)
      if (place >= 0) choose?.(place)
    })
    this.element.addEventListener('mouseover', ({ target }) => point(this.tiles.indexOf(target as HTMLElement)))
    this.element.addEventListener('mouseleave', () => point(-1))
  }

  show(map: PlacesOfMap, of: (place: number) => Place): void {
    if (map !== this.map) this.draw(map)
    for (const [i, tile] of this.tiles.entries()) {
      const { color, title, isMine, isNear, isOpen } = of(i)
      tile.className = [isMine && 'mine', isNear && 'near', isOpen && 'open'].filter(Boolean).join(' ')
      tile.title = title
      tile.style.background = color === null ? '#2a2922' : `#${color.toString(16).padStart(6, '0')}`
      tile.style.color = color === null ? '#c9c4b4' : textOn(color)
    }
  }
  /** Which one the mouse points at elsewhere, such as in a list. -1: none */
  mark(place: number): void {
    for (const [i, tile] of this.tiles.entries()) tile.classList.toggle('seen', i === place)
  }

  private draw(map: PlacesOfMap): void {
    this.map = map
    const { picture, ratio } = map, { size, at } = map.numbers, canvas = document.createElement('canvas')
    if (picture) {
      canvas.width = picture.width
      canvas.height = picture.height
      canvas.getContext('2d')!.putImageData(new ImageData(picture.points, picture.width, picture.height), 0, 0)
    }
    this.tiles.splice(0, Infinity, ...at.map(({ x, y }, i) => {
      const tile = document.createElement('b')
      tile.textContent = String(i + 1)
      tile.style.left = `${x * 100}%`
      tile.style.top = `${y * 100}%`
      return tile
    }))
    this.element.style.aspectRatio = String(ratio)
    this.element.style.setProperty('--letter', size.toFixed(2))
    this.element.replaceChildren(canvas, ...this.tiles)
  }
}

/** Asks the worker for the places of a map. What was asked last counts, and an answer to an earlier question is forgotten. */
export type AskPlaces = (wanted: PlacesWanted) => Promise<PlacesOfMap>
export function placesFrom(link: Link): AskPlaces {
  const waiting: { path: string; done: (map: PlacesOfMap) => void }[] = []
  // They come in the order in which they were asked for.
  link.on<PlacesOfMap | null>('places', map => {
    const one = waiting.shift()
    if (map) one?.done(map)
  })
  return wanted => new Promise(done => {
    waiting.push({ path: wanted.path, done })
    link.send('places', wanted)
  })
}

/** Beside the list of maps of the game's own windows, in a skirmish as in a room. It is larger while the mouse rests on it: on a small screen 64 numbers are small in the room that the list can spare. */
export function watchList(link: Link, canvas: HTMLCanvasElement, ask: AskPlaces, signal: AbortSignal): void {
  const style = document.createElement('style'), frame = document.createElement('div'), picture = new PlacesPicture()
  style.textContent = STYLE
  frame.className = 'inList'
  frame.hidden = true
  frame.append(picture.element)
  canvas.after(style, frame)
  let now: PlacesInList = null, shown: PlacesOfMap | null = null
  const lay = (): void => {
    frame.hidden = now === null || shown?.path !== now.path
    if (!now || !shown) return
    const { clientWidth, clientHeight, width, height } = canvas, scale = Math.min(clientWidth / width, clientHeight / height), wide = width * scale, high = height * scale, { box } = now
    Object.assign(frame.style, { left: `${(clientWidth - wide) / 2 + box.left * wide}px`, top: `${(clientHeight - high) / 2 + box.top * high}px`, width: `${(box.right - box.left) * wide}px`, height: `${(box.bottom - box.top) * high}px` })
    picture.element.style.width = `${Math.min(100, shown.ratio * 100 * (box.bottom - box.top) * high / ((box.right - box.left) * wide))}%`
  }
  link.on<PlacesInList>('places in list', list => {
    now = list
    lay()
    if (list && shown?.path !== list.path) void ask({ path: list.path, teams: 0 }).then(map => {
      shown = map
      picture.show(map, place => ({ color: map.colors[place]!, title: `Place ${place + 1}` }))
      lay()
    })
  })
  const resized = new ResizeObserver(lay)
  resized.observe(canvas)
  signal.addEventListener('abort', () => {
    resized.disconnect()
    style.remove()
    frame.remove()
  })
}

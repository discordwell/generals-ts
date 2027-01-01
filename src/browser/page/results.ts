// What stays of the matches of a host's evening: who has won and how long each was, in a list, and as a file. The relay forgets them with the room, and this browser keeps them for a while. Names are written by strangers: they are only ever text here.

import type { MatchFile } from '../../net/record.ts'
import { FORM } from '../../net/record.ts'
import { saveFile } from '../desktop-page.ts'
import type { Link } from '../link.ts'
import { button } from './fault.ts'
import { ofBrowser } from './kept.ts'
import { sureButton } from './sure.ts'

const KEY = 'results'
/** When the last one of those began that he has cleared away: the relay tells all of its room again to a page that was loaded anew. */
const CLEARED = 'results cleared'
/** So many at most, and none that is older, in milliseconds. */
const KEEPS = 60, LASTS = 24 * 3600_000

const STYLE = `
  .results { width: min(44rem, 94vw); max-height: 86vh; overflow: auto }
  .results ol { margin: 0; padding: 0; list-style: none }
  .results summary { display: grid; grid-template-columns: 5rem 1fr 4.5rem 1.4fr; gap: .2rem 1rem; padding: .35rem 0; cursor: pointer; font-variant-numeric: tabular-nums }
  .results table { width: 100%; margin: 0 0 .8rem; border-collapse: collapse; font-variant-numeric: tabular-nums }
  .results th { color: #c9c4b4; font-weight: 400; text-align: left }
  .results td, .results th { padding: .1rem .6rem .1rem 0 }
  .results .won { font-weight: 600 }
`
const time = (seconds: number): string => `${seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}` : Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const nameOf = ({ name, computer, place }: MatchFile['players'][number]): string => name || (computer ? `Computer ${place} (${computer})` : `Player ${place}`)
export const mapOf = ({ map }: Pick<MatchFile, 'map'>): string => map.slice(map.lastIndexOf('/') + 1)

/** In a few words, as the host reads it and says it aloud. */
export function outcome({ ended, players }: Pick<MatchFile, 'ended' | 'players'>): string {
  if (ended === 'ended') return 'Ended by the host'
  if (ended === 'left') return 'Everybody left'
  if (ended === 'unclear') return 'Not clear: the players\' computers disagree'
  const winners = players.filter(({ won }) => won), teams = new Set(winners.map(({ team }) => team)), [team] = teams
  if (winners.length === 0) return 'Nobody won'
  if (winners.length > 3 && teams.size === 1 && team) return `Team ${team} won (${winners.length} players)`
  return `${winners.slice(0, 3).map(nameOf).join(', ')}${winners.length > 3 ? ` and ${winners.length - 3} more` : ''} won`
}

const make = <K extends keyof HTMLElementTagNameMap>(name: K, text = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(name), { textContent: text })
function rowOf(match: MatchFile): HTMLElement {
  const item = make('li'), more = make('details'), line = make('summary'), table = make('table'), head = make('tr')
  line.append(make('span', new Date(match.began).toLocaleTimeString([], { timeStyle: 'short' })), make('span', mapOf(match)), make('span', time(match.seconds)), make('strong', outcome(match)))
  head.append(...['Player', 'Team', 'Army', 'Out after', 'Destroyed', 'Lost'].map(text => make('th', text)))
  table.append(head, ...match.players.map(player => {
    const row = make('tr')
    row.className = player.won ? 'won' : ''
    row.append(...[nameOf(player), player.team ? String(player.team) : '', player.army, player.out === null ? '' : time(player.out), String(player.unitsDestroyed + player.buildingsDestroyed), String(player.unitsLost + player.buildingsLost)].map(text => make('td', text)))
    return row
  }))
  more.append(line, table)
  item.append(more)
  return item
}

/** `plate`: where the other things of a room lie that one seldom needs. */
export function watchResults(link: Link, plate: HTMLElement, signal: AbortSignal): void {
  const dialog = make('dialog'), list = make('ol'), buttons = make('div')
  dialog.className = 'results'
  buttons.className = 'buttons'
  let all = (ofBrowser.read<MatchFile[]>(KEY) ?? []).filter(({ began }) => Date.now() - Date.parse(began) < LASTS)
  const open = button('', () => dialog.showModal()), done = button('Done', () => dialog.close())
  done.className = 'main'
  const save = button('Save as a file', () => saveFile(`results ${new Date().toISOString().slice(0, 10)}.json`, new Blob([`${JSON.stringify({ form: FORM, matches: all }, null, 2)}\n`], { type: 'application/json' })))
  buttons.append(save, sureButton(() => {
    ofBrowser.set(CLEARED, all.at(-1)?.began ?? null)
    all = []
    write()
    dialog.close()
  }, 'Clear').element, done)
  dialog.append(make('style', STYLE), make('h2', 'Results'), list, buttons)
  document.body.append(dialog)
  plate.append(open)
  function write(): void {
    ofBrowser.set(KEY, all.length > 0 ? JSON.stringify(all) : null)
    open.hidden = all.length === 0
    open.textContent = `Results ${all.length}`
    list.replaceChildren(...all.toReversed().map(rowOf))
  }
  write()
  link.on<{ match: MatchFile; isTakenBack: boolean }>('result', ({ match, isTakenBack }) => {
    if (match.began <= (ofBrowser.get(CLEARED) ?? '')) return
    all = [...all.filter(({ began, number }) => began !== match.began || number !== match.number), ...isTakenBack ? [] : [match]].toSorted((a, b) => a.began.localeCompare(b.began)).slice(-KEEPS)
    write()
  })
  signal.addEventListener('abort', () => {
    dialog.remove()
    open.remove()
  })
}

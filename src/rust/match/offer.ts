// In the menu of a skirmish, under "More": a match of more than eight against computers, to watch or to be one of them. How many, on which of our maps, how strong they are, and each for himself or in teams. The number that stands there at first is
// the most that this computer bears, and of one that is too much for it that is said before (strength.ts).

import { button } from '../../browser/page/fault.ts'
import { ofBrowser } from '../../browser/page/kept.ts'
import type { LargeMenu, PlacesOfMap } from '../../browser/page/largeseat.ts'
import { givenTo, LEVELS, optionOf } from '../../browser/page/levels.ts'
import type { Link } from '../../browser/link.ts'
import type { More } from '../../browser/page/more.ts'
import { type AskPlaces, PlacesPicture } from '../../browser/page/places.ts'
import { TEAMS, teamName } from '../../browser/page/manywords.ts'
import type { Asked, Choice } from './asked.ts'
import type { ToOffer } from './match.ts'
import { bears, type Computer, hasMemoryFor, keepNeeded, mostFor, timeOfWork, wordsFor } from './strength.ts'

const STYLE = `
  .fold > div > .large { display: grid; grid-template-columns: min(16rem, 40vw) minmax(11rem, max-content); gap: .3rem .9rem; align-items: start; margin-top: .2rem; padding-top: .5rem; border-top: max(1px, .05rem) solid #3b3a31 }
  .fold > div > .large[hidden] { display: none }
  .large > strong { grid-column: 1 / -1 }
  .large .choose { display: grid; gap: .35rem }
  .large .choose label { justify-content: space-between }
  .large .bears { margin: .2rem 0; max-width: 16rem; line-height: 1.35; color: var(--dim) }
  .large .bears.wrong { color: #ff9c7a }
  .large .begin { display: flex; align-items: center; gap: 1.2rem }
  .beside .large .begin .main { padding: .25rem 1.6rem; border-radius: .25rem; text-decoration: none }
  .fold > div:has(> .large:not([hidden])) { background: #131310f0 }
`
const KEY = 'generals-ts large match', PLAYED = 'generals-ts large played'
/** What he had the last time */
type Kept = Omit<Choice, 'me'>

const make = <K extends keyof HTMLElementTagNameMap>(name: K, className = '', text = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(name), { className, textContent: text })
function choice(title: string, options: readonly HTMLOptionElement[] = []): { select: HTMLSelectElement; label: HTMLLabelElement } {
  const select = make('select'), label = make('label', '', title)
  select.ariaLabel = title
  select.append(...options)
  label.append(select)
  return { select, label }
}

/** `begin`: it takes the place of the game that runs. */
export function offerMatch({ plate, open, say }: More, link: Link, ask: AskPlaces, threads: number, begin: (asked: Asked) => void): void {
  const computer: Computer = { work: null, threads, memory: (navigator as { deviceMemory?: number }).deviceMemory ?? null, played: ofBrowser.read<Computer['played']>(PLAYED) ?? {} }
  /** What was known before this page's match */
  const playedBefore = computer.played
  const block = make('div', 'large'), armies = choice('Armies'), map = choice('Map'), teams = choice('Teams')
  const level = choice('Computers', [new Option('Medium and Hard', ''), ...LEVELS.map(it => optionOf(it.level, it.name))]), words = make('p', 'bears')
  const picture = new PlacesPicture(place => {
    me = place + 1
    draw()
    mean()
  })
  const start = (watches: boolean): void => link.send('large match', { ...now(), me: watches ? 0 : me } satisfies Choice)
  const watch = button('Watch', () => start(true)), play = button('Play', () => start(false)), buttons = make('div', 'begin'), choose = make('div', 'choose')
  play.className = 'main'
  buttons.append(play, watch)
  choose.append(armies.label, map.label, level.label, teams.label, words, buttons)
  block.append(make('style', '', STYLE), make('strong', '', 'Large match'), picture.element, choose)
  block.hidden = true
  plate.append(block)

  let menu: LargeMenu | null = null, places: PlacesOfMap | null = null
  /** The place of whoever plays. All are worth the same. */
  let me = 1
  /** What he has chosen himself stays, whatever this computer turns out to bear. */
  let hasChosen = false
  const counts = (): number[] => [...new Set(menu!.maps.map(it => it.places))]
  const now = (): Kept => ({ count: Number(armies.select.value), map: map.select.value, level: level.select.value as Kept['level'], teams: Number(teams.select.value) })

  /** All of it for so many armies. `folder`: of the map, if it has room for them */
  const offer = (count: number, folder = map.select.value): void => {
    armies.select.replaceChildren(...counts().map(it => new Option(String(it), String(it), false, it === count)))
    const fit = menu!.maps.filter(it => it.places === count), chosen = fit.find(it => it.folder === folder) ?? fit[0]!
    map.select.replaceChildren(...fit.map(it => new Option(it.name, it.folder, false, it === chosen)))
    const before = Number(teams.select.value)
    teams.select.replaceChildren(...TEAMS.filter(it => it * 2 <= count).map(it => new Option(it === 0 ? 'None' : String(it), String(it), false, it === before)))
    if (me > count) me = 1
    show()
  }
  const show = (): void => {
    const { count, map: folder, teams: parts } = now(), { path } = menu!.maps.find(it => it.folder === folder)!
    words.textContent = `${wordsFor(count, counts(), computer)}${menu!.isOriginal ? ' So many play by the rules Optimized.' : ''}`
    words.classList.toggle('wrong', !bears(count, computer))
    watch.disabled = play.disabled = !hasMemoryFor(count, computer)
    level.select.title = givenTo(level.select.value)
    void ask({ path, teams: parts }).then(answer => {
      if (now().map !== folder || now().teams !== parts) return
      places = answer
      draw()
    })
  }
  const draw = (): void => {
    if (!places) return
    const { colors, teams } = places
    picture.show(places, place => ({
      color: colors[place]!, isMine: place === me - 1, isNear: teams.length > 0 && teams[place] === teams[me - 1],
      title: `${place === me - 1 ? 'You begin here' : `Begin as ${place + 1}`}${teams.length > 0 ? `. Team ${teamName(teams[place]!)}` : ''}`,
    }))
  }
  /** He has chosen something here in this menu, so its large button means this match, as long as he has it before him. The rows of the menu still say another one. */
  let isMeant = false
  const mean = (is = true): void => {
    isMeant = is
    link.send('large meant', is)
  }
  plate.parentElement!.addEventListener('toggle', () => { if (isMeant && !(plate.parentElement as HTMLDetailsElement).open) mean(false) })
  link.on('large meant', () => start(false))
  const choseSomething = (): void => {
    hasChosen = true
    mean()
    ofBrowser.set(KEY, JSON.stringify(now()))
  }
  armies.select.addEventListener('change', () => {
    offer(Number(armies.select.value))
    choseSomething()
  })
  for (const { select } of [map, level, teams]) select.addEventListener('change', () => {
    show()
    choseSomething()
  })

  /** At first what he had before, if there still is such a map, or else what this computer bears. */
  const begins = (): void => {
    const before = ofBrowser.read<Kept>(KEY), isThere = before !== null && menu!.maps.some(it => it.folder === before.map && it.places === before.count)
    if (isThere) {
      level.select.value = before.level
      teams.select.replaceChildren(new Option('', String(before.teams), false, true))
      hasChosen = true
    }
    offer(isThere ? before.count : mostFor(counts(), computer), isThere ? before.map : undefined)
    void timeOfWork().then(work => {
      computer.work = work
      console.info('large match', JSON.stringify(computer)) // For whoever asks why one number is offered and not another.
      if (menu) hasChosen ? show() : offer(mostFor(counts(), computer))
    })
  }
  link.on<LargeMenu | null>('large menu', said => {
    const before = menu
    menu = said && said.maps.length > 0 ? said : null
    block.hidden = menu === null
    const chosen = menu?.maps.find(it => it.path === menu!.chosen)
    say('large match', chosen ? `Up to ${chosen.places} armies` : '')
    if (!menu) {
      isMeant = false
      return
    }
    if (armies.select.value === '') begins()
    if (!chosen || chosen.path === before?.chosen) return before?.isOriginal === menu.isOriginal ? undefined : show()
    // Its window has eight rows. Whoever takes a map for more wants more, and finds them here.
    hasChosen = true
    offer(chosen.places, chosen.folder)
    if (isMeant) mean()
    if (before) open()
  })
  link.on<Asked>('large match', begin)
  link.on<ToOffer>('match needs', ({ armies, load, minutes }) => {
    computer.played = { ...computer.played, [armies]: keepNeeded(playedBefore[armies], { load, minutes }) }
    ofBrowser.set(PLAYED, JSON.stringify(computer.played))
  })
}

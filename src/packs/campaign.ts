// campaign.json5 of a pack: its missions in an order, with what stands before each, where it goes on when one is won, won early or lost, and what goes along. docs/campaigns.md is for people. Nothing in it is a rule of the game: the page
// makes an entry of the game's own list of campaigns of it (src/browser/page/campaign.ts).

import { Mistake, type Node } from './json5.ts'
import { tidy } from './words.ts'

export interface Briefing {
  /** What one reads before it. A line between two others that is empty stays. */
  readonly text: string
  /** Files in assets/, or '' */
  readonly picture: string
  readonly voice: string
}
export interface Carries {
  /** The name of a group whose living ones go along, '*' for all units of the player, or '' */
  readonly units: string
  readonly money: boolean
  readonly counters: readonly string[]
}
export interface Mission {
  /** Its word in the file */
  readonly key: string
  /** What people read */
  readonly name: string
  /** The folder in maps/ */
  readonly map: string
  readonly people: readonly [least: number, most: number]
  /** Several share one army, or each has his own. */
  readonly armies: 'one' | 'own'
  readonly briefing: Briefing
  /** Where it goes on: the word of another mission. '' behind a win is the end, and behind a loss the same mission again. */
  readonly won: string
  readonly early: string
  readonly lost: string
  readonly carries: Carries
}
export interface Campaign { readonly first: string; readonly missions: ReadonlyMap<string, Mission> }
export type Ending = 'won' | 'early' | 'lost'

/** When this flag of a mission's scripts is set, it was won early. */
export const EARLY = 'won early'
export const MOST_MISSIONS = 50
const LONGEST = { name: 80, text: 4000, group: 80 } as const, MOST_PEOPLE = 4
const KEY = /^[\p{L}\p{N}_ -]{1,40}$/u
const ARMIES: Record<string, Mission['armies']> = { 'one for all': 'one', 'each his own': 'own' }
const lines = (text: string): string => text.replace(/\r\n?/g, '\n').split('\n').map(tidy).join('\n').replace(/\n{3,}/g, '\n\n').trim()

/** Which mission comes then: the word of one, or '' when the campaign is over */
export function whereTo({ missions }: Campaign, key: string, ending: Ending): string {
  const mission = missions.get(key)
  return !mission ? '' : ending === 'lost' ? mission.lost || key : ending === 'early' ? mission.early || mission.won : mission.won
}
/** Those that nobody comes to, whatever happens */
export function unreached(campaign: Campaign): string[] {
  const seen = new Set([campaign.first])
  for (const key of seen) for (const ending of ['won', 'early', 'lost'] as const) {
    const next = whereTo(campaign, key, ending)
    if (next !== '') seen.add(next)
  }
  return [...campaign.missions.keys()].filter(key => !seen.has(key))
}

/** What stands in the file. `tell` hears of each mistake, and with one of them there is no campaign. `has` says whether a file is there, by its path in the pack. */
export function readCampaign(node: Node, tell: (text: string, line: number) => void, has: (path: string) => boolean): Campaign | null {
  let isWrong = false
  const wrong = (node: { line: number }, text: string): never => { throw new Mistake(node.line, text) }
  const attempt = (act: () => void): void => {
    try {
      act()
    } catch (error) {
      if (!(error instanceof Mistake)) throw error
      isWrong = true
      tell(error.message, error.line)
    }
  }
  const text = (node: Node, what: string, most: number = LONGEST.name): string => {
    const clean = node.is === 'text' ? tidy(node.text) : wrong(node, `${what} is a text in quotes`)
    return clean.length <= most ? clean : wrong(node, `${what} has ${most} letters at most`)
  }
  /** Reads each word of a group with what is here for it. */
  const words = (node: Node, what: string, readers: Record<string, (node: Node) => void>): void => {
    if (node.is !== 'group') return wrong(node, `${what} stands in { }`)
    for (const { name, line, value } of node.all) attempt(() => Object.hasOwn(readers, name) ? readers[name]!(value) : wrong({ line }, `${what} does not say "${name}". It says ${Object.keys(readers).join(', ')}`))
  }
  const asset = (node: Node, what: string, endings: RegExp): string => {
    const file = text(node, what, 120)
    if (file !== '' && !endings.test(file)) wrong(node, `${what} is a file that ends in ${endings.source.replace(/\W*\((.*)\).*/, '$1').replaceAll('|', ', ')}`)
    return file === '' || has(`assets/${file}`) ? file : wrong(node, `there is no assets/${file}`)
  }
  const missions = new Map<string, Mission>(), ways: { key: string; to: string; line: number }[] = []
  let first = ''
  const mission = (key: string, node: Node): void => {
    const made: { -readonly [K in keyof Mission]: Mission[K] } = { key, name: key, map: '', people: [1, 1], armies: 'one', briefing: { text: '', picture: '', voice: '' }, won: '', early: '', lost: '', carries: { units: '', money: false, counters: [] } }
    const way = (to: 'won' | 'early' | 'lost') => (node: Node): void => {
      made[to] = text(node, to, 40)
      if (made[to] !== '') ways.push({ key, to: made[to], line: node.line })
    }
    words(node, 'a mission', {
      name: node => void (made.name = text(node, 'name') || key),
      map: node => void (made.map = text(node, 'map', 100)),
      people: node => {
        const all = node.is === 'list' ? node.all : [node], [least, most = least] = all.map(one => one.is === 'number' && Number.isInteger(one.number) && one.number >= 1 && one.number <= MOST_PEOPLE ? one.number : wrong(one, `people is how many can play it, from 1 to ${MOST_PEOPLE}, as 2 or [1, 2]`))
        if (least === undefined || most! < least || all.length > 2) wrong(node, 'people is how many can play it, as 2 or [1, 2]')
        made.people = [least!, most!]
      },
      armies: node => void (made.armies = ARMIES[text(node, 'armies')] ?? wrong(node, `armies is ${Object.keys(ARMIES).map(word => `"${word}"`).join(' or ')}`)),
      briefing: node => {
        const briefing = { text: '', picture: '', voice: '' }
        words(node, 'a briefing', {
          text: node => {
            const said = node.is === 'text' ? [node] : node.is === 'list' ? node.all : wrong(node, 'the text of a briefing stands in quotes, or as several texts in [ ]')
            briefing.text = lines(said.map(one => one.is === 'text' ? one.text : wrong(one, 'each part of a briefing is a text in quotes')).join('\n'))
            if (briefing.text.length > LONGEST.text) wrong(node, `a briefing has ${LONGEST.text} letters at most`)
          },
          picture: node => void (briefing.picture = asset(node, 'the picture', /\.(png|jpg|jpeg|webp)$/i)),
          voice: node => void (briefing.voice = asset(node, 'the voice', /\.(ogg|mp3|wav)$/i)),
        })
        made.briefing = briefing
      },
      won: way('won'), early: way('early'), lost: way('lost'),
      carries: node => {
        const carries = { units: '', money: false, counters: [] as string[] }
        words(node, 'what goes along', {
          units: node => void (carries.units = node.is === 'yes' ? (node.yes ? '*' : '') : text(node, 'units', LONGEST.group)),
          money: node => void (carries.money = node.is === 'yes' ? node.yes : wrong(node, 'money is true or false')),
          counters: node => void (carries.counters = node.is === 'list' && node.all.length <= 50 ? node.all.map(one => text(one, 'a counter', LONGEST.group)) : wrong(node, 'counters is a list of 50 names at most, as ["houses"]')),
        })
        made.carries = carries
      },
    })
    if (made.map === '') made.map = made.name
    if (!has(`maps/${made.map}/`)) wrong(node, `there is no folder maps/${made.map}`)
    missions.set(key, made)
  }
  attempt(() => words(node, 'a campaign', {
    first: node => void (first = text(node, 'first', 40)),
    missions: node => {
      if (node.is !== 'group') return wrong(node, 'the missions stand in { }, each behind its word')
      if (node.all.length > MOST_MISSIONS) wrong(node, `a campaign has ${MOST_MISSIONS} missions at most`)
      for (const { name, line, value } of node.all) attempt(() => KEY.test(name) ? mission(name, value) : wrong({ line }, 'the word of a mission has 40 letters, digits and spaces at most'))
      first ||= node.all[0]?.name ?? ''
    },
  }))
  if (isWrong) return null
  attempt(() => { if (!missions.has(first)) wrong(node, missions.size === 0 ? 'there is no mission in it' : `first says "${first}", and there is no such mission`) })
  for (const { key, to, line } of ways) attempt(() => { if (!missions.has(to)) wrong({ line }, `"${key}" goes on with "${to}", and there is no such mission`) })
  return isWrong ? null : { first, missions }
}

/** The file for a campaign, as the editor writes it. What is as usual is not said. */
export function writeCampaign({ first, missions }: Campaign): string {
  const quoted = (text: string): string => JSON.stringify(text), word = (key: string): string => /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key) ? key : quoted(key)
  const group = (all: readonly (readonly [name: string, value: string | null])[]): string => `{ ${all.filter(([, value]) => value !== null).map(([name, value]) => `${name}: ${value}`).join(', ')} }`
  const or = (is: boolean, value: string): string | null => is ? value : null
  const mission = ({ key, name, map, people: [least, most], armies, briefing, won, early, lost, carries }: Mission): string => {
    const parts: [string, string | null][] = [
      ['name', quoted(name)], ['map', or(map !== name, quoted(map))], ['people', or(most > 1, least === most ? String(least) : `[${least}, ${most}]`)], ['armies', or(armies === 'own', '"each his own"')],
      ['briefing', or(briefing.text + briefing.picture + briefing.voice !== '', group([
        ['text', or(briefing.text !== '', briefing.text.includes('\n') ? `[\n${briefing.text.split('\n').map(line => `      ${quoted(line)},\n`).join('')}    ]` : quoted(briefing.text))],
        ['picture', or(briefing.picture !== '', quoted(briefing.picture))], ['voice', or(briefing.voice !== '', quoted(briefing.voice))],
      ]))],
      ['won', or(won !== '', quoted(won))], ['early', or(early !== '', quoted(early))], ['lost', or(lost !== '', quoted(lost))],
      ['carries', or(carries.units !== '' || carries.money || carries.counters.length > 0, group([
        ['units', or(carries.units !== '', carries.units === '*' ? 'true' : quoted(carries.units))], ['money', or(carries.money, 'true')], ['counters', or(carries.counters.length > 0, `[${carries.counters.map(quoted).join(', ')}]`)],
      ]))],
    ]
    return `  ${word(key)}: {\n${parts.filter(([, value]) => value !== null).map(([name, value]) => `    ${name}: ${value},\n`).join('')}  },\n`
  }
  return `// The missions of this campaign, and where each of them goes on.\n{\nfirst: ${quoted(first)},\nmissions: {\n${[...missions.values()].map(mission).join('')}},\n}\n`
}

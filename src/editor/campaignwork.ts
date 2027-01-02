// A campaign as it is made in the editor: its missions point at maps that lie in the browser, and its pictures and voices lie beside them. Here it becomes the files of a pack (docs/campaigns.md), and the other way round.

import { type Campaign, type Mission, MOST_MISSIONS, writeCampaign } from '../packs/campaign.ts'
import { CAMPAIGN, type Files, openPack, type Said } from '../packs/pack.ts'

type Bytes = Uint8Array<ArrayBuffer>
/** `map` is the number of its map in the browser. */
export interface DraftMission extends Omit<Mission, 'map'> { readonly map: string }
export interface Draft {
  readonly id: string
  readonly name: string
  readonly author: string
  readonly says: string
  /** Of the first game, and no longer playable with the other one */
  readonly isGenerals?: boolean
  /** Goes up each time that it is put out */
  readonly version: number
  /** In the order in which they stand in the list. The first one is where it begins. */
  readonly missions: readonly DraftMission[]
  /** Pictures and voices by their names in assets/ */
  readonly files: Readonly<Record<string, Bytes>>
  readonly changed: number
}
/** The files of a map's folder: its own one is called `folder`.map. */
export interface MapFolder { readonly title: string; files(folder: string): readonly { readonly name: string; readonly bytes: Uint8Array }[] }

/** What a path in a pack may be made of (whyNoPath in pack.ts) */
export const pathName = (title: string, usual: string): string => title.normalize('NFKD').replace(/[^A-Za-z0-9 ._-]+/g, '').replace(/^[^A-Za-z0-9_-]+|[^A-Za-z0-9_-]+$/g, '').replace(/\s+/g, ' ').slice(0, 40).trim() || usual
/** One that nobody has yet, by the way that computers compare names */
export function freePath(taken: Iterable<string>, wish: string): string {
  const all = new Set([...taken].map(name => name.toLowerCase())), [, stem = wish, ending = ''] = /^(.*?)(\.\w+)?$/.exec(wish) ?? []
  for (let n = 1; ; n++) { const name = n === 1 ? wish : `${stem} ${n}${ending}`; if (!all.has(name.toLowerCase())) return name }
}

/** Every mission can be led by several with one army (docs/together.md), so a new one is for one to four. */
const NONE: Omit<DraftMission, 'key' | 'name' | 'map'> = { people: [1, 4], armies: 'one', briefing: { text: '', picture: '', voice: '' }, won: '', early: '', lost: '', carries: { units: '', money: false, counters: [] } }
/** With one more mission at the end. Whoever won the last one comes to it. */
export function withMission(draft: Draft, name: string, map: string): Draft {
  if (draft.missions.length >= MOST_MISSIONS) throw new Error(`A campaign has ${MOST_MISSIONS} missions at most.`)
  const keys = new Set(draft.missions.map(({ key }) => key))
  let n = draft.missions.length + 1
  while (keys.has(`mission${n}`)) n++
  const key = `mission${n}`, last = draft.missions.length - 1
  return { ...draft, missions: [...draft.missions.map((one, at) => at === last && one.won === '' ? { ...one, won: key } : one), { ...NONE, key, name, map }] }
}
/** Without it, and whoever came to it comes to where it led. */
export function withoutMission(draft: Draft, key: string): Draft {
  const gone = draft.missions.find(one => one.key === key)
  if (!gone) return draft
  const next = (to: string): string => to === key ? (gone.won === key ? '' : gone.won) : to, or = (to: string): string => to === key ? '' : to
  return { ...draft, missions: draft.missions.filter(one => one !== gone).map(one => ({ ...one, won: next(one.won), early: or(one.early), lost: or(one.lost) })) }
}
/** One of them so many places further on. Who led to the next one in the list does so still, whichever that is now. */
export function withOrder(draft: Draft, key: string, by: number): Draft {
  const next = (all: readonly DraftMission[], one: DraftMission): string => all[all.indexOf(one) + 1]?.key ?? '', { missions } = draft, at = missions.findIndex(one => one.key === key), order = [...missions]
  order.splice(at + by, 0, ...order.splice(at, 1))
  return { ...draft, missions: order.map(one => (one.won === next(missions, one) ? { ...one, won: next(order, one) } : one)) }
}
export const withChange = (draft: Draft, key: string, change: Partial<DraftMission>): Draft => ({ ...draft, missions: draft.missions.map(one => one.key === key ? { ...one, ...change } : one) })
/** The files of it that a mission needs */
const usedFiles = ({ missions }: Draft): Set<string> => new Set(missions.flatMap(({ briefing: { picture, voice } }) => [picture, voice]).filter(name => name !== ''))

/** The pack, and what is wrong with it. `maps`: the folder for each number of a map */
export function packOfDraft(draft: Draft, maps: ReadonlyMap<string, MapFolder>): { files: Map<string, Bytes>; mistakes: Said[] } {
  const text = (words: string): Bytes => new TextEncoder().encode(words), files = new Map<string, Bytes>(), folders = new Map<string, string>()
  for (const { map } of draft.missions) {
    const folder = maps.get(map)
    if (!folder || folders.has(map)) continue
    const name = freePath(folders.values(), pathName(folder.title, 'Map'))
    folders.set(map, name)
    for (const file of folder.files(name)) files.set(`maps/${name}/${file.name}`, file.bytes as Bytes)
  }
  for (const name of usedFiles(draft)) if (draft.files[name]) files.set(`assets/${name}`, draft.files[name])
  const campaign: Campaign = { first: draft.missions[0]?.key ?? '', missions: new Map(draft.missions.map(mission => [mission.key, { ...mission, map: folders.get(mission.map) ?? mission.name }])) }
  const words: [string, string | number][] = [['name', draft.name], ['author', draft.author], ['version', draft.version], ['for', draft.isGenerals ? 'Generals' : 'Zero Hour'], ['says', draft.says || `A campaign of ${draft.missions.length} ${draft.missions.length === 1 ? 'mission' : 'missions'}.`]] // A pack with an address has to say something.
  files.set('pack.json5', text(`{\n${words.filter(([, value]) => value !== '').map(([word, value]) => `  ${word}: ${JSON.stringify(value)},\n`).join('')}}\n`))
  files.set(CAMPAIGN, text(writeCampaign(campaign)))
  return { files, mistakes: openPack(files).mistakes }
}

/** A pack that somebody opens in the editor, as his own draft. `keepMap` gives the number under which the browser has the map then. Null when it is no campaign, or broken. */
export function draftOfPack(given: Files, newId: () => string, keepMap: (title: string, files: readonly { name: string; bytes: Bytes }[]) => string): { draft: Draft | null; mistakes: Said[] } {
  const { pack, mistakes } = openPack(given)
  if (!pack?.campaign) return { draft: null, mistakes }
  const { missions, first } = pack.campaign, numbers = new Map<string, string>()
  const mapOf = (folder: string): string => numbers.get(folder) ?? numbers.set(folder, keepMap(folder, [...pack.maps].flatMap(([path, bytes]) => path.startsWith(`${folder}/`) ? [{ name: path.slice(folder.length + 1), bytes }] : []))).get(folder)!
  const all = [...missions.values()].sort((a, b) => Number(b.key === first) - Number(a.key === first)).map((mission): DraftMission => ({ ...mission, map: mapOf(mission.map) }))
  const draft: Draft = { id: newId(), name: pack.name, author: pack.author, says: pack.says, version: Number(pack.version) || 1, missions: all, files: {}, changed: Date.now(), ...pack.for === 'Generals' && { isGenerals: true } }
  return { draft: { ...draft, files: Object.fromEntries([...usedFiles(draft)].flatMap(name => pack.assets.has(name) ? [[name, pack.assets.get(name)!]] : [])) }, mistakes }
}

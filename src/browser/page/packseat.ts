// The pack that is played now, in the engine's worker: that of this page, or that of the room in which the player sits, which goes with the room. docs/pack-brand.md

import { G, type GameInfo, type LANRoomFile, readChanges } from '../../engine/all.ts'
import { SLOTS } from '../../net/protocol.ts'
import { type AtHand, showTitle, wear } from '../../packs/looks.ts'
import { playRoom, playSkirmish } from '../../packs/playas.ts'
import type { Link } from '../link.ts'
import { storeZip } from '../../formats/zip.ts'
import type { PackWish } from './brand.ts'
import { isOfMap } from './ownmap.ts'
import { campaignOf } from './story.ts'
import { type Heard, makeReady, mountMaps, openHere, type PackHere, rulesOf, type SaidBefore } from './packwork.ts'

type Bytes = Uint8Array<ArrayBuffer>

/** What the page hears of it: why it cannot be played, or '', and what is left out of it */
export interface PackSaid {
  name: string
  why: string
  said: { file: string; line: number; text: string }[]
  /** Its sum, its logo, and its file when it has come over a room: the page keeps that. */
  sum?: string
  logo?: Bytes | undefined
  file?: Bytes
  /** He has opened it himself from his disk, and reads what is said of it. */
  isOwn?: boolean
}

interface Worn { here: PackHere; hand: AtHand; file: Bytes; rules: { list: string; pro: string } }

export class PackSeat {
  private readonly link: Link
  private worn: Worn | null = null
  /** Of this page: it comes back when the room of another one is left. */
  private own: Worn | null = null
  private isBusy = false
  /** The game or the room that has it already: whoever takes it out there again has his way. */
  private taken: unknown = null
  private readonly listening = new Map<number, (heard: Heard | null) => void>()
  private sounds = 0
  /** Who waits for a pack, by the number of his wish: of two the page may answer the later one first, or the first one never, when nobody presses its button. */
  private readonly coming = new Map<number, (file: Bytes | null) => void>()
  private wishes = 0
  /** Hears which one is played now, or null. */
  onPut: (here: PackHere | null) => void = () => {}

  constructor(link: Link) {
    this.link = link
    link.on<{ id: number; heard: Heard | null }>('heard', ({ id, heard }) => {
      this.listening.get(id)?.(heard)
      this.listening.delete(id)
    })
    link.on<{ id: number; file: Bytes | null }>('pack comes', ({ id, file }) => {
      this.coming.get(id)?.(file)
      this.coming.delete(id)
    })
    // One that somebody has on his own disk, as its author while he makes it.
    link.on<Blob>('open pack', async file => this.open(new Uint8Array(await file.arrayBuffer()), '', undefined, true))
  }
  private tell(said: PackSaid): void { this.link.send('pack', said) }

  /** That of this page, once the engine is there. Without it, and when something is wrong with it, the game is played as it is. */
  async open(file: Bytes, address: string, before?: SaidBefore, isOwn = false): Promise<void> {
    let name = before?.name ?? ''
    try {
      const here = await openHere(file, address, before)
      ;({ name } = here.pack)
      this.own = await this.prepare(here, file, rulesOf(here))
      this.taken = null
      this.put(this.own, { isOwn })
    } catch (error) {
      console.warn(error)
      this.tell({ name, why: (error as Error).message, said: [], isOwn })
    }
  }
  private async prepare(here: PackHere, file: Bytes, rules: Worn['rules']): Promise<Worn> {
    const hand = await makeReady(here, rules.list, sound => new Promise(resolve => {
      this.listening.set(++this.sounds, resolve)
      this.link.send('hear', { id: this.sounds, sound })
    }))
    return { here, hand, file, rules }
  }
  private put(worn: Worn | null, more: Partial<PackSaid> = {}): void {
    this.worn = worn
    mountMaps(worn?.here ?? null)
    this.onPut(worn?.here ?? null)
    wear(worn?.hand ?? null)
    if (!worn) return this.tell({ name: '', why: '', said: [] })
    const { here: { pack, brand, mark, said }, hand } = worn
    showTitle(hand, brand.title)
    this.tell({ name: pack.name, why: '', said, sum: mark.sum, logo: pack.assets.get(brand.logo), ...more })
  }

  /** How a room gets its pack to everybody */
  readonly ofRoom: NonNullable<typeof LANRoomFile.pack> = {
    has: sum => this.worn?.here.mark.sum.startsWith(sum) ?? false,
    bytes: () => this.worn!.file,
    word: () => ` ${this.worn!.here.brand.colors.mark}`,
    listOf: campaign => (this.worn && campaign === campaignOf(this.worn.here) ? this.worn.rules.list : ''),
    take: async (bytes, list) => {
      const { name, version, pack: mark } = readChanges(list)!, file = new Uint8Array(bytes)
      this.isBusy = true
      try {
        const here = await openHere(file, mark!.address, { name, version, sum: mark!.sum })
        // The host's list holds, and nobody reads the rules again: they have names of things in his language.
        this.put(await this.prepare(here, file, { list, pro: '' }), { file })
      } finally {
        this.isBusy = false
      }
    },
    get: async list => {
      const changes = readChanges(list)
      const file = changes?.pack ? await new Promise<Bytes | null>(resolve => {
        this.coming.set(++this.wishes, resolve)
        this.link.send('get pack', { id: this.wishes, ...changes.pack!, name: changes.name, size: Number(G.TheLAN?.m_lobby.room?.values.get('pack')?.split(' ')[1]) } satisfies PackWish)
      }) : null
      if (file) await this.ofRoom.take(file, list)
      return file !== null
    },
  }

  /** All that lies in the folder of this map, as one file, when it is one of the pack's: for the machine that plays a match for all */
  packMap(map: string): Promise<Uint8Array> | null {
    const [, folder] = /^maps\\([^\\]+)\\/i.exec(map) ?? [], maps = [...this.worn?.here.pack.maps ?? []]
    const files = maps.flatMap(([path, content]) => (folder !== undefined && path.toLowerCase().startsWith(`${folder.toLowerCase()}/`) ? [{ name: path.slice(folder.length + 1), content }] : [])).filter(({ name }) => isOfMap(name) && !/^mapcache\.ini$/i.test(name))
    return files.length === 0 ? null : Promise.resolve(storeZip(files))
  }

  /** Between two frames. `game`: that of the menu which is open, a skirmish or a room, or null */
  look(game: GameInfo | null): void {
    const room = G.TheLAN?.m_lobby.room ?? null, { worn } = this
    if (worn !== this.own && !this.isBusy && !(worn && room?.values.get('pack')?.startsWith(worn.here.mark.sum.slice(0, 16))) && (game || !G.TheGameLogic!.isInGame() || G.TheGameLogic!.isInShellGame())) this.put(this.own)
    if (!game) {
      // Each opening of the menu of a skirmish is a new beginning, and a room one until it is left.
      if (!G.TheLAN) this.taken = null
      return
    }
    this.take(game)
    const now = this.worn?.here
    if (G.TheLAN && now?.pack.play.allied && readChanges(game.getBalance())?.pack?.sum === now.mark.sum) this.allyWithAll()
  }
  /** Whoever makes a game on the page of a pack plays that pack. */
  private take(game: GameInfo): void {
    const { own } = this, lan = G.TheLAN, place = lan ? lan.AmIHost() && lan.hasSettings() ? lan.m_lobby.room?.code : null : game
    if (!own || this.worn !== own || !place || place === this.taken) return
    this.taken = place
    const { here: { pack: { play, name } }, rules: { list, pro } } = own, missing = lan ? playRoom(play) : playSkirmish(play)
    if (missing !== '') this.tell({ name, why: '', said: [{ file: 'pack.json5', line: 1, text: `there is no map "${missing}", neither in maps/ nor in the game` }] })
    if (lan) {
      if (pro !== '') lan.RequestGameSetting('pro', pro)
      lan.RequestBalance(list)
    } else {
      if (pro !== '') game.setProRules(pro)
      game.setBalance(list)
    }
  }
  /** In a room each chooses his own team. */
  private allyWithAll(): void {
    const { room } = G.TheLAN!.m_lobby
    if (!room || room.phase !== 'room' || room.me >= SLOTS) return
    for (const { place, kind, values } of room.seats) if ((place === room.me || (kind === 'computer' && room.me === room.host)) && values.get('team') !== '0') G.TheLAN!.RequestChoice(place, 'team', 0)
  }
}

// What a letter tells of what can be seen or heard and is no thing (KIND in src/seen/kinds.ts), as words of rust/engine/src/twins.rs: src/rust/logic.ts shows them as it shows those of the Rust engine.

import { G } from '../engine/all.ts'
import { KIND, NAMED, textsOf } from '../seen/kinds.ts'
import type { Heard } from '../seen/letter.ts'
import type { Out } from './out.ts'

/** `Says` in twins.rs */
const SAY = {
  SHOT: 1, BURST: 2, HIT: 3, DIED: 4, EFFECT: 5, SOUND: 6, MESSAGE: 7, EVA: 8, FLOATING: 10, LASER: 11, PARTICLES: 12, LOOP: 13, ANIMATION: 14, FLASH: 15, SCRIPT: 16, UPLINK: 17, RADAR: 18, STREAM: 19, GRID: 21, ANIMATION_AT: 22, MISC_SOUND: 23, HEALED: 24, DETECTED: 25, PING: 26,
  ICON: 27, SUB_OBJECTS: 28, SMOKE: 30, SMOKE_ENDS: 31, SCORCH: 32, TINT: 33, OFFSET: 34, DESELECTED: 35, DEBRIS: 36, FADE: 37, DONE: 40, HIDDEN: 50, ONCE: 51, DECAL: 60, DECAL_ENDS: 61, DECAL_MOVES: 62, SELECTED: 63, STRAFED: 64, PARTICLES_AT: 65, WAVE: 66, ROPE: 67, ROPES_FALL: 68,
  GUNS: 29, SWAY: 38,
} as const
/** Words of a gun at a window: which, does it flash, its angle, and where it is from the middle of the house */
const GUN = 6
/** No thing has such a number. */
const NOBODYS = 0x40000000

/** What is here now, for whoever tells of it. */
export interface Scene {
  /** The number of the thing with this name, or 0 */
  idOf(name: number): number
  placeOf(id: number): { x: number; y: number; z: number } | null
  text(number: number): string
  /** The place of this weapon among those that the page knows by numbers */
  weaponOf(name: string): number
  /** The place of a script among all that the page has, by its side and its place there, or -1 */
  scriptOf(side: number, number: number): number
  /** An action of a script speaks of counters, which stand so. */
  counted(script: number, isFalse: boolean, place: number, numbers: readonly number[]): void
  /** A superweapon stands: the player whose it is, and the number of its template */
  onSuperweapon(owner: number, look: number): void
}

/** What can be seen or heard and is no thing. False: this page does not know it, or has nothing to show. */
export function sayHeard(event: Heard, out: Out, scene: Scene): boolean {
  const { kind, number, things, more, end } = event, text = NAMED.has(kind) ? scene.text(number) : '', terrain = G.TheTerrainLogic!
  /** Its kind, and that it is for whoever sits here: the host has sent it to nobody else. */
  const begins = (kind: number): void => out.all([kind, 0, 0])
  const id = (at: number): number => (things[at] === undefined || things[at]! < 0 ? 0 : scene.idOf(things[at]!)), who = id(0)
  const at = (place: readonly [number, number, number]): void => out.place(place[0], place[1], terrain.getGroundHeight(place[0], place[1]) + place[2])
  const his = who ? scene.placeOf(who) : null
  const here = (): void => { if (his) out.place(his.x, his.y, his.z); else at([event.x, event.y, event.high]) }
  const there = (): void => { if (end) at(end); else here() }
  // A circle on the ground of somebody who is not seen is known by where it lies.
  const whose = (): number => id(1) || NOBODYS + Math.round(event.x) * 0x1000 + Math.round(event.y)
  const ints = (...from: number[]): void => { for (const n of from) out.int(more[n] ?? 0) }
  // Of somebody who is not here any more there is nothing to show.
  const needsHim = things.length > 0 && things[0]! >= 0 && !who
  if (needsHim || (NAMED.has(kind) && text === '' && kind !== KIND.LASER)) return false
  switch (kind) {
    case KIND.EFFECT: case KIND.SOUND:
      begins(kind === KIND.EFFECT ? SAY.EFFECT : SAY.SOUND)
      out.int(who)
      here()
      out.text(text)
      if (kind === KIND.SOUND) out.int(0) // Whose it is no letter says yet.
      return true
    case KIND.SHOT:
      begins(SAY.SHOT)
      out.int(who)
      out.int(scene.weaponOf(text))
      ints(0, 1)
      out.int(id(1))
      there()
      return true
    case KIND.BURST:
      begins(SAY.BURST)
      out.int(id(1))
      out.int(scene.weaponOf(text))
      here()
      return true
    case KIND.HIT:
      begins(SAY.HIT)
      out.int(who)
      out.int(id(1))
      out.int(number)
      out.real(1)
      return true
    case KIND.DIED:
      begins(SAY.DIED)
      out.int(who)
      out.int(id(1))
      ints(0)
      out.int(number)
      return true
    case KIND.MESSAGE:
      begins(SAY.MESSAGE)
      out.text(text)
      return true
    case KIND.FLOATING:
      begins(SAY.FLOATING)
      ints(0, 1)
      here()
      out.text(text)
      return true
    case KIND.MISC_SOUND:
      begins(SAY.MISC_SOUND)
      out.int(who)
      out.text(text)
      return true
    case KIND.ICON:
      begins(SAY.ICON)
      here()
      out.real((more[0] ?? 0) / 64)
      out.real((more[1] ?? 0) / 64)
      out.text(text)
      return true
    case KIND.DECAL:
      begins(SAY.DECAL)
      out.int(whose())
      ints(0, 1)
      here()
      out.real(more[2] ?? 0)
      out.real((more[3] ?? 0) / 1024)
      out.real((more[4] ?? 0) / 1024)
      ints(5, 6, 7, 8)
      out.text(text)
      return true
    case KIND.GRID:
      begins(SAY.GRID)
      out.int(who)
      ints(0)
      out.real(more[1] ?? 0)
      out.real(more[2] ?? 0)
      ints(3)
      return true
    case KIND.PARTICLES_AT:
      begins(SAY.PARTICLES_AT)
      for (let n = 0; n < 12; n++) out.real(n % 4 === 3 ? [event.x, event.y, terrain.getGroundHeight(event.x, event.y) + event.high][n >> 2]! : (more[n - (n >> 2)] ?? 0) / 1024)
      out.text(text)
      return true
    case KIND.SUB_OBJECTS: {
      // How many are shown, and then the names, those that are hidden too.
      const names = textsOf(more, 1), shown = more[0] ?? 0
      begins(SAY.SUB_OBJECTS)
      out.int(who)
      for (const list of [names.slice(0, shown), names.slice(shown)]) {
        out.int(list.length)
        for (const name of list) out.text(name)
      }
      return true
    }
    case KIND.DEBRIS:
      begins(SAY.DEBRIS)
      out.int(who)
      ints(0, 1)
      for (const name of textsOf(more, 2)) out.text(name)
      return true
    case KIND.FADE:
      begins(SAY.FADE)
      out.int(who)
      ints(0, 1)
      return true
    case KIND.SCRIPT: {
      const script = scene.scriptOf(more[3] ?? -1, number)
      if (script < 0) return false
      scene.counted(script, more[0] === 1, more[1] ?? 0, more.slice(4))
      begins(SAY.SCRIPT)
      out.int(script)
      ints(0, 1)
      for (let n = 0; n < 3; n++) out.int(0)
      ints(2)
      return true
    }
    case KIND.WAVE: case KIND.ANIMATION_AT:
      begins(kind === KIND.WAVE ? SAY.WAVE : SAY.ANIMATION_AT)
      out.int(who)
      ints(0)
      return true
    case KIND.EVA:
      begins(SAY.EVA)
      out.int(number)
      return true
    case KIND.LASER:
      begins(SAY.LASER)
      for (let n = 1; n < 4; n++) out.int(id(n))
      here()
      there()
      out.text(text)
      return true
    case KIND.STREAM:
      begins(SAY.STREAM)
      for (let n = 0; n < 4; n++) out.int(id(n))
      there()
      return true
    case KIND.PARTICLES:
      begins(SAY.PARTICLES)
      out.int(who)
      ints(0)
      out.place((more[1] ?? 0) / 64, (more[2] ?? 0) / 64, (more[3] ?? 0) / 64)
      out.text(text)
      return true
    case KIND.LOOP: case KIND.ONCE:
      begins(kind === KIND.LOOP ? SAY.LOOP : SAY.ONCE)
      out.int(who)
      if (kind === KIND.LOOP) ints(0)
      out.text(text)
      return true
    case KIND.ANIMATION:
      begins(SAY.ANIMATION)
      out.int(who)
      ints(0, 1)
      return true
    case KIND.FLASH:
      begins(SAY.FLASH)
      out.int(who)
      out.int(id(1))
      return true
    case KIND.UPLINK:
      begins(SAY.UPLINK)
      out.int(who)
      out.int(number)
      ints(0, 1)
      there()
      return true
    case KIND.SMOKE:
      begins(SAY.SMOKE)
      out.int(who)
      ints(0)
      out.place((more[1] ?? 0) / 64, (more[2] ?? 0) / 64, (more[3] ?? 0) / 64)
      out.text(text)
      return true
    case KIND.SMOKE_ENDS:
      begins(SAY.SMOKE_ENDS)
      out.int(who)
      ints(0, 1)
      return true
    case KIND.DECAL_ENDS:
      begins(SAY.DECAL_ENDS)
      out.int(whose())
      ints(0)
      return true
    case KIND.DECAL_MOVES:
      begins(SAY.DECAL_MOVES)
      out.int(id(1))
      ints(0)
      here()
      return true
    case KIND.STRAFED:
      begins(SAY.STRAFED)
      here()
      out.text(text)
      return true
    case KIND.SCORCH:
      begins(SAY.SCORCH)
      here()
      out.real(more[0] ?? 0)
      return true
    case KIND.TINT:
      begins(SAY.TINT)
      out.int(who)
      out.int(number)
      ints(0)
      return true
    case KIND.SELECTED: case KIND.DESELECTED: case KIND.HEALED:
      begins(kind === KIND.SELECTED ? SAY.SELECTED : kind === KIND.HEALED ? SAY.HEALED : SAY.DESELECTED)
      out.int(who)
      return true
    case KIND.OFFSET:
      begins(SAY.OFFSET)
      out.int(who)
      out.place((more[0] ?? 0) / 64, (more[1] ?? 0) / 64, (more[2] ?? 0) / 64)
      return true
    case KIND.HIDDEN:
      begins(SAY.HIDDEN)
      out.int(who)
      ints(0)
      return true
    case KIND.RADAR:
      begins(SAY.RADAR)
      out.int(number)
      out.int(id(1))
      here()
      return true
    case KIND.DONE:
      // A superweapon stands: whose, and which kind. Where it is nobody is told.
      if (things.length === 0) {
        scene.onSuperweapon(more[0] ?? 0, more[1] ?? 0)
        return false
      }
      begins(SAY.DONE)
      out.int(number)
      out.int(who)
      out.int(id(1))
      ints(0)
      return true
    case KIND.ROPE:
      begins(SAY.ROPE)
      out.int(who)
      out.int(number)
      at([event.x, event.y, event.high])
      out.real((more[0] ?? 0) / 64)
      out.real((more[1] ?? 0) / 64)
      return true
    case KIND.ROPES_FALL:
      begins(SAY.ROPES_FALL)
      out.int(who)
      ints(0)
      return true
    case KIND.SWAY:
      begins(SAY.SWAY)
      out.int(who)
      out.real((more[0] ?? 0) / 1024)
      out.real((more[1] ?? 0) / 1024)
      return true
    case KIND.GUNS: {
      if (!his) return false
      const count = Math.floor(more.length / GUN)
      begins(SAY.GUNS)
      out.int(who)
      out.int(count)
      for (let n = 0; n < count; n++) {
        const gun = more.slice(GUN * n, GUN * n + GUN) as [number, number, number, number, number, number]
        out.int(gun[0])
        out.int(gun[1])
        out.real(gun[2] / 1024)
        out.place(his.x + gun[3] / 64, his.y + gun[4] / 64, his.z + gun[5] / 64)
      }
      return true
    }
    case KIND.DETECTED:
      begins(SAY.DETECTED)
      out.int(who)
      out.int(number)
      return true
    case KIND.PING:
      begins(SAY.PING)
      out.int(who)
      out.int(things.length - 1)
      for (let n = 1; n < things.length; n++) out.int(id(n))
      return true
    default: return false
  }
  }

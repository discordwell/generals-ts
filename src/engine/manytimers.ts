// Ours and not translated: the timers of superweapons at the edge of the screen when there are more of them than places. The original shows the first few, in the order of players, and three dots for the rest. Here those of one player and
// one kind share a line, with how many they are and when the first of them is ready; the soonest stands on top, and the last line says how many timers are left out. Only in Optimized: Original shows what the original shows.

import { format, type DisplayString, G, GameMakeColor, type InGameUI, isPowerForbidden, LOGICFRAMES_PER_SECOND, ObjectStatusTypes, type SuperweaponInfo } from './all.ts'

interface Group { player: number; name: string; count: number; isReady: boolean; readyFrame: number; color: number }
interface Font { name: string; size: number; isBold: boolean }

const BLACK = GameMakeColor(0, 0, 0, 255), GREY = GameMakeColor(200, 200, 200, 255)

/** Two words and what they say now: a text is laid out anew only when it is another. */
class Line {
  private readonly name: DisplayString = G.TheDisplayStringManager!.newDisplayString()!
  private readonly time: DisplayString = G.TheDisplayStringManager!.newDisplayString()!
  private said = ''

  say(name: string, time: string, font: Font): void {
    const all = `${name}\n${time}\n${font.name}\n${font.size}\n${font.isBold}`
    if (all === this.said) return
    this.said = all
    const made = G.TheFontLibrary!.getFont(font.name, G.TheGlobalLanguageData!.adjustFontSize(font.size), font.isBold)
    for (const [string, text] of [[this.name, name], [this.time, time]] as const) {
      string.setFont(made)
      string.setText(text)
    }
  }
  draw(x: number, y: number, color: number): void {
    this.name.draw(x - this.name.getWidth(), y, color, BLACK)
    this.time.draw(x, y, color, BLACK)
  }
  destroy(): void {
    G.TheDisplayStringManager!.freeDisplayString(this.name)
    G.TheDisplayStringManager!.freeDisplayString(this.time)
  }
}

export class ManyTimers {
  private readonly lines: Line[] = []
  private groups: Group[] = []
  private timers = 0

  /** Whether there are more than places. Then they are drawn here, and not one by one. */
  look(superweapons: readonly ReadonlyMap<string, readonly SuperweaponInfo[]>[], places: number, clockOf: InGameUI['m_clockOf'] = null): boolean {
    this.groups = []
    this.timers = 0
    for (const [player, kinds] of superweapons.entries()) {
      for (const [name, list] of kinds) {
        let group: Group | null = null
        for (const info of list) {
          if (info.m_hiddenByScript || info.m_hiddenByScience) continue
          const power = info.getSpecialPowerTemplate(), thing = clockOf ? null : G.TheGameLogic!.findObjectByID(info.m_id)
          if (!clockOf && (!thing || thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || isPowerForbidden(thing, power))) continue
          const module = clockOf ? clockOf(info) : thing!.getSpecialPowerModule(power)
          if (!module) continue
          if (!group) this.groups.push(group = { player, name, count: 0, isReady: false, readyFrame: 0xffffffff, color: info.m_color })
          group.count++
          group.isReady ||= module.isReady()
          group.readyFrame = Math.min(group.readyFrame, module.getReadyFrame())
          // All buildings of a player share the clock of this one.
          if (power!.isSharedNSync()) break
        }
        this.timers += group?.count ?? 0
      }
    }
    return this.timers > places
  }

  draw(x: number, y: number, height: number, places: number, frame: number, normal: Font, ready: Font, flash: number): void {
    // Those of the player here stand before all others, and sorting keeps the order of players among equals.
    const me = G.ThePlayerList?.getLocalPlayer()?.getPlayerIndex(), isMine = ({ player }: Group): number => Number(player === me)
    const sorted = this.groups.sort((a, b) => isMine(b) - isMine(a) || Number(b.isReady) - Number(a.isReady) || (a.isReady ? 0 : a.readyFrame - b.readyFrame)), shown = sorted.length > places ? sorted.slice(0, Math.max(0, places - 1)) : sorted
    const rest = this.timers - shown.reduce((sum, it) => sum + it.count, 0)
    const line = (at: number): Line => (this.lines[at] ??= new Line())
    for (const [at, { name, count, isReady, readyFrame, color }] of shown.entries()) {
      const seconds = readyFrame < frame ? 0 : Math.trunc((readyFrame - frame) / LOGICFRAMES_PER_SECOND), minutes = Math.trunc(seconds / 60), label = G.TheGameText!.fetch(`GUI:${name}`)
      line(at).say(count > 1 ? `${label} x${count}: ` : `${label}: `, format('%d:%2.2d', minutes, seconds - minutes * 60), isReady ? ready : normal)
      line(at).draw(x, y + at * height, isReady && flash !== 0 ? flash : color)
    }
    if (rest > 0) {
      line(shown.length).say('... ', `+${rest}`, normal)
      line(shown.length).draw(x, y + shown.length * height, GREY)
    }
  }

  clear(): void {
    for (const line of this.lines.splice(0)) line.destroy()
  }
}

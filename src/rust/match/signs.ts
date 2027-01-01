// The number of each in a match of many armies: at his base, at the one whom the mouse points at, and on the radar around the mouse.

import { Coord3D, type DisplayString, Drawable, G, GameMakeColor, ICoord2D, type Object as Thing, ref, shownColor, W3DRadar } from '../../engine/all.ts'
import type { Member, Tally } from './tally.ts'

const DARK = GameMakeColor(0, 0, 0, 255), PLATE = GameMakeColor(0, 0, 0, 170)
/** Pixels of a picture that is 900 high */
const AT_BASE = 20, AT_UNIT = 12, ON_RADAR = 9
/** So far around the mouse the radar names them: a part of its width. */
const LENS = 0.17

const width = ref(0), height = ref(0), cell = new ICoord2D(), at = new ICoord2D()

export class Signs {
  private readonly texts = new Map<string, DisplayString>()
  private readonly tally: Tally
  private readonly placeOf: (member: Member) => { x: number; y: number } | null
  /** Who has hit something of the player's, and when: he bears his number for a moment. */
  private readonly attackers = new Map<number, number>()

  /** They are drawn no more. */
  readonly end: () => void

  /** `placeOf`: where his base is, if the one who sits here may know it. */
  constructor(tally: Tally, placeOf: (member: Member) => { x: number; y: number } | null) {
    this.tally = tally
    this.placeOf = placeOf
    const signs = this, { drawIconUI } = Drawable.prototype
    Drawable.prototype.drawIconUI = function () {
      drawIconUI.call(this)
      const thing = this.getObject()
      if (thing) signs.onThing(this, thing)
    }
    const radar = G.TheRadar as W3DRadar, { drawIcons } = radar
    this.end = () => {
      Drawable.prototype.drawIconUI = drawIconUI
      Reflect.deleteProperty(radar, 'drawIcons')
    }
    radar.drawIcons = (x, y, width, height) => {
      drawIcons.call(radar, x, y, width, height)
      this.onRadar(radar, x, y, width, height)
    }
  }

  attacks(thing: Thing): void {
    if (this.attackers.size > 200) this.attackers.clear()
    this.attackers.set(thing.getID(), performance.now())
  }

  private onThing(drawable: Drawable, thing: Thing): void {
    const member = this.tally.of(thing.getControllingPlayer())
    if (!member) return
    const isBase = thing.getID() === member.sign, isMeant = G.TheInGameUI!.getMousedOverDrawableID() === drawable.getID()
    const isAttacking = performance.now() - (this.attackers.get(thing.getID()) ?? -Infinity) < 3000
    if (!isBase && !isMeant && !isAttacking) return
    const bar = drawable.placeOfHealthBar()
    if (bar) this.write(member, isBase ? AT_BASE : AT_UNIT, (bar.lo.x + bar.hi.x) / 2, bar.lo.y)
  }

  /** With the middle of its lower edge there */
  private write(member: Member, size: number, x: number, y: number): void {
    const text = this.text(member.number, size), unit = this.unit
    text.getSize(width, height)
    const left = Math.round(x - width.value / 2), top = Math.round(y - height.value - 3 * unit), rim = Math.round(4 * unit), colour = shownColor(member.player.getPlayerColor()) & 0xffffff
    G.TheDisplay!.drawFillRect(left - rim, top - 1, width.value + 2 * rim, height.value + 2, PLATE)
    G.TheDisplay!.drawFillRect(left - rim, top + height.value + 1, width.value + 2 * rim, Math.max(2, Math.round(2 * unit)), paint(colour))
    text.draw(left, top, paint(brighter(colour)), DARK)
  }

  private onRadar(radar: W3DRadar, x: number, y: number, across: number, down: number): void {
    const mouse = G.TheMouse!.getMouseStatus().pos, size = Math.min(across, down)
    if (mouse.x < x || mouse.y < y || mouse.x > x + across || mouse.y > y + down) return
    for (const member of this.tally.alive) {
      const place = this.placeOf(member)
      if (!place || !radar.worldToRadar(new Coord3D(place.x, place.y, 0), cell)) continue
      radar.radarToPixel(cell, at, x, y, across, down)
      if (Math.hypot(at.x - mouse.x, at.y - mouse.y) < LENS * size) this.write(member, ON_RADAR, at.x, at.y - 2)
    }
  }

  private get unit(): number { return G.TheDisplay!.getHeight() / 900 }
  private text(number: number, size: number): DisplayString {
    const points = Math.round(size * this.unit), name = `${number} ${points}`
    let text = this.texts.get(name)
    if (!text) {
      this.texts.set(name, (text = G.TheDisplayStringManager!.newDisplayString()!))
      text.setFont(G.TheFontLibrary!.getFont('Arial', points, true))
      text.setText(String(number))
    }
    return text
  }
}

const paint = (colour: number): number => GameMakeColor(colour >> 16, colour >> 8 & 255, colour & 255, 255)
/** A dark colour cannot be read on the plate. */
function brighter(colour: number): number {
  const parts = [colour >> 16, colour >> 8 & 255, colour & 255], light = 0.299 * parts[0]! + 0.587 * parts[1]! + 0.114 * parts[2]!, part = Math.max(0, (130 - light) / 255)
  return parts.reduce((sum, it) => sum << 8 | Math.round(it + (255 - it) * part), 0)
}

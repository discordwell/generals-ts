// What a pack says of itself: its name, its author, one sentence, and its look, for the page that it opens, its rooms and its loading screen. It is a stranger's word, so all of it is shown as text, its colours have to be readable, and it
// cannot call itself Electronic Arts.

import { isAsset } from './assets.ts'
import { type Entry, Mistake, type Node } from './json5.ts'

/** #rrggbb */
export interface Colors {
  /** Of the large button and of what is marked */
  mark: string
  /** Of the words */
  ink: string
  /** Behind them */
  back: string
}
export interface Brand {
  /** Files below assets/, or '' */
  logo: string
  title: string
  colors: Colors
  /** In the menu, and in battle one after the other */
  theme: string
  music: readonly string[]
}
/** As the page has them without any pack */
export const USUAL: Colors = { mark: '#e2a63b', ink: '#ece8dc', back: '#131310' }
export const NO_BRAND: Brand = { logo: '', title: '', colors: USUAL, theme: '', music: [] }

/** WCAG 2.2, 1.4.3 */
const LEAST = 4.5
const light = (color: string): number => {
  const [r, g, b] = [1, 3, 5].map(at => {
    const c = parseInt(color.slice(at, at + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (a: string, b: string): number => {
  const [dark, bright] = [light(a), light(b)].sort((a, b) => a - b) as [number, number]
  return (bright + 0.05) / (dark + 0.05)
}
/** What is written on such a colour */
export const inkOn = (color: string): string => (contrast(color, '#15120a') >= contrast(color, '#ffffff') ? '#15120a' : '#ffffff')

/** A short text without letters that nobody sees, or that turn the line around */
export function shortText({ name, line, value }: Entry, most: number): string {
  const text = value.is === 'text' ? value.text : value.is === 'number' ? String(value.number) : null
  const clean = text?.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim() ?? ''
  if (clean === '' || clean.length > most) throw new Mistake(line, `${name} is a text of 1 to ${most} letters`)
  return clean
}
/** The guidelines of Electronic Arts for mods, and nobody shall take a pack for theirs. */
const THEIRS = /electronic\s*arts|\bEA\b|westwood/i
export function ownName(entry: Entry, most = 60): string {
  const text = shortText(entry, most)
  if (THEIRS.test(text.normalize('NFKC'))) throw new Mistake(entry.line, `${entry.name}: a pack cannot go by the name of Electronic Arts`)
  return text
}

/** `brand: { logo: "logo.png", title: "title.jpg", colors: { mark: "#7fd1ff", ink: "#f4f1ff", back: "#15122b" }, theme: "theme.ogg", music: ["a.ogg", "b.ogg"] }` */
export function readBrand(node: Node, tell: (mistake: Mistake) => void): Brand {
  if (node.is !== 'group') throw new Mistake(node.line, 'brand is a { } with logo, title, colors, theme, music')
  const brand = { ...NO_BRAND }
  const attempt = (act: () => void): void => {
    try {
      act()
    } catch (error) {
      if (!(error instanceof Mistake)) throw error
      tell(error)
    }
  }
  const file = (node: Node, name: string, sort: 'picture' | 'sound'): string => {
    if (node.is !== 'text' || !isAsset(node.text, sort)) throw new Mistake(node.line, `${name} is a file in assets, as "${name}.${sort === 'picture' ? 'png' : 'ogg'}"`)
    return node.text
  }
  for (const { name, line, value } of node.all) attempt(() => {
    if (name === 'logo' || name === 'title') brand[name] = file(value, name, 'picture')
    else if (name === 'theme') brand.theme = file(value, name, 'sound')
    else if (name === 'music') {
      const all = value.is === 'list' ? value.all : [value]
      if (all.length > 20) throw new Mistake(line, 'music has 20 pieces at most')
      brand.music = all.map(one => file(one, name, 'sound'))
    } else if (name === 'colors') brand.colors = readColors(value)
    else throw new Mistake(line, `brand has logo, title, colors, theme, music, and no ${name}`)
  })
  return brand
}
export function readColors(node: Node): Colors {
  if (node.is !== 'group') throw new Mistake(node.line, 'colors is a { }, as { mark: "#e2a63b", ink: "#ece8dc", back: "#131310" }')
  const colors = { ...USUAL }
  for (const { name, line, value } of node.all) {
    if (name !== 'mark' && name !== 'ink' && name !== 'back') throw new Mistake(line, `colors has mark, ink and back, and no ${name}`)
    if (value.is !== 'text' || !/^#[\da-f]{6}$/i.test(value.text)) throw new Mistake(line, `${name} is a color, as "${USUAL[name]}"`)
    colors[name] = value.text.toLowerCase()
  }
  for (const [name, on] of [['ink', 'back'], ['mark', 'back']] as const) {
    const found = contrast(colors[name], colors[on]), least = name === 'ink' ? LEAST : 2
    if (found < least) throw new Mistake(node.line, `${name} cannot be read on ${on}: their contrast is ${found.toFixed(1)}, and ${least} is the least`)
  }
  return colors
}
/** Of what stands in pack.json5. What is wrong in it `tell` hears, and stays as it is without a brand. */
export function brandIn(head: readonly Entry[], tell: (mistake: Mistake) => void = () => {}): Brand {
  const entry = head.find(({ name }) => name === 'brand')
  try {
    return entry ? readBrand(entry.value, tell) : NO_BRAND
  } catch (error) {
    if (!(error instanceof Mistake)) throw error
    tell(error)
    return NO_BRAND
  }
}

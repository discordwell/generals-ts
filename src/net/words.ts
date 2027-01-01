// What strangers write, made so that it can stand anywhere: in the game's windows, on the page, in a recording, in a log and in the name of a file. The relay does it, so it holds also for somebody who has changed his own page.

/** Of what belongs to one letter: some languages need two or three marks over it. */
const MARKS = /(\p{M}{4})\p{M}+/gu
/** Nobody sees these, or they turn around what stands beside them, or one of them is as wide as a whole line. Two of them join letters (Persian, and pictures made of several) and are good between others only. */
const UNSEEN = /(?![\u200C\u200D])[\p{C}\u115F\u1160\u3164\uFFA0\u2800\uFDFD\u{12000}-\u{1254F}]/gu
const JOINERS = /[\u200C\u200D]+(?=[\u200C\u200D]|[\p{Z}\p{P}]|$)|(?<=^|[\p{Z}\p{P}])[\u200C\u200D]+/gu

const clean = (text: string): string => text.replace(/\p{Cc}+/gu, ' ').replace(UNSEEN, '').replace(JOINERS, '').replace(MARKS, '$1').replace(/\p{Z}+/gu, ' ').replace(/^[\p{M} ]+/u, '').trim()

/** So many letters at most, and none of them in halves. */
export function cut(text: string, most: number): string {
  let length = 0
  for (const letter of text) {
    if (length + letter.length > most) break
    length += letter.length
  }
  return text.slice(0, length)
}
/** One line of a chat. What is cut off may leave something behind that had joined two letters, so it is cleaned once more. */
export const cleanLine = (text: string, most: number): string => clean(cut(clean(text), most))
/** Without the signs that stand between the names in a recording. '' when nothing is left. */
export function cleanName(text: string, most: number): string {
  // What is taken out may bring two signs together that are one then.
  for (let name = text; ;) {
    const next = cleanLine(clean(name).normalize('NFKC').replace(/[,:;]/g, ''), most)
    if (next === name) return name
    name = next
  }
}
/** The code of a room out of the address of a page, also when somebody has written it down from a screen or by ear: with capitals, with an o for the 0, since behind their sign codes have no o, or with the dot of his sentence. */
export function codeIn(path: string): string {
  const code = path.replace(/%[0-9a-f]{2}|[^a-z0-9]/gi, '').toLowerCase()
  return code.slice(0, SIGN) + code.slice(SIGN).replaceAll('o', '0')
}
/** So many letters at the beginning of a code say where its room is. */
const SIGN = 2
/** Whether a path is that of a room, or of none, and not that of a file. */
export const isOfRoom = (path: string): boolean => /^\/[a-z0-9]*(?:%[0-9a-f]{2}|[^a-z0-9/%])*$/i.test(path)

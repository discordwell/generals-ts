// What is spoken in a mission stands below the picture too, for whoever plays without sound or hears the language badly. The texts of Zero Hour hold each line, and where they begin with a star ScriptActions::doSpeechPlay does not
// show them: so it is in English. The first game has no such texts. Not in the C++. It belongs to the client, and nothing of a game depends on it.

import { AudioAffect, AudioHandleSpecialValues, Clock, Comfort, type DisplayString, G, GameMakeColor, barScale, ref } from './all.ts'

/** With each letter a line stays for so many milliseconds, about as long as a voice takes, and for so many more at its end. */
const LETTER = 70, END = 1500

/** What one voice says. More than two rows come one part after the other. */
interface Line { handle: number; parts: { rows: DisplayString[]; left: number }[] }
/** Two can speak at once. The newest line is the last one. */
let lines: Line[] = []
let last = 0

/** Without the star, and without what it tells whoever translates or speaks it, in brackets of either kind. Dots and quotation marks are those of Windows. */
export const spokenWords = (text: string): string =>
  text.replace(/^\*+/, '').replace(/\([^)]*\)|<[^>]*>/g, ' ').replace(/\x85/g, '…').replace(/[\x93\x94]/g, '"').replace(/\s+/g, ' ').trim()

const isSpeaking = ({ handle }: Line): boolean => handle >= AudioHandleSpecialValues.AHSV_FirstHandle && G.TheAudio!.isCurrentlyPlaying(handle)
const free = (rows: DisplayString[]): void => rows.forEach(row => G.TheDisplayStringManager!.freeDisplayString(row))
/** Keeps these alone. */
function keep(which: (line: Line) => boolean): void {
  for (const line of lines) if (!which(line)) for (const { rows } of line.parts) free(rows)
  lines = lines.filter(which)
}
export const forgetSpoken = (): void => keep(() => false)

/** `text` is that of a line whose voice has this handle. Where another one is not to be interrupted it is not heard, and not shown. */
export function showSpoken(text: string, handle: number): void {
  const isUnheard = handle === AudioHandleSpecialValues.AHSV_Error || handle === AudioHandleSpecialValues.AHSV_NoSound
  if (!Comfort.m_showSpoken || (isUnheard && G.TheAudio!.isOn(AudioAffect.AudioAffect_Speech))) return
  const words = spokenWords(text)
  if (words === '') return
  const { m_messageFont, m_militaryCaptionPointSize } = G.TheInGameUI!, font = G.TheFontLibrary!.getFont(m_messageFont, G.TheGlobalLanguageData!.adjustFontSize(m_militaryCaptionPointSize), true)
  const rowOf = (text: string): DisplayString => {
    const string = G.TheDisplayStringManager!.newDisplayString()!
    string.setFont(font)
    string.setText(text)
    return string
  }
  const most = G.TheDisplay!.getUILayoutWidth() * 0.6, rows: string[] = [], tried = rowOf('')
  for (const word of words.split(' ')) {
    const longer = `${rows.at(-1)} ${word}`
    tried.setText(longer)
    if (rows.length === 0 || tried.getWidth() > most) rows.push(word)
    else rows[rows.length - 1] = longer
  }
  free([tried])
  const line: Line = { handle, parts: [] }
  for (let i = 0; i < rows.length; i += 2) {
    const part = rows.slice(i, i + 2)
    line.parts.push({ rows: part.map(rowOf), left: LETTER * part.join(' ').length + (i + 2 < rows.length ? 0 : END) })
  }
  const newest = lines.at(-1)
  keep(other => other === newest && isSpeaking(other))
  if (lines.length === 0) last = Clock.timeGetTime()
  lines.push(line)
}

/** Above the control bar, or above the lower bar of a scene, and above the game's own goals and hints where they would be in the way. */
export function drawSpoken(): void {
  if (lines.length === 0) return
  const now = Clock.timeGetTime()
  for (const { parts } of lines) if (!G.TheGameLogic!.isGamePaused()) parts[0]!.left -= now - last // A voice waits while the game does.
  last = now
  for (const { parts } of lines) if (parts.length > 1 && parts[0]!.left < 0) free(parts.shift()!.rows)
  keep(line => line.parts[0]!.left >= 0 || isSpeaking(line))

  const display = G.TheDisplay!, width = ref(0), height = ref(0), rows = lines.flatMap(({ parts }) => parts[0]!.rows)
  rows[0]?.getSize(null, height)
  let y = Math.round(display.getHeight() * (display.isLetterBoxed() ? 0.93 : 1 - 0.32 * barScale()))
  const caption = G.TheInGameUI!.m_militarySubtitle
  if (caption && caption.position.y + caption.subtitle.split('\n').length * height.value > y - rows.length * height.value) y = Math.min(y, caption.position.y - (height.value >> 1))
  for (const row of rows.toReversed()) {
    row.getSize(width, height)
    y -= height.value
    row.draw(Math.round((display.getWidth() - width.value) / 2), y, GameMakeColor(255, 255, 255, 255), GameMakeColor(0, 0, 0, 255))
  }
}

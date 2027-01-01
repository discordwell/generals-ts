/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: GameWindowManagerScript.cpp. Reading window definition files from disk for the window manager.
// WindowStatusNames and WindowStyleNames are in enums.ts, the class WindowLayoutInfo with its constructor is in gamewindowmanager.ts.

import {
  Comfort, type Frame, frameOf,
  type File, File_access, G, GWS_CHECK_BOX, GWS_COMBO_BOX, GWS_ENTRY_FIELD, GWS_HORZ_SLIDER, GWS_PROGRESS_BAR, GWS_PUSH_BUTTON, GWS_RADIO_BUTTON, GWS_SCROLL_LISTBOX, GWS_STATIC_TEXT,
  GWS_TAB_CONTROL, GWS_TAB_PANE, GWS_USER_WINDOW, GWS_VERT_SLIDER, GadgetButtonSetText, GadgetCheckBoxSetText, GadgetComboBoxGetDropDownButton, GadgetComboBoxGetEditBox, GadgetComboBoxGetListBox,
  GadgetListBoxGetDownButton, GadgetListBoxGetSlider, GadgetListBoxGetUpButton, GadgetRadioSetText, GadgetStaticTextSetText, GadgetTabControlFixupSubPaneList, GadgetTextEntrySetText, type GameFont,
  GameMakeColor, type GameWindow, GameWindowManager, GameWindowMessage, ICoord2D, IRegion2D, MAX_DRAW_DATA, MAX_TEXT_LABEL, type Ref, WIN_COLOR_UNDEFINED, WinDrawData, WinInstanceData, WindowLayout, WindowLayoutInfo,
  WindowStatusNames, WindowStyleNames, _ComboBoxData, _EntryData, _ListboxData, _RadioButtonData, _SliderData, _TabControlData, _TextData, atoi, format, mixin, ref, refTo, stricmp, strtok, toInt,
  translate_AsciiString,
} from './all.ts'

const fround = Math.fround
const BitTest = (x: number, i: number): boolean => (x & i) !== 0

const WIN_BUFFER_LENGTH = 2048
const WIN_STACK_DEPTH = 10

/** these data items apply to the window file itself, they are not associated with any window, but rather just a block of data in every file */
type LayoutScriptParse = readonly [name: string, parse: (token: string, buffer: string, version: number, info: WindowLayoutInfo) => boolean]

/** used to match database fields to parsing functions */
type GameWindowParse = readonly [name: string, parse: (token: string, instData: WinInstanceData, buffer: string, data: any) => boolean]

type Callback = ((...args: any[]) => any) | null

const newDrawData = (): WinDrawData[] => Array.from({ length: MAX_DRAW_DATA }, () => new WinDrawData())

/** The variables of the file. The draw data of the parts of a gadget stays from one window to the next. */
export const GameWindowManagerScriptFile = {
  // window methods and their string representations
  systemFunc: null as Callback,
  inputFunc: null as Callback,
  tooltipFunc: null as Callback,
  drawFunc: null as Callback,
  theSystemString: '',
  theInputString: '',
  theTooltipString: '',
  theDrawString: '',

  // default visual properties
  defEnabledColor: 0,
  defDisabledColor: 0,
  defBackgroundColor: 0,
  defHiliteColor: 0,
  defSelectedColor: 0,
  defTextColor: 0,
  defFont: null as GameFont | null,

  // Implement a stack to keep track of parent/child nested window descriptions.
  windowStack: new Array<GameWindow | null>(WIN_STACK_DEPTH).fill(null),
  stackPtr: 0,

  enabledDropDownButtonDrawData: newDrawData(), // for combo boxes
  disabledDropDownButtonDrawData: newDrawData(), // for combo boxes
  hiliteDropDownButtonDrawData: newDrawData(), // for combo boxes
  enabledEditBoxDrawData: newDrawData(), // for combo boxes
  disabledEditBoxDrawData: newDrawData(), // for combo boxes
  hiliteEditBoxDrawData: newDrawData(), // for combo boxes
  enabledListBoxDrawData: newDrawData(), // for combo boxes
  disabledListBoxDrawData: newDrawData(), // for combo boxes
  hiliteListBoxDrawData: newDrawData(), // for combo boxes
  enabledUpButtonDrawData: newDrawData(), // for list boxes and combo boxes
  disabledUpButtonDrawData: newDrawData(), // for list boxes and combo boxes
  hiliteUpButtonDrawData: newDrawData(), // for list boxes and combo boxes
  enabledDownButtonDrawData: newDrawData(), // for list boxes and combo boxes
  disabledDownButtonDrawData: newDrawData(), // for list boxes and combo boxes
  hiliteDownButtonDrawData: newDrawData(), // for list boxes and combo boxes
  enabledSliderDrawData: newDrawData(), // for list boxes and combo boxes
  disabledSliderDrawData: newDrawData(), // for list boxes and combo boxes
  hiliteSliderDrawData: newDrawData(), // for list boxes and combo boxes
  enabledSliderThumbDrawData: newDrawData(), // for sliders and list boxes and combo boxes
  disabledSliderThumbDrawData: newDrawData(), // for sliders and list boxes and combo boxes
  hiliteSliderThumbDrawData: newDrawData(), // for sliders and list boxes and combo boxes
}
const S = GameWindowManagerScriptFile
/** Where the windows of the file that is read are laid out. */
let frame: Frame | null = null

const drawDataOfToken: Record<string, WinDrawData[]> = {
  LISTBOXENABLEDUPBUTTONDRAWDATA: S.enabledUpButtonDrawData,
  LISTBOXDISABLEDUPBUTTONDRAWDATA: S.disabledUpButtonDrawData,
  LISTBOXHILITEUPBUTTONDRAWDATA: S.hiliteUpButtonDrawData,
  LISTBOXENABLEDDOWNBUTTONDRAWDATA: S.enabledDownButtonDrawData,
  LISTBOXDISABLEDDOWNBUTTONDRAWDATA: S.disabledDownButtonDrawData,
  LISTBOXHILITEDOWNBUTTONDRAWDATA: S.hiliteDownButtonDrawData,
  LISTBOXENABLEDSLIDERDRAWDATA: S.enabledSliderDrawData,
  LISTBOXDISABLEDSLIDERDRAWDATA: S.disabledSliderDrawData,
  LISTBOXHILITESLIDERDRAWDATA: S.hiliteSliderDrawData,
  SLIDERTHUMBENABLEDDRAWDATA: S.enabledSliderThumbDrawData,
  SLIDERTHUMBDISABLEDDRAWDATA: S.disabledSliderThumbDrawData,
  SLIDERTHUMBHILITEDRAWDATA: S.hiliteSliderThumbDrawData,
  COMBOBOXDROPDOWNBUTTONENABLEDDRAWDATA: S.enabledDropDownButtonDrawData,
  COMBOBOXDROPDOWNBUTTONDISABLEDDRAWDATA: S.disabledDropDownButtonDrawData,
  COMBOBOXDROPDOWNBUTTONHILITEDRAWDATA: S.hiliteDropDownButtonDrawData,
  COMBOBOXEDITBOXENABLEDDRAWDATA: S.enabledEditBoxDrawData,
  COMBOBOXEDITBOXDISABLEDDRAWDATA: S.disabledEditBoxDrawData,
  COMBOBOXEDITBOXHILITEDRAWDATA: S.hiliteEditBoxDrawData,
  COMBOBOXLISTBOXENABLEDDRAWDATA: S.enabledListBoxDrawData,
  COMBOBOXLISTBOXDISABLEDDRAWDATA: S.disabledListBoxDrawData,
  COMBOBOXLISTBOXHILITEDRAWDATA: S.hiliteListBoxDrawData,
}

// for parsing
const seps = ' =;\n\r\t'

const isspace = (c: number): boolean => c === 32 || (c >= 9 && c <= 13)

/** Parse one of the "flags" referred to below in the header comment for ParseBitString(). Sets the appropriate bit in the 'bits' arg, if successful. */
function parseBitFlag(flagString: string, bits: Ref<number>, flagList: readonly (string | null)[]): boolean {
  for (let i = 0; flagList[i] != null; i++) {
    if (stricmp(flagList[i]!, flagString) === 0) {
      bits.value = (bits.value | (1 << i)) >>> 0
      return true
    }
  }

  return false
}

/**
 * Given a character string of the form 'A+B+C+D', parse the flags separated by the '+' symbols into a bitfield stored in the 'bits' argument.
 * Note that this routine does not clear any bits, only sets them.
 */
function parseBitString(inBuffer: string, bits: Ref<number>, flagList: readonly (string | null)[]): void {
  if (!inBuffer.startsWith('NULL')) {
    for (let tok = strtok(inBuffer, '+'); tok !== null; tok = strtok(null, '+')) parseBitFlag(tok, bits, flagList)
  }
}

const character = new Uint8Array(1)

/** Makes all whitespace characters spaces. The C++ reads on for ever where the file ends inside of a block; this and `scanToken` say so. */
function readUntilSemicolon(fp: File, maxBufLen: number): string {
  let buffer = ''
  let start = true

  while (buffer.length < maxBufLen) {
    // get next character
    if (fp.read(character, 1) !== 1) throw new Error('the window file ends before a semicolon')

    if (isspace(character[0]!)) {
      if (!start) buffer += ' '
    } else {
      start = false

      // found end of data chunk
      if (character[0] === 59) return buffer

      buffer += String.fromCharCode(character[0]!)
    }
  }

  return buffer.slice(0, maxBufLen - 1)
}

function scanToken(inFile: File, token: Ref<string>): void {
  if (!inFile.scanString(token)) throw new Error('the window file ends inside of a block')
}

// These are sscanf with %d. Where no number stands, scanInt leaves the value as it is. scanUnsignedInt does the same, and is only asked for the parts of colors.

const scanBool = (source: string): boolean => atoi(source) !== 0

const scanShort = (source: string): number => (atoi(source) << 16) >> 16

function scanInt(source: string, val: Ref<number>): void {
  if (/^[\t-\r ]*[+-]?[0-9]/.test(source)) val.value = atoi(source)
}

/** The token behind the next one, which is a label. */
function valueOfLabel(seps: string): string {
  strtok(null, seps) // label
  return strtok(null, seps)! // value
}

function resetWindowStack(): void {
  S.windowStack.fill(null)
  S.stackPtr = 0
}

function resetWindowDefaults(): void {
  S.defEnabledColor = 0
  S.defDisabledColor = 0
  S.defBackgroundColor = 0
  S.defHiliteColor = 0
  S.defSelectedColor = 0
  S.defTextColor = 0
  S.defFont = null
}

function peekWindow(): GameWindow | null {
  if (S.stackPtr === 0) return null

  return S.windowStack[S.stackPtr - 1]!
}

function popWindow(): GameWindow | null {
  if (S.stackPtr === 0) return null
  S.stackPtr--

  return S.windowStack[S.stackPtr]!
}

function pushWindow(window: GameWindow): void {
  if (S.stackPtr === WIN_STACK_DEPTH - 1) return // stack overflow

  S.windowStack[S.stackPtr++] = window
}

// parseColor, parseDefaultColor, parseDefaultFont, parseScreenRect and parseData always return TRUE in the C++.

/** Parse a color entry and store it in the value pointed to by the 'color' parm. */
function parseColor(color: Ref<number>, buffer: string): void {
  const red = atoi(strtok(buffer, ' \t\n\r')!) & 0xff
  const green = atoi(strtok(null, ' \t\n\r')!) & 0xff
  const blue = atoi(strtok(null, ' \t\n\r')!) & 0xff

  color.value = G.TheWindowManager!.winMakeColor(red, green, blue, 255)
}

/** Parse a default color entry and store it in the value pointed to by the 'color' parm. */
function parseDefaultColor(color: Ref<number>, inFile: File): void {
  // eat '='
  inFile.scanString(ref(''))

  // Read the rest of the color definition
  const buffer = readUntilSemicolon(inFile, WIN_BUFFER_LENGTH)

  if (buffer === 'TRANSPARENT') color.value = WIN_COLOR_UNDEFINED
  else parseColor(color, buffer)
}

/** Parse the default font. The game reads over it. */
function parseDefaultFont(inFile: File): void {
  // eat '='
  inFile.scanString(ref(''))

  readUntilSemicolon(inFile, WIN_BUFFER_LENGTH)
}

/** Parse the tooltip field */
function parseTooltip(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  instData.setTooltipText('Need tooltip translation')
  return true
}

/**
 * Parse the screen rect entry which tells us the position and size of window. Note we scale for the current resolution if needed and adjust
 * to make the screen rect coords relative to any parent if present
 */
function parseScreenRect(x: Ref<number>, y: Ref<number>, width: Ref<number>, height: Ref<number>): void {
  const parent = peekWindow()
  const screenRegion = new IRegion2D()
  const createRes = new ICoord2D() // creation resolution
  const seps = ' ,:=\n\r\t'

  scanInt(valueOfLabel(seps), refTo(screenRegion.lo, 'x')) // UPPERLEFT
  scanInt(strtok(null, seps)!, refTo(screenRegion.lo, 'y'))

  scanInt(valueOfLabel(seps), refTo(screenRegion.hi, 'x')) // BOTTOMRIGHT
  scanInt(strtok(null, seps)!, refTo(screenRegion.hi, 'y'))

  scanInt(valueOfLabel(seps), refTo(createRes, 'x')) // CREATIONRESOLUTION
  scanInt(strtok(null, seps)!, refTo(createRes, 'y'))

  // shrink or expand the screen region by the ratio of the current resolution divided by the creation resolution
  const { x: originX, y: originY, width: frameWidth, height: frameHeight } = frame!
  const xScale = fround(fround(frameWidth) / fround(createRes.x))
  const yScale = fround(fround(frameHeight) / fround(createRes.y))
  screenRegion.lo.x = toInt(fround(fround(screenRegion.lo.x) * xScale)) + originX
  screenRegion.lo.y = toInt(fround(fround(screenRegion.lo.y) * yScale)) + originY
  screenRegion.hi.x = toInt(fround(fround(screenRegion.hi.x) * xScale)) + originX
  screenRegion.hi.y = toInt(fround(fround(screenRegion.hi.y) * yScale)) + originY

  // given the screen region upper left compute the upper left that we will give this window, if we have a parent note that the position
  // is relative to the parent client area, if no parent is present we're talking about the screen
  if (parent) {
    const parentScreenPos = new ICoord2D()

    // get parent position on screen
    parent.winGetScreenPosition(refTo(parentScreenPos, 'x'), refTo(parentScreenPos, 'y'))

    // save x and y with parent position as relative (0,0) location
    x.value = screenRegion.lo.x - parentScreenPos.x
    y.value = screenRegion.lo.y - parentScreenPos.y
  } else {
    x.value = screenRegion.lo.x
    y.value = screenRegion.lo.y
  }

  // save our width and height from the adjusted screen region locations
  width.value = screenRegion.hi.x - screenRegion.lo.x
  height.value = screenRegion.hi.y - screenRegion.lo.y
}

/** Parse the image draw offset */
function parseImageOffset(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  instData.m_imageOffset.x = atoi(strtok(buffer, ' \t\n\r')!)
  instData.m_imageOffset.y = atoi(strtok(null, ' \t\n\r')!)

  return true
}

/** What stands behind the first " mark */
const behindQuote = (buffer: string): string => buffer.slice(buffer.indexOf('"') + 1)

/** What stands between the first two " marks */
const quoted = (buffer: string): string => strtok(behindQuote(buffer), '"') ?? ''

/** Parse the font field */
function parseFont(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  const seps = ' ,\n\r\t'
  const stringSeps = ':,\n\r\t"'
  const fontSize = ref(0)
  const fontBold = ref(0)

  // "NAME"
  const fontName = strtok(behindQuote(buffer), stringSeps)!

  // "SIZE"
  scanInt(valueOfLabel(seps), fontSize)

  // "BOLD"
  scanInt(valueOfLabel(seps), fontBold)

  if (G.TheFontLibrary) {
    // Not in the C++: nearly all windows have the letters of a template, which grow with the screen. Those of the others did not.
    const size = Comfort.m_largeText ? G.TheGlobalLanguageData!.adjustFontSize(fontSize.value) : fontSize.value
    const font = G.TheFontLibrary.getFont(fontName, size, fontBold.value !== 0)
    if (font) instData.m_font = font
  }

  return true
}

/** Parse the NAME field */
function parseName(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  instData.m_decoratedNameString = quoted(buffer)

  // given the name assign a window ID from the
  if (G.TheNameKeyGenerator) instData.m_id = G.TheNameKeyGenerator.nameToKey(instData.m_decoratedNameString)

  return true
}

/** Parse the STATUS field */
function parseStatus(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  instData.m_status = 0
  parseBitString(buffer, refTo(instData, 'm_status'), WindowStatusNames)

  return true
}

/** Parse the STYLE field */
function parseStyle(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  instData.m_style = 0
  parseBitString(buffer, refTo(instData, 'm_style'), WindowStyleNames)

  return true
}

/** Parse the system method callback for a window */
function parseSystemCallback(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  // save a pointer of the function address
  S.theSystemString = quoted(buffer)
  const key = G.TheNameKeyGenerator!.nameToKey(S.theSystemString)
  S.systemFunc = G.TheFunctionLexicon!.gameWinSystemFunc(key)

  return true
}

/** Parse the Input method callback for a window */
function parseInputCallback(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  // save a pointer of the function address
  S.theInputString = quoted(buffer)
  const key = G.TheNameKeyGenerator!.nameToKey(S.theInputString)
  S.inputFunc = G.TheFunctionLexicon!.gameWinInputFunc(key)

  return true
}

/** Parse the Tooltip method callback for a window */
function parseTooltipCallback(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  // save a pointer of the function address
  S.theTooltipString = quoted(buffer)
  const key = G.TheNameKeyGenerator!.nameToKey(S.theTooltipString)
  S.tooltipFunc = G.TheFunctionLexicon!.gameWinTooltipFunc(key)

  return true
}

/** Parse the Draw method callback for a window */
function parseDrawCallback(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  // save a pointer of the function address
  S.theDrawString = quoted(buffer)
  const key = G.TheNameKeyGenerator!.nameToKey(S.theDrawString)
  S.drawFunc = G.TheFunctionLexicon!.gameWinDrawFunc(key)

  return true
}

function parseHeaderTemplate(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  instData.m_headerTemplateName = quoted(buffer)

  return true
}

/** Parse listbox data entry */
function parseListboxData(token: string, instData: WinInstanceData, buffer: string, listData: _ListboxData): boolean {
  const seps = ' :,\n\r\t'

  // "LENGTH"
  strtok(buffer, seps) // label
  listData.listLength = scanShort(strtok(null, seps)!)

  // "AUTOSCROLL"
  listData.autoScroll = scanBool(valueOfLabel(seps))

  // "SCROLLIFATEND" (optional)
  const c = strtok(null, seps)! // label
  if (stricmp(c, 'ScrollIfAtEnd') === 0) {
    listData.scrollIfAtEnd = scanBool(strtok(null, seps)!)
    strtok(null, seps) // label
  } else {
    listData.scrollIfAtEnd = false
  }

  // "AUTOPURGE"
  listData.autoPurge = scanBool(strtok(null, seps)!)

  // "SCROLLBAR"
  listData.scrollBar = scanBool(valueOfLabel(seps))

  // "MULTISELECT"
  listData.multiSelect = scanBool(valueOfLabel(seps))

  // "COLUMNS"
  listData.columns = scanShort(valueOfLabel(seps))
  if (listData.columns > 1) {
    listData.columnWidthPercentage = new Array<number>(listData.columns).fill(0)
    for (let i = 0; i < listData.columns; i++) {
      // "COLUMNS"
      scanInt(valueOfLabel(seps), refTo(listData.columnWidthPercentage, i))
    }
  } else {
    listData.columnWidthPercentage = null
  }
  listData.columnWidth = null

  // "FORCESELECT"
  listData.forceSelect = scanBool(valueOfLabel(seps))

  return true
}

/** Parse Combo Box data entry */
function parseComboBoxData(token: string, instData: WinInstanceData, buffer: string, comboData: _ComboBoxData): boolean {
  const seps = ' :,\n\r\t'

  strtok(buffer, seps) // label
  comboData.isEditable = scanBool(strtok(null, seps)!)
  scanInt(valueOfLabel(seps), refTo(comboData, 'maxChars'))
  scanInt(valueOfLabel(seps), refTo(comboData, 'maxDisplay'))
  comboData.asciiOnly = scanBool(valueOfLabel(seps))
  comboData.lettersAndNumbersOnly = scanBool(valueOfLabel(seps))

  return true
}

/** Parse slider data entry */
function parseSliderData(token: string, instData: WinInstanceData, buffer: string, sliderData: _SliderData): boolean {
  const seps = ' :,\n\r\t'

  // "MINVALUE"
  strtok(buffer, seps) // label
  scanInt(strtok(null, seps)!, refTo(sliderData, 'minVal'))

  // "MAXVALUE"
  scanInt(valueOfLabel(seps), refTo(sliderData, 'maxVal'))

  return true
}

/** Parse radio button data entry */
function parseRadioButtonData(token: string, instData: WinInstanceData, buffer: string, radioData: _RadioButtonData): boolean {
  const seps = ' :,\n\r\t'

  // "GROUP"
  strtok(buffer, seps) // label
  scanInt(strtok(null, seps)!, refTo(radioData, 'group'))

  return true
}

/** Parse the TOOLTIPTEXT field */
function parseTooltipText(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  const ptr = behindQuote(buffer)
  if (ptr.length === 1) return true
  const c = strtok(ptr, '\n\r\t"')!
  if (c.length >= MAX_TEXT_LABEL) return false

  instData.m_tooltipString = c
  instData.setTooltipText(G.TheGameText!.fetch(c))

  return true
}

/** Parse the tooltip delay */
function parseTooltipDelay(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  scanInt(strtok(buffer, ' :,\n\r\t')!, refTo(instData, 'm_tooltipDelay'))

  return true
}

/** Parse the TEXT field */
function parseText(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  const c = strtok(behindQuote(buffer), '\n\r\t"')!
  if (c.length >= MAX_TEXT_LABEL) return false

  instData.m_textLabelString = c

  return true
}

const rgba = [0, 0, 0, 0]

/**
 * The color behind the next label. `str` begins a new text, as with strtok. A part that is no number stays as the color before had it.
 * Null where a value is missing, which is a repair of the reference. It has it for parseDrawData only.
 */
function scanColor(str: string | null, seps: string): number | null {
  if (strtok(str, seps) === null) return null // label
  for (let i = 0; i < 4; i++) {
    const c = strtok(null, seps) // value
    if (c === null) return null
    scanInt(c, refTo(rgba, i))
  }
  return GameMakeColor(rgba[0]!, rgba[1]!, rgba[2]!, rgba[3]!)
}

/** Parse text color entries for enabled, disabled, and hilite with drop shadow colors */
function parseTextColor(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  const seps = ' :,\n\r\t'
  let str: string | null = buffer

  rgba.fill(0)
  for (const textData of [instData.m_enabledText, instData.m_disabledText, instData.m_hiliteText]) {
    const color = scanColor(str, seps)
    str = null
    if (color === null) break
    textData.color = color

    const borderColor = scanColor(null, seps)
    if (borderColor === null) break
    textData.borderColor = borderColor
  }

  return true
}

/** Parse static text data entry */
function parseStaticTextData(token: string, instData: WinInstanceData, buffer: string, textData: _TextData): boolean {
  const seps = ' :,\n\r\t'

  // "CENTERED"
  strtok(buffer, seps) // label
  textData.centered = scanBool(strtok(null, seps)!)

  // The behavior with these defaults is the same as it was before these members were added.
  textData.centeredVertically = true
  textData.leftMargin = 7
  textData.topMargin = 7

  return true
}

/** Parse text entry data entry */
function parseTextEntryData(token: string, instData: WinInstanceData, buffer: string, entryData: _EntryData): boolean {
  const seps = ' :,\n\r\t'

  // "MAXLEN"
  strtok(buffer, seps) // label
  entryData.maxTextLen = scanShort(strtok(null, seps)!)

  // "SECRETTEXT"
  entryData.secretText = scanBool(valueOfLabel(seps))

  // "NUMERICALONLY"
  entryData.numericalOnly = scanBool(valueOfLabel(seps))

  // "ALPHANUMERICALONLY"
  entryData.alphaNumericalOnly = scanBool(valueOfLabel(seps))

  // "ASCIIONLY"
  entryData.aSCIIOnly = scanBool(valueOfLabel(seps))

  return true
}

/** Parse tab control data entry */
function parseTabControlData(token: string, instData: WinInstanceData, buffer: string, tabControlData: _TabControlData): boolean {
  const seps = ' :,\n\r\t'

  //TABORIENTATION
  strtok(buffer, seps) // label
  scanInt(strtok(null, seps)!, refTo(tabControlData, 'tabOrientation'))

  //TABEDGE
  scanInt(valueOfLabel(seps), refTo(tabControlData, 'tabEdge'))

  //TABWIDTH
  scanInt(valueOfLabel(seps), refTo(tabControlData, 'tabWidth'))

  //TABHEIGHT
  scanInt(valueOfLabel(seps), refTo(tabControlData, 'tabHeight'))

  //TABCOUNT
  scanInt(valueOfLabel(seps), refTo(tabControlData, 'tabCount'))

  //PANEBORDER
  scanInt(valueOfLabel(seps), refTo(tabControlData, 'paneBorder'))

  //PANEDISABLED
  const entryCount = ref(0)
  scanInt(valueOfLabel(seps), entryCount)

  for (let paneIndex = 0; paneIndex < entryCount.value; paneIndex++) tabControlData.subPaneDisabled[paneIndex] = scanBool(strtok(null, seps)!)

  return true
}

/** Parse set of draw data elements */
function parseDrawData(token: string, instData: WinInstanceData, buffer: string, data: unknown): boolean {
  const seps = ' :,\n\r\t'
  let str: string | null = buffer

  // get the right draw data
  const drawDatas =
    token === 'ENABLEDDRAWDATA' ? instData.m_enabledDrawData : token === 'DISABLEDDRAWDATA' ? instData.m_disabledDrawData : token === 'HILITEDRAWDATA' ? instData.m_hiliteDrawData : drawDataOfToken[token]
  if (!drawDatas) return false

  rgba.fill(0)
  for (let i = 0; i < MAX_DRAW_DATA; i++) {
    const drawData = drawDatas[i]!

    // IMAGE: X
    let c = strtok(str, seps) // label
    str = null
    if (c === null) break
    c = strtok(null, seps) // value
    if (c === null) break
    if (c !== 'NoImage') drawData.image = G.TheMappedImageCollection!.findImageByName(c)
    else drawData.image = null

    // COLOR: R G B A
    const color = scanColor(null, seps)
    if (color === null) break
    drawData.color = color

    // BORDERCOLOR: R G B A
    const borderColor = scanColor(null, seps)
    if (borderColor === null) break
    drawData.borderColor = borderColor
  }

  return true
}

/** Given a window type style string return the gadget data type used for the generic data pointers in the GUI gadget contorls. In the C++ it is a static that is cleared each time. */
function getDataTemplate(type: string): unknown {
  switch (type) {
    case 'VERTSLIDER':
    case 'HORZSLIDER':
      return new _SliderData()
    case 'SCROLLLISTBOX':
      return new _ListboxData()
    case 'TABCONTROL':
      return new _TabControlData()
    case 'ENTRYFIELD':
      return new _EntryData()
    case 'STATICTEXT':
      return new _TextData()
    case 'RADIOBUTTON':
      return new _RadioButtonData()
    case 'COMBOBOX':
      return new _ComboBoxData()
    default:
      return null
  }
}

// parseData does not clear these two before it uses them again.
const tData = new _TextData()
const rData = new _RadioButtonData()

/**
 * Parse the data for gadgets.
 *
 * 1/2/2003: THIS FUNCTION IS NEVER REACHED; IT IS OBSOLETE -MDC
 */
function parseData(data: Ref<unknown>, type: string, buffer: string): void {
  const seps = ' \t\n\r'

  if (type === 'VERTSLIDER' || type === 'HORZSLIDER') {
    const sData = new _SliderData()
    sData.minVal = atoi(strtok(buffer, seps)!)
    sData.maxVal = atoi(strtok(null, seps)!)
    data.value = sData
  } else if (type === 'SCROLLLISTBOX') {
    const lData = new _ListboxData()
    lData.listLength = scanShort(strtok(buffer, seps)!)
    lData.autoScroll = scanBool(strtok(null, seps)!)
    lData.autoPurge = scanBool(strtok(null, seps)!)
    lData.scrollBar = scanBool(strtok(null, seps)!)
    lData.multiSelect = scanBool(strtok(null, seps)!)
    lData.forceSelect = scanBool(strtok(null, seps)!)
    data.value = lData
  } else if (type === 'ENTRYFIELD') {
    const eData = new _EntryData()
    eData.maxTextLen = scanShort(strtok(buffer, seps)!)
    strtok(null, seps) // entry box width
    let c = strtok(null, seps)
    eData.secretText = c !== null && scanBool(c)
    c = strtok(null, seps)
    if (c !== null) {
      eData.numericalOnly = atoi(c) === 1
      eData.alphaNumericalOnly = atoi(c) === 2
      eData.aSCIIOnly = atoi(c) === 3
    }
    data.value = eData
  } else if (type === 'STATICTEXT') {
    tData.centered = scanBool(strtok(buffer, seps)!)
    data.value = tData
  } else if (type === 'RADIOBUTTON') {
    rData.group = atoi(strtok(buffer, seps)!)
    data.value = rData
  } else {
    data.value = null
  }
}

/** Set the default text for a window or gadget control */
function setWindowText(window: GameWindow, textLabel: string): void {
  // sanity
  if (textLabel === '') return

  //Translate the text
  const theText = G.TheGameText!.fetch(textLabel)
  // set the text in the window based on what it is
  if (BitTest(window.winGetStyle(), GWS_PUSH_BUTTON)) GadgetButtonSetText(window, theText)
  else if (BitTest(window.winGetStyle(), GWS_RADIO_BUTTON)) GadgetRadioSetText(window, theText)
  else if (BitTest(window.winGetStyle(), GWS_CHECK_BOX)) GadgetCheckBoxSetText(window, theText)
  else if (BitTest(window.winGetStyle(), GWS_STATIC_TEXT)) GadgetStaticTextSetText(window, theText)
  else if (BitTest(window.winGetStyle(), GWS_ENTRY_FIELD)) GadgetTextEntrySetText(window, translate_AsciiString(textLabel))
  else window.winSetText(theText)
}

/** Places the draw data that was read for a part of a gadget into that part. The C++ has this loop at each of the 13 places. */
function setDrawData(part: GameWindow | null, enabled: WinDrawData[], disabled: WinDrawData[], hilite: WinDrawData[]): void {
  if (part) {
    const instData = part.winGetInstanceData()

    for (let i = 0; i < MAX_DRAW_DATA; i++) {
      instData.m_enabledDrawData[i]!.set(enabled[i]!)
      instData.m_disabledDrawData[i]!.set(disabled[i]!)
      instData.m_hiliteDrawData[i]!.set(hilite[i]!)
    }
  }
}

/** the thumb of a slider */
function setThumbDrawData(slider: GameWindow): void {
  setDrawData(slider.winGetChild(), S.enabledSliderThumbDrawData, S.disabledSliderThumbDrawData, S.hiliteSliderThumbDrawData)
}

/** the listbox parts (up button, down button, and slider) */
function setListBoxDrawData(listBox: GameWindow | null): void {
  setDrawData(GadgetListBoxGetUpButton(listBox), S.enabledUpButtonDrawData, S.disabledUpButtonDrawData, S.hiliteUpButtonDrawData)

  setDrawData(GadgetListBoxGetDownButton(listBox), S.enabledDownButtonDrawData, S.disabledDownButtonDrawData, S.hiliteDownButtonDrawData)

  const slider = GadgetListBoxGetSlider(listBox)
  if (slider) {
    setDrawData(slider, S.enabledSliderDrawData, S.disabledSliderDrawData, S.hiliteSliderDrawData)
    setThumbDrawData(slider)
  }
}

/** Create a gadget based on the 'type' parm */
function createGadget(type: string, parent: GameWindow | null, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, data: unknown): GameWindow | null {
  const TheWindowManager = G.TheWindowManager!
  let window: GameWindow | null = null

  instData.m_owner = parent

  if (type === 'PUSHBUTTON') {
    instData.m_style |= GWS_PUSH_BUTTON
    window = TheWindowManager.gogoGadgetPushButton(parent, status, x, y, width, height, instData, instData.m_font, false)
  } else if (type === 'RADIOBUTTON') {
    const rData = data as _RadioButtonData

    // assign a screen identifier to the radio button based on the filename the radio button was saved in (format is filename:gadgetname)
    const filename = instData.m_decoratedNameString.split(':')[0]!
    if (G.TheNameKeyGenerator) rData.screen = G.TheNameKeyGenerator.nameToKey(filename)

    instData.m_style |= GWS_RADIO_BUTTON
    window = TheWindowManager.gogoGadgetRadioButton(parent, status, x, y, width, height, instData, rData, instData.m_font, false)
  } else if (type === 'CHECKBOX') {
    instData.m_style |= GWS_CHECK_BOX
    window = TheWindowManager.gogoGadgetCheckbox(parent, status, x, y, width, height, instData, instData.m_font, false)
  } else if (type === 'TABCONTROL') {
    instData.m_style |= GWS_TAB_CONTROL
    window = TheWindowManager.gogoGadgetTabControl(parent, status, x, y, width, height, instData, data as _TabControlData, instData.m_font, false)
  } else if (type === 'VERTSLIDER') {
    instData.m_style |= GWS_VERT_SLIDER
    window = TheWindowManager.gogoGadgetSlider(parent, status, x, y, width, height, instData, data as _SliderData, instData.m_font, false)

    // we know we've read in the slider thumb data in the definition file (it's guaranteed to be generated by the editor)
    // so place that draw data into the thumb of the slider
    setThumbDrawData(window!)
  } else if (type === 'HORZSLIDER') {
    instData.m_style |= GWS_HORZ_SLIDER
    window = TheWindowManager.gogoGadgetSlider(parent, status, x, y, width, height, instData, data as _SliderData, instData.m_font, false)

    setThumbDrawData(window!)
  } else if (type === 'SCROLLLISTBOX') {
    instData.m_style |= GWS_SCROLL_LISTBOX
    window = TheWindowManager.gogoGadgetListBox(parent, status, x, y, width, height, instData, data as _ListboxData, instData.m_font, false)

    // we know that in the file we have read the draw data for the listbox parts (up button, down button, and slider),
    // now that we have those parts actually created we must assign that data to them
    setListBoxDrawData(window)
  } else if (type === 'COMBOBOX') {
    const cData = data as _ComboBoxData
    cData.entryData = new _EntryData()
    cData.listboxData = new _ListboxData()

    //initialize combo box data
    cData.entryCount = 0
    //initialize entry data
    cData.entryData.aSCIIOnly = cData.asciiOnly
    cData.entryData.alphaNumericalOnly = cData.lettersAndNumbersOnly
    cData.entryData.maxTextLen = (cData.maxChars << 16) >> 16

    //initialize listbox data
    cData.listboxData.listLength = 10
    cData.listboxData.autoScroll = false
    cData.listboxData.scrollIfAtEnd = false
    cData.listboxData.autoPurge = false
    cData.listboxData.scrollBar = true
    cData.listboxData.multiSelect = false
    cData.listboxData.forceSelect = true
    cData.listboxData.columns = 1
    cData.listboxData.columnWidth = null
    cData.listboxData.columnWidthPercentage = null

    instData.m_style |= GWS_COMBO_BOX
    window = TheWindowManager.gogoGadgetComboBox(parent, status, x, y, width, height, instData, cData, instData.m_font, false)

    setDrawData(GadgetComboBoxGetDropDownButton(window), S.enabledDropDownButtonDrawData, S.disabledDropDownButtonDrawData, S.hiliteDropDownButtonDrawData)

    setDrawData(GadgetComboBoxGetEditBox(window), S.enabledEditBoxDrawData, S.disabledEditBoxDrawData, S.hiliteEditBoxDrawData)

    const listBox = GadgetComboBoxGetListBox(window)
    if (listBox) {
      setDrawData(listBox, S.enabledListBoxDrawData, S.disabledListBoxDrawData, S.hiliteListBoxDrawData)
      setListBoxDrawData(listBox)
    }
  } else if (type === 'ENTRYFIELD') {
    instData.m_style |= GWS_ENTRY_FIELD
    window = TheWindowManager.gogoGadgetTextEntry(parent, status, x, y, width, height, instData, data as _EntryData, instData.m_font, false)
  } else if (type === 'STATICTEXT') {
    instData.m_style |= GWS_STATIC_TEXT
    window = TheWindowManager.gogoGadgetStaticText(parent, status, x, y, width, height, instData, data as _TextData, instData.m_font, false)
  } else if (type === 'PROGRESSBAR') {
    instData.m_style |= GWS_PROGRESS_BAR
    window = TheWindowManager.gogoGadgetProgressBar(parent, status, x, y, width, height, instData, instData.m_font, false)
  }

  return window
}

/** Create a user window or a gadget depending on the 'type' parm */
function createWindow(
  type: string, id: number, status: number, x: number, y: number, width: number, height: number, instData: WinInstanceData, data: unknown,
  system: Callback, input: Callback, tooltip: Callback, draw: Callback,
): GameWindow | null {
  let window: GameWindow | null

  // Check to see if this window has a parent
  const parent = peekWindow()

  // If this is a regular window just create it
  if (type === 'USER') {
    window = G.TheWindowManager!.winCreate(parent, status, x, y, width, height, system)
    if (window) {
      instData.m_style |= GWS_USER_WINDOW
      window.winSetInstanceData(instData)
      window.winSetWindowId(id)
    }
  } else if (type === 'TABPANE') {
    window = G.TheWindowManager!.winCreate(parent, status, x, y, width, height, system)
    if (window) {
      instData.m_style |= GWS_TAB_PANE
      window.winSetInstanceData(instData)
      window.winSetWindowId(id)
    }
  } else {
    // Else parse the type and create the gadget
    window = createGadget(type, parent, status, x, y, width, height, instData, data)

    // set id
    if (window) window.winSetWindowId(id)
  }

  // assign the callbacks if they are not empty/NULL, that means they were read in and parsed from the window definition file
  if (window) {
    if (system) window.winSetSystemFunc(system)
    if (input) window.winSetInputFunc(input)
    if (tooltip) window.winSetTooltipFunc(tooltip)
    if (draw) window.winSetDrawFunc(draw)

    // save strings for edit data if present
    const editData = window.winGetEditData()
    if (editData) {}
  }

  // set any text read from the textLabel
  if (window) setWindowText(window, instData.m_textLabelString)

  // If there is a parent window, send it the SCRIPT_CREATE message
  if (window && parent) G.TheWindowManager!.winSendInputMsg(parent, GameWindowMessage.GWM_SCRIPT_CREATE, id, 0)

  // Letters go with the window in which they stand.
  const font = frame!.letters === 1 ? null : window?.winGetFont()
  if (font) window!.winSetFont(G.TheWindowManager!.winFindFont(font.nameString, Math.round(font.pointSize * frame!.letters), font.bold))

  return window
}

/** Parse window descriptions until an extra end is encountered indicating the end of this block of child window descriptions. */
function parseChildWindows(window: GameWindow, inFile: File): boolean {
  const asciibuf = ref('')

  //The gadget with children needs to delete its default created children in favor of the ones from the script file. So kill them before reading.
  if (BitTest(window.winGetStyle(), GWS_TAB_CONTROL)) {
    let nextWindow: GameWindow | null
    for (let myChild = window.winGetChild(); myChild; myChild = nextWindow) {
      nextWindow = myChild.winGetNext()
      G.TheWindowManager!.winDestroy(myChild)
    }
  }

  // Push the current window onto the stack so we know it's the parent
  pushWindow(window)

  while (true) {
    if (!inFile.scanString(asciibuf)) break

    if (asciibuf.value === 'ENDALLCHILDREN') break

    if (asciibuf.value === 'END') break

    if (asciibuf.value === 'ENABLEDCOLOR') parseDefaultColor(refTo(S, 'defEnabledColor'), inFile)
    else if (asciibuf.value === 'DISABLEDCOLOR') parseDefaultColor(refTo(S, 'defDisabledColor'), inFile)
    else if (asciibuf.value === 'HILITECOLOR') parseDefaultColor(refTo(S, 'defHiliteColor'), inFile)
    else if (asciibuf.value === 'SELECTEDCOLOR') parseDefaultColor(refTo(S, 'defSelectedColor'), inFile)
    else if (asciibuf.value === 'TEXTCOLOR') parseDefaultColor(refTo(S, 'defTextColor'), inFile)
    else if (asciibuf.value === 'WINDOW') {
      // Parse window descriptions until the last END is read
      if (parseWindow(inFile) === null) return false
    }
  }

  // Pop the current window off the stack
  const lastWindow = popWindow()

  if (lastWindow !== window) return false // unmatched window on stack

  if (BitTest(window.winGetStyle(), GWS_TAB_CONTROL)) GadgetTabControlFixupSubPaneList(window) //all children created, so re-fill SubPane array with children

  return true
}

/** lookup table for parsing functions */
const gameWindowFieldList: readonly GameWindowParse[] = [
  ['NAME', parseName],
  ['STATUS', parseStatus],
  ['STYLE', parseStyle],
  ['SYSTEMCALLBACK', parseSystemCallback],
  ['INPUTCALLBACK', parseInputCallback],
  ['TOOLTIPCALLBACK', parseTooltipCallback],
  ['DRAWCALLBACK', parseDrawCallback],
  ['FONT', parseFont],
  ['HEADERTEMPLATE', parseHeaderTemplate],
  ['LISTBOXDATA', parseListboxData],
  ['COMBOBOXDATA', parseComboBoxData],
  ['SLIDERDATA', parseSliderData],
  ['RADIOBUTTONDATA', parseRadioButtonData],
  ['TOOLTIPTEXT', parseTooltipText],
  ['TOOLTIPDELAY', parseTooltipDelay],
  ['TEXT', parseText],
  ['TEXTCOLOR', parseTextColor],
  ['STATICTEXTDATA', parseStaticTextData],
  ['TEXTENTRYDATA', parseTextEntryData],
  ['TABCONTROLDATA', parseTabControlData],
  ['ENABLEDDRAWDATA', parseDrawData],
  ['DISABLEDDRAWDATA', parseDrawData],
  ['HILITEDRAWDATA', parseDrawData],
  ['LISTBOXENABLEDUPBUTTONDRAWDATA', parseDrawData],
  ['LISTBOXENABLEDDOWNBUTTONDRAWDATA', parseDrawData],
  ['LISTBOXENABLEDSLIDERDRAWDATA', parseDrawData],
  ['LISTBOXDISABLEDUPBUTTONDRAWDATA', parseDrawData],
  ['LISTBOXDISABLEDDOWNBUTTONDRAWDATA', parseDrawData],
  ['LISTBOXDISABLEDSLIDERDRAWDATA', parseDrawData],
  ['LISTBOXHILITEUPBUTTONDRAWDATA', parseDrawData],
  ['LISTBOXHILITEDOWNBUTTONDRAWDATA', parseDrawData],
  ['LISTBOXHILITESLIDERDRAWDATA', parseDrawData],
  ['SLIDERTHUMBENABLEDDRAWDATA', parseDrawData],
  ['SLIDERTHUMBDISABLEDDRAWDATA', parseDrawData],
  ['SLIDERTHUMBHILITEDRAWDATA', parseDrawData],
  ['COMBOBOXDROPDOWNBUTTONENABLEDDRAWDATA', parseDrawData],
  ['COMBOBOXDROPDOWNBUTTONDISABLEDDRAWDATA', parseDrawData],
  ['COMBOBOXDROPDOWNBUTTONHILITEDRAWDATA', parseDrawData],
  ['COMBOBOXEDITBOXENABLEDDRAWDATA', parseDrawData],
  ['COMBOBOXEDITBOXDISABLEDDRAWDATA', parseDrawData],
  ['COMBOBOXEDITBOXHILITEDRAWDATA', parseDrawData],
  ['COMBOBOXLISTBOXENABLEDDRAWDATA', parseDrawData],
  ['COMBOBOXLISTBOXDISABLEDDRAWDATA', parseDrawData],
  ['COMBOBOXLISTBOXHILITEDRAWDATA', parseDrawData],
  ['IMAGEOFFSET', parseImageOffset],
  ['TOOLTIP', parseTooltip],
]

/** Parse a WINDOW entry in the script. */
function parseWindow(inFile: File): GameWindow | null {
  let window: GameWindow | null = null
  const instData = new WinInstanceData()
  const x = ref(0)
  const y = ref(0)
  const width = ref(0)
  const height = ref(0)
  const asciibuf = ref('')

  // reset our 'static globals' that house the current parsed window callback definitions to empty
  S.systemFunc = null
  S.inputFunc = null
  S.tooltipFunc = null
  S.drawFunc = null
  S.theSystemString = ''
  S.theInputString = ''
  S.theTooltipString = ''
  S.theDrawString = ''

  // Initialize the instance data to the defaults
  instData.init()
  instData.m_enabledText.color = S.defTextColor
  instData.m_enabledText.borderColor = S.defTextColor
  instData.m_disabledText.color = S.defTextColor
  instData.m_disabledText.borderColor = S.defTextColor
  instData.m_hiliteText.color = S.defTextColor
  instData.m_hiliteText.borderColor = S.defTextColor

  instData.m_font = S.defFont

  // read the first few lines that are required to be first in a window definition file including position, size, type, and id

  // window type
  let buffer = readUntilSemicolon(inFile, WIN_BUFFER_LENGTH)
  strtok(buffer, seps) // WINDOWTYPE
  const type = strtok(null, seps)! // get data to right of = sign

  // based on the window type get a pointer for any specific data for the gadget controls needed
  const data = ref(getDataTemplate(type))

  // position
  buffer = readUntilSemicolon(inFile, WIN_BUFFER_LENGTH)
  strtok(buffer, seps) // SCREENRECT
  parseScreenRect(x, y, width, height)

  // parse all the field definitions
  while (true) {
    // get token
    scanToken(inFile, asciibuf)

    // parse field
    const parse = gameWindowFieldList.find(([name]) => name === asciibuf.value)
    if (parse) {
      const token = asciibuf.value

      // eat '='
      inFile.scanString(asciibuf)

      buffer = readUntilSemicolon(inFile, WIN_BUFFER_LENGTH)

      if (!parse[1](token, instData, buffer, data.value)) break
    } else if (asciibuf.value === 'DATA') {
      // eat '='
      inFile.scanString(asciibuf)

      buffer = readUntilSemicolon(inFile, WIN_BUFFER_LENGTH)

      parseData(data, type, buffer)
    } else if (asciibuf.value === 'END') {
      // Check to see if we have a header template, if so, set the font equal to that. A window with children was made at CHILD and never gets it.
      if (G.TheHeaderTemplateManager!.getFontFromTemplate(instData.m_headerTemplateName)) instData.m_font = G.TheHeaderTemplateManager!.getFontFromTemplate(instData.m_headerTemplateName)

      // Create a window using the current description
      if (window === null) {
        window = createWindow(type, instData.m_id, instData.getStatus(), x.value, y.value, width.value, height.value, instData, data.value, S.systemFunc, S.inputFunc, S.tooltipFunc, S.drawFunc)
      }

      break
    } else if (asciibuf.value === 'CHILD') {
      // Create a window using the current description
      window = createWindow(type, instData.m_id, instData.getStatus(), x.value, y.value, width.value, height.value, instData, data.value, S.systemFunc, S.inputFunc, S.tooltipFunc, S.drawFunc)

      if (window === null) break

      // Parses the CHILD's window info.
      if (!parseChildWindows(window, inFile)) {
        G.TheWindowManager!.winDestroy(window)
        window = null
        break
      }
    } else {
      // Else it is unrecognized so eat associated data
      readUntilSemicolon(inFile, WIN_BUFFER_LENGTH)
    }
  }

  instData.destroy()

  return window
}

/** Parse init for layout file */
function parseInit(token: string, buffer: string, version: number, info: WindowLayoutInfo): boolean {
  // translate string to function address
  info.initNameString = strtok(buffer, ' \n\r\t') ?? ''
  info.init = G.TheFunctionLexicon!.winLayoutInitFunc(G.TheNameKeyGenerator!.nameToKey(info.initNameString))

  return true // success
}

/** Parse update for layout file */
function parseUpdate(token: string, buffer: string, version: number, info: WindowLayoutInfo): boolean {
  // translate string to function address
  info.updateNameString = strtok(buffer, ' \n\r\t') ?? ''
  info.update = G.TheFunctionLexicon!.winLayoutUpdateFunc(G.TheNameKeyGenerator!.nameToKey(info.updateNameString))

  return true // success
}

/** Parse shutdown for layout file */
function parseShutdown(token: string, buffer: string, version: number, info: WindowLayoutInfo): boolean {
  // translate string to function address
  info.shutdownNameString = strtok(buffer, ' \n\r\t') ?? ''
  info.shutdown = G.TheFunctionLexicon!.winLayoutShutdownFunc(G.TheNameKeyGenerator!.nameToKey(info.shutdownNameString))

  return true // success
}

const layoutScriptTable: readonly LayoutScriptParse[] = [
  ['LAYOUTINIT', parseInit],
  ['LAYOUTUPDATE', parseUpdate],
  ['LAYOUTSHUTDOWN', parseShutdown],
]

/** Parse the layout block which MUST be present in every window file */
function parseLayoutBlock(inFile: File, version: number, info: WindowLayoutInfo): boolean {
  const asciitoken = ref('')
  if (!inFile.scanString(asciitoken)) return false

  // better be the layout block
  const block: string = asciitoken.value
  if (block !== 'STARTLAYOUTBLOCK') return false

  while (true) {
    // get next token
    scanToken(inFile, asciitoken)

    // check for end
    if (asciitoken.value === 'ENDLAYOUTBLOCK') break

    // search for token in the table
    const parse = layoutScriptTable.find(([name]) => name === asciitoken.value)
    if (parse) {
      // read from file
      const buffer = readUntilSemicolon(inFile, WIN_BUFFER_LENGTH)

      // eat equals separator " = "
      const c = strtok(buffer, ' =')!

      // parse it
      if (!parse[1](asciitoken.value, c, version, info)) return false
    }
  }

  return true
}

/** The functions of GameWindowManager that read window definition files. */
export class GameWindowManager_Script {
  /** Load window(s) from a .wnd definition file and wrap within a new window layout */
  winCreateLayout(filename: string): WindowLayout | null {
    // allocate a new window layout
    const layout = new WindowLayout()

    // load windows into layout
    if (!layout.load(filename)) {
      layout.destroy()
      return null
    }

    // return loaded layout
    return layout
  }

  /** Free up the memory used by static strings. */
  freeStaticStrings(): void {
    S.theSystemString = ''
    S.theInputString = ''
    S.theTooltipString = ''
    S.theDrawString = ''
  }

  /**
   * Parse through a window .wnd file and create all the windows within it.
   *
   * NOTE: The FIRST window created from the script is returned, this way if you want to know ALL of the windows created from this
   * layout file you must iterate over info->windows, since the windows will not be at the head of the window list if there is a modal window active.
   */
  winCreateFromScript(filenameString: string, info: WindowLayoutInfo | null = null): GameWindow | null {
    let firstWindow: GameWindow | null = null
    const scriptInfo = new WindowLayoutInfo()
    const asciibuf = ref('')

    // Reset the window stack
    resetWindowStack()
    frame = frameOf(filenameString)
    resetWindowDefaults()

    // get the filename from the parameter, if it doesn't contain a '\' it is a it is assumed to be a filename only, which we will prefix a "window\"
    // directory to, otherwise it is assumed to be an absolute path.
    const filepath = filenameString.includes('\\') ? filenameString : format('Window\\%s', filenameString)

    // Open the input file
    let inFile = G.TheFileSystem!.openFile(filepath, File_access.READ)
    if (inFile === null) return null

    // read into memory
    inFile = inFile.convertToRAMFile()!

    // read the file version
    const version = ref(0)
    inFile.read(null, 'FILE_VERSION = '.length)
    inFile.scanInt(version)
    inFile.nextLine()

    // version 2+ have a special block called the layout block
    if (version.value >= 2) {
      if (!parseLayoutBlock(inFile, version.value, scriptInfo)) {
        inFile.close() // the reference's repair
        return null
      }
    } else {
      // default none names
      scriptInfo.initNameString = '[None]'
      scriptInfo.updateNameString = '[None]'
      scriptInfo.shutdownNameString = '[None]'
    }

    while (true) {
      if (!inFile.scanString(asciibuf)) break

      if (asciibuf.value === 'END') continue

      if (asciibuf.value === 'ENABLEDCOLOR') parseDefaultColor(refTo(S, 'defEnabledColor'), inFile)
      else if (asciibuf.value === 'DISABLEDCOLOR') parseDefaultColor(refTo(S, 'defDisabledColor'), inFile)
      else if (asciibuf.value === 'HILITECOLOR') parseDefaultColor(refTo(S, 'defHiliteColor'), inFile)
      else if (asciibuf.value === 'SELECTEDCOLOR') parseDefaultColor(refTo(S, 'defSelectedColor'), inFile)
      else if (asciibuf.value === 'TEXTCOLOR') parseDefaultColor(refTo(S, 'defTextColor'), inFile)
      else if (asciibuf.value === 'BACKGROUNDCOLOR') parseDefaultColor(refTo(S, 'defBackgroundColor'), inFile)
      else if (asciibuf.value === 'FONT') parseDefaultFont(inFile)
      else if (asciibuf.value === 'WINDOW') {
        // Parse window descriptions until the last END is read
        const window = parseWindow(inFile)

        // save first window created
        if (firstWindow === null) firstWindow = window

        scriptInfo.windows.push(window)
      }
    }

    // close the file
    inFile.close()

    // if info parameter is provided, copy info to the param
    if (info) Object.assign(info, scriptInfo)

    // return the first window created
    return firstWindow
  }
}
mixin(GameWindowManager, GameWindowManager_Script)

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

// Translated to TypeScript and changed: INI.cpp, INI.h and INIException.h.
//
// How a parse table is written here. The C++ hands a parse function the address of the field. Here it gets a Ref: `store.value` is the field.
//   { "Speed", INI::parseVelocityReal, NULL, offsetof( RollerData, m_speed ) }    is    ['Speed', INI.parseVelocityReal, null, 'm_speed']
// A field inside a struct or an array is a path, 'm_axis.x' or 'm_wheels.2'. The object itself is 0, as in the C++.
// The C++ writes the bytes of a number, whatever the field's type is, and has tables with parseInt for a field that is an UnsignedInt, and the other way round.
// Such a line gets the function for the type of its field here. Both read the same text to the same 32 bits.
//
// Left out: isValidINIFilename and FieldParse::set, which nobody calls, and isDeclarationOfType and isEndOfBlock, which only the editor of particle systems calls.
// The reference differs in the rules at three places, and the original's rule is kept: an unknown field in a block is an error (the reference goes on),
// a whole number that needs more than 32 bits loses the upper ones (the reference takes the largest), and `load` reads one file (the reference also reads a folder of the same name).

import {
  clearVeterancyLevelFlag, ConvertAccelerationInSecsToFrames, ConvertAngularVelocityInDegreesPerSecToRadsPerFrame, ConvertDurationFromMsecsToFrames, ConvertVelocityInSecsToFrames,
  setVeterancyLevelFlag, VETERANCY_LEVEL_FLAGS_ALL, VETERANCY_LEVEL_FLAGS_NONE,
} from './gamecommon.ts'
import { clearDeathTypeFlag, DEATH_TYPE_FLAGS_ALL, DEATH_TYPE_FLAGS_NONE, setDeathTypeFlag } from './damage.ts'
import { GameClientRandomVariable } from './randomvalue.ts'
import { ref, Untranslated, type Ref } from './ref.ts'

const fround = Math.fround

type Find = (name: string) => unknown
/** What this file needs of others that are not translated yet, with the C++'s names, so that an import can take its place. */
export const G = {
  TheFileSystem: null as {
    openFile(filename: string, access: number): { readEntireAndClose(): Uint8Array } | null
    /** Adds the names in the order of the C++'s FilenameList: without regard to upper and lower case, and each once. */
    getFileListInDirectory(directory: string, searchName: string, filenameList: string[], searchSubdirectories: boolean): void
  } | null,
  TheGameText: null as { fetch(label: string): string } | null,
  TheMappedImageCollection: null as { findImageByName: Find } | null,
  TheAnim2DCollection: null as { findTemplate: Find } | null,
  TheAudio: null as { getInfoForAudioEvent(eventToFindAndFill: AudioEventRTS): void } | null,
  TheThingFactory: null as { findTemplate: Find } | null,
  TheArmorStore: null as { findArmorTemplate: Find } | null,
  TheWeaponStore: null as { findWeaponTemplate: Find } | null,
  TheFXListStore: null as { findFXList: Find } | null,
  TheParticleSystemManager: null as { findTemplate: Find } | null,
  TheDamageFXStore: null as { findDamageFX: Find } | null,
  TheObjectCreationListStore: null as { findObjectCreationList: Find } | null,
  TheUpgradeCenter: null as { findUpgrade: Find } | null,
  TheSpecialPowerStore: null as { findSpecialPowerTemplate: Find } | null,
  TheScienceStore: null as { friend_lookupScience(scienceName: string): number } | null,
  DynamicAudioEventRTS: null as (new () => DynamicAudioEventRTS) | null,
  DamageTypeFlags: { s_bitNameList: [] as readonly (string | null)[] },
  TheDeathNames: [] as readonly (string | null)[],
  TheVeterancyNames: [] as readonly (string | null)[],
}
type AudioEventRTS = { setEventName(name: string): void }
type DynamicAudioEventRTS = { m_event: AudioEventRTS; destroy(): void }
type DamageTypeFlags = { clear(): void; set(i: number): void }
type Xfer = { xferUser(data: Uint8Array, dataSize: number): void }

/** The constants that the C++ throws. All that begin with INI_ are the same number there, ERROR_BAD_INI. */
type ErrorName = 'ERROR_BUG' | 'INI_INVALID_DIRECTORY' | 'INI_INVALID_PARAMS' | 'INI_INVALID_NAME_LIST' | 'INI_INVALID_DATA' | 'INI_MISSING_END_TOKEN' | 'INI_UNKNOWN_TOKEN' | 'INI_FILE_ALREADY_OPEN' | 'INI_CANT_OPEN_FILE' | 'INI_UNKNOWN_ERROR'
const error = (name: ErrorName, what = ''): Error => new Error(what ? `${name}: ${what}` : name)

/** `cause` is what the C++ loses here: the error inside the block. */
export class INIException extends Error {
  mFailureMessage: string
  constructor(errorMessage: string, cause?: unknown) {
    super(errorMessage, { cause })
    this.mFailureMessage = errorMessage
  }
}

/** The variables of the file, and the one state that strtok has in the whole program. */
export const INIFile = {
  s_xfer: null as Xfer | null,
  strtokBuffer: '',
  strtokNext: 0,
}

/** strtok of the C library. Whoever begins with a string of his own ends the walk through the line of an INI, as in the C++. */
export function strtok(str: string | null, seps: string): string | null {
  if (str !== null) {
    INIFile.strtokBuffer = str
    INIFile.strtokNext = 0
  }
  const buffer = INIFile.strtokBuffer
  let end = INIFile.strtokNext
  while (end < buffer.length && seps.includes(buffer[end]!)) end++
  const start = end
  while (end < buffer.length && !seps.includes(buffer[end]!)) end++
  INIFile.strtokNext = end + 1
  return start === end ? null : buffer.slice(start, end)
}

/** stricmp of the C library: only A to Z have a lower case, not the letters above 127. */
export function stricmp(a: string, b: string): number {
  for (let i = 0; ; i++) {
    let x = i < a.length ? a.charCodeAt(i) : 0
    let y = i < b.length ? b.charCodeAt(i) : 0
    if (x >= 65 && x <= 90) x += 32
    if (y >= 65 && y <= 90) y += 32
    if (x !== y || x === 0) return x - y
  }
}

/** The sign of `decimal` - `d`, exactly. Both are above 0. */
function compareDecimal(decimal: string, d: number): number {
  const [mantissa, exponent] = decimal.toLowerCase().split('e') as [string, string?]
  const [whole, part] = mantissa.split('.') as [string, string?]
  const tens = Number(exponent ?? 0) - (part?.length ?? 0)
  let x = BigInt(whole + (part ?? ''))
  while (!Number.isInteger(d)) {
    d *= 2
    x *= 2n
  }
  let y = BigInt(d)
  if (tens > 0) x *= 10n ** BigInt(tens)
  else y *= 10n ** BigInt(-tens)
  return x < y ? -1 : x > y ? 1 : 0
}

const FLT_MAX = 3.4028234663852886e38
/**
 * strtof of the C library for digits without a sign: the float next to the decimal number.
 * `fround(Number(decimal))` rounds twice. That goes wrong where the first rounding lands exactly between two floats, and only there.
 */
export function strtof(decimal: string): number {
  const d = Number(decimal)
  const near = fround(d)
  if (near === d) return near
  // 2 to the power of 128, minus half a step of the largest float: from there on a float is infinite.
  if (near === Infinity) return d === 3.4028235677973366e38 && compareDecimal(decimal, d) < 0 ? FLT_MAX : near
  const other = 2 * d - near
  if (fround(other) !== other) return near
  const side = compareDecimal(decimal, d)
  return side === 0 ? near : side < 0 ? Math.min(near, other) : Math.max(near, other)
}

/** ParseType, then an address in the object: `store.value` is that field. */
export type INIFieldParseProc = (ini: INI, instance: any, store: Ref<any>, userData: any) => void

export type Offset<T = any> = 0 | (keyof T & string) | `${keyof T & string}.${string}`

/**
 * Parse tables for all fields of each data block are created using these: token of the field, the parse function, field-specific data, offset to data field.
 * A table ends with a line without a token. If that line has a parse function, it gets each field that the table does not name, with the token as its data.
 */
export type FieldParse<T = any> = readonly [token: string | null, parse: INIFieldParseProc | null, userData: unknown, offset: Offset<T>]

export type LookupListRec = { readonly name: string | null; readonly value: number }

const MAX_MULTI_FIELDS = 16

export class MultiIniFieldParse {
  private m_fieldParse: (readonly FieldParse[] | null)[] = []
  private m_extraOffset: Offset[] = []

  /** Without a table a block has no field and only needs its end. */
  add(f: readonly FieldParse[] | null, e: Offset = 0): void {
    if (this.m_fieldParse.length >= MAX_MULTI_FIELDS) throw error('ERROR_BUG', 'too many multi-fields in INI::initFromINIMultiProc')
    this.m_fieldParse.push(f)
    this.m_extraOffset.push(e)
  }

  getCount(): number {
    return this.m_fieldParse.length
  }
  getNthFieldParse(i: number): readonly FieldParse[] | null {
    return this.m_fieldParse[i]!
  }
  getNthExtraOffset(i: number): Offset {
    return this.m_extraOffset[i]!
  }
}

export type INIBlockParse = (ini: INI) => void
export type BuildMultiIniFieldProc = (p: MultiIniFieldParse) => void

const untranslated = (name: string): INIBlockParse => () => {
  throw new Untranslated(name)
}
/**
 * This is the table of data types we can have in INI files. The file that translates a function enters it here, and whoever calls it takes it from here:
 * `theTypeTable.Terrain = parseTerrainDefinition`.
 */
export const theTypeTable = {
  AIData: untranslated('INI::parseAIDataDefinition'),
  Animation: untranslated('INI::parseAnim2DDefinition'),
  Armor: untranslated('INI::parseArmorDefinition'),
  AudioEvent: untranslated('INI::parseAudioEventDefinition'),
  AudioSettings: untranslated('INI::parseAudioSettingsDefinition'),
  Bridge: untranslated('INI::parseTerrainBridgeDefinition'),
  Campaign: untranslated('INI::parseCampaignDefinition'),
  ChallengeGenerals: untranslated('INI::parseChallengeModeDefinition'),
  CommandButton: untranslated('INI::parseCommandButtonDefinition'),
  CommandMap: untranslated('INI::parseMetaMapDefinition'),
  CommandSet: untranslated('INI::parseCommandSetDefinition'),
  ControlBarScheme: untranslated('INI::parseControlBarSchemeDefinition'),
  ControlBarResizer: untranslated('INI::parseControlBarResizerDefinition'),
  CrateData: untranslated('INI::parseCrateTemplateDefinition'),
  Credits: untranslated('INI::parseCredits'),
  WindowTransition: untranslated('INI::parseWindowTransitions'),
  DamageFX: untranslated('INI::parseDamageFXDefinition'),
  DialogEvent: untranslated('INI::parseDialogDefinition'),
  DrawGroupInfo: untranslated('INI::parseDrawGroupNumberDefinition'),
  EvaEvent: untranslated('INI::parseEvaEvent'),
  FXList: untranslated('INI::parseFXListDefinition'),
  GameData: untranslated('INI::parseGameDataDefinition'),
  InGameUI: untranslated('INI::parseInGameUIDefinition'),
  Locomotor: untranslated('INI::parseLocomotorTemplateDefinition'),
  Language: untranslated('INI::parseLanguageDefinition'),
  MapCache: untranslated('INI::parseMapCacheDefinition'),
  MapData: untranslated('INI::parseMapDataDefinition'),
  MappedImage: untranslated('INI::parseMappedImageDefinition'),
  MiscAudio: untranslated('INI::parseMiscAudio'),
  Mouse: untranslated('INI::parseMouseDefinition'),
  MouseCursor: untranslated('INI::parseMouseCursorDefinition'),
  MultiplayerColor: untranslated('INI::parseMultiplayerColorDefinition'),
  MultiplayerStartingMoneyChoice: untranslated('INI::parseMultiplayerStartingMoneyChoiceDefinition'),
  OnlineChatColors: untranslated('INI::parseOnlineChatColorDefinition'),
  MultiplayerSettings: untranslated('INI::parseMultiplayerSettingsDefinition'),
  MusicTrack: untranslated('INI::parseMusicTrackDefinition'),
  Object: untranslated('INI::parseObjectDefinition'),
  ObjectCreationList: untranslated('INI::parseObjectCreationListDefinition'),
  ObjectReskin: untranslated('INI::parseObjectReskinDefinition'),
  ParticleSystem: untranslated('INI::parseParticleSystemDefinition'),
  PlayerTemplate: untranslated('INI::parsePlayerTemplateDefinition'),
  Road: untranslated('INI::parseTerrainRoadDefinition'),
  Science: untranslated('INI::parseScienceDefinition'),
  Rank: untranslated('INI::parseRankDefinition'),
  SpecialPower: untranslated('INI::parseSpecialPowerDefinition'),
  ShellMenuScheme: untranslated('INI::parseShellMenuSchemeDefinition'),
  Terrain: untranslated('INI::parseTerrainDefinition'),
  Upgrade: untranslated('INI::parseUpgradeDefinition'),
  Video: untranslated('INI::parseVideoDefinition'),
  WaterSet: untranslated('INI::parseWaterSettingDefinition'),
  WaterTransparency: untranslated('INI::parseWaterTransparencyDefinition'),
  Weather: untranslated('INI::parseWeatherDefinition'),
  Weapon: untranslated('INI::parseWeaponTemplateDefinition'),
  WebpageURL: untranslated('INI::parseWebpageURLDefinition'),
  HeaderTemplate: untranslated('INI::parseHeaderTemplateDefinition'),
  StaticGameLOD: untranslated('INI::parseStaticGameLODDefinition'),
  DynamicGameLOD: untranslated('INI::parseDynamicGameLODDefinition'),
  LODPreset: untranslated('INI::parseLODPreset'),
  BenchProfile: untranslated('INI::parseBenchProfile'),
  ReallyLowMHz: untranslated('parseReallyLowMHz'),
  ScriptAction: untranslated('ScriptEngine::parseScriptAction'),
  ScriptCondition: untranslated('ScriptEngine::parseScriptCondition'),
}

function findBlockParse(token: string): INIBlockParse | null {
  return Object.hasOwn(theTypeTable, token) ? theTypeTable[token as keyof typeof theTypeTable] : null
}

/** The line of the table for this field, or `null`. */
function findFieldParse(parseTable: readonly FieldParse[] | null, token: string): FieldParse | null {
  if (parseTable === null) return null // The C++ follows the null pointer.
  for (const parse of parseTable) {
    if (parse[0] === token) return parse[1] === null ? null : parse
    if (parse[0] === null) return parse[1] === null ? null : [null, parse[1], token, parse[3]]
  }
  throw new Error(`a parse table without its last line, looked at for ${token}`)
}

/** The C++'s `(char *)what + offset + extraOffset`. */
function fieldAt(what: any, offset: Offset, extraOffset: Offset): Ref<any> {
  const path = extraOffset === 0 ? offset : offset === 0 ? extraOffset : `${extraOffset}.${offset}`
  if (path === 0) return ref(what)
  const names = path.split('.')
  const name = names.pop()!
  let object = what
  for (const n of names) object = object[n]
  if (!(name in object)) throw new Error(`a parse table names a field that is not there: ${path}`)
  return {
    get value() {
      return object[name]
    },
    set value(value) {
      object[name] = value
    },
  }
}

const INI_MAX_CHARS_PER_LINE = 1028

/** These control the behavior of loading the INI data into items */
export const INILoadType = {
  INI_LOAD_INVALID: 0,
  /** create new or load *over* existing data instance */
  INI_LOAD_OVERWRITE: 1,
  /** create new or load into *new* override data instance */
  INI_LOAD_CREATE_OVERRIDES: 2,
  /** create new or continue loading into existing data instance. */
  INI_LOAD_MULTIFILE: 3,
} as const
export type INILoadType = (typeof INILoadType)[keyof typeof INILoadType]

/** INI Reader interface */
export class INI {
  /** The whole file, and `null` while none is open. */
  private m_readBuffer: Uint8Array | null = null
  private m_readBufferNext = 0
  private m_filename = 'None'
  private m_loadType: INILoadType = INILoadType.INI_LOAD_INVALID
  private m_lineNum = 0
  /** The line up to its comment, and the same as bytes. */
  private m_buffer = ''
  private m_bufferBytes = new Uint8Array(INI_MAX_CHARS_PER_LINE)
  private m_seps = ' \n\r\t='
  private m_sepsPercent = ' \n\r\t=%'
  private m_sepsColon = ' \n\r\t=:'
  private m_sepsQuote = '"\n='
  private m_blockEndToken = 'END'
  private m_endOfFile = false

  getFilename(): string {
    return this.m_filename
  }
  getLoadType(): INILoadType {
    return this.m_loadType
  }
  getLineNum(): number {
    return this.m_lineNum
  }
  getSeps(): string {
    return this.m_seps
  }
  getSepsPercent(): string {
    return this.m_sepsPercent
  }
  getSepsColon(): string {
    return this.m_sepsColon
  }
  getSepsQuote(): string {
    return this.m_sepsQuote
  }
  isEOF(): boolean {
    return this.m_endOfFile
  }

  /**
   * Load all INI files in the specified directory (and subdirectories). The C++ does not look at `subdirs`, and all callers say true.
   * We load the ones in subdirectories *after* we load all the files in the current directory
   */
  loadDirectory(dirName: string, subdirs: boolean, loadType: INILoadType, pXfer: Xfer | null): void {
    if (dirName === '') throw error('INI_INVALID_DIRECTORY')

    const filenameList: string[] = []
    dirName += '\\'
    G.TheFileSystem!.getFileListInDirectory(dirName, '*.ini', filenameList, true)
    // Load the INI files in the dir now, in a sorted order.  This keeps things the same between machines
    // in a network game.
    const residesInSubdirectory = (filename: string): boolean => /[\\/]/.test(filename.slice(dirName.length))
    for (const filename of filenameList) {
      if (!residesInSubdirectory(filename)) this.load(filename, loadType, pXfer)
    }
    for (const filename of filenameList) {
      if (residesInSubdirectory(filename)) this.load(filename, loadType, pXfer)
    }
  }

  private prepFile(filename: string, loadType: INILoadType): void {
    // if we have a file open already -- we can't do another one
    if (this.m_readBuffer !== null) throw error('INI_FILE_ALREADY_OPEN', filename)

    const file = G.TheFileSystem!.openFile(filename, 1 /* File::READ */)
    if (file === null) throw error('INI_CANT_OPEN_FILE', filename)
    this.m_readBuffer = file.readEntireAndClose()

    this.m_filename = filename
    this.m_loadType = loadType
  }

  private unPrepFile(): void {
    this.m_readBuffer = null
    this.m_readBufferNext = 0
    this.m_filename = 'None'
    this.m_loadType = INILoadType.INI_LOAD_INVALID
    this.m_lineNum = 0
    this.m_endOfFile = false
    INIFile.s_xfer = null
  }

  /** Load and parse an INI file */
  load(filename: string, loadType: INILoadType, pXfer: Xfer | null): void {
    // The C++ calls setFPMode() here, so that the processor rounds to floats. `fround` does it for us.
    INIFile.s_xfer = pXfer
    this.prepFile(filename, loadType)

    try {
      // read all lines in the file
      while (!this.m_endOfFile) {
        this.readLine()

        const currentLine = this.m_buffer

        // the first word is the type of data we're processing
        const token = strtok(this.m_buffer, this.m_seps)
        if (token !== null) {
          const parse = findBlockParse(token)
          if (parse !== null) {
            try {
              parse(this)
            } catch (e) {
              throw new INIException(`Error parsing INI file '${this.m_filename}' (Line: '${currentLine}')\n`, e)
            }
          } else {
            throw error('INI_UNKNOWN_TOKEN', `[LINE: ${this.m_lineNum} - FILE: '${this.m_filename}'] Unknown block '${token}'`)
          }
        }
      }
    } finally {
      this.unPrepFile()
    }
  }

  /** Read a line from the already open file. Any comments will be removed and therefore ignored from any given line */
  private readLine(): void {
    let length = 0 // of the text before the comment
    if (!this.m_endOfFile) {
      const buffer = this.m_readBuffer!
      let ended = false
      let p = 0
      while (p !== INI_MAX_CHARS_PER_LINE) {
        if (this.m_readBufferNext === buffer.length) {
          this.m_endOfFile = true
          break
        }
        let c = buffer[this.m_readBufferNext++]!
        if (c === 10) break
        if (c === 0 || c === 59 /* ; */) ended = true
        else if (c < 32) c = 32
        if (!ended) this.m_bufferBytes[length++] = c
        p++
      }
      // increase our line count
      this.m_lineNum++
    }
    const line = this.m_bufferBytes.subarray(0, length)
    this.m_buffer = String.fromCharCode(...line)

    if (INIFile.s_xfer !== null) INIFile.s_xfer.xferUser(line, length)
  }

  initFromINI<T extends object>(what: T | null, parseTable: readonly FieldParse<T>[] | null): void {
    const p = new MultiIniFieldParse()
    p.add(parseTable)
    this.initFromINIMulti(what, p)
  }

  initFromINIMultiProc(what: object | null, proc: BuildMultiIniFieldProc): void {
    const p = new MultiIniFieldParse()
    proc(p)
    this.initFromINIMulti(what, p)
  }

  initFromINIMulti(what: object | null, parseTableList: MultiIniFieldParse): void {
    let done = false

    if (what === null) throw error('INI_INVALID_PARAMS')

    // read each of the data fields
    while (!done) {
      this.readLine()

      // check for end token
      const field = strtok(this.m_buffer, this.getSeps())
      if (field !== null) {
        if (stricmp(field, this.m_blockEndToken) === 0) {
          done = true
        } else {
          let found = false
          for (let ptIdx = 0; ptIdx < parseTableList.getCount(); ++ptIdx) {
            const line = findFieldParse(parseTableList.getNthFieldParse(ptIdx), field)
            if (line !== null) {
              const [, parse, userData, offset] = line
              // parse this block and check for parse errors
              try {
                parse!(this, what, fieldAt(what, offset, parseTableList.getNthExtraOffset(ptIdx)), userData)
              } catch (e) {
                throw new INIException(`[LINE: ${this.m_lineNum} - FILE: '${this.m_filename}'] Error reading field '${field}'\n`, e)
              }
              found = true
              break
            }
          }

          if (!found) throw error('INI_UNKNOWN_TOKEN', `[LINE: ${this.m_lineNum} - FILE: '${this.m_filename}'] Unknown field '${field}'`)
        }
      }

      // sanity check for reaching end of file with no closing end token
      if (!done && this.isEOF()) {
        throw error('INI_MISSING_END_TOKEN', this.m_filename)
      }
    }
  }

  /**
   * return the next token. if seps is null (or omitted), the standard seps are used.
   *
   * this will *never* return null; if there are no more tokens, an exception will be thrown.
   */
  getNextToken(seps: string | null = null): string {
    const token = strtok(null, seps ?? this.getSeps())
    if (token === null) throw error('INI_INVALID_DATA', 'a value is missing')
    return token
  }

  /**
   * just like getNextToken(), except that null is returned if no more tokens are present
   * (rather than throwing an exception). usually you should call getNextToken(),
   * but for some cases this is handier (ie, parsing a variable-length number of tokens).
   */
  getNextTokenOrNull(seps: string | null = null): string | null {
    return strtok(null, seps ?? this.getSeps())
  }

  /**
   * This is called when the next thing you expect is something like:
   *
   * Tag:value
   *
   * pass "Tag" (without the colon) for 'expected', and you will have the 'value'
   * token returned.
   *
   * If "Tag" is not the next token, an error is thrown.
   */
  getNextSubToken(expected: string): string {
    const token = this.getNextToken(this.getSepsColon())
    if (stricmp(token, expected) !== 0) throw error('INI_INVALID_DATA', `${token} stands where ${expected} is expected`)
    return this.getNextToken(this.getSepsColon())
  }

  /**
   * return the next ascii string. this is usually the same the result of getNextToken(),
   * except that it allows for quote-delimited strings (eg, "foo bar"), so you can
   * get strings with spaces, and/or empty strings.
   */
  getNextAsciiString(): string {
    let token = this.getNextTokenOrNull()
    if (token === null) return ''
    if (token[0] !== '"') return token

    let buff = token.slice(1)
    token = this.getNextTokenOrNull(this.getSepsQuote())
    if (token !== null) {
      // A last word of one letter sticks to the word before it.
      if (token.length > 1 && token[1] !== '\t') buff += ' '
      buff += token
    } else if (buff.endsWith('"')) {
      // strip off trailing quote jba. [2/12/2003]
      buff = buff.slice(0, -1)
    }
    return buff
  }

  /** fixed version of above.  We can't fix the regular one for fear of breaking existing code. :-( */
  getNextQuotedAsciiString(): string {
    let token = this.getNextTokenOrNull()
    if (token === null) return ''
    if (token[0] !== '"') return token

    let buff = token.slice(1)
    //Check for end of quoted string.  Checking here fixes cases where quoted string on same line with other data.
    if (buff.endsWith('"')) return buff.slice(0, -1)

    // A last word of one letter is lost.
    token = this.getNextToken(this.getSepsQuote())
    if (token.length > 1 && token[1] !== '\t') buff += ` ${token}`
    return buff
  }

  static scanScience(token: string): number {
    return G.TheScienceStore!.friend_lookupScience(token)
  }

  // The three below are sscanf with %d, %u and %f. It reads as far as the number goes and leaves the rest, so 12.5 is 12 for a whole number.
  // No blank can stand in front, since it separates tokens.

  static scanInt(token: string): number {
    const digits = /^[+-]?[0-9]+/.exec(token)
    if (digits === null) throw error('INI_INVALID_DATA', `${token} is not a whole number`)
    return Number(BigInt.asIntN(32, BigInt(digits[0])))
  }

  /** Takes a minus: -1 is 4294967295. */
  static scanUnsignedInt(token: string): number {
    return INI.scanInt(token) >>> 0
  }

  static scanReal(token: string): number {
    const number = /^([+-]?)((?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:e[+-]?[0-9]+)?)/i.exec(token)
    if (number === null) throw error('INI_INVALID_DATA', `${token} is not a number`)
    const value = strtof(number[2]!)
    return number[1] === '-' ? -value : value
  }

  static scanPercentToReal(token: string): number {
    return fround(INI.scanReal(token) / 100)
  }

  static scanBool(token: string): boolean {
    // translate string yes/no into TRUE/FALSE
    if (stricmp(token, 'yes') === 0) return true
    else if (stricmp(token, 'no') === 0) return false
    throw error('INI_INVALID_DATA', `invalid boolean token ${token} -- expected Yes or No`)
  }

  /** The list may end with null, as in the C++. */
  static scanIndexList(token: string, nameList: readonly (string | null)[] | null): number {
    if (nameList?.[0] == null) throw error('INI_INVALID_NAME_LIST')

    // search for matching name
    for (let count = 0; nameList[count] != null; count++) if (stricmp(nameList[count]!, token) === 0) return count
    throw error('INI_INVALID_DATA', `token ${token} is not a valid member of the index list`)
  }

  static scanLookupList(token: string, lookupList: readonly LookupListRec[] | null): number {
    if (lookupList?.[0]?.name == null) throw error('INI_INVALID_NAME_LIST')

    // search for matching name
    for (const { name, value } of lookupList) {
      if (name === null) break
      if (stricmp(name, token) === 0) return value
    }
    throw error('INI_INVALID_DATA', `token ${token} is not a valid member of the lookup list`)
  }

  static parseUnsignedByte(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    const value = INI.scanInt(ini.getNextToken())
    if (value < 0 || value > 255) throw error('ERROR_BUG', 'Bad value INI::parseUnsignedByte')
    store.value = value
  }

  static parseShort(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    const value = INI.scanInt(ini.getNextToken())
    if (value < -32768 || value > 32767) throw error('ERROR_BUG', 'Bad value INI::parseShort')
    store.value = value
  }

  static parseUnsignedShort(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    const value = INI.scanInt(ini.getNextToken())
    if (value < 0 || value > 65535) throw error('ERROR_BUG', 'Bad value INI::parseUnsignedShort')
    store.value = value
  }

  static parseInt(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    store.value = INI.scanInt(ini.getNextToken())
  }

  static parseUnsignedInt(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    store.value = INI.scanUnsignedInt(ini.getNextToken())
  }

  static parseReal(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    store.value = INI.scanReal(ini.getNextToken())
  }

  static parsePositiveNonZeroReal(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    store.value = INI.scanReal(ini.getNextToken())
    if (store.value <= 0) throw error('INI_INVALID_DATA', `invalid Real value ${store.value} -- expected > 0`)
  }

  /** Parse a degree value (0 to 360) and store the radian value of that degree in a Real */
  static parseAngleReal(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    const token = ini.getNextToken()

    const RADS_PER_DEGREE = fround(fround(3.14159265359) / 180)
    store.value = fround(INI.scanReal(token) * RADS_PER_DEGREE)
  }

  /** Parse an angular velocity in degrees-per-sec and store the rads-per-frame value of that degree in a Real */
  static parseAngularVelocityReal(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    store.value = ConvertAngularVelocityInDegreesPerSecToRadsPerFrame(INI.scanReal(ini.getNextToken()))
  }

  /** The buffer token must be in the form of a string "Yes" or "No" (case is ignored) */
  static parseBool(ini: INI, instance: unknown, store: Ref<boolean>, userData: unknown): void {
    store.value = INI.scanBool(ini.getNextToken())
  }

  /** Parse Bool from buffer; if true, or in MASK, otherwise and out MASK. */
  static parseBitInInt32(ini: INI, instance: unknown, s: Ref<number>, mask: number): void {
    if (INI.scanBool(ini.getNextToken())) s.value = (s.value | mask) >>> 0
    else s.value = (s.value & ~mask) >>> 0
  }

  static parseAsciiString(ini: INI, instance: unknown, asciiString: Ref<string>, userData: unknown): void {
    asciiString.value = ini.getNextAsciiString()
  }

  /**
   * Has better support for quoted strings.
   * We don't really need this function, but parseString() is broken and we want to leave it broken to
   * maintain existing code.
   */
  static parseQuotedAsciiString(ini: INI, instance: unknown, asciiString: Ref<string>, userData: unknown): void {
    asciiString.value = ini.getNextQuotedAsciiString()
  }

  static parseAsciiStringVector(ini: INI, instance: unknown, asv: Ref<string[]>, userData: unknown): void {
    asv.value.length = 0
    INI.parseAsciiStringVectorAppend(ini, instance, asv, userData)
  }

  static parseAsciiStringVectorAppend(ini: INI, instance: unknown, asv: Ref<string[]>, userData: unknown): void {
    for (let token = ini.getNextTokenOrNull(); token !== null; token = ini.getNextTokenOrNull()) asv.value.push(token)
  }

  static parseScienceVector(ini: INI, instance: unknown, asv: Ref<number[]>, userData: unknown): void {
    asv.value.length = 0
    for (let token = ini.getNextTokenOrNull(); token !== null; token = ini.getNextTokenOrNull()) {
      if (stricmp(token, 'None') === 0) {
        asv.value.length = 0
        return
      }
      asv.value.push(INI.scanScience(token))
    }
  }

  /** Parse a string label, get the *translated* actual text from the label and store into a *UNICODE* string. */
  static parseAndTranslateLabel(ini: INI, instance: unknown, theString: Ref<string>, userData: unknown): void {
    const translated = G.TheGameText!.fetch(ini.getNextToken())
    if (translated === '') throw error('INI_INVALID_DATA')
    theString.value = translated
  }

  /** Parse a string label assumed as an image as part of the image collection. Translate to an image for storage */
  static parseMappedImage(ini: INI, instance: unknown, store: Ref<any>, userData: unknown): void {
    const token = ini.getNextToken()
    if (G.TheMappedImageCollection) store.value = G.TheMappedImageCollection.findImageByName(token)
  }

  /** Parse a string label assumed as a Anim2D template name. Translate that name to an actual template for storage */
  static parseAnim2DTemplate(ini: INI, instance: unknown, anim2DTemplate: Ref<any>, userData: unknown): void {
    const token = ini.getNextToken()
    if (!G.TheAnim2DCollection) throw error('INI_UNKNOWN_ERROR', 'TheAnim2DCollection is NULL')
    anim2DTemplate.value = G.TheAnim2DCollection.findTemplate(token)
  }

  /** Parse a percent in int or real form such as "23%" or "95.4%" and assign as a number from 0.0 to 1.0 */
  static parsePercentToReal(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    store.value = INI.scanPercentToReal(ini.getNextToken(ini.getSepsPercent()))
  }

  /** Like parseBitString32, for a field of 8 bits. */
  static parseBitString8(ini: INI, instance: unknown, store: Ref<number>, userData: readonly (string | null)[]): void {
    // The original begins with a number that nobody set. This is the reference's way, where a set eighth bit counts as a sign: + and - then fail below.
    const tmp = ref(((store.value << 24) >> 24) >>> 0)
    INI.parseBitString32(ini, null, tmp, userData)
    if (tmp.value & 0xffffff00) throw error('ERROR_BUG', 'Bad bitstring list INI::parseBitString8')
    store.value = tmp.value
  }

  /**
   * We parse each token in the buffer, if the token is in the userData table of strings, we will set the
   * according bit flag for it. Plain names replace the flags that the field has, + and - change them.
   */
  static parseBitString32(ini: INI, instance: unknown, bits: Ref<number>, flagList: readonly (string | null)[] | null): void {
    if (flagList?.[0] == null) throw error('INI_INVALID_NAME_LIST')

    let foundNormal = false
    let foundAddOrSub = false

    // loop through all tokens
    for (let token = ini.getNextTokenOrNull(); token !== null; token = ini.getNextTokenOrNull()) {
      if (stricmp(token, 'NONE') === 0) {
        if (foundNormal || foundAddOrSub) throw error('INI_INVALID_NAME_LIST', 'you may not mix normal and +- ops in bitstring lists')
        bits.value = 0
        break
      }

      if (token[0] === '+') {
        if (foundNormal) throw error('INI_INVALID_NAME_LIST', 'you may not mix normal and +- ops in bitstring lists')
        const bitIndex = INI.scanIndexList(token.slice(1), flagList) // this throws if the token is not found
        bits.value = (bits.value | (1 << bitIndex)) >>> 0
        foundAddOrSub = true
      } else if (token[0] === '-') {
        if (foundNormal) throw error('INI_INVALID_NAME_LIST', 'you may not mix normal and +- ops in bitstring lists')
        const bitIndex = INI.scanIndexList(token.slice(1), flagList) // this throws if the token is not found
        bits.value = (bits.value & ~(1 << bitIndex)) >>> 0
        foundAddOrSub = true
      } else {
        if (foundAddOrSub) throw error('INI_INVALID_NAME_LIST', 'you may not mix normal and +- ops in bitstring lists')

        if (!foundNormal) bits.value = 0

        const bitIndex = INI.scanIndexList(token, flagList) // this throws if the token is not found
        bits.value = (bits.value | (1 << bitIndex)) >>> 0
        foundNormal = true
      }
    }
  }

  /** Parse a color in the form of `RGB_COLOR = R:100 G:114 B:245` and store in "RGBColor" structure */
  static parseRGBColor(ini: INI, instance: unknown, store: Ref<{ red: number; green: number; blue: number }>, userData: unknown): void {
    const colors = ['R', 'G', 'B'].map(name => {
      const color = INI.scanInt(ini.getNextSubToken(name))
      if (color < 0 || color > 255) throw error('INI_INVALID_DATA', `${name}:${color}`)
      return color
    }) as [number, number, number]

    const theColor = store.value
    theColor.red = fround(colors[0] / 255)
    theColor.green = fround(colors[1] / 255)
    theColor.blue = fround(colors[2] / 255)
  }

  /** R, G, B and A of the next two functions, whose text in the C++ is the same up to the last statement. it's ok for A to be omitted. */
  private static parseColors(ini: INI): [red: number, green: number, blue: number, alpha: number] {
    return ['R', 'G', 'B', 'A'].map(name => {
      const token = ini.getNextTokenOrNull(ini.getSepsColon())
      if (token === null) {
        if (name === 'A') return 255
        throw error('INI_INVALID_DATA', `${name} is missing`)
      }
      // if present, the token must match.
      if (stricmp(token, name) !== 0) throw error('INI_INVALID_DATA', `${token} stands where ${name} is expected`)
      const color = INI.scanInt(ini.getNextToken(ini.getSepsColon()))
      if (color < 0 || color > 255) throw error('INI_INVALID_DATA', `${name}:${color}`)
      return color
    }) as [number, number, number, number]
  }

  /** Parse a color in the form of `RGB_COLOR = R:100 G:114 B:245 [A:233]` and store in "RGBAColorInt" structure: the numbers as between 0 and 255 */
  static parseRGBAColorInt(ini: INI, instance: unknown, store: Ref<{ red: number; green: number; blue: number; alpha: number }>, userData: unknown): void {
    const [red, green, blue, alpha] = INI.parseColors(ini)
    const theColor = store.value
    theColor.red = red
    theColor.green = green
    theColor.blue = blue
    theColor.alpha = alpha
  }

  /** Parse a color in the form of `RGB_COLOR = R:100 G:114 B:245 [A:233]` and store as "Color", an Int */
  static parseColorInt(ini: INI, instance: unknown, theColor: Ref<number>, userData: unknown): void {
    const [red, green, blue, alpha] = INI.parseColors(ini)
    theColor.value = (alpha << 24) | (red << 16) | (green << 8) | blue // GameMakeColor
  }

  /** Parse a 3D coordinate of reals in the form of: FIELD_NAME = X:400 Y:-214.3 Z:8.6 */
  static parseCoord3D(ini: INI, instance: unknown, store: Ref<{ x: number; y: number; z: number }>, userData: unknown): void {
    const theCoord = store.value
    theCoord.x = INI.scanReal(ini.getNextSubToken('X'))
    theCoord.y = INI.scanReal(ini.getNextSubToken('Y'))
    theCoord.z = INI.scanReal(ini.getNextSubToken('Z'))
  }

  static parseCoord2D(ini: INI, instance: unknown, store: Ref<{ x: number; y: number }>, userData: unknown): void {
    const theCoord = store.value
    theCoord.x = INI.scanReal(ini.getNextSubToken('X'))
    theCoord.y = INI.scanReal(ini.getNextSubToken('Y'))
  }

  static parseICoord2D(ini: INI, instance: unknown, store: Ref<{ x: number; y: number }>, userData: unknown): void {
    const theCoord = store.value
    theCoord.x = INI.scanInt(ini.getNextSubToken('X'))
    theCoord.y = INI.scanInt(ini.getNextSubToken('Y'))
  }

  /** Parse an audio event for a field that may have none */
  static parseDynamicAudioEventRTS(ini: INI, instance: unknown, theSound: Ref<DynamicAudioEventRTS | null>, userData: unknown): void {
    const token = ini.getNextToken()

    // translate the string into a sound
    if (stricmp(token, 'NoSound') === 0) {
      if (theSound.value) {
        theSound.value.destroy()
        theSound.value = null
      }
    } else {
      if (theSound.value === null) theSound.value = new G.DynamicAudioEventRTS!()
      theSound.value.m_event.setEventName(token)
    }

    if (theSound.value) G.TheAudio!.getInfoForAudioEvent(theSound.value.m_event)
  }

  static parseAudioEventRTS(ini: INI, instance: unknown, store: Ref<AudioEventRTS>, userData: unknown): void {
    const token = ini.getNextToken()

    const theSound = store.value

    // translate the string into a sound
    if (stricmp(token, 'NoSound') !== 0) theSound.setEventName(token)

    G.TheAudio!.getInfoForAudioEvent(theSound)
  }

  // The functions below look up a name, and store null if there is none of that name.

  static parseThingTemplate(ini: INI, instance: unknown, theThingTemplate: Ref<any>, userData: unknown): void {
    const token = ini.getNextToken()
    if (!G.TheThingFactory) throw error('ERROR_BUG', 'TheThingFactory not inited yet')
    theThingTemplate.value = stricmp(token, 'None') === 0 ? null : G.TheThingFactory.findTemplate(token)
  }

  static parseArmorTemplate(ini: INI, instance: unknown, theArmorTemplate: Ref<any>, userData: unknown): void {
    const token = ini.getNextToken()
    theArmorTemplate.value = stricmp(token, 'None') === 0 ? null : G.TheArmorStore!.findArmorTemplate(token)
  }

  static parseWeaponTemplate(ini: INI, instance: unknown, theWeaponTemplate: Ref<any>, userData: unknown): void {
    theWeaponTemplate.value = G.TheWeaponStore!.findWeaponTemplate(ini.getNextToken())
  }

  static parseFXList(ini: INI, instance: unknown, theFXList: Ref<any>, userData: unknown): void {
    theFXList.value = G.TheFXListStore!.findFXList(ini.getNextToken())
  }

  static parseParticleSystemTemplate(ini: INI, instance: unknown, theParticleSystemTemplate: Ref<any>, userData: unknown): void {
    theParticleSystemTemplate.value = G.TheParticleSystemManager!.findTemplate(ini.getNextToken())
  }

  static parseDamageFX(ini: INI, instance: unknown, theDamageFX: Ref<any>, userData: unknown): void {
    const token = ini.getNextToken()
    theDamageFX.value = stricmp(token, 'None') === 0 ? null : G.TheDamageFXStore!.findDamageFX(token)
  }

  static parseObjectCreationList(ini: INI, instance: unknown, theObjectCreationList: Ref<any>, userData: unknown): void {
    theObjectCreationList.value = G.TheObjectCreationListStore!.findObjectCreationList(ini.getNextToken())
  }

  static parseUpgradeTemplate(ini: INI, instance: unknown, theUpgradeTemplate: Ref<any>, userData: unknown): void {
    const token = ini.getNextToken()
    if (!G.TheUpgradeCenter) throw error('ERROR_BUG', 'TheUpgradeCenter not inited yet')
    theUpgradeTemplate.value = G.TheUpgradeCenter.findUpgrade(token)
  }

  static parseSpecialPowerTemplate(ini: INI, instance: unknown, theSpecialPowerTemplate: Ref<any>, userData: unknown): void {
    const token = ini.getNextToken()
    if (!G.TheSpecialPowerStore) throw error('ERROR_BUG', 'TheSpecialPowerStore not inited yet')
    theSpecialPowerTemplate.value = G.TheSpecialPowerStore.findSpecialPowerTemplate(token)
  }

  static parseScience(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    const token = ini.getNextToken()
    if (!G.TheScienceStore) throw error('ERROR_BUG', 'TheScienceStore not inited yet')
    store.value = INI.scanScience(token)
  }

  /** Parse a single string token, check for that token in the index list of names provided and store the index into that list. */
  static parseIndexList(ini: INI, instance: unknown, store: Ref<number>, nameList: readonly (string | null)[]): void {
    store.value = INI.scanIndexList(ini.getNextToken(), nameList)
  }

  static parseByteSizedIndexList(ini: INI, instance: unknown, store: Ref<number>, nameList: readonly (string | null)[]): void {
    const value = INI.scanIndexList(ini.getNextToken(), nameList)
    if (value < 0 || value > 255) throw error('ERROR_BUG', 'Bad index list INI::parseByteSizedIndexList')
    store.value = value
  }

  /** Parse a single string token, check for that token in the index list of names provided and store the associated value into that list. */
  static parseLookupList(ini: INI, instance: unknown, store: Ref<number>, lookupList: readonly LookupListRec[]): void {
    store.value = INI.scanLookupList(ini.getNextToken(), lookupList)
  }

  /** Parse a "random variable". The format is "FIELD = low high [distribution]". */
  static parseGameClientRandomVariable(ini: INI, instance: unknown, store: Ref<GameClientRandomVariable>, userData: unknown): void {
    const low = INI.scanReal(ini.getNextToken())
    const high = INI.scanReal(ini.getNextToken())

    // if omitted, assume uniform
    let type: GameClientRandomVariable['m_type'] = GameClientRandomVariable.DistributionType.UNIFORM
    const token = ini.getNextTokenOrNull()
    if (token !== null) type = INI.scanIndexList(token, GameClientRandomVariable.DistributionTypeNames) as typeof type

    // set the range of the random variable
    store.value.setRange(low, high, type)
  }

  /** parse a duration in msec and convert to duration in frames */
  static parseDurationReal(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    store.value = ConvertDurationFromMsecsToFrames(INI.scanReal(ini.getNextToken()))
  }

  /** parse a duration in msec and convert to duration in integral number of frames, (unsignedint) rounding UP */
  static parseDurationUnsignedInt(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    const val = INI.scanUnsignedInt(ini.getNextToken())
    store.value = Math.ceil(ConvertDurationFromMsecsToFrames(fround(val)))
  }

  /** parse a duration in msec and convert to duration in integral number of frames, (unsignedshort) rounding UP */
  static parseDurationUnsignedShort(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    const val = INI.scanUnsignedInt(ini.getNextToken())
    store.value = Math.ceil(ConvertDurationFromMsecsToFrames(fround(val))) & 0xffff
  }

  /** parse velocity in (dist/sec) and convert to (dist/frame) */
  static parseVelocityReal(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    store.value = ConvertVelocityInSecsToFrames(INI.scanReal(ini.getNextToken()))
  }

  /** parse acceleration in (dist/sec^2) and convert to (dist/frame^2) */
  static parseAccelerationReal(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    store.value = ConvertAccelerationInSecsToFrames(INI.scanReal(ini.getNextToken()))
  }

  static parseVeterancyLevelFlags(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    let flags = VETERANCY_LEVEL_FLAGS_ALL
    for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
      if (stricmp(token, 'ALL') === 0) flags = VETERANCY_LEVEL_FLAGS_ALL
      else if (stricmp(token, 'NONE') === 0) flags = VETERANCY_LEVEL_FLAGS_NONE
      else if (token[0] === '+') flags = setVeterancyLevelFlag(flags, INI.scanIndexList(token.slice(1), G.TheVeterancyNames))
      else if (token[0] === '-') flags = clearVeterancyLevelFlag(flags, INI.scanIndexList(token.slice(1), G.TheVeterancyNames))
      else throw error('INI_UNKNOWN_TOKEN', token)
    }
    store.value = flags
  }

  static parseSoundsList(ini: INI, instance: unknown, vec: Ref<string[]>, userData: unknown): void {
    vec.value.length = 0

    const SEPS = ' \t,='
    let c = ini.getNextTokenOrNull(SEPS)
    while (c !== null) {
      vec.value.push(c)
      c = ini.getNextTokenOrNull(SEPS)
    }
  }

  static parseDamageTypeFlags(ini: INI, instance: unknown, store: Ref<DamageTypeFlags>, userData: unknown): void {
    const names = G.DamageTypeFlags.s_bitNameList
    const flags = names.filter(name => name !== null).map(() => true)
    for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
      if (stricmp(token, 'ALL') === 0) flags.fill(true)
      else if (stricmp(token, 'NONE') === 0) flags.fill(false)
      else if (token[0] === '+') flags[INI.scanIndexList(token.slice(1), names)] = true
      else if (token[0] === '-') flags[INI.scanIndexList(token.slice(1), names)] = false
      else throw error('INI_UNKNOWN_TOKEN', token)
    }
    store.value.clear()
    flags.forEach((flag, dt) => {
      if (flag) store.value.set(dt)
    })
  }

  static parseDeathTypeFlags(ini: INI, instance: unknown, store: Ref<number>, userData: unknown): void {
    let flags = DEATH_TYPE_FLAGS_ALL
    for (let token: string | null = ini.getNextToken(); token !== null; token = ini.getNextTokenOrNull()) {
      if (stricmp(token, 'ALL') === 0) flags = DEATH_TYPE_FLAGS_ALL
      else if (stricmp(token, 'NONE') === 0) flags = DEATH_TYPE_FLAGS_NONE
      else if (token[0] === '+') flags = setDeathTypeFlag(flags, INI.scanIndexList(token.slice(1), G.TheDeathNames))
      else if (token[0] === '-') flags = clearDeathTypeFlag(flags, INI.scanIndexList(token.slice(1), G.TheDeathNames))
      else throw error('INI_UNKNOWN_TOKEN', token)
    }
    store.value = flags
  }
}

/**
 * Writes the declaration of a class for the macro fields! of rust/fields, as a beginning to go on from by hand:
 *
 *   node tools/rustfields.ts <GeneralsMD/Code> <class>...
 *
 * The names and values come from the class in src/engine, the tokens from its table, the types from the header of the C++, and what is saved, in its order, from the function xfer. What it does not
 * understand stands in the output as it was found, behind `todo`. So does each field that is not saved: somebody has to say whether it is `state` or `derived`.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const [code, ...classes] = process.argv.slice(2)
if (!code || classes.length === 0) throw new Error('usage: node tools/rustfields.ts <GeneralsMD/Code> <class>...')

const headers = readdirSync(code, { recursive: true, encoding: 'latin1' }).filter(name => /\.(h|cpp)$/i.test(name)).map(name => readFileSync(join(code, name), 'latin1').replaceAll('\r', ''))
const sources = readdirSync('src/engine').filter(name => name.endsWith('.ts')).map(name => readFileSync(join('src/engine', name), 'latin1'))

/** From { to its }. */
function block(text: string, from: number): string {
  let depth = 0
  for (let i = text.indexOf('{', from); i < text.length; i++) {
    if (text[i] === '{') depth++
    else if (text[i] === '}' && --depth === 0) return text.slice(text.indexOf('{', from) + 1, i)
  }
  return ''
}
/** What the text has at the top level between commas. */
function parts(text: string): string[] {
  const list: string[] = []
  let depth = 0
  let start = 0
  let quote = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quote) quote = c === quote ? '' : quote
    else if (c === "'") quote = c
    else if ('([{'.includes(c)) depth++
    else if (')]}'.includes(c)) depth--
    else if (c === ',' && depth === 0) {
      list.push(text.slice(start, i).trim())
      start = i + 1
    }
  }
  return [...list, text.slice(start).trim()].filter(part => part !== '')
}

const types: Record<string, string> = {
  Real: 'Real', Int: 'i32', UnsignedInt: 'u32', Bool: 'bool', Byte: 'i8', UnsignedByte: 'u8', Short: 'i16', UnsignedShort: 'u16', NameKeyType: 'NameKeyType', Color: 'i32', ObjectID: 'ObjectID',
  ScienceVec: 'Vec<ScienceType>', AudioEventRTS: 'AsciiString', 'const AudioEventRTS *': 'AsciiString', AsciiStringList: 'Vec<AsciiString>', AsciiStringVector: 'Vec<AsciiString>', 'DynamicAudioEventRTS *': 'AsciiString',
}
/** A pointer to a template is a number in its store; a list is a Vec. */
const typed = (type: string): string => {
  const list = /^std::(?:vector|list)<(.*)>$/.exec(type)
  if (list) return `Vec<${typed(list[1]!.trim())}>`
  const template = /^(?:const )?(\w*(?:Template|FXList|ObjectCreationList|DamageFX|CommandButton|CommandSet|ArmorTemplateSet)) \*$/.exec(type)
  return types[type] ?? (template ? `${template[1]}Ref` : type)
}
function value(text: string, type: string): string {
  const row = /^(?:Array\.from\(\{ length: .*? \}, |table\()\(\) => (.*)\)$/.exec(text.trim())?.[1] ?? /^\[(null(?:, null)*|0(?:, 0)*)\]$/.exec(text.trim())?.[1]?.replace(/,.*/, '')
  if (row !== undefined) {
    const one = value(row, /^\[(.*);/.exec(type)?.[1] ?? '')
    return one ? `[${one}; ${/; (.*)\]$/.exec(type)?.[1] ?? 'N'}]` : ''
  }
  let v = text.trim().replace(/ as [\w.]+$/, '').replaceAll('.', '::').replace(/(\d)::(\d)/g, '$1.$2').replace(/^fround\((.*)\)$/, '$1').replace(/^\[\]$/, '').replace(/^''$/, '').replace(/^new \w+\(\)$/, '')
  if (v === 'null') v = ''
  if (type === 'Real' && /^-?\d+$/.test(v)) v += '.0'
  if (/^(0|0\.0|false)$/.test(v)) v = '' // the Default
  if (/^'.+'$/.test(v)) v = `"${v.slice(1, -1).replaceAll('::', '.')}".into()`
  return v
}
/** Those that look nothing up are of the crate `ini`, the others functions of the crate `rules`. */
const plainParsers = new Set([...readFileSync('rust/ini/src/parse.rs', 'utf8').matchAll(/pub fn (parse\w+)/g)].map(m => m[1]!))
const parser = (name: string, userData: string): string => {
  const f = name.replace(/^INI\.(\w+)$/, (all, own: string) => (plainParsers.has(own) ? all : own)).replaceAll('.', '::')
  return userData === 'null' ? f : `${f}(${userData.replaceAll('.', '::')})`
}

for (const name of classes) {
  const source = sources.find(text => new RegExp(`^export (abstract )?class ${name}\\b`, 'm').test(text))
  if (source === undefined) throw new Error(`no class ${name}`)
  const at = source.search(new RegExp(`^export (abstract )?class ${name}\\b`, 'm'))
  const base = /^export (?:abstract )?class \w+ extends (\w+)/.exec(source.slice(at))?.[1]
  const body = block(source, at)
  const constructor = /^  constructor\(/m.exec(body)
  const set = new Map(constructor ? [...block(body, constructor.index + body.slice(constructor.index).search(/\) \{/)).matchAll(/^ {4}this\.(m_\w+) = (.*?)(?: \/\/ (.*))?$/gm)].map(m => [m[1]!, m[2]!]) : [])

  // The class in the header, for the types.
  let header = ''
  for (const text of headers) {
    const start = new RegExp(`^(?:class|struct) ${name}\\b[^;]*?\\{`, 'm').exec(text)
    if (start) header = block(text, start.index)
  }
  const cType = (field: string): string => {
    const found = new RegExp(`^\\s*(?:mutable )?((?:const )?[\\w:<>]+(?: ?\\*)?)\\s*\\b${field}\\b\\s*((?:\\[.*?\\])*)`, 'm').exec(header)
    if (!found) return ''
    const type = found[1]!.replace(/ ?\*/, ' *')
    return [...(found[2] ?? '').matchAll(/\[(.*?)\]/g)].reverse().reduce((inner, [, size]) => `[${inner}; ${/^\d+$/.test(size!.trim()) ? size!.trim() : `${size!.trim()} as usize`}]`, typed(type))
  }

  // What xfer() does with fields, in its order.
  const saves = new Map<string, string>()
  const strange: string[] = []
  let version = ''
  const xfer = /^ {2}(?:override )?xfer\(xfer: Xfer(?: \| null)?\): void \{/m.exec(body)
  if (xfer) {
    let since = ''
    const lines = block(body, xfer.index + xfer[0].length - 2).split('\n').map(line => line.trim().replace(/ \/\/.*$/, '')).filter(line => line !== '' && !line.startsWith('//'))
    for (const line of lines) {
      const known = /^const currentVersion(?:: \w+)? = (\d+)$/.exec(line)
      if (known) version = known[1]!
      if (known || /^const version = |xferVersion\(|^super\.xfer\(/.test(line)) continue
      const later = /^if \(version\.value >= (\d+)\)(?: \{| (.*))$/.exec(line)
      if (later && later[2] === undefined) {
        since = later[1]!
        continue
      }
      if (line === '}' && since) {
        since = ''
        continue
      }
      const call = (later?.[2] ?? line).replace(/^xfer!?\.xfer/, '')
      const from = later?.[1] ?? since
      const plain = /^(?:Real|Int|UnsignedInt|Bool|Byte|UnsignedByte|Short|UnsignedShort|ObjectID|DrawableID|AsciiString|UnicodeString|Color)\(refTo\(this, '(m_\w+)'\)\)$/.exec(call)
        ?? /^User_Ref\(refTo\(this, '(m_\w+)'\)(?: as [^,]+)?, XferType\.\w+.*\)$/.exec(call)
        ?? /^(?:I?Coord[23]D|IRegion2D|Matrix3D|RGBColor|RGBAColorInt|STLObjectIDVector|STLObjectIDList|STLIntList)\(this\.(m_\w+)!?\)$/.exec(call)
        ?? /^this\.(m_\w+)\.xfer\(xfer!?\)$/.exec(call)
      const snapshot = /^Snapshot\(this\.(m_\w+)!?\)$/.exec(call)
      const named = /^(ScienceType|ScienceVec|UpgradeMask)\(.*\b(m_\w+)\b.*\)$/.exec(call)
      const how = [...(from ? [`since ${from}`] : []), ...(snapshot ? ['snapshot'] : []), ...(named ? [`with xfer${named[1]}`] : [])]
      const field = plain?.[1] ?? snapshot?.[1] ?? named?.[2]
      if (field && !saves.has(field) && how.length < 2) saves.set(field, `save${how.length ? `(${how[0]})` : ''}`)
      else strange.push(line)
    }
  }

  // Every line of a table that names a field of the class; tables of other classes in the file do not.
  const tokens = new Map<string, string[]>()
  const whole: string[] = []
  const comment = new Map<string, string>()
  const fields = [...body.matchAll(/((?:^ {2}\/\*\* .*? \*\/\n)?)^ {2}(?:declare )?(?:readonly )?(m_\w+)(?:: ([^=\n]*?))?(?: = (.*?))?(?: \/\/ (.*))?$/gm)]
  const names = new Set(fields.map(m => m[2]!))
  const tablesOf = (type: string): string[] => [...source.matchAll(new RegExp(`FieldParse${type}\\[\\][^=]*= `, 'g'))].map(m => source.slice(m.index + m[0].length))
  const own = tablesOf(`<${name}>`)
  const tables = own.length || !/ModuleData$/.test(name) ? own : tablesOf('')
  for (const table of tables) {
    for (const row of table.slice(0, table.indexOf('[null, null')).matchAll(/^\s*\[('.*)\],/gm)) {
      const [token, parse, userData, offset] = parts(row[1]!) as [string, string, string, string]
      const [, field = '', first, second] = /^['`](\w+)(?:\.([^.'`]+))?(?:\.([^.'`]+))?['`]$/.exec(offset) ?? []
      const [one, two] = [first, second].map(i => i?.replace(/^\$\{(.*)\}$/, '$1').replaceAll('.', '::'))
      const by = parser(parse, userData)
      const entry = `"${token.slice(1, -1)}": ${two !== undefined ? `places(${one}, ${two}, ${by})` : one !== undefined ? `place(${one}, ${by})` : by}`
      const list = names.has(field) ? (tokens.get(field) ?? []) : whole
      const text = offset === '0' || list !== whole ? entry : `todo ${row[0].trim()}`
      if (!list.includes(text)) list.push(text) // The type of a function can stand beside that of the table.
      if (list !== whole) tokens.set(field, list)
    }
  }

  const lines = fields.map(([, doc, field, tsType, init, note]) => {
    const type = cType(field!) || `todo<${tsType}>`
    const text = note ?? /\/\*\* (.*) \*\//.exec(doc!)?.[1]
    if (text) comment.set(field!, text)
    const v = value(init ?? set.get(field!) ?? '', type)
    const word = xfer ? [saves.get(field!) ?? 'todo state or derived'] : []
    return [field!, `${text ? `        /// ${text}\n` : ''}        ${[`${field}: ${type}${v ? ` = ${v}` : ''}`, ...word, ...(tokens.get(field!) ?? [])].join(', ')};`] as const
  })
  // A struct whose tokens count in this block too.
  for (const [, , field] of body.matchAll(/p\.add\((\w+)\.getFieldParse\(\), '(m_\w+)'\)/g)) for (const line of lines) if (line[0] === field) (line as unknown as [string, string])[1] = line[1].replace(/;$/, ', fields;')
  // In the order of the file, and then what is not in it.
  const place = (field: string): number => [...saves.keys(), field].indexOf(field)
  lines.sort(([a], [b]) => place(a) - place(b))
  console.log(`fields! {\n    pub struct ${name}${base ? ` : ${base}` : ''}${version ? `, version ${version}` : ''} {\n${lines.map(line => line[1]).join('\n')}\n${strange.map(line => `        // todo xfer: ${line}\n`).join('')}${whole.map(entry => `        ${entry};\n`).join('')}    }\n}\n`)
}

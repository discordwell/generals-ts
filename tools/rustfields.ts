/**
 * Writes the declaration of a class for the macro fields! of rust/fields, as a beginning to go on from by hand:
 *
 *   node tools/rustfields.ts <GeneralsMD/Code> <class>...
 *
 * The names and values come from the class in src/engine, the tokens from its table, the types from the header of the C++. What it does not understand stands in the output as it was found, behind `todo`.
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
  Real: 'Real', Int: 'i32', UnsignedInt: 'u32', Bool: 'bool', Byte: 'i8', UnsignedByte: 'u8', Short: 'i16', UnsignedShort: 'u16', NameKeyType: 'NameKeyType', Color: 'i32', ObjectID: 'ObjectID', 'const WeaponTemplate *': 'WeaponTemplateRef', 'const FXList *': 'FXListRef',
  ScienceVec: 'Vec<ScienceType>',
}
function value(text: string, type: string): string {
  let v = text.trim().replace(/ as [\w.]+$/, '').replaceAll('.', '::').replace(/(\d)::(\d)/g, '$1.$2').replace(/^fround\((.*)\)$/, '$1').replace(/^\[\]$/, '').replace(/^''$/, '').replace(/^new \w+\(\)$/, '')
  if (v === 'null') v = ''
  if (type === 'Real' && /^-?\d+$/.test(v)) v += '.0'
  if (/^(0|0\.0|false)$/.test(v)) v = '' // the Default
  return v
}
const parser = (name: string, userData: string): string => {
  const f = name.replaceAll('.', '::')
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
    const found = new RegExp(`^\\s*(?:mutable )?((?:const )?[\\w:<>]+(?: ?\\*)?)\\s*\\b${field}\\b\\s*(\\[.*?\\])?`, 'm').exec(header)
    if (!found) return ''
    const type = found[1]!.replace(/ ?\*/, ' *')
    return found[2] ? `[${types[type] ?? type}; ${found[2].slice(1, -1).trim()}]` : (types[type] ?? type)
  }

  // Every line of a table that names a field of the class; tables of other classes in the file do not.
  const tokens = new Map<string, string[]>()
  const whole: string[] = []
  const comment = new Map<string, string>()
  const fields = [...body.matchAll(/((?:^ {2}\/\*\* .*? \*\/\n)?)^ {2}(?:declare )?(?:readonly )?(m_\w+)(?:: ([^=\n]*?))?(?: = (.*?))?(?: \/\/ (.*))?$/gm)]
  const names = new Set(fields.map(m => m[2]!))
  const tables = [...source.matchAll(new RegExp(`FieldParse<${name}>\\[\\][^=]*= `, 'g'))].map(m => source.slice(m.index + m[0].length))
  for (const table of tables) {
    for (const row of table.slice(0, table.indexOf('[null, null')).matchAll(/^\s*\[('.*)\],/gm)) {
      const [token, parse, userData, offset] = parts(row[1]!) as [string, string, string, string]
      const entry = `"${token.slice(1, -1)}": ${parser(parse, userData)}`
      const field = offset.replace(/^'(\w+).*$/, '$1')
      const list = offset === `'${field}'` && names.has(field) ? (tokens.get(field) ?? []) : whole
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
    return `${text ? `        /// ${text}\n` : ''}        ${[`${field}: ${type}${v ? ` = ${v}` : ''}`, ...(tokens.get(field!) ?? [])].join(', ')};`
  })
  console.log(`fields! {\n    pub struct ${name}${base ? ` : ${base}` : ''} {\n${lines.join('\n')}\n${whole.map(entry => `        ${entry};\n`).join('')}    }\n}\n`)
}

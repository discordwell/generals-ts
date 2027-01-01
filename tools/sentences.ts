/**
 * Writes the sentences of which scripts are made, conditions and deeds, out of Electronic Arts' published source: ScriptEngine.cpp has their words and blanks, Scripts.h their numbers.
 *
 *   node tools/sentences.ts <GeneralsMD/Code of Electronic Arts> > src/editor/sentences.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ScriptAction_ScriptActionType, Condition_ConditionType, Parameter_ParameterType } from '../src/engine/enums.ts'

const [folder = ''] = process.argv.slice(2)
const source = readFileSync(join(folder, 'GameEngine/Source/GameLogic/ScriptEngine/ScriptEngine.cpp'), 'latin1')
interface Row { name: string; menu: string; words: string[]; blanks: string[]; wordCount: number; blankCount: number }
const rows = { action: new Map<string, Row>(), condition: new Map<string, Row>() }
let row: Row | null = null
const code = source.replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*/gm, '').replace(/"\s*\n\s*"/g, '')
for (const [, list, key, what, n, text = '', kind = '', number] of code.matchAll(
  /curTemplate\s*=\s*&m_(action|condition)Templates\[\s*(?:ScriptAction|Condition)::(\w+)\s*\]|curTemplate->m_(\w+)(?:\[\s*(\d+)\s*\])?\s*=\s*(?:"((?:[^"\\]|\\.)*)"|Parameter::(\w+)|(\d+))/g)) {
  if (list) {
    // One of them stands there twice, the second time without its words.
    const all = rows[list as 'action' | 'condition']
    row = all.get(key!) ?? { name: '', menu: '', words: [], blanks: [], wordCount: 0, blankCount: 0 }
    all.set(key!, row)
  }
  if (!row) continue
  if (what === 'internalName') row.name = text
  else if (what === 'uiName') row.menu = text
  else if (what === 'uiStrings') row.words[Number(n)] = text.replace(/\\(.)/g, '$1')
  else if (what === 'parameters') row.blanks[Number(n)] = kind
  else if (what === 'numUiStrings') row.wordCount = Number(number)
  else if (what === 'numParameters') row.blankCount = Number(number)
}

function write(title: string, about: string, list: Map<string, Row>, numbers: Record<string, number>): void {
  const lines = [...list].map(([key, { name, menu, words, blanks, wordCount, blankCount }]) => {
    if (name !== key) console.error(`${key} calls itself ${name}.`)
    // One names no kind for its blank, and the constructor of Template leaves the first of all there.
    for (let n = 0; n < blankCount; n++) if (!((blanks[n] ??= 'INT') in Parameter_ParameterType)) throw new Error(`${key} has a blank that nobody knows.`)
    // As Parameter::getUiText puts it together: words and blanks by turns.
    let sentence = ''
    for (let n = 0; n < Math.max(wordCount, blankCount); n++) sentence += (n < wordCount ? words[n] ?? '' : ' ') + (n < blankCount ? `{${blanks[n]}}` : '')
    return [numbers[key]!, key, menu.replace(/_?\/\s*/g, '/'), sentence.replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').replace(/_\//g, '/').trim()] as const
  })
  lines.sort(([a], [b]) => a - b)
  const text = (value: string): string => `'${value.replace(/[\\']/g, '\\$&')}'`
  console.log(`\n/** ${about} */\nexport const ${title}: readonly Row[] = [\n${lines.map(([number, name, menu, sentence]) => `  [${number}, '${name}', ${text(menu)}, ${text(sentence)}],`).join('\n')}\n]`)
}

const notice = readFileSync(new URL('../src/engine/scripts.ts', import.meta.url), 'utf8').split('*/')[0]
console.log(`${notice}*/

// Translated to TypeScript and changed: the templates of ScriptEngine::init (ScriptEngine.cpp), with the numbers of Scripts.h. Written by tools/sentences.ts.

/** Its number, its name in the file, where the original's editor has it in its menu, and its words. What stands in braces is a blank, by the name of its kind in Parameter::ParameterType. */
export type Row = readonly [number: number, name: string, menu: string, sentence: string]`)
write('CONDITIONS', 'When something happens', rows.condition, Condition_ConditionType)
write('DEEDS', 'What happens then', rows.action, ScriptAction_ScriptActionType)

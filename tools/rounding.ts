/**
 * Finds a forgotten or a superfluous rounding in translated code. clang says which type each operation of the C++ has, the TypeScript compiler's API reads the
 * translation, and both functions become a list of steps in the order in which they are computed. The two lists are laid side by side and compared.
 *
 *   node tools/rounding.ts <folder of the reference> <translated .ts file>... [<C++ file>...]
 *
 * The reference is the one with Electronic Arts' rules, which tools/original/build.sh builds. CMake's first step is enough, for only its compile_commands.json is read.
 * The C++ file is the one with the name of the .ts file, in any folder of the engine. Where a .ts file also holds functions of others, name those behind it.
 *
 * First come the wrong roundings and conversions, then operations that are missing, added or in another order, and at last, with "beyond" in them, differences that
 * only show with large numbers. One of the first two kinds gives the exit code 1. A function that is written in another way than the C++ cannot be compared like this:
 * then its results have to be.
 * What a skeleton only says is not translated is counted and left out. The comparisons themselves, `<` for `<=` or `&&` for `||`, are not looked at.
 * A function or constant that only one side names is looked into. One that both name is not: its own comparison shows what is wrong with it.
 */
import { basename, relative } from 'node:path'
import ts from 'typescript'
import { compare, last, type Report, type Result } from './rounding/compare.ts'
import { Reference, type Cpp } from './rounding/cplusplus.ts'
import { OPERATORS, type Names, type Step, type Type } from './rounding/steps.ts'
import { functions, isUntranslated, names, steps, type Here } from './rounding/typescript.ts'

/** The names in a function of the C++ without those that it declares: a constant in there may stand outside of the function here. */
const namesOf = (list: Step[]): Names => {
  const of = (what: Step['what']): string[] => list.filter(s => s.what === what).map(s => s.name)
  const declared = new Set(of('set'))
  return { called: new Set(of('call')), all: new Set([...of('call'), ...of('value').filter(n => !declared.has(n)).map(last)]) }
}

/** So many missing or added operations are named for one function. */
const MOST = 12

/** The C++ names that a name here can stand for: itself, an operator, or itself without the types of the parameters. */
function cppNames(here: Here): string[] {
  if (here.constant) return [here.name]
  if (here.owner && (here.name === here.owner || here.name === 'fields')) return [here.owner, 'fields']
  const out = [here.name, ...(OPERATORS[here.name.split('_')[0]!] ?? [])]
  if (here.name === 'destroy') out.push(`~${here.owner}`)
  for (let at = here.name.lastIndexOf('_'); at > 0; at = here.name.lastIndexOf('_', at - 1)) out.push(here.name.slice(0, at))
  return out
}

async function main(): Promise<number> {
  const [folder, ...files] = process.argv.slice(2)
  const translated = files.filter(f => f.endsWith('.ts'))
  if (!folder || !translated.length) throw new Error('usage: node tools/rounding.ts <folder of the reference> <translated .ts file>... [<C++ file>...]')
  const program = ts.createProgram(translated, { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, strict: true, allowImportingTsExtensions: true, noEmit: true, skipLibCheck: true, types: [] })
  const checker = program.getTypeChecker()
  const problems: Report[] = []
  const alone: string[] = []
  const left: string[] = []
  let compared = 0
  let operations = 0
  /** The calls of functions that give a float or a double in the C++, and what the functions here were compared with. One name must not stand for both. */
  const calls: { step: Step; name: string; gives: Type }[] = []
  const gives = new Map<string, Set<Type>>()
  let untranslated = 0

  const reference = new Reference(folder)
  try {
    const extra = files.filter(f => !f.endsWith('.ts')).map(f => reference.named(f) ?? (() => { throw new Error(`the reference has no ${f}`) })())
    /** The translated files by the C++ files that they come from, so that clang reads each of those once. */
    const groups = new Map<string, { sources: string[]; file: string; name: string; found: Here[] }[]>()
    for (const file of translated) {
      const source = program.getSourceFile(file)
      if (!source) throw new Error(`no file ${file}`)
      const name = basename(file, '.ts')
      const sources = [...new Set([...reference.sources(name), ...extra])]
      if (!sources.length) {
        console.log(`${file}  is not compared, for the reference has no C++ file of that name: name one behind it`)
        continue
      }
      groups.set(sources.join(), [...(groups.get(sources.join()) ?? []), { sources, file, name, found: functions(source) }])
    }
    const queue = [...groups.values()]
    const worker = async (): Promise<void> => {
      for (let group; (group = queue.shift()); ) {
        const macros = new Map(group.flatMap(g => g.found).filter(f => !f.owner && /^[A-Z]\w*$/.test(f.name) && f.params.every(p => /^\w+$/.test(p))).map(f => [f.name, f.params]))
        const units = []
        for (const s of group[0]!.sources) units.push(await reference.read(s, macros))
        for (const { file, name, found } of group) {
          const used = new Set<Cpp>()
          const translated = found.filter(f => !isUntranslated(f))
          untranslated += found.length - translated.length
          // Those that carry the types of their parameters first: what is left is for the plain names.
          for (const f of translated.sort((a, b) => b.name.length - a.name.length)) {
            const wanted = cppNames(f)
            const some = units.flatMap(unit => [...new Set([f.owner, ...wanted])].filter(Boolean).flatMap(n => unit.find(n)).filter(c =>
              wanted.includes(c.name) && c.constant === f.constant && (c.owner === f.owner || (!c.owner && (f.constant || c.params[0]?.type === f.owner)))).map(cpp => ({ unit, cpp })))
            const exact = some.filter(c => c.cpp.name === f.name || c.cpp.name.startsWith('operator'))
            const here = names(f.body)
            let best: { cpp: Cpp; result: Result } | null = null
            let least = Infinity
            const all = exact.length ? exact : some
            const free = all.filter(c => !used.has(c.cpp))
            for (const { unit, cpp } of free.length ? free : all) {
              let a: Step[]
              try {
                a = unit.steps(unit.whole(cpp), here)
              } catch (error) {
                problems.push({ at: `${file}  ${f.name}`, text: (error as Error).message, kind: 'order' })
                continue
              }
              const result = compare(a, steps(checker, f.body, namesOf(a)))
              const types = cpp.params.map(p => `_${p.type}`)
              const suffix = types.length > 0 && (f.name.endsWith(types.join('')) || f.name.endsWith([...new Set(types)].join('')))
              const cost = (result.reports.length + (cpp.params.length === f.params.length ? 0 : 1) - (suffix ? 100 : 0)) * 1000 - result.likeness
              if (cost < least) [best, least] = [{ cpp, result }, cost]
            }
            const label = f.owner && f.owner !== f.name ? `${f.owner}.${f.name}` : f.name
            if (!best) {
              const calculates = (s: Step): boolean => s.what === 'op' || (s.what === 'number' && !Number.isInteger(s.value))
              if (f.name !== 'fields' && (!f.constant || steps(checker, f.body, { called: new Set(), all: new Set() }).some(calculates))) alone.push(label)
              continue
            }
            used.add(best.cpp)
            compared++
            gives.set(f.name, (gives.get(f.name) ?? new Set()).add(best.cpp.gives))
            operations += best.result.operations
            const start = f.body[0]!.getSourceFile().getLineAndCharacterOfPosition(f.body[0]!.getStart())
            const { reports } = best.result
            const missing = reports.filter(r => r.kind === 'order')
            const from = `${relative(process.cwd(), f.body[0]!.getSourceFile().fileName)}:${start.line + 1}:${start.character + 1}`
            for (const r of [...reports.filter(r => r.kind !== 'order'), ...missing.slice(0, MOST)]) problems.push({ ...r, at: `${r.at || from}  ${label}` })
            if (missing.length > MOST) problems.push({ at: `${from}  ${label}`, text: `and ${missing.length - MOST} more operations missing or added`, kind: 'order' })
            for (const [c, h] of best.result.pairs) {
              const type = c.what === 'call' ? c.from : h.to[0] === 'other' ? c.to[0]! : 'other'
              if (type === 'float' || type === 'double') calls.push({ step: h, name: h.text.slice(0, h.text.indexOf('(')).replace(/.*\./, ''), gives: type })
            }
          }
          for (const unit of units) for (const c of unit.functions(name)) if (!used.has(c) && !c.name.startsWith('operator ')) left.push(c.owner ? `${c.owner}::${c.name}` : c.name)
        }
      }
    }
    await Promise.all([worker(), worker(), worker()])
  } finally {
    reference.close()
  }
  for (const { step, name, gives: want } of calls) {
    const known = gives.get(name)
    const is = known?.size === 1 ? [...known][0]! : name.endsWith('_double') ? 'double' : want === 'double' && calls.some(c => c.name === name && c.gives === 'float') ? 'float' : want
    if (is !== want && (is === 'float' || is === 'double')) problems.push({ at: step.at, text: `${step.text}  stands for a function of the C++ that gives a ${want}, and ${name} is the one that gives a ${is}`, kind: 'rounding' })
  }
  // A function that is looked into is often compared itself too. Then that says it best.
  const own = new Map(problems.filter(p => p.key?.startsWith(p.at.slice(0, p.at.indexOf(' ')))).map(p => [p.key, p]))
  const [rounding, order, beyond] = (['rounding', 'order', 'beyond'] as const).map(kind => problems.filter(p => p.kind === kind && (!own.has(p.key) || own.get(p.key) === p))) as [Report[], Report[], Report[]]
  const inOrder = (a: Report, b: Report): number => a.at.localeCompare(b.at, 'en', { numeric: true })
  for (const list of [rounding, order, beyond]) for (const p of list.sort(inOrder)) console.log(`${p.at}  ${p.text}`)
  if (alone.length) console.log(`Not compared, for the C++ has none of that name: ${alone.join(', ')}`)
  if (untranslated) console.log(`Not translated yet: ${untranslated} functions`)
  if (left.length) console.log(`In the C++ files of these names, but not found here: ${[...new Set(left)].join(', ')}`)
  console.log(`${compared} functions and constants with ${operations} operations compared: ${rounding.length} wrong roundings, ${order.length} operations missing or added, ${beyond.length} differences beyond the usual range`)
  return rounding.length || order.length ? 1 : 0
}

process.exitCode = await main()

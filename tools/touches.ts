/**
 * Who touches what in the engine: files, classes, functions, whose state each reads and changes, and where somebody looks again at what he has just changed.
 *
 *   node tools/touches.ts read <facts.json>                  reads the engine with TypeScript's checker, half a minute, and writes what it knows
 *   node tools/touches.ts who <facts.json> <name> ...        says what is known of a function (Weapon.fireWeapon), a field (Object.m_team), a class or a file (weapon.ts)
 *
 * It says what may happen by the text of the program: a call on an object runs every body that such an object may have. What does happen in a game says tools/touches/trace.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import ts from 'typescript'
import { type Func, readCalls } from './touches/calls.ts'
import { type Again, Effects, Fields, FOREIGN, readsAgain } from './touches/effects.ts'
import { ancestors, ENGINE, heirs, load } from './touches/program.ts'

interface Facts {
  files: { name: string; lines: number; code: number }[]
  classes: { name: string; file: string; line: number; kind: string; made: boolean; bases: string[]; heirs: number; fields: string[] }[]
  /** Fields of units, players, teams, groups and the world, and whose each is. */
  fields: string[]
  kinds: string[]
  functions: {
    name: string; file: string; line: number; lines: number; draws: number
    /** Numbers of functions; `own` are those that go on with the same thing. */
    calls: number[]; own: number[]
    /** Numbers of fields that it touches itself; `asksOthers` are those of somebody else. */
    reads: number[]; writes: number[]; asksOthers: number[]
    /** Whose state it changes, with all that it calls. */
    changesOthers: string[]
    /** Its calls on somebody else. `does` is empty for a question. */
    deeds: { name: string; line: number; to: number[]; does: string[]; answer: boolean; near: number[] }[]
  }[]
  again: (Omit<Again, 'func'> & { func: number })[]
}

const [command, path, ...names] = process.argv.slice(2)
if (command === 'read' && path) writeFileSync(path, JSON.stringify(read()))
else if (command === 'who' && path && names.length) for (const name of names) who(JSON.parse(readFileSync(path, 'utf8')) as Facts, name)
else throw new Error('usage: node tools/touches.ts read <facts.json> | who <facts.json> <name> ...')

function read(): Facts {
  const began = performance.now(), say = (what: string): void => console.log(`${((performance.now() - began) / 1000).toFixed(1)} s  ${what}`)
  const engine = load()
  say(`${engine.sources.length} files, ${engine.classes.size} classes`)
  const { funcs, fields, fieldKinds } = readCalls(engine)
  say(`${funcs.length} functions, ${fields.length} fields, ${funcs.reduce((n, f) => n + f.calls.length, 0)} calls`)
  const effects = new Effects(funcs, new Fields(fields, fieldKinds))
  say(`what each does, ${effects.fields.names.length} fields counted`)

  const kindsOf = (e: Uint32Array): string[] => [...new Set(effects.list(e, 1, FOREIGN).map(i => effects.fields.kinds[i]!))].filter(k => k !== 'value')
  const functions = funcs.map(f => {
    const all = effects.all[f.id]!
    return {
      name: f.name, file: f.file, line: f.line, lines: f.lines, draws: f.draws,
      calls: [...new Set(f.calls.flatMap(c => c.to.map(g => g.id)))],
      own: [...new Set(f.calls.filter(c => c.own || c.self?.root === 'this' || !c.self).flatMap(c => c.to.map(g => g.id)))],
      reads: [...new Set(f.touches.filter(t => !t.write).map(t => effects.fields.of[t.field]!).filter(i => i > 1))],
      writes: [...new Set(f.touches.filter(t => t.write).map(t => effects.fields.of[t.field]!).filter(i => i > 1))],
      asksOthers: [...new Set(f.touches.filter(t => !t.write && FOREIGN.includes(t.place.root)).map(t => effects.fields.of[t.field]!).filter(i => i > 1))],
      changesOthers: kindsOf(all),
      deeds: f.calls.flatMap(c => {
        if (!c.self && c.to[0]?.cls) return []
        if (c.self?.root === 'this' && !c.to.some(g => g.cls)) return []
        const e = effects.ofCall(c), foreign = c.self === null ? c.args.some(a => a && FOREIGN.includes(a.root)) : FOREIGN.includes(c.self.root)
        if (!foreign) return []
        const kinds = kindsOf(e)
        return [{ name: c.name, line: ts.getLineAndCharacterOfPosition(c.node.getSourceFile(), c.site).line + 1, to: c.to.map(g => g.id), does: kinds, answer: c.answer, near: effects.list(effects.ofCall(c, true), 1, FOREIGN).filter(i => i > 1).slice(0, 40) }]
      }),
    }
  })
  say('what each does to others')
  const again: (Omit<Again, 'func'> & { func: number })[] = funcs.flatMap((f: Func) => f.touches.length + f.calls.length > 1 ? readsAgain(f, effects).map(a => ({ ...a, func: f.id })) : [])
  say(`${again.length} places that read again`)
  const classes = [...engine.classes.values()].map(c => ({
    name: c.name, file: c.file, line: c.line, kind: c.kind, made: c.made, bases: ancestors(c).slice(1).map(b => b.name), heirs: heirs(c).length - 1,
    fields: c.node.members.filter(ts.isPropertyDeclaration).filter(m => !(ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static)).map(m => m.name.getText()),
  }))
  const files = engine.sources.map(s => ({ name: s.fileName.replace(join(ENGINE, '../'), ''), lines: s.text.split('\n').length - 1, code: s.text.split('\n').filter(l => /\w/.test(l) && !/^\s*(\/\/|\/?\*)/.test(l)).length }))
  return { files, classes, fields: effects.fields.names, kinds: effects.fields.kinds, functions, again }
}

function who({ files, classes, fields, functions, again }: Facts, name: string): void {
  const say = (what: string, of: Iterable<string>): void => { const all = [...new Set(of)]; if (all.length) console.log(`  ${what} (${all.length}): ${all.slice(0, 60).join(', ')}${all.length > 60 ? ' ...' : ''}`) }
  const place = (f: Facts['functions'][number]): string => `${f.name} ${f.file}:${f.line}`
  const field = fields.indexOf(name)
  if (field > 1) {
    console.log(`${name}, a field`)
    say('read by', functions.filter(f => f.reads.includes(field)).map(place))
    say('changed by', functions.filter(f => f.writes.includes(field)).map(place))
  }
  functions.forEach((f, i) => {
    if (f.name !== name) return
    console.log(`${place(f)}, ${f.lines} lines${f.draws ? `, draws random numbers in ${f.draws} places` : ''}`)
    say('is called by', functions.filter(g => g.calls.includes(i)).map(place))
    say('goes on in', f.own.map(j => functions[j]!.name))
    say('asks others', f.deeds.filter(d => !d.does.length).map(d => d.name))
    say('does to others', f.deeds.filter(d => d.does.length).map(d => `${d.name} ${d.line}`))
    say('changes, with all that it calls, the state of', f.changesOthers)
    say('asks again after a deed', again.filter(a => a.func === i && a.near.length).map(a => `${a.asks} ${a.asksLine} after ${a.deed} ${a.deedLine} (${a.near.slice(0, 3).join(' ')})`))
  })
  const c = classes.find(k => k.name === name)
  if (c) {
    console.log(`${c.name} ${c.file}:${c.line}, belongs to: ${c.kind}, ${c.heirs} heirs${c.made ? '' : ', is never made itself'}`)
    say('from', c.bases)
    say('fields', c.fields)
  }
  const file = files.find(f => basename(f.name) === name)
  if (file) {
    const own = functions.filter(f => f.file === name), inside = new Set(functions.flatMap((f, i) => f.file === name ? [i] : []))
    console.log(`${file.name}, ${file.lines} lines, ${own.length} functions`)
    say('calls', own.flatMap(f => f.calls).map(j => functions[j]!).filter(f => f.file !== name).map(f => f.file))
    say('is called by', functions.filter(f => f.file !== name && f.calls.some(j => inside.has(j))).map(f => f.file))
  }
}

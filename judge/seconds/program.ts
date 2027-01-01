/** An engine as a program of its own: `PROGRAM [WORDS...] --rate 60 --rules optimized` reads scenes (scene.ts) from its input and writes what happens in each. The folders of the games stand in ZEROHOUR and GENERALS. */
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { type Line, readLine, type Scene, writeScene } from './scene.ts'

export interface How { rate: number; rules: string; isGenerals: boolean; game: string }

/** The answers in the order of the scenes, and what the engine says that it lacks. What has no answer, since the program has ended before, is asked once more. */
export function playInProgram(program: string, all: readonly Scene[], how: How): { answers: Line[][]; missing: string[] } {
  // Two of them may have one name: that of a scene that was halved.
  const scenes = all.map((scene, i) => ({ ...scene, name: `${i + 1}` }))
  const key = (scene: { name: string; seed: number }): string => `${scene.name} ${scene.seed}`, found = new Map<string, Line[]>(), missing = new Set<string>()
  for (let left = [...scenes]; left.length; left = left.filter(scene => !found.has(key(scene)))) {
    const before = found.size, { answers, missing: lacks, ended } = ask(program, left.map(writeScene).join(''), how)
    for (const [name, lines] of answers) found.set(name, lines)
    for (const what of lacks) missing.add(what)
    // A program that does not even begin, as one that cannot be built, says why and answers nobody.
    if (found.size === 0 && !/^it has ended/.test(ended) && left.length > 1) throw new Error(ended)
    if (found.size === before) found.set(key(left[0]!), [[0, 'stopped', ended]])
  }
  return { answers: scenes.map(scene => found.get(key(scene))!), missing: [...missing] }
}

/** The answers by what stands at their heads, what the engine says that it lacks, and how it has ended. */
export function ask(program: string, text: string, { rate, rules, isGenerals, game }: How): { answers: Map<string, Line[]>; missing: string[]; ended: string } {
  const [name, ...words] = program.split(' '), folders = isGenerals ? { ZEROHOUR: resolve(game), GENERALS: '' } : { ZEROHOUR: resolve(game), GENERALS: resolve(game, 'ZH_Generals') }
  const { stdout, stderr, status, error } = spawnSync(name!, [...words, '--rate', String(rate), '--rules', rules, ...(isGenerals ? ['--generals'] : [])], { input: text, maxBuffer: 2 ** 32, env: { ...process.env, ...folders } })
  if (error) throw error
  const answers = new Map<string, Line[]>(), missing: string[] = []
  let head = '', lines: Line[] = []
  // All things with several seeds say more than one string can hold.
  for (let from = 0, to = 0; from < stdout.length; from = to + 1) {
    to = stdout.indexOf(10, from)
    if (to < 0) to = stdout.length
    const line = stdout.toString('utf8', from, to)
    if (/^(scene|battle) /.test(line)) [head, lines] = [line.slice(line.indexOf(' ') + 1), []]
    else if (line.startsWith('missing ')) missing.push(line.slice(8))
    // Only what is whole counts.
    else if (line === 'end') answers.set(head, lines)
    // It says a number as short as it can be told from others of 32 bits, so here it is that number again.
    else if (line) lines.push(readLine(line).map((word, i) => (i > 0 && typeof word === 'number' ? Math.fround(word) : word)) as Line)
  }
  return { answers, missing, ended: status === 0 ? 'it has ended without an answer' : `it ended with ${status}: ${stderr.toString().trim().split('\n').slice(-30).join('\n')}` }
}

/** An engine as a program of its own: `PROGRAM [WORDS...] --rate 60 --rules optimized` reads scenes (scene.ts) from its input and writes what happens in each. The folders of the games stand in ZEROHOUR and GENERALS. */
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { type Line, readLine, type Scene, writeScene } from './scene.ts'

export interface How { rate: number; rules: string; isGenerals: boolean; game: string }

export const playInProgram = (program: string, scenes: readonly Scene[], how: How): { answers: Line[][]; missing: string[] } => ask(program, scenes.map(writeScene).join(''), how)

/** The answers in the order of what was asked, and what the engine says that it lacks. */
export function ask(program: string, text: string, { rate, rules, isGenerals, game }: How): { answers: Line[][]; missing: string[] } {
  const [name, ...words] = program.split(' '), folders = isGenerals ? { ZEROHOUR: resolve(game), GENERALS: '' } : { ZEROHOUR: resolve(game), GENERALS: resolve(game, 'ZH_Generals') }
  const { stdout, stderr, status, error } = spawnSync(name!, [...words, '--rate', String(rate), '--rules', rules, ...(isGenerals ? ['--generals'] : [])], { input: text, encoding: 'utf8', maxBuffer: 2 ** 32, env: { ...process.env, ...folders } })
  if (error) throw error
  if (status !== 0) throw new Error(`${name} ended with ${status}: ${stderr.trim().split('\n').slice(-3).join(' | ')}`)
  const answers: Line[][] = [], missing: string[] = []
  for (const line of stdout.split('\n')) {
    if (/^(scene|battle) /.test(line)) answers.push([])
    else if (line.startsWith('missing ')) missing.push(line.slice(8))
    else if (line && line !== 'end') answers.at(-1)!.push(readLine(line))
  }
  return { answers, missing }
}

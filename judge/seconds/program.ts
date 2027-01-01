/** An engine as a program of its own: `PROGRAM [WORDS...] --seed 3 --rate 60 --rules optimized [--generals] GAME` reads a scene (scene.ts) from its input and writes what happens. */
import { spawnSync } from 'node:child_process'
import { type Line, readLine, type Scene, writeScene } from './scene.ts'

export interface How { seed: number; rate: number; rules: 'original' | 'optimized'; isGenerals: boolean; game: string }

export function playInProgram(program: string, scene: Scene, { seed, rate, rules, isGenerals, game }: How): Line[] {
  const [name, ...words] = program.split(' ')
  const { stdout, stderr, status, error } = spawnSync(name!, [...words, '--seed', String(seed), '--rate', String(rate), '--rules', rules, ...(isGenerals ? ['--generals'] : []), game], { input: writeScene(scene), encoding: 'utf8', maxBuffer: 2 ** 30 })
  if (error) throw error
  if (status !== 0) throw new Error(`${name} ended with ${status}: ${stderr.trim().split('\n').slice(-3).join(' | ')}`)
  return stdout.split('\n').filter(Boolean).map(readLine)
}

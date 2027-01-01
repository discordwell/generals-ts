// The engine in Rust for players in Node and in workers of browsers: they read it from build/rust.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { built, CRATES, numberIn } from '../rust/built.ts'

const folder = resolve(import.meta.dirname, '../../build/rust')

/** What rust/x wasm web has written here stays, if it fits the source. Else it is the one that is built for all. */
export function haveEngine(): void {
  const number = numberIn('web'), { files } = CRATES.web, said = (name: string): string => join(folder, name.replace(/wasm$/, 'number'))
  if (files.every(name => existsSync(join(folder, name)) && existsSync(said(name)) && readFileSync(said(name), 'utf8').trim() === number)) return
  const all = built('web')
  if (!all) throw new Error('There is no engine in Rust for this commit')
  mkdirSync(folder, { recursive: true })
  for (const [i, name] of files.entries()) {
    writeFileSync(join(folder, name), all[i]!)
    writeFileSync(said(name), number)
  }
}

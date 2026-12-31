// The engine in Rust as WebAssembly, for whoever builds the page. rust/x wasm engine writes it into build/rust. Whoever has no Rust gets it from a branch that holds nothing else, and that git has fetched with the
// rest: main has the source alone. Without both the page has only the engine in TypeScript.

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
export const BRANCH = 'engine-built'
/** For one thread, and for several. */
export const FILES = { one: 'engine.wasm', several: 'engine-threads.wasm' } as const

const git = (words: string[], input?: Uint8Array | string): Buffer | null => {
  const { status, stdout } = spawnSync('git', ['-C', root, ...words], { maxBuffer: 1 << 28, ...(input !== undefined && { input }) })
  return status === 0 ? stdout : null
}

export interface Built { one: Uint8Array<ArrayBuffer>; several: Uint8Array<ArrayBuffer> }

export function builtEngine(): Built | null {
  const own = (name: string): Buffer | null => (existsSync(join(root, 'build/rust', name)) ? readFileSync(join(root, 'build/rust', name)) : null)
  const kept = (name: string): Buffer | null => git(['show', `origin/${BRANCH}:${name}`])
  for (const read of [own, kept]) {
    const [one, several] = [read(FILES.one), read(FILES.several)]
    if (one && several) return { one: new Uint8Array(one), several: new Uint8Array(several) }
  }
  return null
}

/** Puts build/rust onto the branch in place of what was there, without a parent, so that the repository does not grow. FAST=1 rust/x wasm engine comes first, with the rust/ of main. */
export function publish(): string {
  const must = (words: string[], input?: Uint8Array | string): string => {
    const said = git(words, input)
    if (said === null) throw new Error(`git ${words[0]} has failed`)
    return said.toString().trim()
  }
  must(['fetch', '--quiet', 'origin', 'main'])
  if (readFileSync(join(root, 'build/rust/engine.source'), 'utf8').trim() !== must(['rev-parse', 'FETCH_HEAD:rust'])) throw new Error('build/rust is not built from the rust/ of main')
  const files = Object.values(FILES).map(name => {
    const content = readFileSync(join(root, 'build/rust', name))
    if (/\/(home|Users)\/|\.debug_info/.test(content.toString('latin1'))) throw new Error(`${name} knows a folder of the machine on which it was built. Was it built with FAST=1?`)
    return `100644 blob ${must(['hash-object', '-w', '--stdin'], content)}\t${name}`
  })
  const commit = must(['rev-parse', 'FETCH_HEAD'])
  const about = `The engine of rust/ as WebAssembly, for whoever builds the page without Rust (tools/rust/built.ts). Built from ${commit}, whose LICENSE.md and NOTICES.md hold for it.\n`
  files.push(`100644 blob ${must(['hash-object', '-w', '--stdin'], about)}\tREADME.md`)
  for (const name of ['LICENSE.md', 'NOTICES.md']) files.push(`100644 blob ${must(['rev-parse', `${commit}:${name}`])}\t${name}`)
  const made = must(['commit-tree', must(['mktree'], `${files.join('\n')}\n`), '-m', `Built from ${commit}`])
  must(['push', '--quiet', '--force', 'origin', `${made}:refs/heads/${BRANCH}`])
  return commit
}

// The engine in Rust as WebAssembly, for whoever builds the page. rust/x wasm web writes it into build/rust. Whoever has no Rust gets it from a branch that holds nothing else, and that git has fetched with the
// rest: main has the source alone. Without both the page has only the engine in TypeScript.

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
export const BRANCH = 'engine-built'
/** For one thread, and for several. */
export const FILES = { one: 'web.wasm', several: 'web-threads.wasm' } as const

const git = (words: string[], input?: Uint8Array | string): Buffer | null => {
  const { status, stdout } = spawnSync('git', ['-C', root, ...words], { maxBuffer: 1 << 28, ...(input !== undefined && { input }) })
  return status === 0 ? stdout : null
}

export interface Built { one: Uint8Array<ArrayBuffer>; several: Uint8Array<ArrayBuffer> }

const own = (name: string): Buffer | null => (existsSync(join(root, 'build/rust', name)) ? readFileSync(join(root, 'build/rust', name)) : null)

/** The crate that draws, alone, for whoever measures it (tools/draw/run.ts). Its branch is of the same kind, and is only renewed when there is something to measure. */
export const builtDrawing = (): Buffer | null => own('drawpage.wasm') ?? git(['show', 'origin/drawpage-built:drawpage.wasm'])

export function builtEngine(): Built | null {
  const kept = (name: string): Buffer | null => git(['show', `origin/${BRANCH}:${name}`])
  for (const read of [own, kept]) {
    const [one, several] = [read(FILES.one), read(FILES.several)]
    if (one && several) return { one: new Uint8Array(one), several: new Uint8Array(several) }
  }
  return null
}

/** Puts build/rust onto the branch in place of what was there, without a parent, so that the repository does not grow. FAST=1 rust/x wasm CRATE comes first, with the rust/ of one of the last commits of main. */
export function publish(crate: 'web' | 'drawpage' = 'web'): string {
  const must = (words: string[], input?: Uint8Array | string): string => {
    const said = git(words, input)
    if (said === null) throw new Error(`git ${words[0]} has failed`)
    return said.toString().trim()
  }
  must(['fetch', '--quiet', 'origin', 'main'])
  const source = readFileSync(join(root, `build/rust/${crate}.source`), 'utf8').trim()
  const commit = must(['rev-list', '--max-count=50', 'FETCH_HEAD']).split('\n').find(commit => must(['rev-parse', `${commit}:rust`]) === source)
  if (!commit) throw new Error('build/rust is not built from the rust/ of a commit of main, or of an old one')
  const files = (crate === 'web' ? Object.values(FILES) : ['drawpage.wasm']).map(name => {
    const content = readFileSync(join(root, 'build/rust', name))
    if (/\/(home|Users)\/|\.debug_info/.test(content.toString('latin1'))) throw new Error(`${name} knows a folder of the machine on which it was built. Was it built with FAST=1?`)
    return `100644 blob ${must(['hash-object', '-w', '--stdin'], content)}\t${name}`
  })
  const about = `The crate ${crate} of rust/ as WebAssembly, for whoever has no Rust (tools/rust/built.ts). Built from ${commit}, whose LICENSE.md and NOTICES.md hold for it.\n`
  files.push(`100644 blob ${must(['hash-object', '-w', '--stdin'], about)}\tREADME.md`)
  for (const name of ['LICENSE.md', 'NOTICES.md']) files.push(`100644 blob ${must(['rev-parse', `${commit}:${name}`])}\t${name}`)
  const made = must(['commit-tree', must(['mktree'], `${files.join('\n')}\n`), '-m', `Built from ${commit}`])
  must(['push', '--quiet', '--force', 'origin', `${made}:refs/heads/${crate === 'web' ? BRANCH : `${crate}-built`}`])
  return commit
}

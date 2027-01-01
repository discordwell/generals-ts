// For programs of Node that stand side by side in large numbers, each with an engine: half the memory, by trim.c.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..'), library = join(root, 'build/trim/trim.so'), loader = join(root, 'build/trim/load.cjs')

/** From now on all programs of Node that this one begins give back what they have freed. False: there is no compiler for C here, or no glibc, and nothing changes. */
export function trimOthers(): boolean {
  if (!existsSync(library)) {
    mkdirSync(join(root, 'build/trim'), { recursive: true })
    // It is no module of Node, so dlopen complains and closes it again: nodelete keeps it where it is.
    try { execFileSync('cc', ['-O1', '-shared', '-fPIC', '-Wl,-z,nodelete', '-o', library, join(import.meta.dirname, 'trim.c'), '-lpthread'], { stdio: 'ignore' }) } catch { return false }
  }
  writeFileSync(loader, `try { process.dlopen({ exports: {} }, ${JSON.stringify(library)}) } catch {}\n`)
  const words = `--require ${loader}`, { NODE_OPTIONS = '' } = process.env
  if (!NODE_OPTIONS.includes(words)) process.env.NODE_OPTIONS = `${NODE_OPTIONS} ${words}`.trim()
  return true
}

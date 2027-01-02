/**
 * The engine in TypeScript once more, as the program of 2005 calculated, for the page: recordings of that program play in it as they were (docs/compared.md). It is the same source with the last bits of judge/retail/arithmetic.ts, and a page loads it only for such
 * a recording. tools/page.ts builds the worker of the game with this plugin, and gets the one that has it.
 */
import type { Plugin } from 'esbuild'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { copyEngine } from '../judge/retail/arithmetic.ts'

export const asSold: Plugin = {
  name: 'as sold',
  setup(build) {
    const folder = mkdtempSync(join(tmpdir(), 'as-sold-')), copy = join(folder, 'copy')
    copyEngine(copy)
    build.onDispose(() => rmSync(folder, { recursive: true, force: true }))
    const engine = /[\\/]src[\\/]engine[\\/][^\\/]+\.ts$/
    const source = join(import.meta.dirname, '../src/engine'), own = readdirSync(join(copy, 'src/engine')).filter(name => !existsSync(join(source, name))) // what only the copy has: x87.ts, pool.ts
    build.onResolve({ filter: /^\.\/\w+\.ts$/ }, ({ path }) => own.includes(basename(path)) ? { path: join(source, basename(path)) } : undefined)
    build.onLoad({ filter: engine }, ({ path }) => ({ contents: readFileSync(join(copy, 'src/engine', basename(path))), loader: 'ts' }))
  },
}

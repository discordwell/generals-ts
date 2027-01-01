/**
 * The engine in TypeScript once more, as the program of 2005 calculated, for the page: recordings of that program play in it as they were (docs/compared.md). It is the same source with the last bits of judge/retail/arithmetic.ts, and a page loads it only for such
 * a recording. tools/page.ts builds the worker of the game with this plugin, and gets the one that has it.
 */
import type { Plugin } from 'esbuild'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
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
    build.onResolve({ filter: /^\.\/x87\.ts$/ }, ({ resolveDir }) => ({ path: join(resolveDir, 'x87.ts') })) // Only the copy has it.
    build.onLoad({ filter: engine }, ({ path }) => ({ contents: readFileSync(join(copy, 'src/engine', basename(path))), loader: 'ts' }))
  },
}

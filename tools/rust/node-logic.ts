// The logic in Rust under the client of the engine in TypeScript (src/rust/logic.ts), in Node, for tests without a page.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { nodeFolder } from '../../judge/disk.ts'
import { type Letter, pageFunctions } from '../../src/rust/functions.ts'
import { RustLogic } from '../../src/rust/logic.ts'
import { load } from '../../src/rust/program.ts'
import { nodeHelper } from '../rust.ts'

/** What the engine in this folder says of itself in a room. */
export const buildIn = (folder: string): string => createHash('sha256').update(readFileSync(join(folder, 'web.wasm'))).digest('hex').slice(0, 8).toUpperCase()

/** After `rust/x wasm web`. `folders`: of the game that is played, and of Generals beside Zero Hour. `isApart`: the rules have a thread of their own, as in a page (rust/engine/src/desk.rs). */
export async function rustLogic(folders: string[], threads: number, tellMissing: (names: string[]) => void = () => {}, isApart = false, from = fileURLToPath(new URL('../../build/rust', import.meta.url))): Promise<RustLogic> {
  const fileOf = (name: string): Buffer => readFileSync(join(from, `${name}.wasm`)), complaints: string[] = []
  const several = threads > 1 || isApart, program = await load(new WebAssembly.Module(fileOf(several ? 'web-threads' : 'web')), { words: ['engine'], print(line, isError) {
    console.error(line)
    if (isError) complaints.push(line)
  } }, several ? Array.from({ length: threads }, nodeHelper) : [], { share: folders, onSaid: letter => logic.hears(letter as Letter), onFailed: error => logic.fails(error), functions: memory => pageFunctions(folders.map(nodeFolder), memory, () => {}) })
  const logic: RustLogic = new RustLogic(program, buildIn(from), threads, complaints, tellMissing, false, isApart)
  return logic
}

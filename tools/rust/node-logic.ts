// The logic in Rust under the client of the engine in TypeScript (src/rust/logic.ts), in Node, for tests without a page.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { nodeFolder } from '../../judge/disk.ts'
import { type Letter, pageFunctions } from '../../src/rust/functions.ts'
import { RustLogic } from '../../src/rust/logic.ts'
import { load } from '../../src/rust/program.ts'
import { nodeHelper } from '../rust.ts'

/** After `rust/x wasm web`. `folders`: of the game that is played, and of Generals beside Zero Hour. `isApart`: the rules have a thread of their own, as in a page (rust/engine/src/desk.rs). */
export async function rustLogic(folders: string[], threads: number, tellMissing: (names: string[]) => void = () => {}, isApart = false): Promise<RustLogic> {
  const fileOf = (name: string): Buffer => readFileSync(fileURLToPath(new URL(`../../build/rust/${name}.wasm`, import.meta.url))), complaints: string[] = []
  const several = threads > 1 || isApart, program = await load(new WebAssembly.Module(fileOf(several ? 'web-threads' : 'web')), { words: ['engine'], print(line, isError) {
    console.error(line)
    if (isError) complaints.push(line)
  } }, several ? Array.from({ length: threads }, nodeHelper) : [], { share: folders, onSaid: letter => logic.hears(letter as Letter), onFailed: error => logic.fails(error), functions: memory => pageFunctions(folders.map(nodeFolder), memory, () => {}) })
  const logic: RustLogic = new RustLogic(program, createHash('sha256').update(fileOf('web')).digest('hex').slice(0, 8).toUpperCase(), threads, complaints, tellMissing, false, isApart)
  return logic
}

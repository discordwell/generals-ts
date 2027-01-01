import { cpSync, mkdirSync, mkdtempSync, readdirSync, statSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

/** A folder of links to the player's files with our own maps beside them, for programs of the Rust engine that play on those. Whoever has asked for it takes it away. */
export function withOurMaps(game: string): string {
  const folder = mkdtempSync(join(tmpdir(), 'ourmaps-'))
  for (const name of readdirSync(game, { recursive: true, encoding: 'utf8' })) {
    const from = resolve(game, name)
    if (!statSync(from, { throwIfNoEntry: false })?.isFile()) continue
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    symlinkSync(from, join(folder, name))
  }
  cpSync(join(import.meta.dirname, '../maps'), join(folder, 'Maps'), { recursive: true })
  return folder
}

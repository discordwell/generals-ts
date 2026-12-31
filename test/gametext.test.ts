import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CreateGameTextInterface } from '../src/engine/gametext.ts'
import { G } from '../src/engine/globals.ts'
import { standIn } from '../judge/stand-in.ts'

/** The files of a game that has these and no others. */
function files(all: Record<string, string>): void {
  G.TheFileSystem = standIn<typeof G.TheFileSystem>({
    openFile(name) {
      if (!(name! in all)) return null
      const data = Buffer.from(all[name!]!, 'latin1')
      let at = 0
      return {
        read(buffer, bytes) {
          const piece = data.subarray(at, at + bytes)
          buffer!.set(piece)
          at += piece.length
          return piece.length
        },
        close() {},
      }
    },
  })
}

test('a map whose strings break off in the middle of a text loads all the same', () => {
  files({
    'data\\Generals.str': 'TEST:Base\n"from the game"\nEND\n',
    'inside.str': 'TEST:First\n"one"\nEND\nTEST:Last\n"two\nlines',
    'behind.str': 'TEST:Last\n"two\nlines" = wave',
  })
  const text = CreateGameTextInterface()
  text.init()
  for (const name of ['inside.str', 'behind.str']) {
    text.initMapStringFile(name)
    assert.equal(text.fetch('test:last'), 'two lines')
    assert.equal(text.fetch('TEST:Base'), 'from the game')
    text.reset()
  }
})

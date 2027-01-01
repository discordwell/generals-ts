// The scripts of a saved game go over to the engine in Rust with the names by which they call the players: by the numbers of the players. On a map whose neutral side is not the first one the sides have others, and a script that gave the third player
// money gave it to the second.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, NameKeyGenerator } from '../src/engine/all.ts'
import { writeScripts } from '../src/rust/scripts.ts'
import { Bytes } from '../src/rust/words.ts'

test('scripts call each player by his own name, in whatever order the map has its sides', () => {
  G.TheNameKeyGenerator = new NameKeyGenerator()
  G.TheNameKeyGenerator.init()
  const names = ['', 'PlyrCivilian', 'player0', 'player1'], players = names.map((name, i) => ({ getPlayerNameKey: () => G.TheNameKeyGenerator!.nameToKey(name), getPlayerIndex: () => i }))
  Object.assign(G, {
    ThePlayerList: { getPlayerCount: () => players.length, getNthPlayer: (i: number) => players[i], getLocalPlayer: () => players[2] },
    // As many maps have them: nobody's side stands behind the others.
    TheSidesList: { getNumSides: () => names.length, getSideInfo: () => ({ getScriptList: () => null }) },
    TheCampaignManager: { getCurrentCampaign: () => null }, TheGameLogic: { isInSinglePlayerGame: () => false, isInReplayGame: () => false }, TheNetwork: null, TheRecorder: null,
  })
  const out = new Bytes()
  out.list(names, name => out.ascii(name))
  assert.ok(Buffer.from(writeScripts(false)).includes(Buffer.from(out.done())))
})

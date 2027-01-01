// Two Wolves for two pages in a room: prints the program that leads each one's half, for tools/crew.ts.
//
//   node tools/packs/wolflead.ts careful 1 > FILE
//   node tools/crew.ts FOLDER --pack wolves --packs packs --armies 2 --robot FILE

import { wolfRobot } from './wolves.ts'

const [kind = 'careful', seed = '1'] = process.argv.slice(2)
console.log(`self.said = []
self.lead = () => {
  const robot = (${wolfRobot})(Engine, (player, order, words) => {
    const message = Engine.G.TheMessageStream.appendMessage_GameMessage_Type(order)
    for (const word of words) typeof word === 'boolean' ? message.appendBooleanArgument(word) : word instanceof Engine.Coord3D ? message.appendLocationArgument(word) : message.appendObjectIDArgument(word.id)
  }, ${JSON.stringify(kind)}, ${Number(seed)}), told = new Set()
  setInterval(() => {
    const { G } = Engine
    if (!G.TheGameLogic.isInGame() || G.TheGameLogic.isLoadingMap()) return
    robot.look(G.ThePlayerList.getLocalPlayer())
    for (const [what, at] of Object.entries(robot.did)) if (!told.has(what)) {
      told.add(what)
      self.said.push(at + ' ' + what)
    }
  }, 400)
}`)

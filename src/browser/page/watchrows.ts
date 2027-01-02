// The fight of two rows (src/packs/rows.ts) as a game of the page: its settings for whoever counts many of them without a picture, and one of them to be watched.

import { G, GameInfoToAsciiString, KindOfType, RULES_LARGE_BATTLES } from '../../engine/all.ts'
import type { InPack } from '../../packs/compile.ts'
import { FIELD, type Fight, SECONDS } from '../../packs/rows.ts'
import { chooseSkirmish, type Skirmish, startSkirmish } from './skirmish.ts'

/** No menu knows its map. */
function findField(): void {
  const path = `${G.TheMapCache!.getMapDir()}\\${FIELD.name}\\${FIELD.name}.${G.TheMapCache!.getMapExtension()}`
  if (!G.TheMapCache!.findMap(path.toLowerCase())) G.TheMapCache!.loadOldMap(path)
}
const skirmishOf = ({ set, sides: [first, second] }: Fight, seed: number, pack: InPack | null): Skirmish => ({ map: FIELD.name, seed, slots: `HPlayer,0,0,TT,2,${first},0,-1,1:CE,0,${first},1,-1:CE,1,${second},2,-1`, cash: 0, speed: 30, rules: RULES_LARGE_BATTLES, set, pack })

/** As they stand in the head of a recording, by the number with which its chance begins. The menu keeps the game that somebody is about to begin. */
export function settingsOfFight(fight: Fight, pack: InPack | null = null): (seed: number) => string {
  const kept = G.TheSkirmishGameInfo
  findField()
  G.TheSkirmishGameInfo = null
  try {
    const settings = GameInfoToAsciiString(chooseSkirmish(skirmishOf(fight, 1, pack)))
    return seed => settings.replace(/;SD=\d+;/, `;SD=${seed};`)
  } finally {
    G.TheSkirmishGameInfo = kept
  }
}

/** So many frames somebody looks at who is left. */
const AFTER = 5 * 30
/** One of them as it was counted, for somebody to look on. Then the menu comes back from which he came. */
export class WatchedFight {
  private hasBegun = false
  private since: number | null = null
  constructor(fight: Fight, seed: number, pack: InPack | null) {
    findField()
    startSkirmish(skirmishOf(fight, seed, pack))
  }
  private isDecided(): boolean {
    const left = new Map<unknown, number>()
    for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
      const player = it.getControllingPlayer()
      if (player?.isSkirmishAIPlayer() && !it.isEffectivelyDead() && !it.isKindOf(KindOfType.KINDOF_STRUCTURE) && (it.isKindOf(KindOfType.KINDOF_VEHICLE) || it.isKindOf(KindOfType.KINDOF_INFANTRY))) left.set(player, 1)
    }
    return left.size < 2
  }
  /** Asked between two frames. He may also leave it himself. */
  isOver(): boolean {
    const logic = G.TheGameLogic!
    if (logic.isLoadingMap()) return false
    if (!logic.isInGame() || logic.isInShellGame()) return this.hasBegun
    this.hasBegun = true
    const frame = logic.getFrame()
    if (this.since === null && (frame > SECONDS * 30 || frame > 60 && this.isDecided())) this.since = frame
    if (this.since === null || frame < this.since + AFTER) return false
    logic.clearGameData(false)
    G.TheShell!.showShell(true)
    return true
  }
}

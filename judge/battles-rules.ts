/** What the player's own files offer for a battle: the maps for several players, in the order of their names, and how many sides. */
import { resolve } from 'node:path'
import { G, HeadlessGameEngine, mountFolder, playGenerals, setStringInRegistry } from '../src/engine/all.ts'
import { nodeFolder } from './disk.ts'

export function rulesOf(game: string, isGenerals: boolean): { maps: { name: string; players: number }[]; sides: number } {
  mountFolder('', nodeFolder(resolve(game)))
  if (isGenerals) playGenerals()
  else {
    mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
    setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  }
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(2, ['port', '-headless'])
  const maps = [...G.TheMapCache!.entries()].filter(([, m]) => m.m_isMultiplayer && m.m_isOfficial).map(([file, m]) => ({ name: file.split('\\')[1]!, players: m.m_numPlayers }))
  // The sides begin behind the civilians and the observer. The last one of Zero Hour is the boss of the challenges, whom no player can take.
  return { maps: maps.sort((a, b) => a.name < b.name ? -1 : 1), sides: G.ThePlayerTemplateStore!.getPlayerTemplateCount() - (isGenerals ? 2 : 3) }
}

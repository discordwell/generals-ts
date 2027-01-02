/** What the player's own files offer for a battle: the maps for several players, in the order of their names, and how many sides. */
import { resolve } from 'node:path'
import { G, HeadlessGameEngine, mountFolder, playGenerals, setStringInRegistry } from '../src/engine/all.ts'
import type { DiskFolder } from '../src/engine/disk.ts'
import { nodeFolder } from './disk.ts'

/** What one player can play. Campaigns are numbered as in Campaign.ini, those without a map left out; the maps that belong to none come last, in the order of their names, as campaign -1. */
export interface Mission { campaign: number; mission: number; begin: (level: number) => string }

function missionsOf(): Mission[] {
  const missions: Mission[] = [], taken = new Set<string>()
  let campaign = 0
  for (const c of G.TheCampaignManager!.m_campaignList) {
    let count = 0
    for (let m = c.getNextMission(null), i = 0; m && i < c.m_missions.length; m = c.getNextMission(m), i++) {
      const name = m.m_name
      if (!G.TheFileSystem!.doesFileExist(m.m_mapName)) continue
      taken.add(m.m_mapName.toLowerCase())
      missions.push({ campaign, mission: ++count, begin: level => `mission ${c.m_name} ${name} ${level}` })
    }
    if (count) campaign++
  }
  const others = [...G.TheMapCache!.entries()].filter(([file, m]) => !m.m_isMultiplayer && m.m_isOfficial && !taken.has(file.toLowerCase())).map(([file]) => file).sort()
  return [...missions, ...others.map((file, i) => ({ campaign: -1, mission: i + 1, begin: (level: number) => `map ${level} ${file}` }))]
}

/** `over` puts something over the files, such as a mod. */
export function rulesOf(game: string, isGenerals: boolean, over = (folder: DiskFolder): DiskFolder => folder): { maps: { name: string; players: number }[]; sides: number; missions: Mission[] } {
  mountFolder('', over(nodeFolder(resolve(game))))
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
  return { maps: maps.sort((a, b) => a.name < b.name ? -1 : 1), sides: G.ThePlayerTemplateStore!.getPlayerTemplateCount() - (isGenerals ? 2 : 3), missions: missionsOf() }
}

// What a sentence can speak of by a name of the player's own game: powers, sciences, sounds, speeches, films. In the worker of the engine, which has read them.

import { AudioType, type CommandButton, G, GUICommandType, KindOfType, MAX_COMMANDS_PER_SET, RTS, VideoPlayer } from '../../../engine/all.ts'
import type { GameNames } from './words.ts'

/** For each army the first who is trained in its barracks: he is the one in whom a new group begins. The first game has no mark for barracks, and there it is the first building that trains somebody who fights. */
export function firstSoldiers(): Record<string, string> {
  const soldiers: Record<string, string> = {}, barracks = RTS.GENERALS ? KindOfType.KINDOF_STRUCTURE : KindOfType.KINDOF_FS_BARRACKS
  for (let kind = G.TheThingFactory!.firstTemplate(); kind; kind = kind.friend_getNextTemplate()) {
    const side = kind.getDefaultOwningSide(), set = kind.isKindOf(barracks) && !soldiers[side] ? G.TheControlBar!.findCommandSet(kind.friend_getCommandSetString()) : null
    for (let slot = 0; set && slot < MAX_COMMANDS_PER_SET && !soldiers[side]; slot++) {
      const button = set.getCommandButton(slot), soldier = button?.getCommandType() === GUICommandType.GUI_COMMAND_UNIT_BUILD ? button.getThingTemplate() : null
      if (soldier?.isKindOf(KindOfType.KINDOF_INFANTRY) && soldier.isKindOf(KindOfType.KINDOF_CAN_ATTACK)) soldiers[side] = soldier.getName()
    }
  }
  return soldiers
}
export function gameNames(): GameNames {
  const sounds = [...G.TheAudio!.m_allAudioEventInfo].flatMap(([name, info]) => info ? [{ name, type: info.m_soundType }] : []), of = (type: number): string[] => sounds.filter(one => one.type === type).map(({ name }) => name).sort()
  const buttons: string[] = [], signs: string[] = [], upgrades: string[] = []
  for (let button: CommandButton | null = G.TheControlBar!.m_commandButtons; button; button = button.friend_getNext()) buttons.push(button.getName())
  for (let sign = G.TheAnim2DCollection!.m_templateList; sign; sign = sign.friend_getNextTemplate()) signs.push(sign.getName())
  for (let upgrade = G.TheUpgradeCenter!.firstUpgradeTemplate(); upgrade; upgrade = upgrade.friend_getNext()) upgrades.push(upgrade.getUpgradeName())
  const armies = Array.from({ length: G.ThePlayerTemplateStore!.getPlayerTemplateCount() }, (_, n) => G.ThePlayerTemplateStore!.getNthPlayerTemplate(n)!).filter(army => army.getName() !== '').map(army => ({ name: army.getName(), title: army.getDisplayName(), side: army.getSide(), isPlayed: army.isPlayableSide() }))
  const soldiers = firstSoldiers()
  return {
    armies, soldiers,
    lists: {
      sound: of(AudioType.AT_SoundEffect), speech: of(AudioType.AT_Streaming), music: of(AudioType.AT_Music), film: G.TheVideoPlayer instanceof VideoPlayer ? G.TheVideoPlayer.mVideosAvailableForPlay.map(film => film.m_internalName).sort() : [],
      power: G.TheSpecialPowerStore!.m_specialPowerTemplates.map(power => power.getName()).sort(), science: G.TheScienceStore!.m_sciences.map(science => G.TheNameKeyGenerator!.keyToName(science.m_science)).sort(), upgrade: upgrades.sort(), button: buttons.sort(), sign: signs.sort(),
      font: ['Arial - Size:12', 'Arial - Size:16', 'Arial - Size:18 [Bold]', 'Arial - Size:24 [Bold]'],
    },
  }
}

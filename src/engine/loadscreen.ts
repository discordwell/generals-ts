/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/LoadScreen.h. Take this line away when the file is translated.

import { type AudioEventRTS, GameWindow, GeneralPersona, type Int, VideoBuffer, VideoStreamInterface, WindowVideoManager, untranslated } from './all.ts'

export class LoadScreen {
  m_loadScreen: GameWindow | null = null
  constructor() {  }
  destroy(): void { return untranslated('LoadScreen::~LoadScreen') }
  init(game: unknown): void { return untranslated('LoadScreen::init = 0') }
  reset(): void { return untranslated('LoadScreen::reset = 0') }
  update(): void { return untranslated('LoadScreen::update = 0') }
  update_Int(percent: number): void { return untranslated('LoadScreen::update(Int)') }
  processProgress(playerId: number, percentage: number): void { return untranslated('LoadScreen::processProgress = 0') }
  setProgressRange(min: number, max: number): void { return untranslated('LoadScreen::setProgressRange = 0') }
  setLoadScreen(g: GameWindow | null): void { return untranslated('LoadScreen::setLoadScreen') }
}

export class SinglePlayerLoadScreen extends LoadScreen {
  m_progressBar: GameWindow | null = null
  m_percent: GameWindow | null = null
  m_objectiveWin: GameWindow | null = null
  m_objectiveLines: (GameWindow | null)[] = Array.from({ length: 5 }, () => null)
  m_unitDesc: (GameWindow | null)[] = Array.from({ length: 3 }, () => null)
  m_location: GameWindow | null = null
  m_currentObjectiveLine: number = 0
  m_currentObjectiveLineCharacter: number = 0
  m_currentObjectiveWidthOffset: number = 0
  m_finishedObjectiveText: boolean = false
  m_unicodeObjectiveLines: (string)[] = Array.from({ length: 5 }, () => '')
  m_videoBuffer: VideoBuffer | null = null
  m_videoStream: VideoStreamInterface | null = null
  m_ambientLoop: AudioEventRTS = null as unknown as AudioEventRTS
  m_ambientLoopHandle: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof LoadScreen>));  }
  override destroy(): void { return untranslated('SinglePlayerLoadScreen::~SinglePlayerLoadScreen') }
  override init(game: unknown): void { return untranslated('SinglePlayerLoadScreen::init') }
  override reset(): void { return untranslated('SinglePlayerLoadScreen::reset') }
  override update(): void { return untranslated('SinglePlayerLoadScreen::update') }
  override update_Int(percent: number): void { return untranslated('SinglePlayerLoadScreen::update(Int)') }
  override processProgress(playerId: number, percentage: number): void { return untranslated('SinglePlayerLoadScreen::processProgress') }
  override setProgressRange(min: number, max: number): void { return untranslated('SinglePlayerLoadScreen::setProgressRange') }
  moveWindows(frame: number): void { return untranslated('SinglePlayerLoadScreen::moveWindows') }
}

export class ChallengeLoadScreen extends LoadScreen {
  m_progressBar: GameWindow | null = null
  m_videoBuffer: VideoBuffer | null = null
  m_videoStream: VideoStreamInterface | null = null
  m_wndVideoManager: WindowVideoManager | null = null
  m_ambientLoop: AudioEventRTS = null as unknown as AudioEventRTS
  m_ambientLoopHandle: number = 0
  m_bioNameLeft: GameWindow | null = null
  m_bioAgeLeft: GameWindow | null = null
  m_bioBirthplaceLeft: GameWindow | null = null
  m_bioStrategyLeft: GameWindow | null = null
  m_bioBigNameEntryLeft: GameWindow | null = null
  m_bioNameEntryLeft: GameWindow | null = null
  m_bioAgeEntryLeft: GameWindow | null = null
  m_bioBirthplaceEntryLeft: GameWindow | null = null
  m_bioStrategyEntryLeft: GameWindow | null = null
  m_bioNameRight: GameWindow | null = null
  m_bioAgeRight: GameWindow | null = null
  m_bioBirthplaceRight: GameWindow | null = null
  m_bioStrategyRight: GameWindow | null = null
  m_bioBigNameEntryRight: GameWindow | null = null
  m_bioNameEntryRight: GameWindow | null = null
  m_bioAgeEntryRight: GameWindow | null = null
  m_bioBirthplaceEntryRight: GameWindow | null = null
  m_bioStrategyEntryRight: GameWindow | null = null
  m_portraitLeft: GameWindow | null = null
  m_portraitRight: GameWindow | null = null
  m_portraitMovieLeft: GameWindow | null = null
  m_portraitMovieRight: GameWindow | null = null
  m_overlayReticleCircleLineOuter: GameWindow | null = null
  m_overlayReticleCircleLineInner: GameWindow | null = null
  m_overlayReticleCircleAlphaOuter: GameWindow | null = null
  m_overlayReticleCircleAlphaInner: GameWindow | null = null
  m_overlayVsBackdrop: GameWindow | null = null
  m_overlayVs: GameWindow | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof LoadScreen>));  }
  override destroy(): void { return untranslated('ChallengeLoadScreen::~ChallengeLoadScreen') }
  override init(game: unknown): void { return untranslated('ChallengeLoadScreen::init') }
  override reset(): void { return untranslated('ChallengeLoadScreen::reset') }
  override update(): void { return untranslated('ChallengeLoadScreen::update') }
  override update_Int(percent: number): void { return untranslated('ChallengeLoadScreen::update(Int)') }
  override processProgress(playerId: number, percentage: number): void { return untranslated('ChallengeLoadScreen::processProgress') }
  override setProgressRange(min: number, max: number): void { return untranslated('ChallengeLoadScreen::setProgressRange') }
  activatePieces(frame: number, generalPlayer: GeneralPersona | null, generalOpponent: GeneralPersona | null): void { return untranslated('ChallengeLoadScreen::activatePieces') }
  activatePiecesMinSpec(generalPlayer: GeneralPersona | null, generalOpponent: GeneralPersona | null): void { return untranslated('ChallengeLoadScreen::activatePiecesMinSpec') }
}

export class ShellGameLoadScreen extends LoadScreen {
  m_progressBar: GameWindow | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof LoadScreen>));  }
  override destroy(): void { return untranslated('ShellGameLoadScreen::~ShellGameLoadScreen') }
  override init(game: unknown): void { return untranslated('ShellGameLoadScreen::init') }
  override reset(): void { return untranslated('ShellGameLoadScreen::reset') }
  override update(): void { return untranslated('ShellGameLoadScreen::update') }
  override update_Int(percent: number): void { return untranslated('ShellGameLoadScreen::update(Int)') }
  override processProgress(playerId: number, percentage: number): void { return untranslated('ShellGameLoadScreen::processProgress') }
  override setProgressRange(min: number, max: number): void { return untranslated('ShellGameLoadScreen::setProgressRange') }
}

export class MultiPlayerLoadScreen extends LoadScreen {
  m_progressBars: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerNames: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerSide: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerLookup: (number)[] = Array.from({ length: 8 }, () => 0)
  m_mapPreview: GameWindow | null = null
  m_buttonMapStartPosition: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_portraitLocalGeneral: GameWindow | null = null
  m_featuresLocalGeneral: GameWindow | null = null
  m_nameLocalGeneral: GameWindow | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof LoadScreen>));  }
  override destroy(): void { return untranslated('MultiPlayerLoadScreen::~MultiPlayerLoadScreen') }
  override init(game: unknown): void { return untranslated('MultiPlayerLoadScreen::init') }
  override reset(): void { return untranslated('MultiPlayerLoadScreen::reset') }
  override update(): void { return untranslated('MultiPlayerLoadScreen::update') }
  override update_Int(percent: number): void { return untranslated('MultiPlayerLoadScreen::update(Int)') }
  override processProgress(playerId: number, percentage: number): void { return untranslated('MultiPlayerLoadScreen::processProgress') }
  override setProgressRange(min: number, max: number): void { return untranslated('MultiPlayerLoadScreen::setProgressRange') }
}

export class GameSpyLoadScreen extends LoadScreen {
  m_progressBars: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerNames: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerSide: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerFavoriteFactions: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerTotalDisconnects: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerWin: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerWinLosses: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerRank: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerOfficerMedal: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_mapPreview: GameWindow | null = null
  m_buttonMapStartPosition: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerLookup: (number)[] = Array.from({ length: 8 }, () => 0)
  m_portraitLocalGeneral: GameWindow | null = null
  m_featuresLocalGeneral: GameWindow | null = null
  m_nameLocalGeneral: GameWindow | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof LoadScreen>));  }
  override destroy(): void { return untranslated('GameSpyLoadScreen::~GameSpyLoadScreen') }
  override init(game: unknown): void { return untranslated('GameSpyLoadScreen::init') }
  override reset(): void { return untranslated('GameSpyLoadScreen::reset') }
  override update(): void { return untranslated('GameSpyLoadScreen::update') }
  override update_Int(percent: number): void { return untranslated('GameSpyLoadScreen::update(Int)') }
  override processProgress(playerId: number, percentage: number): void { return untranslated('GameSpyLoadScreen::processProgress') }
  override setProgressRange(min: number, max: number): void { return untranslated('GameSpyLoadScreen::setProgressRange') }
}

export class MapTransferLoadScreen extends LoadScreen {
  m_progressBars: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerNames: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_progressText: (GameWindow | null)[] = Array.from({ length: 8 }, () => null)
  m_playerLookup: (number)[] = Array.from({ length: 8 }, () => 0)
  m_oldProgress: (number)[] = Array.from({ length: 8 }, () => 0)
  m_fileNameText: GameWindow | null = null
  m_timeoutText: GameWindow | null = null
  m_oldTimeout: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof LoadScreen>));  }
  override destroy(): void { return untranslated('MapTransferLoadScreen::~MapTransferLoadScreen') }
  override init(game: unknown): void { return untranslated('MapTransferLoadScreen::init') }
  override reset(): void { return untranslated('MapTransferLoadScreen::reset') }
  override update(): void { return untranslated('MapTransferLoadScreen::update') }
  override update_Int(percent: number): void { return untranslated('MapTransferLoadScreen::update(Int)') }
  override processProgress(playerId: number, percentage: number): void { return untranslated('MapTransferLoadScreen::processProgress') }
  processProgress_Int_Int_AsciiString(playerId: number, percentage: number, stateStr: string): void { return untranslated('MapTransferLoadScreen::processProgress(Int, Int, AsciiString)') }
  override setProgressRange(min: number, max: number): void { return untranslated('MapTransferLoadScreen::setProgressRange') }
  processTimeout(secondsLeft: number): void { return untranslated('MapTransferLoadScreen::processTimeout') }
  setCurrentFilename(filename: string): void { return untranslated('MapTransferLoadScreen::setCurrentFilename') }
}

// Faults of the original that the port repairs on purpose, where the comparison with it cannot see them. docs/translating.md lists all of them.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  _ListboxData, AIStateMachine, AIUpdateInterface, CanAttackResult, CommandTranslator, CommandTranslator_CommandEvaluateType, Coord3D, CreditsManager, CreditsMenuInit, CreditsMenuUpdate,
  type Drawable, DumbProjectileBehavior, G, GadgetGameMessage, GadgetListBoxInput, GAME_SHELL, GAME_SKIRMISH, GameMessage_Type, GameWindow, GameWindowManagerDummy, GameWindowMessage, ICoord2D,
  InGameUI, KEY_STATE_DOWN, KeyDefType, KindOfType, LookAtTranslator, MappableKeyType, MetaMap, MouseButtonState, OverchargeBehavior, PowerPlantUpgrade, QuitMenuFile, QuitMenuSystem, RandomValue,
  type State, StateMachine, StateReturnType, type WindowLayout,
} from '../src/engine/all.ts'

/** A part of the engine that does nothing but this. */
const quiet = (part: object = {}): never => new Proxy(part, { get: (target, name) => Reflect.get(target, name) ?? (() => null) }) as never

test('a skirmish that is started again has the random numbers that its recording names', () => {
  let begin = (): void => {}
  Object.assign(G, {
    TheWindowManager: quiet({ gogoMessageBox: (...more: unknown[]) => void (begin = more[7] as () => void) }),
    TheGameLogic: quiet({ getGameMode: () => GAME_SKIRMISH }),
    TheSkirmishGameInfo: { getSeed: () => 4711 },
    TheGameText: quiet(), TheGameState: quiet(), TheRecorder: quiet({ getCurrentReplayFilename: () => '' }), TheScriptEngine: quiet(), TheGameEngine: quiet(), TheInGameUI: quiet(), TheMessageStream: quiet({ appendMessage_GameMessage_Type: () => quiet() }),
    TheWritableGlobalData: { m_mapName: 'map' },
  })
  QuitMenuFile.buttonRestart = 5 as never
  QuitMenuSystem(quiet(), GadgetGameMessage.GBM_SELECTED, quiet({ winGetWindowId: () => 5 }), 0)
  begin()
  assert.equal(RandomValue.theGameLogicBaseSeed, 4711)
})

test('an order onto a dying vehicle goes to the ground below it, and one onto a living to the vehicle', t => {
  const seen: (Drawable | null)[] = []
  t.mock.method(CommandTranslator.prototype, 'evaluateContextCommand', (draw: Drawable | null) => void seen.push(draw))
  const click = (isDead: boolean, isAlwaysSelectable: boolean): Drawable => {
    const drawable = { getObject: () => ({ isEffectivelyDead: () => isDead, isKindOf: (kind: number) => isAlwaysSelectable && kind === KindOfType.KINDOF_ALWAYS_SELECTABLE }) } as unknown as Drawable
    Object.assign(G, { TheInGameUI: quiet(), TheTacticalView: { pickDrawable: () => drawable } })
    new CommandTranslator().doCommandAtPoint({ getArgument: () => ({ pixelRegion: { lo: null } }) } as never, new Coord3D())
    return drawable
  }
  const [living, , stays] = [click(false, false), click(true, false), click(true, true)]
  assert.deepEqual(seen, [living, null, stays])
})

test('a dozer among the chosen does not keep the others from a forced attack', () => {
  const chosen = (result: CanAttackResult): Drawable => ({ getObject: () => quiet({ isAbleToAttack: () => result !== CanAttackResult.ATTACKRESULT_NOT_POSSIBLE, getAbleToUseWeaponAgainstTarget: () => result }) }) as unknown as Drawable
  const { ATTACKRESULT_NOT_POSSIBLE: none, ATTACKRESULT_POSSIBLE_AFTER_MOVING: moving } = CanAttackResult
  const orderOf = (...results: CanAttackResult[]): GameMessage_Type => {
    Object.assign(G, { TheInGameUI: { getAllSelectedDrawables: () => results.map(chosen) } })
    return new CommandTranslator().evaluateForceAttack(null, new Coord3D(), CommandTranslator_CommandEvaluateType.EVALUATE_ONLY)
  }
  assert.equal(orderOf(none, moving), GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND)
  assert.equal(orderOf(none, none), GameMessage_Type.MSG_INVALID)
})

test('a temporary state that puts another one into its place leaves that alone, and one that ends itself is not ended twice', t => {
  t.mock.method(StateMachine.prototype, 'updateStateMachine', () => StateReturnType.STATE_SUCCESS)
  G.TheGameLogic = { getFrame: () => 1 } as never
  let ends = 0
  const other = { onExit: () => void ends++ } as unknown as State
  const updateWith = (next: State | null): [StateReturnType, State | null] => {
    const machine: AIStateMachine = Object.create(AIStateMachine.prototype)
    Object.assign(machine, { m_refCount: 1, m_temporaryStateFramEnd: 0, m_temporaryState: { update: () => ((machine.m_temporaryState = next), StateReturnType.STATE_SUCCESS), onExit: () => void ends++ } })
    return [machine.updateStateMachine(), machine.m_temporaryState]
  }
  assert.deepEqual(updateWith(other), [StateReturnType.STATE_CONTINUE, other])
  assert.deepEqual(updateWith(null), [StateReturnType.STATE_SUCCESS, null])
  assert.equal(ends, 0)
})

test('a power plant that is switched off when the game is loaded gives its power only when it works again', () => {
  for (const [module, state] of [[PowerPlantUpgrade, { isAlreadyUpgraded: () => true }], [OverchargeBehavior, { m_overchargeActive: true }]] as const) {
    for (const isDisabled of [true, false]) {
      let bonuses = 0
      const object = { isDisabled: () => isDisabled, getControllingPlayer: () => ({ addPowerBonus: () => void bonuses++ }) }
      Object.assign(Object.create(module.prototype), { getObject: () => object, ...state }).loadPostProcess()
      assert.equal(bonuses, isDisabled ? 0 : 1)
    }
  }
})

test('a shell in the air flies on from where it is when the game is loaded', () => {
  const [LAUNCHED, LASTS, STEPS, NOW] = [100, 300, 10, 104]
  const places: number[] = []
  const object = quiet({ setPosition: (place: Coord3D) => void places.push(place.x), getPosition: () => new Coord3D() })
  Object.assign(G, {
    TheGameLogic: quiet({ getFrame: () => NOW }), TheTerrainLogic: quiet(),
    ThePartitionManager: { estimateTerrainExtremesAlongLine: (...more: unknown[]) => ((more[3] as { value: number }).value = 0, true) },
  })
  const shell = Object.assign(Object.create(DumbProjectileBehavior.prototype) as DumbProjectileBehavior, {
    getObject: () => object, getModuleData: () => ({ m_maxLifespan: LASTS, m_firstHeight: 0, m_secondHeight: 0, m_firstPercentIndent: 0.3, m_secondPercentIndent: 0.7 }), detonate: () => assert.fail('it went off'),
    m_victimID: 0, m_flightPath: [] as Coord3D[], m_flightPathStart: new Coord3D(), m_flightPathEnd: new Coord3D(900, 0, 0), m_flightPathSegments: STEPS, m_currentFlightPathStep: 0, m_lifespanFrame: LAUNCHED + LASTS,
  })
  shell.loadPostProcess()
  shell.update()
  assert.deepEqual(places, [shell.m_flightPath[NOW - LAUNCHED]!.x])
})

test('who waits for his path when the game is saved is in the queue again when it is loaded, unless he waits before he asks', () => {
  const queued: number[] = []
  G.TheAI = { pathfinder: () => ({ queueForPath: (id: number) => void queued.push(id) }) } as never
  for (const [id, m_waitingForPath, m_queueForPathFrame] of [[1, true, 0], [2, true, 90], [3, false, 0]] as const) {
    const m_pathfindGoalCell = new ICoord2D(-1, -1)
    Object.assign(Object.create(AIUpdateInterface.prototype), { getObject: () => ({ getID: () => id }), isMoving: () => true, m_xferAttackInfoName: '', m_pathfindGoalCell, m_waitingForPath, m_queueForPathFrame }).loadPostProcess()
  }
  assert.deepEqual(queued, [1])
})

test('the music of the credits waits until the game behind the menu has ended, which would take it along', t => {
  for (const name of ['load', 'init', 'update', 'isFinished'] as const) t.mock.method(CreditsManager.prototype, name, () => false)
  const asked: string[] = []
  let mode: number = GAME_SHELL
  Object.assign(G, {
    TheShell: quiet(), TheWindowManager: quiet(), TheNameKeyGenerator: quiet(), TheCredits: null,
    TheGameLogic: { isInGame: () => mode !== 0 },
    TheAudio: quiet({ addAudioEvent: (event: { getEventName(): string }) => void asked.push(event.getEventName()) }),
  })
  const layout: WindowLayout = quiet()
  CreditsMenuInit(layout, null)
  CreditsMenuUpdate(layout, null)
  assert.deepEqual(asked, [])
  mode = 0
  for (let i = 0; i < 3; i++) CreditsMenuUpdate(layout, null)
  assert.deepEqual(asked, ['Credits'])
})

test('a key or a button that goes up while a window has the keyboard and the mouse moves the camera no more', () => {
  const down = new Set<number>([KeyDefType.KEY_DOWN, KeyDefType.KEY_KP4])
  const mouse = { middleState: MouseButtonState.MBS_Down as MouseButtonState }
  let scrolled = 0
  let angle = 0
  const TheMetaMap = new MetaMap()
  TheMetaMap.getMetaMapRec(GameMessage_Type.MSG_META_BEGIN_CAMERA_ROTATE_LEFT).m_key = MappableKeyType.MK_KP4
  Object.assign(G, {
    TheMetaMap, TheShell: null, TheStatsCollector: null, TheGameLogic: quiet({ getFrame: () => 1 }), TheGameClient: quiet({ getFrame: () => 1 }),
    TheDisplay: { getWidth: () => 800, getHeight: () => 600 },
    TheKeyboard: { getKeyStateBit: (key: number) => down.has(key) },
    TheMouse: quiet({ getMouseStatus: () => mouse }),
    TheFramePacer: { getCameraFpsRatio: () => 1, movesCamera: () => false },
    TheWritableGlobalData: { m_horizontalScrollSpeedFactor: 1, m_verticalScrollSpeedFactor: 1, m_keyboardScrollFactor: 1, m_keyboardCameraRotateSpeed: 1 },
    TheInGameUI: quiet({ getInputEnabled: () => true, isScrolling: () => true }),
    TheTacticalView: quiet({ scrollBy: () => void scrolled++, getAngle: () => angle, setAngle: (to: number) => void (angle = to) }),
  })
  const translator = new LookAtTranslator()
  const tell = (type: GameMessage_Type, integer = 0, x = 0): void => void translator.translateGameMessage({ getType: () => type, getArgument: () => ({ integer, pixel: new ICoord2D(x, 300) }) } as never)
  const ui = Object.assign(Object.create(InGameUI.prototype) as InGameUI, { m_cameraRotatingLeft: true })
  tell(GameMessage_Type.MSG_RAW_KEY_DOWN, KeyDefType.KEY_DOWN)
  tell(GameMessage_Type.MSG_RAW_MOUSE_MIDDLE_BUTTON_DOWN, 0, 400)
  tell(GameMessage_Type.MSG_FRAME_TICK)
  tell(GameMessage_Type.MSG_RAW_MOUSE_POSITION, 0, 410)
  assert.equal(scrolled, 1)
  assert.notEqual(angle, 0)
  angle = 0
  ui.moveCameraByKeys()
  assert.notEqual(angle, 0)

  down.clear()
  mouse.middleState = MouseButtonState.MBS_Up
  angle = 0
  for (let i = 0; i < 2; i++) {
    tell(GameMessage_Type.MSG_FRAME_TICK)
    tell(GameMessage_Type.MSG_RAW_KEY_DOWN, KeyDefType.KEY_Q)
    tell(GameMessage_Type.MSG_RAW_MOUSE_POSITION, 0, 420)
    ui.moveCameraByKeys()
  }
  assert.equal(scrolled, 1)
  assert.equal(angle, 0)
})

test('a right click shorter than a frame that takes back a command does not leave the view running', () => {
  let scrolled = 0
  let isScrolling = false
  Object.assign(G, {
    TheShell: null, TheStatsCollector: null, TheGameLogic: quiet({ getFrame: () => 1 }), TheDisplay: { getWidth: () => 800, getHeight: () => 600 }, TheMouse: quiet({ getMouseStatus: () => ({ rightState: MouseButtonState.MBS_Up }) }),
    TheFramePacer: { getCameraFpsRatio: () => 1, movesCamera: () => false }, TheWritableGlobalData: { m_horizontalScrollSpeedFactor: 1, m_verticalScrollSpeedFactor: 1, m_keyboardScrollFactor: 1 },
    TheInGameUI: quiet({ getInputEnabled: () => true, isScrolling: () => isScrolling, setScrolling: (is: boolean) => void (isScrolling = is) }), TheTacticalView: quiet({ scrollBy: () => void scrolled++ }),
  })
  const translator = new LookAtTranslator()
  const tell = (type: GameMessage_Type, x = 0): void => void translator.translateGameMessage({ getType: () => type, getArgument: () => ({ integer: 0, pixel: new ICoord2D(x, 300) }) } as never)
  tell(GameMessage_Type.MSG_RAW_MOUSE_RIGHT_BUTTON_DOWN, 400) // SelectionTranslator comes first, and has kept that the button went up.
  tell(GameMessage_Type.MSG_FRAME_TICK)
  tell(GameMessage_Type.MSG_RAW_MOUSE_POSITION, 500)
  tell(GameMessage_Type.MSG_FRAME_TICK)
  assert.equal(isScrolling, false)
  assert.equal(scrolled, 0)
})

test('the arrow keys choose nothing in an empty list', () => {
  G.TheWindowManager = new GameWindowManagerDummy()
  const list = new (class extends GameWindow {
    override winDrawBorder(): void {}
  })()
  const data = new _ListboxData()
  data.selectPos = -1
  list.winSetUserData(data)
  for (const key of [KeyDefType.KEY_DOWN, KeyDefType.KEY_UP]) {
    GadgetListBoxInput(list, GameWindowMessage.GWM_CHAR, key, KEY_STATE_DOWN)
    assert.equal(data.selectPos, -1)
  }
})

test('the key for a view that was saved leaves the camera of a film alone', () => {
  const seen: unknown[] = []
  const press = (isInputEnabled: boolean): void => {
    Object.assign(G, { TheShell: null, TheInGameUI: quiet({ getInputEnabled: () => isInputEnabled }), TheTacticalView: quiet({ setLocation: (location: unknown) => void seen.push(location) }) })
    new LookAtTranslator().translateGameMessage({ getType: () => GameMessage_Type.MSG_META_VIEW_VIEW3 } as never)
  }
  press(false)
  assert.equal(seen.length, 0)
  press(true)
  assert.equal(seen.length, 1)
})

// Orders of judge/pictures.ts for windows and for what a control bar shows, and a list of everything that is drawn flat. PicturesWindows.inl of the reference has the same, order for order, and explains them.

import type { DisplayString, GameWindow, WindowLayout } from '../src/engine/all.ts'

declare const Engine: typeof import('../src/engine/all.ts')

export interface WindowOrders {
  /** Whether it was one of these orders. */
  carryOut(what: string, rest: string): boolean
  /** Where the mouse has to go for "over WINDOW". */
  middleOf(name: string): [number, number] | null
  /** Before the orders of a picture are carried out. */
  drawn(): void
  /** The files that "drawn NAME" has written since it was last asked. */
  take(): { name: string, text: string }[]
}

/** Makes them in the worker. */
export function prepareWindowOrders(): void {
  const { G, ref, GameMakeColor } = Engine
  let drawing: string[] = []
  let drawn: string[] = []
  const files: { name: string, text: string }[] = []

  const hex = (value: number): string => (value >>> 0).toString(16).padStart(8, '0')
  const short = (value: number): number => Number(value.toPrecision(6))
  const describeText = (string: DisplayString): string => {
    const [width, height] = [ref(0), ref(0)]
    string.getSize(width, height)
    const font = string.getFont()
    return `${width.value}x${height.value} ${font?.nameString ?? '-'} ${font?.pointSize ?? 0}${font?.bold ? ' bold' : ''} ${string.getText().replaceAll('\n', '\\n')}`
  }

  const display = G.TheDisplay as InstanceType<typeof Engine.W3DDisplay>
  /** Writes a line before a function of the display does its work. */
  const watch = (name: keyof InstanceType<typeof Engine.W3DDisplay>, describe: (...values: never[]) => string): void => {
    const target = display as unknown as Record<string, (...values: unknown[]) => unknown>
    const run = target[name]!
    target[name] = function (...values) {
      drawing.push((describe as (...values: unknown[]) => string)(...values))
      return run.apply(this, values)
    }
  }
  watch('drawLine', (x: number, y: number, x2: number, y2: number, width: number, color: number) => `line ${x},${y} ${x2},${y2} width ${short(width)} ${hex(color)}`)
  watch('drawLine_Int_Int_Int_Int_Real_UnsignedInt_UnsignedInt', (x: number, y: number, x2: number, y2: number, width: number, a: number, b: number) => `line ${x},${y} ${x2},${y2} width ${short(width)} ${hex(a)} ${hex(b)}`)
  watch('drawOpenRect', (x: number, y: number, w: number, h: number, width: number, color: number) => `frame ${x},${y} ${w}x${h} width ${short(width)} ${hex(color)}`)
  watch('drawFillRect', (x: number, y: number, w: number, h: number, color: number) => `area ${x},${y} ${w}x${h} ${hex(color)}`)
  watch('drawRectClock', (x: number, y: number, w: number, h: number, percent: number, color: number) => `clock ${x},${y} ${w}x${h} ${percent} ${hex(color)}`)
  watch('drawRemainingRectClock', (x: number, y: number, w: number, h: number, percent: number, color: number) => `rest ${x},${y} ${w}x${h} ${percent} ${hex(color)}`)
  watch('drawImage', (image: InstanceType<typeof Engine.Image> | null, x: number, y: number, x2: number, y2: number, color = 0xffffffff, mode: number = Engine.Display_DrawImageMode.DRAW_IMAGE_ALPHA) => `picture ${x},${y} ${x2},${y2} ${hex(color)} mode ${mode} ${image?.getName() ?? '-'}`)
  watch('drawVideoBuffer', (_buffer: unknown, x: number, y: number, x2: number, y2: number) => `film ${x},${y} ${x2},${y2}`)
  const strings = Engine.W3DDisplayString.prototype
  const drawText = strings.draw_Int_Int_Color_Color_Int_Int
  strings.draw_Int_Int_Color_Color_Int_Int = function (x, y, color, dropColor, xDrop, yDrop) {
    if (this.getTextLength() > 0) drawing.push(`text ${x},${y} ${hex(color)} ${hex(dropColor)} ${describeText(this)}`)
    drawText.call(this, x, y, color, dropColor, xDrop, yDrop)
  }

  const describeWindows = (first: GameWindow | null, depth: number, out: string[]): void => {
    for (let window = first; window; window = window.winGetNext()) {
      if (window.winIsHidden()) continue
      const [x, y, width, height] = [ref(0), ref(0), ref(0), ref(0)]
      window.winGetScreenPosition(x, y)
      window.winGetSize(width, height)
      const data = window.winGetInstanceData()!
      const text = window.winGetStyle() & Engine.GWS_STATIC_TEXT ? (window.winGetUserData() as InstanceType<typeof Engine._TextData> | null)?.text : data.m_text
      out.push(`${' '.repeat(depth * 2)}${data.m_decoratedNameString || '-'} ${x.value},${y.value} ${width.value}x${height.value} style ${window.winGetStyle().toString(16)} status ${window.winGetStatus().toString(16)} state ${data.m_state.toString(16)} ${text ? describeText(text) : ''}`)
      describeWindows(window.winGetChild(), depth + 1, out)
    }
  }

  let layout: WindowLayout | null = null
  let hiddenWindows: GameWindow[] = []
  const showLayout = (name: string): void => {
    if (layout) {
      layout.destroyWindows()
      layout.destroy()
      layout = null
    } else {
      for (let window = G.TheWindowManager!.winGetWindowList(); window; window = window.winGetNext()) if (!window.winIsHidden()) hiddenWindows.push(window)
      for (const window of hiddenWindows) window.winHide(true)
    }
    if (name === 'off') {
      for (const window of hiddenWindows) window.winHide(false)
      hiddenWindows = []
      return
    }
    layout = G.TheWindowManager!.winCreateLayout(name)
    if (!layout) throw new Error(`there is no layout ${name}`)
    layout.hide(false)
  }

  const fillGadget = (window: GameWindow): void => {
    const style = window.winGetStyle()
    const [white, green] = [GameMakeColor(255, 255, 255, 255), GameMakeColor(0, 255, 0, 255)]
    if (style & Engine.GWS_COMBO_BOX) {
      for (let i = 0; i < 12; i++) Engine.GadgetComboBoxAddEntry(window, `Entry of a box ${i}`, i & 1 ? green : white)
      Engine.GadgetComboBoxSetSelectedPos(window, 2)
    } else if (style & Engine.GWS_SCROLL_LISTBOX) {
      const columns = Engine.GadgetListBoxGetNumColumns(window)
      for (let row = 0; row < 40; row++) {
        let at = -1
        for (let column = 0; column < columns; column++) {
          at = Engine.GadgetListBoxAddEntryText(window, `${row % 5 === 3 ? 'A long line of a list that may need more than one row in its column' : 'Line'} ${row * 10 + column}`, row & 1 ? green : white, at, column)
        }
      }
      Engine.GadgetListBoxSetSelected(window, 2)
    } else if (style & Engine.GWS_ENTRY_FIELD) Engine.GadgetTextEntrySetText(window, 'Typed 12')
    else if (style & Engine.GWS_STATIC_TEXT) {
      if (Engine.GadgetStaticTextGetText(window) === '') Engine.GadgetStaticTextSetText(window, 'A text of a window that may go on in the next line, number 1')
    } else if (style & Engine.GWS_PROGRESS_BAR) Engine.GadgetProgressBarSetProgress(window, 60)
    else if (style & Engine.GWS_CHECK_BOX) Engine.GadgetCheckBoxSetChecked(window, true)
    else if (style & Engine.GWS_ALL_SLIDER) {
      const [low, high] = [ref(0), ref(0)]
      Engine.GadgetSliderGetMinMax(window, low, high)
      Engine.GadgetSliderSetPosition(window, low.value + Math.trunc((high.value - low.value) / 3))
    }
  }

  const setState = (first: GameWindow | null, what: string, isTop: boolean): void => {
    for (let window = first; window; window = isTop ? window.winGetNextInLayout() : window.winGetNext()) {
      const data = window.winGetInstanceData()!
      if (what === 'all') window.winHide(false)
      if (window.winIsHidden()) continue
      if (window.winGetStyle() & Engine.GWS_GADGET_WINDOW) {
        if (what === 'filled') fillGadget(window)
        else if (what === 'open') {
          if (window.winGetStyle() & Engine.GWS_COMBO_BOX) {
            G.TheWindowManager!.winSendSystemMsg(window, Engine.GadgetGameMessage.GBM_SELECTED, (window.winGetUserData() as InstanceType<typeof Engine._ComboBoxData>).dropDownButton, 0)
          }
        } else if (what !== 'all') {
          data.m_state &= ~(Engine.WIN_STATE_HILITED | Engine.WIN_STATE_SELECTED)
          if (what === 'hilite' || what === 'pressed') data.m_state |= Engine.WIN_STATE_HILITED
          if (what === 'pressed') data.m_state |= Engine.WIN_STATE_SELECTED
          window.winEnable(what !== 'disabled')
        }
        if (what === 'filled' || what === 'open') continue // what the gadget is made of
      }
      setState(window.winGetChild(), what, false)
    }
  }

  const createObject = (rest: string): void => {
    const [name, x, y, angle, index] = rest.split(/\s+/)
    const thing = G.TheThingFactory!.findTemplate(name!)
    if (!thing) throw new Error(`there is no template ${name}`)
    const player = Number(index ?? -1) < 0 ? G.ThePlayerList!.getLocalPlayer()! : G.ThePlayerList!.getNthPlayer(Number(index))!
    const obj = G.TheThingFactory!.newObject(thing, player.getDefaultTeam())!
    const pos = new Engine.Coord3D()
    pos.x = Math.fround(Number(x))
    pos.y = Math.fround(Number(y))
    pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
    obj.setOrientation(Math.fround((Number(angle ?? 0) * Math.PI) / 180))
    obj.setPosition(pos)
    for (const module of obj.getBehaviorModules()) module.getCreate()?.onBuildComplete()
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(obj)
    if (obj.isKindOf(Engine.KindOfType.KINDOF_STRUCTURE)) {
      player.onStructureConstructionComplete(null, obj, false)
    } else player.onUnitCreated(null, obj)
  }

  const selectObjects = (rest: string): void => {
    G.TheInGameUI!.deselectAllDrawables()
    // What a click tells the logic too, whom orders are for.
    const message = G.TheMessageStream!.appendMessage_GameMessage_Type(Engine.GameMessage_Type.MSG_CREATE_SELECTED_GROUP)
    message.appendBooleanArgument(true)
    for (const name of rest.toLowerCase().split(/\s+/)) {
      for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
        if (obj.getTemplate()!.getName().toLowerCase() === name && obj.isLocallyControlled() && obj.getDrawable()) {
          G.TheInGameUI!.selectDrawable(obj.getDrawable()!)
          message.appendObjectIDArgument(obj.getID())
        }
      }
    }
  }

  const orders: Record<string, (rest: string) => void> = {
    layout: showLayout,
    state: rest => setState(layout ? layout.getFirstWindow() : G.TheWindowManager!.winGetWindowList(), rest, layout !== null),
    menu: rest => void G.TheShell!.push(rest),
    create: createObject,
    select: selectObjects,
    cash(rest) {
      const money = G.ThePlayerList!.getLocalPlayer()!.getMoney()
      money.withdraw(money.countMoney(), false)
      money.deposit(Number(rest), false)
    },
    rank: rest => void G.ThePlayerList!.getLocalPlayer()!.setRankLevel(Number(rest)),
    points: rest => G.ThePlayerList!.getLocalPlayer()!.addSciencePurchasePoints(Number(rest)),
    science: rest => void G.ThePlayerList!.getLocalPlayer()!.grantScience(G.TheScienceStore!.getScienceFromInternalName(rest)),
    upgrade: rest => void G.ThePlayerList!.getLocalPlayer()!.addUpgrade(G.TheUpgradeCenter!.findUpgrade(rest)!, Engine.UpgradeStatusType.UPGRADE_STATUS_COMPLETE),
    message: rest => G.TheInGameUI!.message(rest),
    subtitle: rest => G.TheInGameUI!.militarySubtitle(rest, 8000),
    popup: rest => G.TheInGameUI!.popupMessage(rest, 20, 20, 240, false, false),
    action(rest) {
      const { VICTORY, DEFEAT, LOCALDEFEAT } = Engine.ScriptAction_ScriptActionType
      const action = new Engine.ScriptAction(rest === 'victory' ? VICTORY : rest === 'defeat' ? DEFEAT : LOCALDEFEAT)
      G.TheScriptActions!.executeAction(action)
      action.destroy()
    },
    drawn(rest) {
      const windows: string[] = []
      describeWindows(G.TheWindowManager!.winGetWindowList(), 0, windows)
      files.push({ name: rest, text: [...windows, '', ...drawn, ''].join('\n') })
    },
  }
  Object.assign(self, {
    windowOrders: {
      carryOut(what, rest) {
        const order = orders[what]
        order?.(rest)
        return order !== undefined
      },
      middleOf(name) {
        const window = G.TheWindowManager!.winGetWindowFromId(null, G.TheNameKeyGenerator!.nameToKey(name))
        if (!window) {
          console.warn(`there is no window ${name}`)
          return null
        }
        const [x, y, width, height] = [ref(0), ref(0), ref(0), ref(0)]
        window.winGetScreenPosition(x, y)
        window.winGetSize(width, height)
        return [x.value + (width.value >> 1), y.value + (height.value >> 1)]
      },
      drawn() {
        drawn = drawing
        drawing = []
      },
      take: () => files.splice(0),
    } satisfies WindowOrders,
  })
}

/** The lines that only one of two lists has, in their order: "<" ours, ">" theirs. */
export function compareLists(ours: string, theirs: string): string[] {
  const [a, b] = [ours.split('\n'), theirs.split('\n')]
  let begin = 0
  while (begin < a.length && begin < b.length && a[begin] === b[begin]) begin++
  let end = 0
  while (end < a.length - begin && end < b.length - begin && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  const [x, y] = [a.slice(begin, a.length - end), b.slice(begin, b.length - end)]
  const width = y.length + 1
  const common = new Uint32Array((x.length + 1) * width) // how many lines both have from here on
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) common[i * width + j] = x[i] === y[j] ? common[(i + 1) * width + j + 1]! + 1 : Math.max(common[(i + 1) * width + j]!, common[i * width + j + 1]!)
  }
  const lines: string[] = []
  for (let i = 0, j = 0; i < x.length || j < y.length;) {
    if (i < x.length && j < y.length && x[i] === y[j]) [i, j] = [i + 1, j + 1]
    else if (j === y.length || (i < x.length && common[(i + 1) * width + j]! >= common[i * width + j + 1]!)) lines.push(`< ${x[i++]}`)
    else lines.push(`> ${y[j++]}`)
  }
  return lines
}

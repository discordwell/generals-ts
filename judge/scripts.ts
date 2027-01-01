/** Runs all scripts of a map one after the other, whatever their conditions say, so that what a player would set going late or never is compared, too. The judge has the same with GENERALS_JUDGE_SCRIPTS. */
import { G, GameLogicRandomValue, type Script, ScriptEngine, ScriptAction_ScriptActionType as T } from '../src/engine/all.ts'

const names = new Map(Object.entries(T).map(([name, number]) => [number as number, name]))
/** A line for each script that is asked from here on, with what it says, and for each action that is done: rust/saves/src/main.rs writes the same. */
export function traceScripts(out: (line: string) => void): void {
  const engine = ScriptEngine.prototype, { evaluateConditions, executeActions } = engine
  engine.evaluateConditions = function (script, team, player) {
    const holds = evaluateConditions.call(this, script, team, player)
    out(`${G.TheGameLogic!.getFrame()} ${script!.getName()} ${holds ? 1 : 0}`)
    return holds
  }
  engine.executeActions = function (head) {
    for (let action = head; action; action = action.getNext()) {
      out(`${G.TheGameLogic!.getFrame()}   ${names.get(action.getActionType())}`)
      const next = action.getNext()
      action.setNextAction(null)
      executeActions.call(this, action)
      action.setNextAction(next)
    }
  }
}

let said = '', lastFrame = -1, still = 0
/** How far it has come: a map whose game ends early is played again from there. */
export const scriptsRun = (): string => said

/** "15:40" is one script in 15 frames, beginning with the 40th; those that end the game come last. Each condition that holds draws a random number, which shows it. */
export function runScript(what: string): void {
  const [every = 1, begin = 0] = what.split(':').map(Number)
  const frame = G.TheGameLogic!.getFrame()
  still = frame === lastFrame ? still + 1 : 0
  lastFrame = frame
  if (still > 300) G.TheScriptEngine!.doUnfreezeTime() // Who would do it has not run.
  if (still > 0 || frame < 100 || frame % every !== 0) return
  const scripts: [Script, number][] = [], ends: [Script, number][] = []
  for (let side = 0; side < G.TheSidesList!.getNumSides(); side++) {
    const add = (first: Script | null): void => {
      for (let script = first; script; script = script.getNext()) {
        let isEnd = false
        for (let action = script.getAction(); action; action = action.getNext()) isEnd ||= ([T.VICTORY, T.DEFEAT, T.QUICKVICTORY, T.LOCALDEFEAT] as number[]).includes(action.getActionType())
        ;(isEnd ? ends : scripts).push([script, side])
      }
    }
    const list = G.TheSidesList!.getSideInfo(side).getScriptList()
    if (!list) continue
    add(list.getScript())
    for (let group = list.getScriptGroup(); group; group = group.getNext()) add(group.getScript())
  }
  const at = begin + Math.floor(frame / every) - Math.floor(100 / every), [script, side] = [...scripts, ...ends][at] ?? []
  if (!script) return
  said = `scripts ${begin} to ${at} of ${scripts.length + ends.length}`
  for (let either = script.getOrCondition(); either; either = either.getNextOrCondition()) {
    for (let condition = either.getFirstAndCondition(); condition; condition = condition.getNext()) if (G.TheScriptConditions!.evaluateCondition(condition)) GameLogicRandomValue(0, 1)
  }
  const engine = G.TheScriptEngine!, team = G.ThePlayerList!.getNthPlayer(side!)!.getDefaultTeam()
  engine.friend_executeAction(script.getAction(), team)
  engine.friend_executeAction(script.getFalseAction(), team)
  if (engine.isTimeFrozenScript()) engine.doUnfreezeTime()
}

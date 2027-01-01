// Firefox clears the memory of a worker five seconds after the queue of its events was empty, all of it at once, and then again and again: nothing that comes meanwhile puts that off (WorkerPrivate::SetGCTimerMode, IDLE_GC_TIMER_DELAY_SEC). For
// what the engine holds that takes 130 ms on a quick machine and 750 on a busy one, in which nothing moves. So while a game can be seen its worker does not wait between two events but inside of one, and another one always stands behind it.
// Then memory is cleared when there is enough to clear, once or twice in a minute.

/** Milliseconds that the worker sleeps at once. So much later at most it hears what comes meanwhile. */
const NAP = 3
/** When it took longer than so many since the last nap others were at work, and more of them may wait. */
const WORKED = 0.5
/** Milliseconds from one look to the next, whether a game can be seen. */
const LOOKS = 1000

const { scheduler } = globalThis as { scheduler?: { postTask(task: () => void, options: { priority: 'background' }): Promise<unknown> } }

/** Only Firefox needs it. A page that is not alone in its process cannot sleep so, nor can a Firefox from before 2025. */
export const canStayAwake = / Gecko\//.test(navigator.userAgent) && globalThis.crossOriginIsolated && scheduler !== undefined

/** `onChange`: from now on, or no longer. */
export function neverIdle(isWanted: () => boolean, onChange: (is: boolean) => void = () => {}): void {
  if (!canStayAwake) return
  const nobody = new Int32Array(new SharedArrayBuffer(4))
  let isOn = false, wokeAt = 0
  const turn = (): void => {
    const was = isOn
    isOn = isWanted()
    if (isOn !== was) onChange(isOn)
    if (!isOn) return
    if (performance.now() - wokeAt < WORKED) Atomics.wait(nobody, 0, 0, NAP)
    wokeAt = performance.now()
    // Behind all that has come meanwhile. With a higher priority the worker's own timers would never have a turn.
    void scheduler!.postTask(turn, { priority: 'background' })
  }
  setInterval(() => isOn || turn(), LOOKS)
}

// A line that goes over a cut and has the original's picture of the same moment on its left and ours on its right, as a filter of ffmpeg.

/** [second of what is shown, share of the picture on the left of the line], the later ones behind */
export type Sweep = [seconds: number, share: number][]

/** Where the line stands. Between two of its places it leaves softly and comes softly. */
export function lineAt(sweep: Sweep, seconds: number): number {
  const next = sweep.findIndex(([at]) => at > seconds)
  if (next < 0) return sweep.at(-1)![1]
  const [to, share] = sweep[next]!, [from, before] = sweep[next - 1] ?? [to - 1, share], part = (seconds - from) / (to - from)
  return before + (share - before) * part * part * (3 - 2 * part)
}
/** The same in ffmpeg's words, for its variable of the time */
const inWords = (sweep: Sweep, time: string): string => sweep.reduceRight((rest, [to, share], i) => {
  const [from, before] = sweep[i - 1] ?? [to - 1, share], part = `((${time}-${from})/${to - from})`
  return `if(lt(${time},${to}),${before}+(${share - before})*${part}*${part}*(3-2*${part}),${rest})`
}, String(sweep.at(-1)![1]))

const STRIP = 800
/** Of two inputs, ours first. `shown`: what both go through before */
export function SWEEP(sweep: Sweep, [width, height]: [width: number, height: number], rate: number, shown: string): string {
  const size = Math.round(height / 30), thick = 2 * Math.round(height / 540), word = (text: string, x: string): string => `drawtext=text=${text}:font=DejaVu Sans:fontsize=${size}:fontcolor=white:x=${x}:y=${Math.round(height * 0.045)}:box=1:boxcolor=black@0.5:boxborderw=${Math.round(size / 3)}`
  return [
    `[0:v]${shown},format=yuv420p[ours]`, `[1:v]${shown},format=yuv420p[original]`,
    `[ours][original]blend=all_expr='if(lt(X,W*(${inWords(sweep, 'T')})),B,A)'[both]`,
    `color=black@0:s=${STRIP}x${height}:r=${rate},format=rgba,drawbox=x=${STRIP / 2 - thick / 2}:y=0:w=${thick}:h=${height}:color=white@0.9:t=fill:replace=1,${word('Original', `${STRIP / 2 - size}-tw`)},${word('Upscaled', String(STRIP / 2 + size))}[line]`,
    `[both][line]overlay=x='${width}*(${inWords(sweep, 't')})-${STRIP / 2}':y=0:shortest=1:eval=frame,format=yuv420p`,
  ].join(';')
}

/** The simulation reads no clock. Where the C++ asks for the time (loading screen, time-outs of players in a network), whoever runs the engine puts one in here. */
export const Clock: { timeGetTime(): number; QueryPerformanceCounter(): number; now(): Date } = {
  timeGetTime: (): number => 0,
  /** The same in milliseconds, with fractions. */
  QueryPerformanceCounter: (): number => Clock.timeGetTime(),
  /** time() and GetLocalTime(): the dates of recordings and saved games. */
  now: (): Date => new Date(0),
}

export class SYSTEMTIME {
  wYear: number = 0
  wMonth: number = 0
  wDayOfWeek: number = 0
  wDay: number = 0
  wHour: number = 0
  wMinute: number = 0
  wSecond: number = 0
  wMilliseconds: number = 0
}

export function GetLocalTime(systemTime: SYSTEMTIME): void {
  const now = Clock.now()
  systemTime.wYear = now.getFullYear()
  systemTime.wMonth = now.getMonth() + 1
  systemTime.wDayOfWeek = now.getDay()
  systemTime.wDay = now.getDate()
  systemTime.wHour = now.getHours()
  systemTime.wMinute = now.getMinutes()
  systemTime.wSecond = now.getSeconds()
  systemTime.wMilliseconds = now.getMilliseconds()
}

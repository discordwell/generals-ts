/** The simulation reads no clock. Where the C++ asks for the time (loading screen, time-outs of players in a network), whoever runs the engine puts one in here. */
export const Clock = { timeGetTime: (): number => 0 }

/** The way between the page and the worker in which the engine runs. A message arrives between two frames of the engine. */
export interface Link {
  send(kind: string, data?: unknown, transfer?: Transferable[]): void
  on<T>(kind: string, handler: (data: T) => void): void
}

interface Port {
  postMessage(message: unknown, transfer: Transferable[]): void
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void
}

export function linkTo(port: Port): Link {
  const handlers = new Map<string, (data: never) => void>()
  port.addEventListener('message', ({ data: [kind, data] }: MessageEvent<[string, never]>) => handlers.get(kind)?.(data))
  return {
    send: (kind, data, transfer = []) => port.postMessage([kind, data], transfer),
    on: (kind, handler) => void handlers.set(kind, handler),
  }
}

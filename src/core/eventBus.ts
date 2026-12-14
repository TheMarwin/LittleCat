// A tiny strongly-typed event bus. Modules talk to each other through events instead of importing
// one another. `on` returns an unsubscribe function, so listeners can never be leaked by accident.
export class EventBus<E extends object> {
  private handlers: { [K in keyof E]?: Set<(payload: E[K]) => void> } = {}
  private onError: (err: unknown, event: keyof E) => void

  constructor(onError: (err: unknown, event: keyof E) => void = () => undefined) {
    this.onError = onError
  }

  on<K extends keyof E>(event: K, fn: (payload: E[K]) => void): () => void {
    const set = (this.handlers[event] ??= new Set())
    set.add(fn)
    return () => this.off(event, fn)
  }

  once<K extends keyof E>(event: K, fn: (payload: E[K]) => void): () => void {
    const off = this.on(event, (p) => { off(); fn(p) })
    return off
  }

  off<K extends keyof E>(event: K, fn: (payload: E[K]) => void) {
    const set = this.handlers[event]
    if (!set) return
    set.delete(fn)
    if (!set.size) delete this.handlers[event]
  }

  emit<K extends keyof E>(event: K, payload: E[K]) {
    const set = this.handlers[event]
    if (!set) return
    for (const fn of [...set]) {
      try { fn(payload) } catch (err) { this.onError(err, event) } // one bad listener never breaks the others
    }
  }

  listenerCount(event?: keyof E): number {
    if (event !== undefined) return this.handlers[event]?.size ?? 0
    let n = 0
    for (const k of Object.keys(this.handlers) as Array<keyof E>) n += this.handlers[k]?.size ?? 0
    return n
  }

  clear() { this.handlers = {} }
}

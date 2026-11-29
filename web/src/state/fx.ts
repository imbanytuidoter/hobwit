export type Fx = { kind: "feed" | "coin" | "celebrate" | "select"; id: number }

type Listener = (fx: Fx) => void

const listeners = new Set<Listener>()

export const fx = {
  emit(e: Fx) {
    listeners.forEach((l) => l(e))
  },
  on(l: Listener) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
}

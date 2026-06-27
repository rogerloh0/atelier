type TickListener = (now: Date) => void

const listeners = new Set<TickListener>()
let intervalId: ReturnType<typeof setInterval> | null = null

function startTick() {
  if (intervalId !== null) return
  intervalId = setInterval(() => {
    const now = new Date()
    listeners.forEach((fn) => fn(now))
  }, 1000)
}

function stopTick() {
  if (intervalId === null) return
  clearInterval(intervalId)
  intervalId = null
}

export function onTick(fn: TickListener): () => void {
  listeners.add(fn)
  if (listeners.size === 1) startTick()
  fn(new Date())
  return () => {
    listeners.delete(fn)
    if (listeners.size === 0) stopTick()
  }
}

export function formatTime(date: Date, use12h: boolean, showSeconds: boolean): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    ...(showSeconds && { second: '2-digit' }),
    hour12: use12h,
  })
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export function msUntilMidnight(): number {
  const now = new Date()
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  return midnight.getTime() - now.getTime()
}

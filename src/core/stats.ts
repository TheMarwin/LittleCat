// Local focus statistics (pure). Nothing leaves the machine.
export interface FocusRecord {
  start: number        // ms epoch
  durationMs: number   // how long the focus really ran
  completed: boolean
  kind: 'pomodoro' | 'quick'
}

export interface FocusStats {
  todayMs: number
  weekMs: number
  completed: number
  interrupted: number
  avgMs: number
  streakDays: number
  perDay: Array<{ day: string; ms: number }> // last 7 days, oldest first (local days)
}

const DAY = 86400000
const dayStart = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function summarize(records: FocusRecord[], now: number): FocusStats {
  const today0 = dayStart(now)
  const perDayMap = new Map<string, number>()
  const doneDays = new Set<string>()
  let completed = 0, interrupted = 0, totalDone = 0
  for (const r of records) {
    perDayMap.set(dayKey(r.start), (perDayMap.get(dayKey(r.start)) ?? 0) + r.durationMs)
    if (r.completed) { completed++; totalDone += r.durationMs; doneDays.add(dayKey(r.start)) } else interrupted++
  }
  const perDay: FocusStats['perDay'] = []
  for (let i = 6; i >= 0; i--) {
    const t = dayStart(today0 - i * DAY + DAY / 2) // +12h keeps us safe around DST changes
    perDay.push({ day: dayKey(t), ms: perDayMap.get(dayKey(t)) ?? 0 })
  }
  // streak: consecutive local days with ≥1 completed session, ending today (or yesterday if today has none yet)
  let streak = 0
  let t = today0 + DAY / 2
  if (!doneDays.has(dayKey(t))) t -= DAY
  while (doneDays.has(dayKey(t))) { streak++; t -= DAY }
  return {
    todayMs: perDayMap.get(dayKey(now)) ?? 0,
    weekMs: perDay.reduce((a, d) => a + d.ms, 0),
    completed, interrupted,
    avgMs: completed ? Math.round(totalDone / completed) : 0,
    streakDays: streak, perDay
  }
}

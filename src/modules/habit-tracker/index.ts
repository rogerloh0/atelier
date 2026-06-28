import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getSyncItem, setSyncItem, getLocalItem, setLocalItem } from '../../lib/storage.ts'
import { msUntilMidnight } from '../../lib/time.ts'

interface Habit {
  id: string
  name: string
}

type DayLog = Record<string, boolean>

const HABITS_KEY = 'habits'
const logKey = (date: string) => `habit-log:${date}`

function todayStr(): string {
  return new Date().toISOString().slice(0, 10)
}

function pastDayStr(daysAgo: number): string {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d.toISOString().slice(0, 10)
}

class HabitTrackerModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'habit-tracker',
    label: 'Habit Tracker',
    icon: '✅',
    defaultEnabled: true,
    defaultPosition: 4,
  }

  private _container: HTMLElement | null = null
  private _habits: Habit[] = []
  private _todayLog: DayLog = {}
  // index 0 = today, index 6 = 6 days ago
  private _history: DayLog[] = []
  private _midnightTimer: ReturnType<typeof setTimeout> | null = null

  render(container: HTMLElement): void {
    this._container = container
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'
    this._load().then(() => this._buildUI())
    this._scheduleMidnight()
  }

  private async _load(): Promise<void> {
    this._habits = (await getSyncItem<Habit[]>(HABITS_KEY)) ?? []
    this._todayLog = (await getLocalItem<DayLog>(logKey(todayStr()))) ?? {}
    const days = await Promise.all(
      Array.from({ length: 7 }, (_, i) => getLocalItem<DayLog>(logKey(pastDayStr(i))))
    )
    this._history = days.map((d) => d ?? {})
  }

  private _buildUI(): void {
    const c = this._container
    if (!c) return
    c.innerHTML = ''

    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-shrink:0;'
    const title = document.createElement('span')
    title.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-muted);font-weight:600;'
    title.textContent = 'Habits'
    const addBtn = document.createElement('button')
    addBtn.textContent = '+'
    addBtn.title = 'Add habit'
    addBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:18px;line-height:1;padding:0 2px;'
    addBtn.addEventListener('click', () => this._showAddForm(c))
    header.appendChild(title)
    header.appendChild(addBtn)
    c.appendChild(header)

    if (this._habits.length === 0) {
      const empty = document.createElement('div')
      empty.style.cssText = 'color:var(--color-text-muted);font-size:12px;text-align:center;margin-top:12px;'
      empty.textContent = 'No habits yet. Click + to add one.'
      c.appendChild(empty)
      return
    }

    const list = document.createElement('div')
    list.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;'
    for (const habit of this._habits) list.appendChild(this._makeRow(habit))
    c.appendChild(list)
  }

  private _makeRow(habit: Habit): HTMLElement {
    const row = document.createElement('div')
    row.style.cssText = 'display:flex;align-items:center;gap:8px;'

    const cb = document.createElement('input')
    cb.type = 'checkbox'
    cb.checked = !!this._todayLog[habit.id]
    cb.style.cssText = 'width:15px;height:15px;accent-color:var(--color-accent);cursor:pointer;flex-shrink:0;'
    cb.addEventListener('change', () => this._toggle(habit.id, cb.checked))

    const name = document.createElement('span')
    name.style.cssText = 'flex:1;min-width:0;font-size:13px;color:var(--color-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
    name.textContent = habit.name

    // 7-day streak dots (left = oldest, right = today)
    const dots = document.createElement('div')
    dots.style.cssText = 'display:flex;gap:3px;align-items:center;flex-shrink:0;'
    for (let i = 6; i >= 0; i--) {
      const dot = document.createElement('div')
      const done = !!this._history[i]?.[habit.id]
      dot.style.cssText = `width:6px;height:6px;border-radius:50%;background:${done ? 'var(--color-accent)' : 'var(--color-border)'};`
      dots.appendChild(dot)
    }

    const removeBtn = document.createElement('button')
    removeBtn.textContent = '×'
    removeBtn.title = 'Remove'
    removeBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:14px;line-height:1;padding:0 2px;flex-shrink:0;'
    removeBtn.addEventListener('click', () => this._remove(habit.id))

    row.appendChild(cb)
    row.appendChild(name)
    row.appendChild(dots)
    row.appendChild(removeBtn)
    return row
  }

  private _showAddForm(container: HTMLElement): void {
    const existing = container.querySelector<HTMLElement>('#habit-add-form')
    if (existing) { existing.remove(); return }

    const form = document.createElement('div')
    form.id = 'habit-add-form'
    form.style.cssText = 'display:flex;gap:4px;margin-top:4px;flex-shrink:0;'

    const input = document.createElement('input')
    input.placeholder = 'New habit name'
    input.style.cssText = 'flex:1;min-width:0;background:var(--color-surface-2);border:1px solid var(--color-border);border-radius:6px;color:var(--color-text);font-size:13px;padding:4px 8px;outline:none;font-family:inherit;'

    const ok = document.createElement('button')
    ok.textContent = '✓'
    ok.style.cssText = 'background:var(--color-accent);border:none;color:#fff;border-radius:6px;cursor:pointer;padding:4px 10px;font-size:13px;'

    const submit = () => {
      const name = input.value.trim()
      if (!name) return
      this._habits.push({ id: crypto.randomUUID(), name })
      setSyncItem(HABITS_KEY, this._habits)
      form.remove()
      this._buildUI()
    }
    ok.addEventListener('click', submit)
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit() })

    form.appendChild(input)
    form.appendChild(ok)
    container.appendChild(form)
    input.focus()
  }

  private async _toggle(id: string, checked: boolean): Promise<void> {
    this._todayLog[id] = checked
    this._history[0] = { ...this._todayLog }
    await setLocalItem(logKey(todayStr()), this._todayLog)
    this._buildUI()
  }

  private async _remove(id: string): Promise<void> {
    this._habits = this._habits.filter((h) => h.id !== id)
    delete this._todayLog[id]
    await Promise.all([
      setSyncItem(HABITS_KEY, this._habits),
      setLocalItem(logKey(todayStr()), this._todayLog),
    ])
    this._buildUI()
  }

  private _scheduleMidnight(): void {
    if (this._midnightTimer) clearTimeout(this._midnightTimer)
    this._midnightTimer = setTimeout(async () => {
      await this._load()
      this._buildUI()
      this._scheduleMidnight()
    }, msUntilMidnight())
  }

  destroy(): void {
    this._container = null
    if (this._midnightTimer) { clearTimeout(this._midnightTimer); this._midnightTimer = null }
  }
}

export const habitTrackerModule: DashboardModule = new HabitTrackerModule()

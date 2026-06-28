import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { onTick } from '../../lib/time.ts'
import { getSyncItem, setSyncItem } from '../../lib/storage.ts'

interface ClockEntry {
  id: string
  label: string
  timezone: string
}

const STORAGE_KEY = 'world-clocks'
const DEFAULT_CLOCKS: ClockEntry[] = [
  { id: 'local', label: 'Local', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
  { id: 'utc', label: 'UTC', timezone: 'UTC' },
]

class WorldClockModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'world-clock',
    label: 'World Clock',
    icon: '🌍',
    defaultEnabled: true,
    defaultPosition: 6,
  }

  private _container: HTMLElement | null = null
  private _clocks: ClockEntry[] = []
  private _timeEls = new Map<string, HTMLElement>()
  private _unsubscribe?: () => void

  render(container: HTMLElement): void {
    this._container = container
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'

    getSyncItem<ClockEntry[]>(STORAGE_KEY).then((saved) => {
      this._clocks = saved ?? [...DEFAULT_CLOCKS]
      this._buildUI()
    })
  }

  private _buildUI(): void {
    const c = this._container
    if (!c) return
    c.innerHTML = ''
    this._timeEls.clear()
    this._unsubscribe?.()

    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-shrink:0;'
    const title = document.createElement('span')
    title.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-muted);font-weight:600;'
    title.textContent = 'World Clock'
    const addBtn = document.createElement('button')
    addBtn.textContent = '+'
    addBtn.title = 'Add timezone'
    addBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:18px;line-height:1;padding:0 2px;'
    addBtn.addEventListener('click', () => this._showAddForm(c))
    header.appendChild(title)
    header.appendChild(addBtn)
    c.appendChild(header)

    const list = document.createElement('div')
    list.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:2px;'

    for (const entry of this._clocks) {
      const row = document.createElement('div')
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:4px 0;'

      const label = document.createElement('span')
      label.style.cssText = 'font-size:13px;color:var(--color-text);'
      label.textContent = entry.label

      const right = document.createElement('div')
      right.style.cssText = 'display:flex;align-items:center;gap:6px;'

      const timeEl = document.createElement('span')
      timeEl.style.cssText = 'font-size:13px;font-weight:500;font-variant-numeric:tabular-nums;color:var(--color-text);'
      this._timeEls.set(entry.id, timeEl)

      const removeBtn = document.createElement('button')
      removeBtn.textContent = '×'
      removeBtn.title = 'Remove'
      removeBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:14px;line-height:1;padding:0 2px;'
      removeBtn.addEventListener('click', () => this._remove(entry.id))

      right.appendChild(timeEl)
      right.appendChild(removeBtn)
      row.appendChild(label)
      row.appendChild(right)
      list.appendChild(row)
    }
    c.appendChild(list)

    this._unsubscribe = onTick((now) => {
      for (const entry of this._clocks) {
        const el = this._timeEls.get(entry.id)
        if (!el) continue
        el.textContent = now.toLocaleTimeString([], {
          hour: '2-digit', minute: '2-digit', hour12: false,
          timeZone: entry.timezone,
        })
      }
    })
  }

  private _showAddForm(container: HTMLElement): void {
    const existing = container.querySelector('#wc-add-form')
    if (existing) { existing.remove(); return }

    const form = document.createElement('div')
    form.id = 'wc-add-form'
    form.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-top:6px;flex-shrink:0;'

    const inputStyle = 'background:var(--color-surface-2);border:1px solid var(--color-border);border-radius:6px;color:var(--color-text);font-size:12px;padding:4px 8px;outline:none;font-family:inherit;width:100%;box-sizing:border-box;'

    const labelInput = document.createElement('input')
    labelInput.placeholder = 'City name (e.g. Tokyo)'
    labelInput.style.cssText = inputStyle

    const tzInput = document.createElement('input')
    tzInput.placeholder = 'Timezone (e.g. Asia/Tokyo)'
    tzInput.style.cssText = inputStyle

    const row = document.createElement('div')
    row.style.cssText = 'display:flex;gap:4px;'

    const cancelBtn = document.createElement('button')
    cancelBtn.textContent = '✕'
    cancelBtn.style.cssText = 'flex:1;background:none;border:1px solid var(--color-border);color:var(--color-text-muted);border-radius:6px;cursor:pointer;padding:4px;font-size:13px;'
    cancelBtn.addEventListener('click', () => form.remove())

    const okBtn = document.createElement('button')
    okBtn.textContent = 'Add'
    okBtn.style.cssText = 'flex:2;background:var(--color-accent);border:none;color:#fff;border-radius:6px;cursor:pointer;padding:4px 8px;font-size:13px;'
    okBtn.addEventListener('click', () => {
      const label = labelInput.value.trim()
      const tz = tzInput.value.trim()
      if (!label || !tz) return
      try {
        Intl.DateTimeFormat([], { timeZone: tz })  // validate
        this._clocks.push({ id: crypto.randomUUID(), label, timezone: tz })
        setSyncItem(STORAGE_KEY, this._clocks)
        this._buildUI()
      } catch {
        tzInput.style.borderColor = 'var(--color-danger)'
      }
    })

    row.appendChild(cancelBtn); row.appendChild(okBtn)
    form.appendChild(labelInput)
    form.appendChild(tzInput)
    form.appendChild(row)
    container.appendChild(form)
    labelInput.focus()
  }

  private _remove(id: string): void {
    this._clocks = this._clocks.filter((c) => c.id !== id)
    setSyncItem(STORAGE_KEY, this._clocks)
    this._buildUI()
  }

  destroy(): void {
    this._unsubscribe?.()
    this._container = null
    this._timeEls.clear()
  }
}

export const worldClockModule: DashboardModule = new WorldClockModule()

import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { onTick, formatTime, formatDate } from '../../lib/time.ts'
import { getSettings, setSettings } from '../../lib/storage.ts'
import { uiCheckbox } from '../../lib/settings-ui.ts'

class ClockModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'clock',
    label: 'Clock',
    icon: '🕐',
    defaultEnabled: true,
    defaultPosition: 0,
  }

  private _prefs = { clock12h: false, clockShowSeconds: false, clockShowDate: true }
  private _unsubscribe?: () => void

  render(container: HTMLElement): void {
    container.innerHTML = ''
    const wrapper = document.createElement('div')
    wrapper.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;text-align:center;'

    const timeEl = document.createElement('div')
    timeEl.style.cssText = 'font-weight: 300; letter-spacing: -0.02em; line-height: 1; transition: font-size 150ms ease;'

    const dateEl = document.createElement('div')
    dateEl.style.cssText = 'font-size: 13px; color: var(--color-text-muted); margin-top: 6px;'

    wrapper.appendChild(timeEl)
    wrapper.appendChild(dateEl)
    container.appendChild(wrapper)

    getSettings().then((s) => {
      this._prefs = { clock12h: s.clock12h, clockShowSeconds: s.clockShowSeconds, clockShowDate: s.clockShowDate }
    })

    this._unsubscribe = onTick((now) => {
      const compact = !this._prefs.clock12h && !this._prefs.clockShowSeconds
      timeEl.style.fontSize = compact ? '56px' : '36px'
      timeEl.textContent = formatTime(now, this._prefs.clock12h, this._prefs.clockShowSeconds)
      if (this._prefs.clockShowDate) {
        dateEl.textContent = formatDate(now)
        dateEl.style.display = ''
      } else {
        dateEl.style.display = 'none'
      }
    })
  }

  renderSettings(container: HTMLElement): void {
    const rows: Array<[string, keyof typeof this._prefs]> = [
      ['12-hour format', 'clock12h'],
      ['Show seconds', 'clockShowSeconds'],
      ['Show date', 'clockShowDate'],
    ]
    for (const [label, key] of rows) {
      container.appendChild(uiCheckbox(label, this._prefs[key], async (v) => {
        this._prefs[key] = v
        await setSettings({ [key]: v })
      }))
    }
  }

  destroy(): void {
    this._unsubscribe?.()
  }
}

export const clockModule: DashboardModule = new ClockModule()

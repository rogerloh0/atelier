import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { onTick, formatTime, formatDate } from '../../lib/time.ts'
import { getSettings } from '../../lib/storage.ts'

class ClockModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'clock',
    label: 'Clock',
    icon: '🕐',
    defaultEnabled: true,
    defaultPosition: 0,
  }

  private _unsubscribe?: () => void

  render(container: HTMLElement): void {
    container.innerHTML = ''
    const wrapper = document.createElement('div')
    wrapper.style.cssText = 'text-align: center; padding: 8px 0;'

    const timeEl = document.createElement('div')
    timeEl.style.cssText = 'font-size: 36px; font-weight: 300; letter-spacing: -0.02em; line-height: 1;'

    const dateEl = document.createElement('div')
    dateEl.style.cssText = 'font-size: 13px; color: var(--color-text-muted); margin-top: 6px;'

    wrapper.appendChild(timeEl)
    wrapper.appendChild(dateEl)
    container.appendChild(wrapper)

    let settings = { clock12h: false, clockShowSeconds: false, clockShowDate: true }
    getSettings().then((s) => { settings = s })

    this._unsubscribe = onTick((now) => {
      timeEl.textContent = formatTime(now, settings.clock12h, settings.clockShowSeconds)
      if (settings.clockShowDate) {
        dateEl.textContent = formatDate(now)
        dateEl.style.display = ''
      } else {
        dateEl.style.display = 'none'
      }
    })
  }

  destroy(): void {
    this._unsubscribe?.()
  }
}

export const clockModule: DashboardModule = new ClockModule()

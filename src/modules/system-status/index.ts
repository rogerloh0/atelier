import type { DashboardModule, ModuleMeta } from '../_base.ts'

class SystemStatusModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'system-status',
    label: 'System',
    icon: '💻',
    defaultEnabled: true,
    defaultPosition: 14,
  }

  private _timer: ReturnType<typeof setInterval> | null = null
  private _container: HTMLElement | null = null

  render(container: HTMLElement): void {
    this._container = container
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'
    this._buildShell(container)
    this._refresh()
    this._timer = setInterval(() => this._refresh(), 10_000)
  }

  private _buildShell(container: HTMLElement): void {
    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;flex-shrink:0;'
    const title = document.createElement('span')
    title.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-muted);font-weight:600;'
    title.textContent = 'System'
    const refreshBtn = document.createElement('button')
    refreshBtn.textContent = '↻'
    refreshBtn.title = 'Refresh'
    refreshBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:14px;padding:0 2px;'
    refreshBtn.addEventListener('click', () => this._refresh())
    header.appendChild(title)
    header.appendChild(refreshBtn)
    container.appendChild(header)

    const rows = document.createElement('div')
    rows.id = '__sys-rows__'
    rows.style.cssText = 'display:flex;flex-direction:column;gap:10px;'
    container.appendChild(rows)
  }

  private async _refresh(): Promise<void> {
    const c = this._container
    if (!c) return
    const rows = c.querySelector<HTMLElement>('#__sys-rows__')
    if (!rows) return
    rows.innerHTML = ''

    try {
      const [cpu, mem, storage] = await Promise.all([
        this._getCpu(),
        this._getMem(),
        this._getStorage(),
      ])

      rows.appendChild(this._statRow('CPU', cpu.label, cpu.pct))
      rows.appendChild(this._statRow('RAM', mem.label, mem.pct))
      if (storage) rows.appendChild(this._statRow('Disk', storage.label, storage.pct))
    } catch {
      rows.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;">System info unavailable.</div>'
    }
  }

  private async _getCpu(): Promise<{ label: string; pct: number }> {
    return new Promise((resolve) => {
      chrome.system.cpu.getInfo((info) => {
        const totals = info.processors.map((p) => {
          const u = p.usage
          const total = u.user + u.kernel + u.idle
          return { busy: u.user + u.kernel, total }
        })
        const busy = totals.reduce((s, t) => s + t.busy, 0)
        const total = totals.reduce((s, t) => s + t.total, 0)
        const pct = total ? Math.round((busy / total) * 100) : 0
        resolve({ label: `${pct}%  ·  ${info.numOfProcessors} cores  ·  ${info.modelName.split(' ').slice(0, 3).join(' ')}`, pct })
      })
    })
  }

  private async _getMem(): Promise<{ label: string; pct: number }> {
    return new Promise((resolve) => {
      chrome.system.memory.getInfo((info) => {
        const total = info.capacity
        const used = total - info.availableCapacity
        const pct = Math.round((used / total) * 100)
        const gb = (n: number) => (n / 1024 ** 3).toFixed(1) + ' GB'
        resolve({ label: `${gb(used)} / ${gb(total)}`, pct })
      })
    })
  }

  private async _getStorage(): Promise<{ label: string; pct: number } | null> {
    return new Promise((resolve) => {
      chrome.system.storage.getInfo((units) => {
        const main = units.find((u) => u.type === 'fixed') ?? units[0]
        if (!main) { resolve(null); return }
        const gb = (n: number) => (n / 1024 ** 3).toFixed(0) + ' GB'
        // capacity is total; no free field directly — show total only
        resolve({ label: `${gb(main.capacity)} total`, pct: 0 })
      })
    })
  }

  private _statRow(label: string, value: string, pct: number): HTMLElement {
    const wrap = document.createElement('div')

    const top = document.createElement('div')
    top.style.cssText = 'display:flex;align-items:baseline;justify-content:space-between;margin-bottom:4px;'
    const lbl = document.createElement('span')
    lbl.style.cssText = 'font-size:11px;color:var(--color-text-muted);font-weight:500;'
    lbl.textContent = label
    const val = document.createElement('span')
    val.style.cssText = 'font-size:11px;color:var(--color-text);'
    val.textContent = value
    top.appendChild(lbl)
    top.appendChild(val)

    const track = document.createElement('div')
    track.style.cssText = 'height:4px;background:var(--color-surface-2);border-radius:2px;overflow:hidden;'
    const fill = document.createElement('div')
    const color = pct > 85 ? 'var(--color-danger)' : pct > 60 ? '#f0a500' : 'var(--color-accent)'
    fill.style.cssText = `height:100%;width:${pct}%;background:${color};border-radius:2px;transition:width 600ms ease;`
    track.appendChild(fill)

    wrap.appendChild(top)
    wrap.appendChild(track)
    return wrap
  }

  destroy(): void {
    if (this._timer) { clearInterval(this._timer); this._timer = null }
    this._container = null
  }
}

export const systemStatusModule: DashboardModule = new SystemStatusModule()

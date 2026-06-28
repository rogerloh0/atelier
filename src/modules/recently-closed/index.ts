import type { DashboardModule, ModuleMeta } from '../_base.ts'

class RecentlyClosedModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'recently-closed',
    label: 'Recently Closed',
    icon: '🗂️',
    defaultEnabled: true,
    defaultPosition: 10,
  }

  private _container: HTMLElement | null = null

  render(container: HTMLElement): void {
    this._container = container
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'
    this._load()
  }

  private async _load(): Promise<void> {
    const c = this._container
    if (!c) return

    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-shrink:0;'
    const title = document.createElement('span')
    title.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-muted);font-weight:600;'
    title.textContent = 'Recently Closed'
    const refreshBtn = document.createElement('button')
    refreshBtn.textContent = '↻'
    refreshBtn.title = 'Refresh'
    refreshBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:14px;padding:0 2px;'
    refreshBtn.addEventListener('click', () => { c.innerHTML = ''; this._load() })
    header.appendChild(title)
    header.appendChild(refreshBtn)
    c.appendChild(header)

    const sessions = await chrome.sessions.getRecentlyClosed({ maxResults: 10 })
    const tabs = sessions
      .filter((s) => s.tab != null)
      .map((s) => s.tab!)
      .filter((t) => t.url && !t.url.startsWith('chrome://'))

    const list = document.createElement('div')
    list.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:2px;'

    if (tabs.length === 0) {
      list.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;">No recently closed tabs.</div>'
    } else {
      tabs.forEach((tab) => {
        const row = document.createElement('a')
        row.href = tab.url!
        row.target = '_blank'
        row.rel = 'noopener noreferrer'
        row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid var(--color-border);text-decoration:none;color:var(--color-text);cursor:pointer;'

        const favicon = document.createElement('img')
        favicon.width = 14
        favicon.height = 14
        favicon.style.cssText = 'flex-shrink:0;border-radius:2px;'
        favicon.src = tab.favIconUrl ?? `https://www.google.com/s2/favicons?domain=${new URL(tab.url!).hostname}&sz=16`
        favicon.onerror = () => { favicon.style.display = 'none' }

        const label = document.createElement('span')
        label.style.cssText = 'font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;'
        label.textContent = tab.title ?? tab.url ?? ''

        row.appendChild(favicon)
        row.appendChild(label)
        list.appendChild(row)
      })
    }

    c.appendChild(list)
  }

  destroy(): void {
    this._container = null
  }
}

export const recentlyClosedModule: DashboardModule = new RecentlyClosedModule()

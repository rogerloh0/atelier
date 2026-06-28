import type { DashboardModule, ModuleMeta } from '../_base.ts'

interface Bookmark {
  title: string
  url: string
  dateAdded?: number
}

function flatten(nodes: chrome.bookmarks.BookmarkTreeNode[]): Bookmark[] {
  const results: Bookmark[] = []
  const walk = (node: chrome.bookmarks.BookmarkTreeNode) => {
    if (node.url) {
      results.push({ title: node.title || node.url, url: node.url, dateAdded: node.dateAdded })
    }
    node.children?.forEach(walk)
  }
  nodes.forEach(walk)
  return results
}

function match(bookmark: Bookmark, query: string): boolean {
  const q = query.toLowerCase()
  return bookmark.title.toLowerCase().includes(q) || bookmark.url.toLowerCase().includes(q)
}

class BookmarksModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'bookmarks',
    label: 'Bookmarks',
    icon: '🔖',
    defaultEnabled: true,
    defaultPosition: 11,
  }

  private _all: Bookmark[] = []
  private _query = ''
  private _listEl: HTMLElement | null = null

  render(container: HTMLElement): void {
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'
    this._buildUI(container)
    if (!chrome.bookmarks) {
      if (this._listEl) this._listEl.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;">Bookmarks permission not granted. Reload the extension.</div>'
      return
    }
    chrome.bookmarks.getTree((tree) => {
      this._all = flatten(tree).sort((a, b) => (b.dateAdded ?? 0) - (a.dateAdded ?? 0))
      this._renderList()
    })
  }

  private _buildUI(container: HTMLElement): void {
    const searchWrap = document.createElement('div')
    searchWrap.style.cssText = 'display:flex;align-items:center;gap:6px;background:var(--color-surface-2);border:1px solid var(--color-border);border-radius:6px;padding:4px 8px;margin-bottom:8px;flex-shrink:0;'

    const icon = document.createElement('span')
    icon.textContent = '🔍'
    icon.style.cssText = 'font-size:11px;flex-shrink:0;'

    const input = document.createElement('input')
    input.placeholder = 'Search bookmarks…'
    input.style.cssText = 'flex:1;background:none;border:none;color:var(--color-text);font-size:12px;outline:none;font-family:inherit;'
    input.addEventListener('input', () => {
      this._query = input.value
      this._renderList()
    })

    searchWrap.appendChild(icon)
    searchWrap.appendChild(input)
    container.appendChild(searchWrap)

    const list = document.createElement('div')
    list.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:1px;'
    this._listEl = list
    container.appendChild(list)
  }

  private _renderList(): void {
    const el = this._listEl
    if (!el) return

    const results = this._query
      ? this._all.filter((b) => match(b, this._query)).slice(0, 20)
      : this._all.slice(0, 12)

    el.innerHTML = ''

    if (results.length === 0) {
      el.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;padding:4px 0;">No bookmarks found.</div>'
      return
    }

    results.forEach((bm) => {
      const row = document.createElement('a')
      row.href = bm.url
      row.target = '_blank'
      row.rel = 'noopener noreferrer'
      row.style.cssText = 'display:flex;align-items:center;gap:7px;padding:4px 2px;text-decoration:none;color:var(--color-text);border-radius:4px;'
      row.addEventListener('mouseenter', () => { row.style.background = 'var(--color-surface-2)' })
      row.addEventListener('mouseleave', () => { row.style.background = '' })

      const favicon = document.createElement('img')
      favicon.width = 14
      favicon.height = 14
      favicon.style.cssText = 'flex-shrink:0;border-radius:2px;'
      try {
        favicon.src = `https://www.google.com/s2/favicons?domain=${new URL(bm.url).hostname}&sz=16`
      } catch {
        favicon.style.display = 'none'
      }
      favicon.onerror = () => { favicon.style.display = 'none' }

      const label = document.createElement('span')
      label.style.cssText = 'font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;'
      label.textContent = bm.title

      row.appendChild(favicon)
      row.appendChild(label)
      el.appendChild(row)
    })
  }

  destroy(): void {
    this._listEl = null
  }
}

export const bookmarksModule: DashboardModule = new BookmarksModule()

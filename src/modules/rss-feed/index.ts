import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getSyncItem, setSyncItem } from '../../lib/storage.ts'

interface Feed {
  id: string
  title: string
  url: string
}

interface FeedItem {
  title: string
  link: string
  pubDate?: string
}

const FEEDS_KEY = 'rss-feeds'
const DEFAULT_FEEDS: Feed[] = [
  { id: 'hn', title: 'Hacker News', url: 'https://news.ycombinator.com/rss' },
]

function parseItems(xml: string): FeedItem[] {
  const doc = new DOMParser().parseFromString(xml, 'text/xml')
  const items: FeedItem[] = []

  // RSS 2.0
  const rssItems = doc.querySelectorAll('channel > item')
  if (rssItems.length > 0) {
    rssItems.forEach((el) => {
      const title = el.querySelector('title')?.textContent?.trim() ?? '(no title)'
      const link = el.querySelector('link')?.textContent?.trim() ?? ''
      const pubDate = el.querySelector('pubDate')?.textContent?.trim()
      if (link) items.push({ title, link, pubDate })
    })
    return items.slice(0, 10)
  }

  // Atom
  doc.querySelectorAll('entry').forEach((el) => {
    const title = el.querySelector('title')?.textContent?.trim() ?? '(no title)'
    const link = el.querySelector('link')?.getAttribute('href') ?? ''
    const pubDate = el.querySelector('updated')?.textContent?.trim()
    if (link) items.push({ title, link, pubDate })
  })
  return items.slice(0, 10)
}

function relativeTime(dateStr: string): string {
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return ''
  const diff = (Date.now() - d.getTime()) / 1000
  if (diff < 3600) return `${Math.round(diff / 60)}m ago`
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`
  return `${Math.round(diff / 86400)}d ago`
}

class RssFeedModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'rss-feed',
    label: 'RSS Feed',
    icon: '📰',
    defaultEnabled: true,
    defaultPosition: 8,
  }

  private _container: HTMLElement | null = null
  private _feeds: Feed[] = []
  private _activeFeedId: string = ''
  private _items: FeedItem[] = []
  private _loading = false

  render(container: HTMLElement): void {
    this._container = container
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'

    getSyncItem<Feed[]>(FEEDS_KEY).then((saved) => {
      this._feeds = saved ?? [...DEFAULT_FEEDS]
      this._activeFeedId = this._feeds[0]?.id ?? ''
      this._buildUI()
      if (this._activeFeedId) this._loadFeed()
    })
  }

  private _buildUI(): void {
    const c = this._container
    if (!c) return
    c.innerHTML = ''

    // Header row
    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;flex-shrink:0;'

    const tabs = document.createElement('div')
    tabs.style.cssText = 'display:flex;gap:4px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none;'
    this._feeds.forEach((feed) => {
      const tab = document.createElement('button')
      tab.textContent = feed.title
      tab.style.cssText = `background:${feed.id === this._activeFeedId ? 'var(--color-accent)' : 'none'};border:1px solid ${feed.id === this._activeFeedId ? 'var(--color-accent)' : 'var(--color-border)'};color:${feed.id === this._activeFeedId ? '#fff' : 'var(--color-text-muted)'};border-radius:999px;cursor:pointer;font-size:11px;padding:2px 8px;white-space:nowrap;flex-shrink:0;`
      tab.addEventListener('click', () => {
        this._activeFeedId = feed.id
        this._buildUI()
        this._loadFeed()
      })
      tabs.appendChild(tab)
    })

    const addBtn = document.createElement('button')
    addBtn.textContent = '+'
    addBtn.title = 'Add feed'
    addBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:18px;line-height:1;padding:0 2px;flex-shrink:0;'
    addBtn.addEventListener('click', () => this._showAddForm(c))

    header.appendChild(tabs)
    header.appendChild(addBtn)
    c.appendChild(header)

    // Items list
    const list = document.createElement('div')
    list.id = 'rss-list'
    list.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;'

    if (this._loading) {
      list.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;padding:8px 0;">Loading…</div>'
    } else if (this._items.length === 0) {
      list.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;padding:8px 0;">No items</div>'
    } else {
      this._items.forEach((item) => {
        const row = document.createElement('a')
        row.href = item.link
        row.target = '_blank'
        row.rel = 'noopener noreferrer'
        row.style.cssText = 'display:block;padding:5px 0;border-bottom:1px solid var(--color-border);text-decoration:none;color:var(--color-text);'

        const title = document.createElement('div')
        title.style.cssText = 'font-size:12px;line-height:1.4;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;'
        title.textContent = item.title

        row.appendChild(title)

        if (item.pubDate) {
          const time = document.createElement('div')
          time.style.cssText = 'font-size:10px;color:var(--color-text-muted);margin-top:2px;'
          time.textContent = relativeTime(item.pubDate)
          row.appendChild(time)
        }

        list.appendChild(row)
      })
    }

    c.appendChild(list)
  }

  private async _loadFeed(): Promise<void> {
    const feed = this._feeds.find((f) => f.id === this._activeFeedId)
    if (!feed) return

    this._loading = true
    this._items = []
    const list = this._container?.querySelector('#rss-list')
    if (list) list.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;padding:8px 0;">Loading…</div>'

    try {
      const res = await fetch(feed.url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const text = await res.text()
      this._items = parseItems(text)
    } catch {
      this._items = []
    }

    this._loading = false
    this._buildUI()
  }

  private _showAddForm(container: HTMLElement): void {
    const existing = container.querySelector('#rss-add-form')
    if (existing) { existing.remove(); return }

    const form = document.createElement('div')
    form.id = 'rss-add-form'
    form.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-top:4px;flex-shrink:0;'

    const inputStyle = 'background:var(--color-surface-2);border:1px solid var(--color-border);border-radius:6px;color:var(--color-text);font-size:12px;padding:4px 8px;outline:none;font-family:inherit;width:100%;box-sizing:border-box;'

    const titleInput = document.createElement('input')
    titleInput.placeholder = 'Feed name'
    titleInput.style.cssText = inputStyle

    const urlInput = document.createElement('input')
    urlInput.placeholder = 'RSS URL'
    urlInput.style.cssText = inputStyle

    const row = document.createElement('div')
    row.style.cssText = 'display:flex;gap:4px;'

    const cancelBtn = document.createElement('button')
    cancelBtn.textContent = '✕'
    cancelBtn.style.cssText = 'flex:1;background:none;border:1px solid var(--color-border);color:var(--color-text-muted);border-radius:6px;cursor:pointer;padding:4px;font-size:12px;'
    cancelBtn.addEventListener('click', () => form.remove())

    const addBtn = document.createElement('button')
    addBtn.textContent = 'Add'
    addBtn.style.cssText = 'flex:2;background:var(--color-accent);border:none;color:#fff;border-radius:6px;cursor:pointer;padding:4px 8px;font-size:12px;'
    addBtn.addEventListener('click', async () => {
      const title = titleInput.value.trim()
      const url = urlInput.value.trim()
      if (!title || !url) return
      const newFeed: Feed = { id: crypto.randomUUID(), title, url }
      this._feeds.push(newFeed)
      this._activeFeedId = newFeed.id
      await setSyncItem(FEEDS_KEY, this._feeds)
      form.remove()
      this._buildUI()
      this._loadFeed()
    })

    row.appendChild(cancelBtn)
    row.appendChild(addBtn)
    form.appendChild(titleInput)
    form.appendChild(urlInput)
    form.appendChild(row)
    container.appendChild(form)
    titleInput.focus()
  }

  destroy(): void {
    this._container = null
  }
}

export const rssFeedModule: DashboardModule = new RssFeedModule()

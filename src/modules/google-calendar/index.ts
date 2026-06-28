import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getLocalItem, setLocalItem, getSyncItem } from '../../lib/storage.ts'

const TOKEN_KEY = 'google-token-calendar'

interface CalEvent {
  id: string
  summary: string
  start: { dateTime?: string; date?: string }
  end: { dateTime?: string; date?: string }
  htmlLink: string
}

async function getToken(): Promise<string | null> {
  const stored = await getLocalItem<{ token: string; expiry: number }>(TOKEN_KEY)
  if (stored && stored.expiry > Date.now() + 60_000) return stored.token
  return null
}

async function saveToken(token: string, expiresInSec: number): Promise<void> {
  await setLocalItem(TOKEN_KEY, { token, expiry: Date.now() + expiresInSec * 1000 })
}

async function revokeToken(): Promise<void> {
  const stored = await getLocalItem<{ token: string }>(TOKEN_KEY)
  if (stored?.token) {
    fetch(`https://oauth2.googleapis.com/revoke?token=${stored.token}`, { method: 'POST' }).catch(() => {})
  }
  await setLocalItem(TOKEN_KEY, null)
}

async function signIn(clientId: string): Promise<string | null> {
  const extId = chrome.runtime.id
  const redirectUri = `https://${extId}.chromiumapp.org/oauth2`
  const scopes = encodeURIComponent('https://www.googleapis.com/auth/calendar.readonly')
  const url =
    `https://accounts.google.com/o/oauth2/v2/auth` +
    `?client_id=${encodeURIComponent(clientId)}` +
    `&response_type=token` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&scope=${scopes}` +
    `&prompt=consent`

  return new Promise((resolve) => {
    chrome.identity.launchWebAuthFlow({ url, interactive: true }, async (responseUrl) => {
      if (chrome.runtime.lastError || !responseUrl) { resolve(null); return }
      const hash = new URL(responseUrl).hash.slice(1)
      const params = new URLSearchParams(hash)
      const token = params.get('access_token')
      const expiresIn = Number(params.get('expires_in') ?? 3600)
      if (token) { await saveToken(token, expiresIn); resolve(token) }
      else resolve(null)
    })
  })
}

class GoogleCalendarModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'google-calendar',
    label: 'Calendar',
    icon: '📅',
    defaultEnabled: true,
    defaultPosition: 15,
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

    const clientId = await getSyncItem<string>('google-client-id')
    if (!clientId) { this._showSetup(c); return }

    let token = await getToken()
    if (!token) { this._showConnect(c, clientId); return }

    this._showLoading(c)
    const events = await this._fetchEvents(token)
    if (events === null) {
      // Token expired or revoked
      await setLocalItem(TOKEN_KEY, null)
      this._showConnect(c, clientId)
      return
    }
    this._showEvents(c, events)
  }

  private _showSetup(c: HTMLElement): void {
    c.innerHTML = ''
    const msg = document.createElement('div')
    msg.style.cssText = 'font-size:12px;color:var(--color-text-muted);line-height:1.6;'
    msg.innerHTML =
      'To use Calendar, enter your Google OAuth <strong style="color:var(--color-text)">Client ID</strong> in ' +
      '<strong style="color:var(--color-text)">Settings → Google</strong>.'
    c.appendChild(msg)
  }

  private _showConnect(c: HTMLElement, clientId: string): void {
    c.innerHTML = ''
    const wrap = document.createElement('div')
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:12px;'
    const icon = document.createElement('div')
    icon.style.cssText = 'font-size:32px;'
    icon.textContent = '📅'
    const btn = document.createElement('button')
    btn.textContent = 'Connect Google Calendar'
    btn.style.cssText = 'background:var(--color-accent);border:none;color:#fff;border-radius:8px;cursor:pointer;padding:8px 16px;font-size:13px;font-family:inherit;'
    btn.addEventListener('click', async () => {
      btn.textContent = 'Connecting…'
      btn.disabled = true
      const token = await signIn(clientId)
      if (token) this._load()
      else { btn.textContent = 'Connect Google Calendar'; btn.disabled = false }
    })
    wrap.appendChild(icon)
    wrap.appendChild(btn)
    c.appendChild(wrap)
  }

  private _showLoading(c: HTMLElement): void {
    c.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;">Loading…</div>'
  }

  private async _fetchEvents(token: string): Promise<CalEvent[] | null> {
    const now = new Date()
    const end = new Date(now)
    end.setDate(end.getDate() + 7)
    const url =
      `https://www.googleapis.com/calendar/v3/calendars/primary/events` +
      `?timeMin=${encodeURIComponent(now.toISOString())}` +
      `&timeMax=${encodeURIComponent(end.toISOString())}` +
      `&singleEvents=true&orderBy=startTime&maxResults=10`
    try {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      if (res.status === 401) return null
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      return (data.items ?? []) as CalEvent[]
    } catch {
      return null
    }
  }

  private _showEvents(c: HTMLElement, events: CalEvent[]): void {
    c.innerHTML = ''

    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-shrink:0;'
    const title = document.createElement('span')
    title.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-muted);font-weight:600;'
    title.textContent = 'Calendar'
    const signOut = document.createElement('button')
    signOut.textContent = 'Sign out'
    signOut.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:11px;font-family:inherit;'
    signOut.addEventListener('click', async () => { await revokeToken(); this._load() })
    header.appendChild(title)
    header.appendChild(signOut)
    c.appendChild(header)

    const list = document.createElement('div')
    list.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:6px;'

    if (events.length === 0) {
      list.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;">No upcoming events.</div>'
    } else {
      events.forEach((ev) => {
        const startRaw = ev.start.dateTime ?? ev.start.date ?? ''
        const isAllDay = !ev.start.dateTime
        const start = startRaw ? new Date(startRaw) : null

        const row = document.createElement('a')
        row.href = ev.htmlLink
        row.target = '_blank'
        row.rel = 'noopener noreferrer'
        row.style.cssText = 'display:flex;flex-direction:column;gap:1px;padding:5px 6px;border-radius:6px;text-decoration:none;background:var(--color-surface-2);border:1px solid var(--color-border);'
        row.addEventListener('mouseenter', () => { row.style.borderColor = 'var(--color-accent)' })
        row.addEventListener('mouseleave', () => { row.style.borderColor = 'var(--color-border)' })

        const name = document.createElement('div')
        name.style.cssText = 'font-size:12px;color:var(--color-text);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
        name.textContent = ev.summary || '(No title)'

        const time = document.createElement('div')
        time.style.cssText = 'font-size:10px;color:var(--color-text-muted);'
        if (start) {
          time.textContent = isAllDay
            ? start.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
            : start.toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        }

        row.appendChild(name)
        row.appendChild(time)
        list.appendChild(row)
      })
    }
    c.appendChild(list)
  }

  destroy(): void { this._container = null }
}

export const googleCalendarModule: DashboardModule = new GoogleCalendarModule()

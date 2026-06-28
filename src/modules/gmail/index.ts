import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getLocalItem, setLocalItem, getSyncItem } from '../../lib/storage.ts'

const TOKEN_KEY = 'google-token-gmail'

interface GmailMessage {
  id: string
  snippet: string
  payload?: {
    headers?: Array<{ name: string; value: string }>
  }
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
  const scopes = encodeURIComponent('https://www.googleapis.com/auth/gmail.readonly')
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

class GmailModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'gmail',
    label: 'Gmail',
    icon: '✉️',
    defaultEnabled: true,
    defaultPosition: 16,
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

    const token = await getToken()
    if (!token) { this._showConnect(c, clientId); return }

    this._showLoading(c)
    const result = await this._fetchMessages(token)
    if (result === null) {
      await setLocalItem(TOKEN_KEY, null)
      this._showConnect(c, clientId)
      return
    }
    this._showMessages(c, result.total, result.messages)
  }

  private _showSetup(c: HTMLElement): void {
    c.innerHTML = ''
    const msg = document.createElement('div')
    msg.style.cssText = 'font-size:12px;color:var(--color-text-muted);line-height:1.6;'
    msg.innerHTML =
      'To use Gmail, enter your Google OAuth <strong style="color:var(--color-text)">Client ID</strong> in ' +
      '<strong style="color:var(--color-text)">Settings → Google</strong>.'
    c.appendChild(msg)
  }

  private _showConnect(c: HTMLElement, clientId: string): void {
    c.innerHTML = ''
    const wrap = document.createElement('div')
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:12px;'
    const icon = document.createElement('div')
    icon.style.cssText = 'font-size:32px;'
    icon.textContent = '✉️'
    const btn = document.createElement('button')
    btn.textContent = 'Connect Gmail'
    btn.style.cssText = 'background:var(--color-accent);border:none;color:#fff;border-radius:8px;cursor:pointer;padding:8px 16px;font-size:13px;font-family:inherit;'
    btn.addEventListener('click', async () => {
      btn.textContent = 'Connecting…'
      btn.disabled = true
      const token = await signIn(clientId)
      if (token) this._load()
      else { btn.textContent = 'Connect Gmail'; btn.disabled = false }
    })
    wrap.appendChild(icon)
    wrap.appendChild(btn)
    c.appendChild(wrap)
  }

  private _showLoading(c: HTMLElement): void {
    c.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;">Loading…</div>'
  }

  private async _fetchMessages(token: string): Promise<{ total: number; messages: GmailMessage[] } | null> {
    try {
      const listRes = await fetch(
        'https://www.googleapis.com/gmail/v1/users/me/messages?q=is:unread&maxResults=8',
        { headers: { Authorization: `Bearer ${token}` } }
      )
      if (listRes.status === 401) return null
      if (!listRes.ok) throw new Error(`HTTP ${listRes.status}`)
      const listData = await listRes.json()
      const total: number = listData.resultSizeEstimate ?? 0
      const ids: string[] = (listData.messages ?? []).map((m: { id: string }) => m.id)

      const messages: GmailMessage[] = await Promise.all(
        ids.map(async (id) => {
          const res = await fetch(
            `https://www.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`,
            { headers: { Authorization: `Bearer ${token}` } }
          )
          if (!res.ok) return { id, snippet: '' }
          return res.json() as Promise<GmailMessage>
        })
      )
      return { total, messages }
    } catch {
      return null
    }
  }

  private _showMessages(c: HTMLElement, total: number, messages: GmailMessage[]): void {
    c.innerHTML = ''

    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-shrink:0;'
    const title = document.createElement('span')
    title.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-muted);font-weight:600;'
    const titleText = document.createElement('span')
    titleText.textContent = 'Gmail'
    title.appendChild(titleText)
    if (total > 0) {
      const badge = document.createElement('span')
      badge.textContent = String(total > 99 ? '99+' : total)
      badge.style.cssText = 'background:var(--color-accent);color:#fff;border-radius:10px;padding:0 5px;font-size:10px;font-weight:700;line-height:16px;'
      title.appendChild(badge)
    }
    const signOut = document.createElement('button')
    signOut.textContent = 'Sign out'
    signOut.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:11px;font-family:inherit;'
    signOut.addEventListener('click', async () => { await revokeToken(); this._load() })
    header.appendChild(title)
    header.appendChild(signOut)
    c.appendChild(header)

    const list = document.createElement('div')
    list.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:4px;'

    if (messages.length === 0) {
      list.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;">Inbox zero ✓</div>'
    } else {
      messages.forEach((msg) => {
        const headers = msg.payload?.headers ?? []
        const from = headers.find((h) => h.name === 'From')?.value ?? '(unknown)'
        const subject = headers.find((h) => h.name === 'Subject')?.value ?? '(No subject)'
        const senderName = from.includes('<') ? from.split('<')[0].trim().replace(/^"|"$/g, '') : from

        const gmailLink = `https://mail.google.com/mail/u/0/#inbox/${msg.id}`

        const row = document.createElement('a')
        row.href = gmailLink
        row.target = '_blank'
        row.rel = 'noopener noreferrer'
        row.style.cssText = 'display:flex;flex-direction:column;gap:1px;padding:5px 6px;border-radius:6px;text-decoration:none;background:var(--color-surface-2);border:1px solid var(--color-border);'
        row.addEventListener('mouseenter', () => { row.style.borderColor = 'var(--color-accent)' })
        row.addEventListener('mouseleave', () => { row.style.borderColor = 'var(--color-border)' })

        const subjectEl = document.createElement('div')
        subjectEl.style.cssText = 'font-size:12px;color:var(--color-text);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
        subjectEl.textContent = subject

        const fromEl = document.createElement('div')
        fromEl.style.cssText = 'font-size:10px;color:var(--color-text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
        fromEl.textContent = senderName

        row.appendChild(subjectEl)
        row.appendChild(fromEl)
        list.appendChild(row)
      })
    }
    c.appendChild(list)
  }

  destroy(): void { this._container = null }
}

export const gmailModule: DashboardModule = new GmailModule()

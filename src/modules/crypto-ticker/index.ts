import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getSyncItem, setSyncItem, getLocalItem, setLocalItem } from '../../lib/storage.ts'

interface CoinPrice {
  usd: number
  usd_24h_change: number
}

interface PriceCache {
  prices: Record<string, CoinPrice>
  fetchedAt: number
}

const WATCHLIST_KEY = 'crypto-watchlist'
const CACHE_KEY = 'crypto-cache'
const CACHE_TTL = 5 * 60 * 1000
const DEFAULT_COINS = ['bitcoin', 'ethereum']

// Maps CoinGecko id → display name + symbol
const KNOWN_COINS: Record<string, { name: string; symbol: string }> = {
  bitcoin:  { name: 'Bitcoin',  symbol: 'BTC' },
  ethereum: { name: 'Ethereum', symbol: 'ETH' },
  solana:   { name: 'Solana',   symbol: 'SOL' },
  ripple:   { name: 'XRP',      symbol: 'XRP' },
  cardano:  { name: 'Cardano',  symbol: 'ADA' },
  dogecoin: { name: 'Dogecoin', symbol: 'DOGE' },
  polkadot: { name: 'Polkadot', symbol: 'DOT' },
  chainlink:{ name: 'Chainlink',symbol: 'LINK' },
}

function fmt(n: number): string {
  if (n >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (n >= 1)    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return n.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 })
}

class CryptoTickerModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'crypto-ticker',
    label: 'Crypto',
    icon: '₿',
    defaultEnabled: true,
    defaultPosition: 9,
  }

  private _container: HTMLElement | null = null
  private _coins: string[] = []
  private _cache: PriceCache | null = null
  private _refreshTimer: ReturnType<typeof setInterval> | null = null

  render(container: HTMLElement): void {
    this._container = container
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'

    Promise.all([
      getSyncItem<string[]>(WATCHLIST_KEY),
      getLocalItem<PriceCache>(CACHE_KEY),
    ]).then(([coins, cache]) => {
      this._coins = coins ?? [...DEFAULT_COINS]
      this._cache = cache
      const stale = !cache || Date.now() - cache.fetchedAt > CACHE_TTL
      if (!stale) {
        this._buildUI()
      } else {
        this._fetch().then(() => this._buildUI())
      }
      // auto-refresh every 5 min
      this._refreshTimer = setInterval(() => {
        this._fetch().then(() => this._buildUI())
      }, CACHE_TTL)
    })
  }

  private async _fetch(): Promise<void> {
    if (this._coins.length === 0) return
    try {
      const ids = this._coins.join(',')
      const res = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`
      )
      if (res.status === 429) {
        // rate limited — keep stale cache, surface hint in UI
        this._cache = this._cache ? { ...this._cache, rateLimited: true } as PriceCache & { rateLimited?: boolean } : null
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data: Record<string, CoinPrice> = await res.json()
      this._cache = { prices: data, fetchedAt: Date.now() }
      await setLocalItem(CACHE_KEY, this._cache)
    } catch {
      // keep stale cache on error
    }
  }

  private _buildUI(): void {
    const c = this._container
    if (!c) return
    c.innerHTML = ''

    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-shrink:0;'
    const title = document.createElement('span')
    title.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-muted);font-weight:600;'
    title.textContent = 'Crypto'
    const addBtn = document.createElement('button')
    addBtn.textContent = '+'
    addBtn.title = 'Add coin'
    addBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:18px;line-height:1;padding:0 2px;'
    addBtn.addEventListener('click', () => this._showAddForm(c))
    header.appendChild(title)
    header.appendChild(addBtn)
    c.appendChild(header)

    const list = document.createElement('div')
    list.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:4px;'

    if (this._coins.length === 0) {
      list.innerHTML = '<div style="color:var(--color-text-muted);font-size:12px;">No coins added yet.</div>'
    } else {
      this._coins.forEach((id) => {
        const price = this._cache?.prices[id]
        const meta = KNOWN_COINS[id] ?? { name: id, symbol: id.toUpperCase() }
        const row = document.createElement('div')
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;'

        const left = document.createElement('div')
        const name = document.createElement('div')
        name.style.cssText = 'font-size:13px;color:var(--color-text);'
        name.textContent = meta.name
        const symbol = document.createElement('div')
        symbol.style.cssText = 'font-size:10px;color:var(--color-text-muted);'
        symbol.textContent = meta.symbol
        left.appendChild(name)
        left.appendChild(symbol)

        const right = document.createElement('div')
        right.style.cssText = 'display:flex;align-items:center;gap:8px;'

        if (price) {
          const usd = document.createElement('div')
          usd.style.cssText = 'font-size:13px;font-weight:500;font-variant-numeric:tabular-nums;'
          usd.textContent = `$${fmt(price.usd)}`

          const change = document.createElement('div')
          const pct = price.usd_24h_change
          const isPos = pct >= 0
          change.style.cssText = `font-size:11px;color:${isPos ? 'var(--color-success)' : 'var(--color-danger)'};font-variant-numeric:tabular-nums;`
          change.textContent = `${isPos ? '+' : ''}${pct.toFixed(2)}%`

          right.appendChild(usd)
          right.appendChild(change)
        } else {
          const na = document.createElement('div')
          na.style.cssText = 'font-size:12px;color:var(--color-text-muted);'
          na.textContent = '—'
          right.appendChild(na)
        }

        const removeBtn = document.createElement('button')
        removeBtn.textContent = '×'
        removeBtn.title = 'Remove'
        removeBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:14px;line-height:1;padding:0 2px;'
        removeBtn.addEventListener('click', () => this._removeCoin(id))
        right.appendChild(removeBtn)

        row.appendChild(left)
        row.appendChild(right)
        list.appendChild(row)
      })
    }
    c.appendChild(list)

    if (this._cache) {
      const age = Math.round((Date.now() - this._cache.fetchedAt) / 60000)
      const footer = document.createElement('div')
      footer.style.cssText = 'font-size:10px;color:var(--color-text-muted);margin-top:auto;padding-top:4px;flex-shrink:0;'
      footer.textContent = age < 1 ? 'Updated just now' : `Updated ${age}m ago`
      c.appendChild(footer)
    }
  }

  private _showAddForm(container: HTMLElement): void {
    const existing = container.querySelector('#crypto-add-form')
    if (existing) { existing.remove(); return }

    const form = document.createElement('div')
    form.id = 'crypto-add-form'
    form.style.cssText = 'display:flex;flex-direction:column;gap:4px;margin-top:4px;flex-shrink:0;'

    const hint = document.createElement('div')
    hint.style.cssText = 'font-size:10px;color:var(--color-text-muted);'
    hint.textContent = 'CoinGecko ID (e.g. bitcoin, solana)'

    const row = document.createElement('div')
    row.style.cssText = 'display:flex;gap:4px;'

    const input = document.createElement('input')
    input.placeholder = 'Coin ID'
    input.style.cssText = 'flex:1;min-width:0;background:var(--color-surface-2);border:1px solid var(--color-border);border-radius:6px;color:var(--color-text);font-size:12px;padding:4px 8px;outline:none;font-family:inherit;'

    const addBtn = document.createElement('button')
    addBtn.textContent = 'Add'
    addBtn.style.cssText = 'background:var(--color-accent);border:none;color:#fff;border-radius:6px;cursor:pointer;padding:4px 10px;font-size:12px;'

    const submit = async () => {
      const id = input.value.trim().toLowerCase().replace(/\s+/g, '-')
      if (!id || this._coins.includes(id)) return
      this._coins.push(id)
      await setSyncItem(WATCHLIST_KEY, this._coins)
      form.remove()
      this._fetch().then(() => this._buildUI())
    }
    addBtn.addEventListener('click', submit)
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit() })

    row.appendChild(input)
    row.appendChild(addBtn)
    form.appendChild(hint)
    form.appendChild(row)
    container.appendChild(form)
    input.focus()
  }

  private async _removeCoin(id: string): Promise<void> {
    this._coins = this._coins.filter((c) => c !== id)
    await setSyncItem(WATCHLIST_KEY, this._coins)
    this._buildUI()
  }

  destroy(): void {
    if (this._refreshTimer) { clearInterval(this._refreshTimer); this._refreshTimer = null }
    this._container = null
  }
}

export const cryptoTickerModule: DashboardModule = new CryptoTickerModule()

import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getSettings } from '../../lib/storage.ts'
import { formatDate } from '../../lib/time.ts'
import { quotes } from './quotes.ts'

function getDailyQuote(): { text: string; author: string } {
  const start = new Date(new Date().getFullYear(), 0, 0).getTime()
  const dayOfYear = Math.floor((Date.now() - start) / 86_400_000)
  return quotes[dayOfYear % quotes.length]!
}

function getGreetingText(hour: number, name: string): string {
  const time = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  return name ? `${time}, ${name}` : time
}

// ── Greeting area (center hero — not a module slot) ───────────────────────

export async function renderGreetingArea(): Promise<void> {
  const settings = await getSettings()
  const hour = new Date().getHours()

  const greetingEl = document.getElementById('greeting-text')
  const dateEl = document.getElementById('greeting-date')
  const searchForm = document.getElementById('search-form') as HTMLFormElement | null
  const searchInput = document.getElementById('search-input') as HTMLInputElement | null

  if (greetingEl) greetingEl.textContent = getGreetingText(hour, settings.userName)
  if (dateEl) dateEl.textContent = formatDate(new Date())

  if (searchForm && searchInput) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault()
      const q = searchInput.value.trim()
      if (q) window.location.href = settings.searchEngine + encodeURIComponent(q)
    })
  }
}

// ── Daily Quote module (for side column / center row slot) ────────────────

class DailyQuoteModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'daily-quote',
    label: 'Daily Quote',
    icon: '💬',
    defaultEnabled: true,
    defaultPosition: 2,
  }

  render(container: HTMLElement): void {
    const quote = getDailyQuote()
    container.innerHTML = ''

    const q = document.createElement('p')
    q.style.cssText = 'font-size:13px;line-height:1.6;font-style:italic;color:var(--color-text);'
    q.textContent = `"${quote.text}"`

    const a = document.createElement('p')
    a.style.cssText = 'font-size:12px;color:var(--color-text-muted);margin-top:6px;'
    a.textContent = `— ${quote.author}`

    container.appendChild(q)
    container.appendChild(a)
  }

  destroy(): void {}
}

export const dailyQuoteModule: DashboardModule = new DailyQuoteModule()

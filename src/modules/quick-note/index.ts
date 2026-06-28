import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getLocalItem, setLocalItem } from '../../lib/storage.ts'

const KEY = 'quick-note'

class QuickNoteModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'quick-note',
    label: 'Quick Note',
    icon: '📝',
    defaultEnabled: true,
    defaultPosition: 13,
  }

  private _saveTimer: ReturnType<typeof setTimeout> | null = null

  render(container: HTMLElement): void {
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'

    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;flex-shrink:0;'

    const title = document.createElement('span')
    title.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-muted);font-weight:600;'
    title.textContent = 'Note'

    const actions = document.createElement('div')
    actions.style.cssText = 'display:flex;gap:6px;'

    const copyBtn = document.createElement('button')
    copyBtn.title = 'Copy to clipboard'
    copyBtn.textContent = '⎘'
    copyBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:13px;padding:0 2px;'

    const exportBtn = document.createElement('button')
    exportBtn.title = 'Download as .md'
    exportBtn.textContent = '↓'
    exportBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:14px;padding:0 2px;'

    actions.appendChild(copyBtn)
    actions.appendChild(exportBtn)
    header.appendChild(title)
    header.appendChild(actions)
    container.appendChild(header)

    const textarea = document.createElement('textarea')
    textarea.placeholder = 'Start typing…'
    textarea.style.cssText = [
      'flex:1;width:100%;resize:none;background:transparent;border:none;',
      'color:var(--color-text);font-size:12px;line-height:1.6;',
      'font-family:var(--font-sans);outline:none;padding:0;',
    ].join('')

    const footer = document.createElement('div')
    footer.style.cssText = 'font-size:10px;color:var(--color-text-muted);margin-top:4px;flex-shrink:0;text-align:right;'

    const updateFooter = () => {
      const words = textarea.value.trim() ? textarea.value.trim().split(/\s+/).length : 0
      const chars = textarea.value.length
      footer.textContent = `${words}w · ${chars}c`
    }

    getLocalItem<string>(KEY).then((saved) => {
      textarea.value = saved ?? ''
      updateFooter()
    })

    textarea.addEventListener('input', () => {
      updateFooter()
      if (this._saveTimer) clearTimeout(this._saveTimer)
      this._saveTimer = setTimeout(() => setLocalItem(KEY, textarea.value), 600)
    })

    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(textarea.value).then(() => {
        copyBtn.textContent = '✓'
        setTimeout(() => { copyBtn.textContent = '⎘' }, 1200)
      })
    })

    exportBtn.addEventListener('click', () => {
      const blob = new Blob([textarea.value], { type: 'text/markdown' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `note-${new Date().toISOString().slice(0, 10)}.md`
      a.click()
      URL.revokeObjectURL(url)
    })

    container.appendChild(textarea)
    container.appendChild(footer)
  }

  destroy(): void {
    if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = null }
  }
}

export const quickNoteModule: DashboardModule = new QuickNoteModule()

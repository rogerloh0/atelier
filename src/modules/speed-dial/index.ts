import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getSyncItem, setSyncItem } from '../../lib/storage.ts'

interface Shortcut {
  id: string
  label: string
  url: string
}

function faviconUrl(url: string): string {
  try {
    const domain = new URL(url).hostname
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`
  } catch {
    return ''
  }
}

class SpeedDialModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'speed-dial',
    label: 'Speed Dial',
    icon: '⚡',
    defaultEnabled: true,
    defaultPosition: 1,
  }

  private container?: HTMLElement

  render(container: HTMLElement): void {
    this.container = container
    this.load()
  }

  private async load(): Promise<void> {
    const container = this.container!
    container.innerHTML = ''

    const shortcuts = await getSyncItem<Shortcut[]>('shortcuts') ?? []

    const grid = document.createElement('div')
    grid.style.cssText = 'display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;'

    for (const sc of shortcuts) {
      grid.appendChild(this.createTile(sc))
    }

    const addBtn = document.createElement('button')
    addBtn.style.cssText = `
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 4px; padding: 10px 6px; border-radius: 8px;
      border: 1px dashed var(--color-border); background: none;
      color: var(--color-text-muted); cursor: pointer; font-size: 20px;
      transition: all 150ms ease; min-height: 64px;
    `
    addBtn.innerHTML = '<span>+</span>'
    addBtn.setAttribute('aria-label', 'Add shortcut')
    addBtn.addEventListener('mouseenter', () => {
      addBtn.style.borderColor = 'var(--color-accent)'
      addBtn.style.color = 'var(--color-accent)'
    })
    addBtn.addEventListener('mouseleave', () => {
      addBtn.style.borderColor = 'var(--color-border)'
      addBtn.style.color = 'var(--color-text-muted)'
    })
    addBtn.addEventListener('click', () => this.openAddDialog())
    grid.appendChild(addBtn)

    container.appendChild(grid)
  }

  private createTile(sc: Shortcut): HTMLElement {
    const tile = document.createElement('a') as HTMLAnchorElement
    tile.href = sc.url
    tile.style.cssText = `
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 5px; padding: 10px 6px; border-radius: 8px; text-decoration: none;
      border: 1px solid var(--color-border); background: var(--color-surface);
      color: var(--color-text); min-height: 64px;
      transition: background 150ms ease, border-color 150ms ease;
    `
    tile.addEventListener('mouseenter', () => {
      tile.style.background = 'var(--color-surface-2)'
      tile.style.borderColor = 'var(--color-accent)'
    })
    tile.addEventListener('mouseleave', () => {
      tile.style.background = 'var(--color-surface)'
      tile.style.borderColor = 'var(--color-border)'
    })

    const favicon = document.createElement('img')
    favicon.src = faviconUrl(sc.url)
    favicon.width = 20
    favicon.height = 20
    favicon.style.cssText = 'border-radius: 4px;'
    favicon.onerror = () => { favicon.style.display = 'none' }

    const label = document.createElement('span')
    label.textContent = sc.label
    label.style.cssText = 'font-size: 11px; text-align: center; color: var(--color-text-muted); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;'

    tile.appendChild(favicon)
    tile.appendChild(label)
    return tile
  }

  private openAddDialog(): void {
    const dialog = document.createElement('dialog')
    dialog.style.cssText = `
      border: 1px solid var(--color-border); border-radius: 12px;
      background: var(--color-surface); color: var(--color-text);
      padding: 24px; min-width: 300px; font-family: inherit;
    `
    dialog.innerHTML = `
      <h3 style="margin-bottom: 16px; font-size: 16px;">Add Shortcut</h3>
      <div style="display: flex; flex-direction: column; gap: 12px;">
        <input id="sd-label" type="text" placeholder="Label (e.g. GitHub)" style="padding: 8px 10px; border-radius: 6px; border: 1px solid var(--color-border); background: var(--color-surface-2); color: var(--color-text); font-size: 14px; font-family: inherit; outline: none;" />
        <input id="sd-url" type="url" placeholder="URL (e.g. https://github.com)" style="padding: 8px 10px; border-radius: 6px; border: 1px solid var(--color-border); background: var(--color-surface-2); color: var(--color-text); font-size: 14px; font-family: inherit; outline: none;" />
        <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px;">
          <button id="sd-cancel" style="padding: 8px 16px; border-radius: 6px; border: 1px solid var(--color-border); background: none; color: var(--color-text); cursor: pointer; font-family: inherit;">Cancel</button>
          <button id="sd-save" style="padding: 8px 16px; border-radius: 6px; border: none; background: var(--color-accent); color: #fff; cursor: pointer; font-family: inherit;">Add</button>
        </div>
      </div>
    `

    document.body.appendChild(dialog)
    dialog.showModal()

    const labelInput = dialog.querySelector<HTMLInputElement>('#sd-label')!
    const urlInput = dialog.querySelector<HTMLInputElement>('#sd-url')!
    labelInput.focus()

    dialog.querySelector('#sd-cancel')!.addEventListener('click', () => {
      dialog.close()
      dialog.remove()
    })

    dialog.querySelector('#sd-save')!.addEventListener('click', async () => {
      const label = labelInput.value.trim()
      const url = urlInput.value.trim()
      if (!label || !url) return
      const shortcuts = await getSyncItem<Shortcut[]>('shortcuts') ?? []
      shortcuts.push({ id: crypto.randomUUID(), label, url })
      await setSyncItem('shortcuts', shortcuts)
      dialog.close()
      dialog.remove()
      this.load()
    })
  }

  destroy(): void {}
}

export const speedDialModule: DashboardModule = new SpeedDialModule()

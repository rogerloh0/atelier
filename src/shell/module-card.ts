import type { DashboardModule } from '../modules/_base.ts'
import type { ZoneId } from '../lib/storage.ts'

export function createModuleCard(mod: DashboardModule, zone: ZoneId, index: number): HTMLElement {
  const card = document.createElement('div')
  card.className = 'module-card'
  card.dataset['moduleId'] = mod.meta.id
  card.dataset['zone'] = zone
  card.dataset['index'] = String(index)

  const inner = document.createElement('div')
  inner.className = 'card-inner'

  // ── Front face ────────────────────────────────────────────────────────────
  const front = document.createElement('div')
  front.className = 'card-front'

  const handle = document.createElement('div')
  handle.className = 'drag-handle'
  handle.textContent = '⠿'
  handle.draggable = true
  handle.setAttribute('aria-hidden', 'true')
  front.appendChild(handle)

  if (mod.renderSettings) {
    card.classList.add('has-settings')

    const editBtn = document.createElement('button')
    editBtn.className = 'module-edit-btn'
    editBtn.setAttribute('aria-label', `${mod.meta.label} settings`)
    editBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>`
    front.appendChild(editBtn)

    // ── Back face ─────────────────────────────────────────────────────────
    const back = document.createElement('div')
    back.className = 'card-back'

    const backHeader = document.createElement('div')
    backHeader.className = 'card-back-header'

    const backTitle = document.createElement('span')
    backTitle.className = 'card-back-title'
    backTitle.textContent = `${mod.meta.icon} ${mod.meta.label}`
    backHeader.appendChild(backTitle)

    const backClose = document.createElement('button')
    backClose.className = 'card-back-close'
    backClose.setAttribute('aria-label', 'Close settings')
    backClose.textContent = '✕'
    backHeader.appendChild(backClose)

    back.appendChild(backHeader)

    const settingsBody = document.createElement('div')
    settingsBody.className = 'module-settings-body'
    back.appendChild(settingsBody)

    inner.appendChild(back)

    editBtn.addEventListener('click', () => {
      settingsBody.innerHTML = ''
      mod.renderSettings!(settingsBody)
      card.classList.add('flipped')
    })
    backClose.addEventListener('click', () => card.classList.remove('flipped'))
  }

  const removeBtn = document.createElement('button')
  removeBtn.className = 'module-remove-btn'
  removeBtn.setAttribute('aria-label', `Remove ${mod.meta.label}`)
  removeBtn.textContent = '×'
  front.appendChild(removeBtn)

  const body = document.createElement('div')
  body.className = 'module-body'
  front.appendChild(body)

  inner.appendChild(front)
  card.appendChild(inner)

  return card
}

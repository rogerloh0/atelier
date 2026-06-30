import type { DashboardModule } from '../modules/_base.ts'
import {
  moveModuleSlots, placeFromLibrary, removeFromSlot,
  getPlacedModuleIds,
} from './layout.ts'
import type { ZoneId } from '../lib/storage.ts'

// ── Drag state ────────────────────────────────────────────────────────────

interface DragState {
  moduleId: string
  sourceType: 'slot' | 'library'
  sourceZone?: ZoneId
  sourceIndex?: number
}

let drag: DragState | null = null
let editActive = false
let registeredModules: DashboardModule[] = []

// ── Drag ghost ────────────────────────────────────────────────────────────

let dragGhost: HTMLElement | null = null
let ghostOffsetX = 0
let ghostOffsetY = 0

function createGhost(source: HTMLElement, clientX: number, clientY: number): void {
  const rect = source.getBoundingClientRect()
  ghostOffsetX = clientX - rect.left
  ghostOffsetY = clientY - rect.top

  const ghost = source.cloneNode(true) as HTMLElement
  ghost.style.cssText =
    `position:fixed;pointer-events:none;z-index:9999;` +
    `width:${rect.width}px;height:${rect.height}px;` +
    `left:${rect.left}px;top:${rect.top}px;margin:0;` +
    `opacity:0.92;box-shadow:0 8px 28px rgba(0,0,0,0.35);` +
    `transform:rotate(2deg) scale(1.03);transition:none;border-radius:inherit;`
  document.body.appendChild(ghost)
  dragGhost = ghost
}

function removeGhost(): void {
  dragGhost?.remove()
  dragGhost = null
}

// ── Public API ────────────────────────────────────────────────────────────

export function initEditMode(modules: DashboardModule[]): void {
  registeredModules = modules
  document.getElementById('customize-btn')!
    .addEventListener('click', () => toggleEditMode())

  // Event delegation: one listener for remove buttons and drag handles
  document.addEventListener('click', onDelegatedClick)
  document.addEventListener('dragstart', onDelegatedDragStart)
  document.addEventListener('drag', onDelegatedDragMove)
  document.addEventListener('dragend', onDelegatedDragEnd)
  document.addEventListener('dragover', onDelegatedDragOver)
  document.addEventListener('dragleave', onDelegatedDragLeave)
  document.addEventListener('drop', onDelegatedDrop)
}

export function isEditActive(): boolean { return editActive }

export function refreshLibrary(): void {
  if (editActive) renderLibraryChips()
}

// ── Toggle ────────────────────────────────────────────────────────────────

function toggleEditMode(): void {
  editActive = !editActive
  document.body.classList.toggle('edit-mode', editActive)
  const btn = document.getElementById('customize-btn')!
  btn.setAttribute('aria-pressed', String(editActive))
  document.getElementById('library-strip')!.setAttribute('aria-hidden', String(!editActive))
  if (editActive) {
    document.querySelectorAll('.module-card.flipped').forEach((el) => el.classList.remove('flipped'))
    renderLibraryChips()
  }
}

// ── Library ───────────────────────────────────────────────────────────────

function renderLibraryChips(): void {
  const container = document.getElementById('library-chips')!
  container.innerHTML = ''
  const placed = getPlacedModuleIds()

  for (const mod of registeredModules) {
    const isPlaced = placed.has(mod.meta.id)
    const chip = document.createElement('div')
    chip.className = `lib-chip${isPlaced ? ' is-placed' : ''}`
    chip.dataset['moduleId'] = mod.meta.id
    chip.draggable = !isPlaced
    chip.textContent = `${mod.meta.icon} ${mod.meta.label}`
    chip.title = isPlaced
      ? 'Already on dashboard — drag off to remove'
      : `Drag to place ${mod.meta.label}`
    container.appendChild(chip)
  }
}

// ── Delegated drag event handlers ─────────────────────────────────────────

async function onDelegatedClick(e: MouseEvent): Promise<void> {
  if (!editActive) return
  const btn = (e.target as HTMLElement).closest<HTMLElement>('.module-remove-btn')
  if (!btn) return
  const card = btn.closest<HTMLElement>('.module-card')
  if (!card) return
  const zone = card.dataset['zone'] as ZoneId
  const index = Number(card.dataset['index'])
  await removeFromSlot(zone, index)
  renderLibraryChips()
}

function suppressNativeGhost(e: DragEvent): void {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  e.dataTransfer!.setDragImage(canvas, 0, 0)
}

function onDelegatedDragStart(e: DragEvent): void {
  const target = e.target as HTMLElement

  // From a library chip
  if (target.closest('.lib-chip:not(.is-placed)')) {
    const chip = target.closest<HTMLElement>('.lib-chip')!
    drag = { moduleId: chip.dataset['moduleId']!, sourceType: 'library' }
    chip.classList.add('dragging')
    e.dataTransfer!.effectAllowed = 'move'
    suppressNativeGhost(e)
    createGhost(chip, e.clientX, e.clientY)
    return
  }

  // From a drag handle inside a placed module card
  if (target.closest('.drag-handle')) {
    const handle = target.closest<HTMLElement>('.drag-handle')!
    const card = handle.closest<HTMLElement>('.module-card')!
    const slot = card.parentElement as HTMLElement
    drag = {
      moduleId: card.dataset['moduleId']!,
      sourceType: 'slot',
      sourceZone: slot.dataset['zone'] as ZoneId,
      sourceIndex: Number(slot.dataset['index']),
    }
    card.style.opacity = '0.4'
    e.dataTransfer!.effectAllowed = 'move'
    suppressNativeGhost(e)
    createGhost(card, e.clientX, e.clientY)
  }
}

function onDelegatedDragMove(e: DragEvent): void {
  if (!dragGhost || (e.clientX === 0 && e.clientY === 0)) return
  dragGhost.style.left = `${e.clientX - ghostOffsetX}px`
  dragGhost.style.top = `${e.clientY - ghostOffsetY}px`
}

function onDelegatedDragEnd(e: DragEvent): void {
  const target = e.target as HTMLElement
  target.closest('.lib-chip')?.classList.remove('dragging')
  const card = target.closest<HTMLElement>('.module-card')
  if (card) card.style.opacity = ''
  drag = null
  clearDragHighlights()
  removeGhost()
}

function onDelegatedDragOver(e: DragEvent): void {
  if (!drag || !editActive) return
  const target = e.target as HTMLElement
  const slot = target.closest<HTMLElement>('.slot')
  const trash = target.closest<HTMLElement>('#library-trash')

  if (slot) {
    e.preventDefault()
    e.dataTransfer!.dropEffect = 'move'
    clearDragHighlights()
    slot.classList.add('drag-over')
    return
  }

  if (trash && drag.sourceType === 'slot') {
    e.preventDefault()
    e.dataTransfer!.dropEffect = 'move'
    clearDragHighlights()
    trash.classList.add('drag-over')
  }
}

function onDelegatedDragLeave(e: DragEvent): void {
  const target = e.target as HTMLElement
  const slot = target.closest<HTMLElement>('.slot')
  const trash = target.closest<HTMLElement>('#library-trash')

  if (slot && !slot.contains(e.relatedTarget as Node)) {
    slot.classList.remove('drag-over')
  }
  if (trash && !trash.contains(e.relatedTarget as Node)) {
    trash.classList.remove('drag-over')
  }
}

async function onDelegatedDrop(e: DragEvent): Promise<void> {
  if (!drag || !editActive) return
  removeGhost()
  const target = e.target as HTMLElement
  const slotEl = target.closest<HTMLElement>('.slot')
  const trashEl = target.closest<HTMLElement>('#library-trash')

  if (slotEl) {
    e.preventDefault()
    slotEl.classList.remove('drag-over')
    const toZone = slotEl.dataset['zone'] as ZoneId
    const toIndex = Number(slotEl.dataset['index'])
    const { moduleId, sourceType, sourceZone, sourceIndex } = drag
    drag = null

    if (sourceType === 'slot' && sourceZone !== undefined && sourceIndex !== undefined) {
      await moveModuleSlots(moduleId, sourceZone, sourceIndex, toZone, toIndex)
    } else {
      await placeFromLibrary(moduleId, toZone, toIndex)
    }
    renderLibraryChips()
    return
  }

  if (trashEl && drag.sourceType === 'slot') {
    e.preventDefault()
    trashEl.classList.remove('drag-over')
    const { sourceZone, sourceIndex } = drag
    drag = null
    if (sourceZone !== undefined && sourceIndex !== undefined) {
      await removeFromSlot(sourceZone, sourceIndex)
    }
    renderLibraryChips()
  }
}

function clearDragHighlights(): void {
  document.querySelectorAll('.drag-over').forEach((el) => el.classList.remove('drag-over'))
}

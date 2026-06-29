import type { DashboardModule } from '../modules/_base.ts'
import {
  getLayout, setLayout, getSettings, defaultLayout,
  type LayoutConfig, type LandscapeZoneId, type PortraitZoneId, type ZoneId,
} from '../lib/storage.ts'

// ── State ─────────────────────────────────────────────────────────────────

let layout: LayoutConfig
let allModules: Map<string, DashboardModule>
let currentOrientation: 'landscape' | 'portrait' = 'landscape'

// ── Init ──────────────────────────────────────────────────────────────────

export async function initLayout(modules: DashboardModule[]): Promise<void> {
  allModules = new Map(modules.map((m) => [m.meta.id, m]))
  layout = await getLayout()

  const settings = await getSettings()
  applyTheme(settings.theme)

  currentOrientation = detectOrientation()
  generateColumnSlots(settings.maxSlotsPerColumn)
  renderAllZones()

  window.matchMedia('(orientation: portrait)').addEventListener('change', () => {
    currentOrientation = detectOrientation()
    generateColumnSlots(settings.maxSlotsPerColumn)
    renderAllZones()
  })
}

// ── Layout mutations ──────────────────────────────────────────────────────

export async function moveModuleSlots(
  moduleId: string,
  fromZone: ZoneId, fromIndex: number,
  toZone: ZoneId, toIndex: number,
): Promise<string | null> {
  const fromSlots = zoneSlots(fromZone)
  const toSlots = zoneSlots(toZone)
  const displaced = toSlots[toIndex] ?? null

  toSlots[toIndex] = moduleId
  fromSlots[fromIndex] = displaced

  renderZone(fromZone)
  renderZone(toZone)
  await setLayout(layout)
  return displaced
}

export async function placeFromLibrary(
  moduleId: string,
  toZone: ZoneId, toIndex: number,
): Promise<string | null> {
  const slots = zoneSlots(toZone)
  const displaced = slots[toIndex] ?? null
  slots[toIndex] = moduleId

  renderZone(toZone)
  await setLayout(layout)
  return displaced
}

export async function removeFromSlot(zone: ZoneId, index: number): Promise<string | null> {
  const slots = zoneSlots(zone)
  const moduleId = slots[index] ?? null
  if (!moduleId) return null

  slots[index] = null
  allModules.get(moduleId)?.destroy()
  renderZone(zone)
  await setLayout(layout)
  return moduleId
}

// ── Queries ───────────────────────────────────────────────────────────────

export function getPlacedModuleIds(): Set<string> {
  const ids = new Set<string>()
  const zones = activeZones()
  for (const zone of zones) {
    for (const id of zoneSlots(zone)) {
      if (id) ids.add(id)
    }
  }
  return ids
}

export function getLayoutState(): LayoutConfig { return layout }

export function getOrientation(): 'landscape' | 'portrait' { return currentOrientation }

// ── Rendering ─────────────────────────────────────────────────────────────

export function renderZone(zone: ZoneId): void {
  const slots = zoneSlots(zone)
  const slotEls = document.querySelectorAll<HTMLElement>(`.slot[data-zone="${zone}"]`)

  slotEls.forEach((slotEl, i) => {
    const moduleId = slots[i] ?? null
    const existingCard = slotEl.querySelector<HTMLElement>('.module-card')
    const existingModuleId = existingCard?.dataset['moduleId']

    if (!moduleId) {
      if (existingModuleId) allModules.get(existingModuleId)?.destroy()
      slotEl.innerHTML = ''
      return
    }

    if (existingModuleId === moduleId) return  // already rendered, no-op

    // Different module in this slot — destroy old one
    if (existingModuleId) allModules.get(existingModuleId)?.destroy()

    const mod = allModules.get(moduleId)
    if (!mod) { slotEl.innerHTML = ''; return }

    slotEl.innerHTML = ''
    slotEl.appendChild(createModuleCard(mod, zone, i))
    try {
      mod.render(slotEl.querySelector<HTMLElement>('.module-body')!)
    } catch (err) {
      console.error(`[layout] Failed to render module "${moduleId}":`, err)
      slotEl.innerHTML = ''
    }
  })
}

export function applyTheme(theme: 'dark' | 'light' | 'system'): void {
  if (theme === 'system') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', theme)
}

// ── Internal ──────────────────────────────────────────────────────────────

function detectOrientation(): 'landscape' | 'portrait' {
  return window.matchMedia('(orientation: portrait)').matches ? 'portrait' : 'landscape'
}

function activeZones(): ZoneId[] {
  return currentOrientation === 'landscape'
    ? ['left', 'right', 'center-r0', 'center-r1', 'center-r2']
    : ['center-r0', 'center-r1', 'center-r2', 'module-top', 'module-bottom']
}

function zoneSlots(zone: ZoneId): (string | null)[] {
  if (zone === 'left' || zone === 'right' || zone === 'center-r0' || zone === 'center-r1' || zone === 'center-r2') {
    return layout.landscape[zone as LandscapeZoneId]
  }
  return layout.portrait[zone as PortraitZoneId]
}

function renderAllZones(): void {
  for (const zone of activeZones()) renderZone(zone)
}

function generateColumnSlots(maxSlots: number): void {
  // Landscape: left/right columns
  const colDefs: Array<{ hostId: string; zone: LandscapeZoneId }> = [
    { hostId: 'zone-left', zone: 'left' },
    { hostId: 'zone-right', zone: 'right' },
  ]
  for (const { hostId, zone } of colDefs) {
    const host = document.getElementById(hostId)
    if (!host) continue
    while (layout.landscape[zone].length < maxSlots) layout.landscape[zone].push(null)
    host.innerHTML = ''
    for (let i = 0; i < maxSlots; i++) host.appendChild(makeSlotEl(zone, i))
  }

  // Portrait: horizontal rows above/below center
  const rowDefs: Array<{ hostId: string; zone: PortraitZoneId }> = [
    { hostId: 'zone-module-top', zone: 'module-top' },
    { hostId: 'zone-module-bottom', zone: 'module-bottom' },
  ]
  for (const { hostId, zone } of rowDefs) {
    const host = document.getElementById(hostId)
    if (!host) continue
    while (layout.portrait[zone].length < maxSlots) layout.portrait[zone].push(null)
    host.innerHTML = ''
    for (let i = 0; i < maxSlots; i++) host.appendChild(makeSlotEl(zone, i))
  }
}

function makeSlotEl(zone: ZoneId, index: number): HTMLElement {
  const el = document.createElement('div')
  el.className = 'slot'
  el.dataset['zone'] = zone
  el.dataset['index'] = String(index)
  return el
}

function createModuleCard(mod: DashboardModule, zone: ZoneId, index: number): HTMLElement {
  const card = document.createElement('div')
  card.className = 'module-card'
  card.dataset['moduleId'] = mod.meta.id
  card.dataset['zone'] = zone
  card.dataset['index'] = String(index)

  const handle = document.createElement('div')
  handle.className = 'drag-handle'
  handle.textContent = '⠿'
  handle.draggable = true
  handle.setAttribute('aria-hidden', 'true')
  card.appendChild(handle)

  const removeBtn = document.createElement('button')
  removeBtn.className = 'module-remove-btn'
  removeBtn.setAttribute('aria-label', `Remove ${mod.meta.label}`)
  removeBtn.textContent = '×'
  card.appendChild(removeBtn)

  const body = document.createElement('div')
  body.className = 'module-body'
  card.appendChild(body)

  return card
}

export function applyMaxSlots(maxSlots: number): void {
  generateColumnSlots(maxSlots)
  renderAllZones()
}

// ── Reset (for testing/dev) ───────────────────────────────────────────────

export async function resetLayout(): Promise<void> {
  layout = structuredClone(defaultLayout)
  await setLayout(layout)
  renderAllZones()
}

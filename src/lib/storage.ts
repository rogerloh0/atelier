// ── Settings (user preferences) ─────────────────────────────────────────────

export interface Settings {
  theme: 'dark' | 'light' | 'system'
  searchEngine: string
  clock12h: boolean
  clockShowSeconds: boolean
  clockShowDate: boolean
  userName: string
  maxSlotsPerColumn: number
}

const defaultSettings: Settings = {
  theme: 'system',
  searchEngine: 'https://www.google.com/search?q=',
  clock12h: false,
  clockShowSeconds: false,
  clockShowDate: true,
  userName: '',
  maxSlotsPerColumn: 4,
}

export async function getSettings(): Promise<Settings> {
  return new Promise((resolve) => {
    chrome.storage.sync.get('settings', (result) => {
      resolve({ ...defaultSettings, ...(result['settings'] as Partial<Settings> ?? {}) })
    })
  })
}

export async function setSettings(patch: Partial<Settings>): Promise<void> {
  const current = await getSettings()
  return new Promise((resolve) => {
    chrome.storage.sync.set({ settings: { ...current, ...patch } }, resolve)
  })
}

// ── Layout config (slot assignments per orientation) ────────────────────────

export type LandscapeZoneId = 'left' | 'right' | 'center-r0' | 'center-r1' | 'center-r2'
export type PortraitZoneId = 'center-r0' | 'center-r1' | 'center-r2' | 'module-top' | 'module-bottom'
export type ZoneId = LandscapeZoneId | PortraitZoneId

export interface LayoutConfig {
  landscape: Record<LandscapeZoneId, (string | null)[]>
  portrait: Record<PortraitZoneId, (string | null)[]>
}

export const defaultLayout: LayoutConfig = {
  landscape: {
    left: ['clock', 'speed-dial', null, null],
    right: [null, null, null, null],
    'center-r0': [null, null, null, null],
    'center-r1': ['daily-quote', null, null, null],
    'center-r2': [null, null, null, null],
  },
  portrait: {
    'center-r0': [null, null, null, null],
    'center-r1': ['daily-quote', null, null, null],
    'center-r2': [null, null, null, null],
    'module-top': ['clock', 'speed-dial', null],
    'module-bottom': [null, null, null],
  },
}

export async function getLayout(): Promise<LayoutConfig> {
  return new Promise((resolve) => {
    chrome.storage.local.get('layout', (result) => {
      const saved = result['layout'] as Partial<LayoutConfig> | undefined
      if (!saved) { resolve(structuredClone(defaultLayout)); return }
      resolve({
        landscape: { ...defaultLayout.landscape, ...saved.landscape },
        portrait: { ...defaultLayout.portrait, ...saved.portrait },
      })
    })
  })
}

export async function setLayout(layout: LayoutConfig): Promise<void> {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ layout }, () => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message))
      else resolve()
    })
  })
}

// ── Module cache ─────────────────────────────────────────────────────────────

export interface ModuleCache<T> {
  data: T
  fetchedAt: number
}

export async function getModuleCache<T>(moduleId: string): Promise<ModuleCache<T> | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get(`module:${moduleId}:cache`, (result) => {
      resolve((result[`module:${moduleId}:cache`] as ModuleCache<T>) ?? null)
    })
  })
}

export async function setModuleCache<T>(moduleId: string, data: T): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [`module:${moduleId}:cache`]: { data, fetchedAt: Date.now() } }, resolve)
  })
}

// ── Generic helpers ──────────────────────────────────────────────────────────

export async function getLocalItem<T>(key: string): Promise<T | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get(key, (result) => { resolve((result[key] as T) ?? null) })
  })
}

export async function setLocalItem<T>(key: string, value: T): Promise<void> {
  return new Promise((resolve) => { chrome.storage.local.set({ [key]: value }, resolve) })
}

export async function getSyncItem<T>(key: string): Promise<T | null> {
  return new Promise((resolve) => {
    chrome.storage.sync.get(key, (result) => { resolve((result[key] as T) ?? null) })
  })
}

export async function setSyncItem<T>(key: string, value: T): Promise<void> {
  return new Promise((resolve) => { chrome.storage.sync.set({ [key]: value }, resolve) })
}

import { getSettings, setSettings } from '../../lib/storage.ts'
import { applyTheme, resetLayout, applyMaxSlots } from '../layout.ts'
import { uiSection, uiCheckbox, uiTextInput, uiNumberInput, uiDangerBtn } from '../../lib/settings-ui.ts'

export function initSettings(): void {
  const panel = document.getElementById('settings-panel')!
  const openBtn = document.getElementById('settings-btn')!
  const closeBtn = document.getElementById('settings-close')!

  openBtn.addEventListener('click', async () => {
    await renderSettingsContent()
    panel.classList.add('open')
    closeBtn.focus()
  })

  closeBtn.addEventListener('click', () => panel.classList.remove('open'))

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('open')) {
      panel.classList.remove('open')
    }
  })
}

async function renderSettingsContent(): Promise<void> {
  const container = document.getElementById('settings-content')!
  container.innerHTML = ''
  const s = await getSettings()

  container.appendChild(uiSection('Appearance', [
    themePicker(s.theme),
  ]))

  container.appendChild(uiSection('Clock', [
    uiCheckbox('12-hour format', s.clock12h, (v) => setSettings({ clock12h: v })),
    uiCheckbox('Show seconds', s.clockShowSeconds, (v) => setSettings({ clockShowSeconds: v })),
    uiCheckbox('Show date', s.clockShowDate, (v) => setSettings({ clockShowDate: v })),
  ]))

  container.appendChild(uiSection('Greeting', [
    uiTextInput('Your name', s.userName, 'e.g. Roger', (v) => setSettings({ userName: v })),
  ]))

  container.appendChild(uiSection('Search', [
    searchEnginePicker(s.searchEngine),
  ]))

  container.appendChild(uiSection('Layout', [
    uiNumberInput('Max modules per column', s.maxSlotsPerColumn, 1, 10, async (v) => {
      await setSettings({ maxSlotsPerColumn: v })
      applyMaxSlots(v)
    }),
  ]))

  container.appendChild(uiSection('Data', [
    uiDangerBtn('Reset layout to defaults', resetLayout),
  ]))
}

// ── Panel-specific builders ───────────────────────────────────────────────

function themePicker(current: string): HTMLElement {
  const row = document.createElement('div')
  row.style.cssText = 'display:flex;gap:6px;'
  const options = [
    { value: 'system', label: 'System' },
    { value: 'dark', label: 'Dark' },
    { value: 'light', label: 'Light' },
  ] as const

  for (const opt of options) {
    const btn = document.createElement('button')
    btn.textContent = opt.label
    const active = current === opt.value
    btn.style.cssText = `
      flex:1;padding:7px 4px;border-radius:6px;cursor:pointer;font-size:13px;
      font-family:inherit;transition:all 150ms;
      border:1px solid ${active ? 'var(--color-accent)' : 'var(--color-border)'};
      background:${active ? 'var(--color-accent)' : 'var(--color-surface-2)'};
      color:${active ? '#fff' : 'var(--color-text)'};
    `
    btn.addEventListener('click', async () => {
      await setSettings({ theme: opt.value })
      applyTheme(opt.value)
      await renderSettingsContent()
    })
    row.appendChild(btn)
  }
  return row
}

function searchEnginePicker(current: string): HTMLElement {
  const engines = [
    { label: 'Google', url: 'https://www.google.com/search?q=' },
    { label: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
    { label: 'Bing', url: 'https://www.bing.com/search?q=' },
  ]
  const wrap = document.createElement('div')
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;'
  for (const eng of engines) {
    const lbl = document.createElement('label')
    lbl.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;padding:3px 0;'
    const radio = document.createElement('input')
    radio.type = 'radio'
    radio.name = 'search-engine'
    radio.value = eng.url
    radio.checked = current === eng.url
    radio.style.cssText = 'accent-color:var(--color-accent);'
    radio.addEventListener('change', () => { if (radio.checked) setSettings({ searchEngine: eng.url }) })
    lbl.appendChild(radio)
    lbl.appendChild(document.createTextNode(eng.label))
    wrap.appendChild(lbl)
  }
  return wrap
}


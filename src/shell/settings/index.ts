import { getSettings, setSettings, getSyncItem, setSyncItem } from '../../lib/storage.ts'
import { applyTheme, resetLayout, applyMaxSlots } from '../layout.ts'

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

  container.appendChild(section('Appearance', [
    themePicker(s.theme),
  ]))

  container.appendChild(section('Clock', [
    checkbox('12-hour format', s.clock12h, (v) => setSettings({ clock12h: v })),
    checkbox('Show seconds', s.clockShowSeconds, (v) => setSettings({ clockShowSeconds: v })),
    checkbox('Show date', s.clockShowDate, (v) => setSettings({ clockShowDate: v })),
  ]))

  container.appendChild(section('Greeting', [
    textInput('Your name', s.userName, 'e.g. Roger', (v) => setSettings({ userName: v })),
  ]))

  container.appendChild(section('Search', [
    searchEnginePicker(s.searchEngine),
  ]))

  container.appendChild(section('Layout', [
    numberInput('Max modules per column', s.maxSlotsPerColumn, 1, 10, async (v) => {
      await setSettings({ maxSlotsPerColumn: v })
      applyMaxSlots(v)
    }),
  ]))

  const googleClientId = (await getSyncItem<string>('google-client-id')) ?? ''
  container.appendChild(section('Google', [
    textInput('OAuth Client ID', googleClientId, 'paste your client_id here', async (v) => {
      await setSyncItem('google-client-id', v.trim())
    }),
    (() => {
      const hint = document.createElement('p')
      hint.style.cssText = 'font-size:11px;color:var(--color-text-muted);line-height:1.5;margin:4px 0 0;'
      hint.innerHTML =
        'Create a <em>Chrome Extension</em> OAuth app in Google Cloud Console, add your extension ID as an authorized origin. Enables Calendar and Gmail modules.'
      return hint
    })(),
  ]))

  container.appendChild(section('Data', [
    dangerBtn('Reset layout to defaults', resetLayout),
  ]))
}

// ── Section builders ──────────────────────────────────────────────────────

function section(title: string, children: HTMLElement[]): HTMLElement {
  const el = document.createElement('div')
  const h = document.createElement('p')
  h.className = 'settings-section-title'
  h.textContent = title
  el.appendChild(h)
  children.forEach((c) => el.appendChild(c))
  return el
}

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

function checkbox(label: string, checked: boolean, onChange: (v: boolean) => Promise<void>): HTMLElement {
  const el = document.createElement('label')
  el.className = 'settings-row'
  el.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:5px 0;font-size:13px;cursor:pointer;'
  const span = document.createElement('span')
  span.textContent = label
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.checked = checked
  input.style.cssText = 'width:16px;height:16px;accent-color:var(--color-accent);cursor:pointer;'
  input.addEventListener('change', () => onChange(input.checked))
  el.appendChild(span)
  el.appendChild(input)
  return el
}

function textInput(label: string, value: string, placeholder: string, onChange: (v: string) => Promise<void>): HTMLElement {
  const wrap = document.createElement('div')
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:5px;'
  const lbl = document.createElement('label')
  lbl.textContent = label
  lbl.style.cssText = 'font-size:12px;color:var(--color-text-muted);'
  const input = document.createElement('input')
  input.type = 'text'
  input.value = value
  input.placeholder = placeholder
  input.style.cssText = 'padding:7px 10px;border-radius:6px;border:1px solid var(--color-border);background:var(--color-surface-2);color:var(--color-text);font-size:13px;font-family:inherit;outline:none;'
  let timer: ReturnType<typeof setTimeout>
  input.addEventListener('input', () => {
    clearTimeout(timer)
    timer = setTimeout(() => onChange(input.value), 400)
  })
  wrap.appendChild(lbl)
  wrap.appendChild(input)
  return wrap
}

function numberInput(label: string, value: number, min: number, max: number, onChange: (v: number) => Promise<void>): HTMLElement {
  const wrap = document.createElement('div')
  wrap.style.cssText = 'display:flex;align-items:center;justify-content:space-between;font-size:13px;'
  const lbl = document.createElement('span')
  lbl.textContent = label
  const input = document.createElement('input')
  input.type = 'number'
  input.value = String(value)
  input.min = String(min)
  input.max = String(max)
  input.style.cssText = 'width:56px;padding:5px 8px;border-radius:6px;border:1px solid var(--color-border);background:var(--color-surface-2);color:var(--color-text);font-size:13px;font-family:inherit;outline:none;text-align:center;'
  input.addEventListener('change', () => {
    const v = Math.max(min, Math.min(max, Number(input.value)))
    input.value = String(v)
    onChange(v)
  })
  wrap.appendChild(lbl)
  wrap.appendChild(input)
  return wrap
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

function dangerBtn(label: string, onClick: () => Promise<void>): HTMLElement {
  const btn = document.createElement('button')
  btn.textContent = label
  btn.style.cssText = 'padding:8px 12px;border-radius:6px;border:1px solid var(--color-danger);background:none;color:var(--color-danger);cursor:pointer;font-size:13px;font-family:inherit;transition:background 150ms;'
  btn.addEventListener('mouseenter', () => { btn.style.background = 'rgba(224,92,92,0.08)' })
  btn.addEventListener('mouseleave', () => { btn.style.background = 'none' })
  btn.addEventListener('click', onClick)
  return btn
}

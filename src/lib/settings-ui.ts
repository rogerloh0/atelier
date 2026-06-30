// Shared UI helpers for both the global settings panel and module settings panels.

export function uiSection(title: string, children: HTMLElement[]): HTMLElement {
  const el = document.createElement('div')
  const h = document.createElement('p')
  h.className = 'settings-section-title'
  h.textContent = title
  el.appendChild(h)
  children.forEach((c) => el.appendChild(c))
  return el
}

export function uiCheckbox(label: string, checked: boolean, onChange: (v: boolean) => void): HTMLElement {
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

export function uiTextInput(label: string, value: string, placeholder: string, onChange: (v: string) => void): HTMLElement {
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

export function uiNumberInput(label: string, value: number, min: number, max: number, onChange: (v: number) => void): HTMLElement {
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

export function uiDangerBtn(label: string, onClick: () => void): HTMLElement {
  const btn = document.createElement('button')
  btn.textContent = label
  btn.style.cssText = 'padding:8px 12px;border-radius:6px;border:1px solid var(--color-danger);background:none;color:var(--color-danger);cursor:pointer;font-size:13px;font-family:inherit;transition:background 150ms;'
  btn.addEventListener('mouseenter', () => { btn.style.background = 'rgba(224,92,92,0.08)' })
  btn.addEventListener('mouseleave', () => { btn.style.background = 'none' })
  btn.addEventListener('click', onClick)
  return btn
}

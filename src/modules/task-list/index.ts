import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getLocalItem, setLocalItem } from '../../lib/storage.ts'

interface Task {
  id: string
  text: string
  done: boolean
  createdAt: number
}

const KEY = 'tasks'

class TaskListModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'task-list',
    label: 'Tasks',
    icon: '✅',
    defaultEnabled: true,
    defaultPosition: 12,
  }

  private _container: HTMLElement | null = null
  private _tasks: Task[] = []

  render(container: HTMLElement): void {
    this._container = container
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'
    this._load()
  }

  private async _load(): Promise<void> {
    this._tasks = (await getLocalItem<Task[]>(KEY)) ?? []
    this._build()
  }

  private async _save(): Promise<void> {
    await setLocalItem(KEY, this._tasks)
  }

  private _build(): void {
    const c = this._container
    if (!c) return
    c.innerHTML = ''

    // Header
    const header = document.createElement('div')
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;flex-shrink:0;'
    const title = document.createElement('span')
    title.style.cssText = 'font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--color-text-muted);font-weight:600;'
    title.textContent = 'Tasks'
    const clearBtn = document.createElement('button')
    clearBtn.textContent = 'Clear done'
    clearBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:11px;padding:0;font-family:inherit;'
    clearBtn.addEventListener('click', () => this._clearDone())
    header.appendChild(title)
    header.appendChild(clearBtn)
    c.appendChild(header)

    // Task list
    const list = document.createElement('div')
    list.style.cssText = 'flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:2px;'

    if (this._tasks.length === 0) {
      const empty = document.createElement('div')
      empty.style.cssText = 'color:var(--color-text-muted);font-size:12px;padding:4px 0;'
      empty.textContent = 'No tasks yet.'
      list.appendChild(empty)
    } else {
      this._tasks.forEach((task) => {
        const row = document.createElement('label')
        row.style.cssText = 'display:flex;align-items:flex-start;gap:7px;padding:4px 2px;cursor:pointer;border-radius:4px;'
        row.addEventListener('mouseenter', () => { row.style.background = 'var(--color-surface-2)' })
        row.addEventListener('mouseleave', () => { row.style.background = '' })

        const cb = document.createElement('input')
        cb.type = 'checkbox'
        cb.checked = task.done
        cb.style.cssText = 'flex-shrink:0;margin-top:2px;accent-color:var(--color-accent);cursor:pointer;'
        cb.addEventListener('change', () => this._toggle(task.id))

        const text = document.createElement('span')
        text.style.cssText = `font-size:12px;flex:1;min-width:0;word-break:break-word;line-height:1.4;${task.done ? 'text-decoration:line-through;color:var(--color-text-muted);' : ''}`
        text.textContent = task.text

        const del = document.createElement('button')
        del.textContent = '×'
        del.style.cssText = 'flex-shrink:0;background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:14px;line-height:1;padding:0 1px;opacity:0;transition:opacity 150ms;'
        row.addEventListener('mouseenter', () => { del.style.opacity = '1' })
        row.addEventListener('mouseleave', () => { del.style.opacity = '0' })
        del.addEventListener('click', (e) => { e.preventDefault(); this._delete(task.id) })

        row.appendChild(cb)
        row.appendChild(text)
        row.appendChild(del)
        list.appendChild(row)
      })
    }
    c.appendChild(list)

    // Add form
    const form = document.createElement('form')
    form.style.cssText = 'display:flex;gap:6px;margin-top:8px;flex-shrink:0;'
    const input = document.createElement('input')
    input.placeholder = 'Add a task…'
    input.style.cssText = 'flex:1;min-width:0;background:var(--color-surface-2);border:1px solid var(--color-border);border-radius:6px;color:var(--color-text);font-size:12px;padding:5px 8px;outline:none;font-family:inherit;'
    const addBtn = document.createElement('button')
    addBtn.type = 'submit'
    addBtn.textContent = '+'
    addBtn.style.cssText = 'background:var(--color-accent);border:none;color:#fff;border-radius:6px;cursor:pointer;padding:5px 10px;font-size:14px;'
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      const text = input.value.trim()
      if (!text) return
      this._add(text)
      input.value = ''
    })
    form.appendChild(input)
    form.appendChild(addBtn)
    c.appendChild(form)
  }

  private async _add(text: string): Promise<void> {
    this._tasks.push({ id: crypto.randomUUID(), text, done: false, createdAt: Date.now() })
    await this._save()
    this._build()
  }

  private async _toggle(id: string): Promise<void> {
    const task = this._tasks.find((t) => t.id === id)
    if (task) { task.done = !task.done; await this._save(); this._build() }
  }

  private async _delete(id: string): Promise<void> {
    this._tasks = this._tasks.filter((t) => t.id !== id)
    await this._save()
    this._build()
  }

  private async _clearDone(): Promise<void> {
    this._tasks = this._tasks.filter((t) => !t.done)
    await this._save()
    this._build()
  }

  destroy(): void { this._container = null }
}

export const taskListModule: DashboardModule = new TaskListModule()

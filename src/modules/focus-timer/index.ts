import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getLocalItem, setLocalItem } from '../../lib/storage.ts'

interface TimerState {
  phase: 'work' | 'break'
  remaining: number   // seconds left
  isRunning: boolean
  startedAt: number   // Date.now() when tick started, 0 if paused
  sessions: number    // completed work sessions
}

const WORK_SECS = 25 * 60
const BREAK_SECS = 5 * 60
const RADIUS = 38
const CIRC = 2 * Math.PI * RADIUS
const STORAGE_KEY = 'focus-timer'
const RESET_STATE: TimerState = { phase: 'work', remaining: WORK_SECS, isRunning: false, startedAt: 0, sessions: 0 }

class FocusTimerModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'focus-timer',
    label: 'Focus Timer',
    icon: '⏱',
    defaultEnabled: true,
    defaultPosition: 5,
  }

  private _state: TimerState = { ...RESET_STATE }
  private _tickId: ReturnType<typeof setInterval> | null = null
  private _ringEl: SVGCircleElement | null = null
  private _timeEl: HTMLElement | null = null
  private _phaseEl: HTMLElement | null = null
  private _playBtn: HTMLElement | null = null
  private _sessionsEl: HTMLElement | null = null

  render(container: HTMLElement): void {
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:10px;'

    getLocalItem<TimerState>(STORAGE_KEY).then((saved) => {
      if (saved) {
        this._state = saved
        if (this._state.isRunning && this._state.startedAt > 0) {
          const elapsed = Math.floor((Date.now() - this._state.startedAt) / 1000)
          this._state.remaining = Math.max(0, this._state.remaining - elapsed)
          if (this._state.remaining === 0) this._advance()
        }
      }
      this._buildUI(container)
      if (this._state.isRunning) this._startTick()
    })
  }

  private _buildUI(container: HTMLElement): void {
    container.innerHTML = ''

    // Ring
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('width', '100')
    svg.setAttribute('height', '100')
    svg.setAttribute('viewBox', '0 0 100 100')
    svg.style.transform = 'rotate(-90deg)'

    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    bg.setAttribute('cx', '50'); bg.setAttribute('cy', '50'); bg.setAttribute('r', String(RADIUS))
    bg.setAttribute('fill', 'none'); bg.setAttribute('stroke', 'var(--color-border)'); bg.setAttribute('stroke-width', '5')

    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    ring.setAttribute('cx', '50'); ring.setAttribute('cy', '50'); ring.setAttribute('r', String(RADIUS))
    ring.setAttribute('fill', 'none'); ring.setAttribute('stroke-width', '5'); ring.setAttribute('stroke-linecap', 'round')
    ring.setAttribute('stroke-dasharray', String(CIRC))
    this._ringEl = ring
    svg.appendChild(bg); svg.appendChild(ring)

    const ringWrap = document.createElement('div')
    ringWrap.style.cssText = 'position:relative;width:100px;height:100px;flex-shrink:0;'
    ringWrap.appendChild(svg)

    const centerLabel = document.createElement('div')
    centerLabel.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;'

    const timeEl = document.createElement('div')
    timeEl.style.cssText = 'font-size:20px;font-weight:300;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;'
    this._timeEl = timeEl

    const phaseEl = document.createElement('div')
    phaseEl.style.cssText = 'font-size:10px;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.06em;'
    this._phaseEl = phaseEl

    centerLabel.appendChild(timeEl); centerLabel.appendChild(phaseEl)
    ringWrap.appendChild(centerLabel)
    container.appendChild(ringWrap)

    // Controls
    const controls = document.createElement('div')
    controls.style.cssText = 'display:flex;gap:8px;align-items:center;'

    const resetBtn = this._iconBtn('↺', 28, 'Reset')
    resetBtn.addEventListener('click', () => this._reset())

    const playBtn = document.createElement('button')
    playBtn.style.cssText = 'background:var(--color-accent);border:none;color:#fff;border-radius:50%;width:36px;height:36px;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center;'
    playBtn.addEventListener('click', () => this._togglePlay())
    this._playBtn = playBtn

    const skipBtn = this._iconBtn('⏭', 28, 'Skip phase')
    skipBtn.addEventListener('click', () => this._advance())

    controls.appendChild(resetBtn); controls.appendChild(playBtn); controls.appendChild(skipBtn)
    container.appendChild(controls)

    const sessionsEl = document.createElement('div')
    sessionsEl.style.cssText = 'font-size:11px;color:var(--color-text-muted);'
    this._sessionsEl = sessionsEl
    container.appendChild(sessionsEl)

    this._updateDisplay()
  }

  private _iconBtn(text: string, size: number, title: string): HTMLButtonElement {
    const btn = document.createElement('button')
    btn.textContent = text
    btn.title = title
    btn.style.cssText = `background:none;border:1px solid var(--color-border);color:var(--color-text-muted);border-radius:50%;width:${size}px;height:${size}px;cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;`
    return btn
  }

  private _updateDisplay(): void {
    const { remaining, phase, isRunning, sessions } = this._state
    const total = phase === 'work' ? WORK_SECS : BREAK_SECS
    const offset = CIRC * (1 - remaining / total)

    if (this._ringEl) {
      this._ringEl.setAttribute('stroke-dashoffset', String(offset))
      this._ringEl.setAttribute('stroke', phase === 'break' ? 'var(--color-success)' : 'var(--color-accent)')
    }
    if (this._timeEl) {
      const m = Math.floor(remaining / 60).toString().padStart(2, '0')
      const s = (remaining % 60).toString().padStart(2, '0')
      this._timeEl.textContent = `${m}:${s}`
    }
    if (this._phaseEl) this._phaseEl.textContent = phase === 'work' ? 'Focus' : 'Break'
    if (this._playBtn) this._playBtn.textContent = isRunning ? '⏸' : '▶'
    if (this._sessionsEl) {
      this._sessionsEl.textContent = sessions > 0
        ? `${sessions} session${sessions !== 1 ? 's' : ''} done`
        : 'Ready to focus'
    }
  }

  private _togglePlay(): void {
    if (this._state.isRunning) {
      this._stopTick()
      this._state.isRunning = false
      this._state.startedAt = 0
    } else {
      this._state.isRunning = true
      this._state.startedAt = Date.now()
      this._startTick()
    }
    this._save()
    this._updateDisplay()
  }

  private _startTick(): void {
    if (this._tickId) return
    this._tickId = setInterval(() => {
      this._state.remaining = Math.max(0, this._state.remaining - 1)
      if (this._state.remaining === 0) {
        this._chime()
        this._advance()
      } else {
        this._save()
        this._updateDisplay()
      }
    }, 1000)
  }

  private _stopTick(): void {
    if (this._tickId) { clearInterval(this._tickId); this._tickId = null }
  }

  private _advance(): void {
    this._stopTick()
    if (this._state.phase === 'work') {
      this._state.sessions++
      this._state.phase = 'break'
      this._state.remaining = BREAK_SECS
    } else {
      this._state.phase = 'work'
      this._state.remaining = WORK_SECS
    }
    this._state.isRunning = false
    this._state.startedAt = 0
    this._save()
    this._updateDisplay()
  }

  private _reset(): void {
    this._stopTick()
    this._state = { ...RESET_STATE }
    this._save()
    this._updateDisplay()
  }

  private _save(): void {
    setLocalItem(STORAGE_KEY, this._state)
  }

  private _chime(): void {
    try {
      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.3, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5)
      osc.start()
      osc.stop(ctx.currentTime + 1.5)
    } catch { /* AudioContext unavailable */ }
  }

  destroy(): void {
    this._stopTick()
    this._ringEl = null
    this._timeEl = null
    this._phaseEl = null
    this._playBtn = null
    this._sessionsEl = null
  }
}

export const focusTimerModule: DashboardModule = new FocusTimerModule()

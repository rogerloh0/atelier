import type { DashboardModule, ModuleMeta } from '../_base.ts'
import { getLocalItem, setLocalItem } from '../../lib/storage.ts'

interface WeatherCache {
  city: string
  lat: number
  lon: number
  temp: number
  feelsLike: number
  humidity: number
  windSpeed: number
  weatherCode: number
  fetchedAt: number
}

const CACHE_KEY = 'weather-cache'
const CITY_KEY = 'weather-city'
const CACHE_TTL = 30 * 60 * 1000

const WMO: Record<number, { label: string; emoji: string }> = {
  0:  { label: 'Clear sky',        emoji: '☀️'  },
  1:  { label: 'Mainly clear',     emoji: '🌤️' },
  2:  { label: 'Partly cloudy',    emoji: '⛅'  },
  3:  { label: 'Overcast',         emoji: '☁️'  },
  45: { label: 'Foggy',            emoji: '🌫️' },
  48: { label: 'Icy fog',          emoji: '🌫️' },
  51: { label: 'Light drizzle',    emoji: '🌦️' },
  53: { label: 'Drizzle',          emoji: '🌦️' },
  55: { label: 'Heavy drizzle',    emoji: '🌧️' },
  61: { label: 'Light rain',       emoji: '🌧️' },
  63: { label: 'Rain',             emoji: '🌧️' },
  65: { label: 'Heavy rain',       emoji: '🌧️' },
  71: { label: 'Light snow',       emoji: '🌨️' },
  73: { label: 'Snow',             emoji: '❄️'  },
  75: { label: 'Heavy snow',       emoji: '❄️'  },
  80: { label: 'Showers',          emoji: '🌦️' },
  81: { label: 'Heavy showers',    emoji: '🌧️' },
  82: { label: 'Violent showers',  emoji: '🌧️' },
  85: { label: 'Snow showers',     emoji: '🌨️' },
  86: { label: 'Heavy snow showers', emoji: '❄️' },
  95: { label: 'Thunderstorm',     emoji: '⛈️' },
  96: { label: 'Thunderstorm',     emoji: '⛈️' },
  99: { label: 'Severe storm',     emoji: '⛈️' },
}

function wmo(code: number) {
  return WMO[code] ?? { label: 'Unknown', emoji: '🌡️' }
}

async function fetchWeatherAt(lat: number, lon: number): Promise<Omit<WeatherCache, 'city' | 'fetchedAt'>> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m',
    wind_speed_unit: 'kmh',
  })
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`)
  if (!res.ok) throw new Error('Weather fetch failed')
  const json = await res.json()
  const c = json.current
  return {
    lat, lon,
    temp: Math.round(c.temperature_2m),
    feelsLike: Math.round(c.apparent_temperature),
    humidity: c.relative_humidity_2m,
    windSpeed: Math.round(c.wind_speed_10m),
    weatherCode: c.weather_code,
  }
}

async function geocode(city: string): Promise<{ lat: number; lon: number; name: string } | null> {
  const params = new URLSearchParams({ name: city, count: '1', language: 'en', format: 'json' })
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`)
  const json = await res.json()
  const r = json.results?.[0]
  if (!r) return null
  return { lat: r.latitude, lon: r.longitude, name: `${r.name}, ${r.country_code}` }
}

class WeatherModule implements DashboardModule {
  meta: ModuleMeta = {
    id: 'weather',
    label: 'Weather',
    icon: '🌤️',
    defaultEnabled: true,
    defaultPosition: 7,
  }

  private _container: HTMLElement | null = null

  render(container: HTMLElement): void {
    this._container = container
    container.innerHTML = ''
    container.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;'
    this._init()
  }

  private async _init(): Promise<void> {
    const cache = await getLocalItem<WeatherCache>(CACHE_KEY)
    if (cache && Date.now() - cache.fetchedAt < CACHE_TTL) {
      this._render(cache); return
    }
    const savedCity = await getLocalItem<string>(CITY_KEY)
    if (savedCity) {
      this._fetchByCity(savedCity); return
    }
    this._fetchByGeo()
  }

  private _fetchByGeo(): void {
    this._showLoading('Detecting location…')
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const weather = await fetchWeatherAt(coords.latitude, coords.longitude)
          const cache: WeatherCache = { ...weather, city: 'Current location', fetchedAt: Date.now() }
          await setLocalItem(CACHE_KEY, cache)
          this._render(cache)
        } catch {
          this._showError()
        }
      },
      () => this._showCitySearch(),
      { timeout: 8000 }
    )
  }

  private async _fetchByCity(city: string): Promise<void> {
    this._showLoading(`Loading ${city}…`)
    try {
      const geo = await geocode(city)
      if (!geo) { this._showError('City not found'); return }
      const weather = await fetchWeatherAt(geo.lat, geo.lon)
      const cache: WeatherCache = { ...weather, city: geo.name, fetchedAt: Date.now() }
      await setLocalItem(CACHE_KEY, cache)
      await setLocalItem(CITY_KEY, city)
      this._render(cache)
    } catch {
      this._showError()
    }
  }

  private _render(w: WeatherCache): void {
    const c = this._container
    if (!c) return
    c.innerHTML = ''

    const cond = wmo(w.weatherCode)

    const top = document.createElement('div')
    top.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:8px;'

    const left = document.createElement('div')

    const tempRow = document.createElement('div')
    tempRow.style.cssText = 'display:flex;align-items:baseline;gap:6px;'

    const emoji = document.createElement('span')
    emoji.style.cssText = 'font-size:28px;line-height:1;'
    emoji.textContent = cond.emoji

    const temp = document.createElement('span')
    temp.style.cssText = 'font-size:32px;font-weight:200;letter-spacing:-0.02em;line-height:1;'
    temp.textContent = `${w.temp}°C`

    tempRow.appendChild(emoji)
    tempRow.appendChild(temp)

    const condLabel = document.createElement('div')
    condLabel.style.cssText = 'font-size:12px;color:var(--color-text-muted);margin-top:4px;'
    condLabel.textContent = cond.label

    const city = document.createElement('div')
    city.style.cssText = 'font-size:11px;color:var(--color-text-muted);margin-top:2px;'
    city.textContent = w.city

    left.appendChild(tempRow)
    left.appendChild(condLabel)
    left.appendChild(city)

    const changeBtn = document.createElement('button')
    changeBtn.textContent = '✎'
    changeBtn.title = 'Change city'
    changeBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:14px;padding:2px;'
    changeBtn.addEventListener('click', () => this._showCitySearch())

    top.appendChild(left)
    top.appendChild(changeBtn)
    c.appendChild(top)

    const details = document.createElement('div')
    details.style.cssText = 'display:flex;gap:12px;flex-wrap:wrap;'

    const makeDetail = (label: string, value: string) => {
      const d = document.createElement('div')
      d.style.cssText = 'font-size:12px;'
      d.innerHTML = `<span style="color:var(--color-text-muted)">${label}</span> <span>${value}</span>`
      return d
    }

    details.appendChild(makeDetail('Feels', `${w.feelsLike}°`))
    details.appendChild(makeDetail('Humidity', `${w.humidity}%`))
    details.appendChild(makeDetail('Wind', `${w.windSpeed} km/h`))
    c.appendChild(details)

    const age = Math.round((Date.now() - w.fetchedAt) / 60000)
    const footer = document.createElement('div')
    footer.style.cssText = 'margin-top:auto;padding-top:6px;font-size:10px;color:var(--color-text-muted);display:flex;justify-content:space-between;align-items:center;'
    footer.innerHTML = `<span>Updated ${age < 1 ? 'just now' : `${age}m ago`}</span>`
    const refreshBtn = document.createElement('button')
    refreshBtn.textContent = '↻'
    refreshBtn.title = 'Refresh'
    refreshBtn.style.cssText = 'background:none;border:none;color:var(--color-text-muted);cursor:pointer;font-size:13px;padding:0;'
    refreshBtn.addEventListener('click', async () => {
      const city = await getLocalItem<string>(CITY_KEY)
      if (city) this._fetchByCity(city)
      else this._fetchByGeo()
    })
    footer.appendChild(refreshBtn)
    c.appendChild(footer)
  }

  private _showLoading(msg = 'Loading…'): void {
    const c = this._container
    if (!c) return
    c.innerHTML = `<div style="color:var(--color-text-muted);font-size:13px;margin:auto;">${msg}</div>`
  }

  private _showError(msg = 'Could not load weather'): void {
    const c = this._container
    if (!c) return
    c.innerHTML = ''
    const wrap = document.createElement('div')
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:8px;margin:auto;text-align:center;'
    const msg_ = document.createElement('div')
    msg_.style.cssText = 'font-size:12px;color:var(--color-text-muted);'
    msg_.textContent = msg
    const retry = document.createElement('button')
    retry.textContent = 'Retry'
    retry.style.cssText = 'background:none;border:1px solid var(--color-border);color:var(--color-text-muted);border-radius:6px;cursor:pointer;font-size:12px;padding:4px 10px;'
    retry.addEventListener('click', () => this._showCitySearch())
    wrap.appendChild(msg_)
    wrap.appendChild(retry)
    c.appendChild(wrap)
  }

  private _showCitySearch(): void {
    const c = this._container
    if (!c) return
    c.innerHTML = ''

    const wrap = document.createElement('div')
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin:auto;width:100%;'

    const label = document.createElement('div')
    label.style.cssText = 'font-size:12px;color:var(--color-text-muted);'
    label.textContent = 'Enter a city name to get weather'

    const row = document.createElement('div')
    row.style.cssText = 'display:flex;gap:4px;'

    const input = document.createElement('input')
    input.placeholder = 'e.g. Taipei'
    input.style.cssText = 'flex:1;min-width:0;background:var(--color-surface-2);border:1px solid var(--color-border);border-radius:6px;color:var(--color-text);font-size:13px;padding:6px 10px;outline:none;font-family:inherit;'

    const btn = document.createElement('button')
    btn.textContent = 'Go'
    btn.style.cssText = 'background:var(--color-accent);border:none;color:#fff;border-radius:6px;cursor:pointer;padding:6px 12px;font-size:13px;'

    const search = () => {
      const city = input.value.trim()
      if (city) this._fetchByCity(city)
    }
    btn.addEventListener('click', search)
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') search() })

    row.appendChild(input)
    row.appendChild(btn)
    wrap.appendChild(label)
    wrap.appendChild(row)
    c.appendChild(wrap)
    input.focus()
  }

  destroy(): void {
    this._container = null
  }
}

export const weatherModule: DashboardModule = new WeatherModule()

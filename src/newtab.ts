import { initLayout } from './shell/layout.ts'
import { initEditMode } from './shell/edit-mode.ts'
import { initSettings } from './shell/settings/index.ts'
import { renderGreetingArea } from './modules/daily-quote/index.ts'
import { clockModule } from './modules/clock/index.ts'
import { speedDialModule } from './modules/speed-dial/index.ts'
import { dailyQuoteModule } from './modules/daily-quote/index.ts'
import { habitTrackerModule } from './modules/habit-tracker/index.ts'
import { focusTimerModule } from './modules/focus-timer/index.ts'
import { worldClockModule } from './modules/world-clock/index.ts'
import { weatherModule } from './modules/weather/index.ts'
import { rssFeedModule } from './modules/rss-feed/index.ts'
import { cryptoTickerModule } from './modules/crypto-ticker/index.ts'
import { recentlyClosedModule } from './modules/recently-closed/index.ts'
import { bookmarksModule } from './modules/bookmarks/index.ts'
import { taskListModule } from './modules/task-list/index.ts'
import { quickNoteModule } from './modules/quick-note/index.ts'
import { systemStatusModule } from './modules/system-status/index.ts'
import { googleCalendarModule } from './modules/google-calendar/index.ts'
import { gmailModule } from './modules/gmail/index.ts'
import type { DashboardModule } from './modules/_base.ts'

const allModules: DashboardModule[] = [
  clockModule,
  speedDialModule,
  dailyQuoteModule,
  habitTrackerModule,
  focusTimerModule,
  worldClockModule,
  weatherModule,
  rssFeedModule,
  cryptoTickerModule,
  recentlyClosedModule,
  bookmarksModule,
  taskListModule,
  quickNoteModule,
  systemStatusModule,
  googleCalendarModule,
  gmailModule,
]

async function init() {
  await initLayout(allModules)
  initEditMode(allModules)
  initSettings()
  await renderGreetingArea()
}

init()

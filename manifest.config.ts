import { defineManifest } from '@crxjs/vite-plugin'

export default defineManifest({
  manifest_version: 3,
  name: 'Dashboard — New Tab',
  version: '0.1.0',
  description: 'A modular personal dashboard for your new tab page.',
  permissions: ['storage', 'sessions', 'bookmarks', 'identity', 'system.cpu', 'system.memory', 'system.storage'],
  host_permissions: [
    'https://api.open-meteo.com/*',
    'https://geocoding-api.open-meteo.com/*',
    'https://api.coingecko.com/*',
    'https://www.googleapis.com/*',
    'https://accounts.google.com/*',
    'https://oauth2.googleapis.com/*',
    'https://*/*',
  ],
  chrome_url_overrides: {
    newtab: 'newtab.html',
  },
  icons: {
    '16': 'icons/icon16.png',
    '48': 'icons/icon48.png',
    '128': 'icons/icon128.png',
  },
})

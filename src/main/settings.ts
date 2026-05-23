import Store from 'electron-store'
import type { AppSettings, ThemeMode } from '../shared/types'

const defaults: AppSettings = {
  theme: 'dark',
  autostart: false,
  adapterByApp: {}
}

// electron-store persists to %APPDATA%/<app>/config.json by default.
const store = new Store<AppSettings>({ name: 'config', defaults })

export function getSettings(): AppSettings {
  return {
    theme: store.get('theme'),
    autostart: store.get('autostart'),
    adapterByApp: store.get('adapterByApp')
  }
}

export function setTheme(theme: ThemeMode): AppSettings {
  store.set('theme', theme)
  return getSettings()
}

export function setAutostartFlag(enabled: boolean): AppSettings {
  store.set('autostart', enabled)
  return getSettings()
}

/** Pins (or clears, when adapterIp is empty) the adapter chosen for an app. */
export function setAppAdapter(appName: string, adapterIp: string): AppSettings {
  const map = { ...store.get('adapterByApp') }
  if (adapterIp) {
    map[appName] = adapterIp
  } else {
    delete map[appName]
  }
  store.set('adapterByApp', map)
  return getSettings()
}

export function getAppAdapter(appName: string): string | undefined {
  return store.get('adapterByApp')[appName]
}

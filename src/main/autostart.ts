import { app } from 'electron'

/**
 * Toggles "launch on Windows startup" via the login-item registry entry
 * (Electron writes HKCU\...\Run). openAsHidden keeps the window from flashing
 * on boot.
 */
export function applyAutostart(enabled: boolean): void {
  app.setLoginItemSettings({
    openAtLogin: enabled,
    openAsHidden: true,
    path: process.execPath,
    args: ['--hidden']
  })
}

export function isAutostartEnabled(): boolean {
  return app.getLoginItemSettings().openAtLogin
}

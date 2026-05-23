import { app, shell, BrowserWindow, ipcMain, nativeTheme } from 'electron'
import { join } from 'path'
import { getNetworkProcesses } from './network'
import { getAdapters } from './adapters'
import { rebindProcess } from './forcebindip'
import {
  getSettings,
  setTheme,
  setAutostartFlag,
  setAppAdapter
} from './settings'
import { applyAutostart } from './autostart'
import type { RebindRequest, ThemeMode } from '../shared/types'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 820,
    minHeight: 520,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#15161a',
    title: 'Ethernet Switcher',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  const startHidden = process.argv.includes('--hidden')
  mainWindow.on('ready-to-show', () => {
    if (!startHidden) mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpc(): void {
  ipcMain.handle('processes:list', () => getNetworkProcesses())
  ipcMain.handle('adapters:list', () => getAdapters())
  ipcMain.handle('process:rebind', (_e, req: RebindRequest) => rebindProcess(req))

  ipcMain.handle('settings:get', () => getSettings())

  ipcMain.handle('settings:setTheme', (_e, theme: ThemeMode) => {
    const next = setTheme(theme)
    nativeTheme.themeSource = theme
    return next
  })

  ipcMain.handle('settings:setAutostart', (_e, enabled: boolean) => {
    applyAutostart(enabled)
    return setAutostartFlag(enabled)
  })

  ipcMain.handle('settings:setAppAdapter', (_e, appName: string, adapterIp: string) =>
    setAppAdapter(appName, adapterIp)
  )
}

app.whenReady().then(() => {
  const settings = getSettings()
  nativeTheme.themeSource = settings.theme
  // Keep the OS autostart entry in sync with the stored preference.
  applyAutostart(settings.autostart)

  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

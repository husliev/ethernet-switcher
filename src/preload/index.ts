import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppSettings,
  ExposedApi,
  NetworkAdapter,
  NetworkProcess,
  RebindRequest,
  RebindResult,
  ThemeMode
} from '../shared/types'

const api: ExposedApi = {
  getProcesses: (): Promise<NetworkProcess[]> => ipcRenderer.invoke('processes:list'),
  getAdapters: (): Promise<NetworkAdapter[]> => ipcRenderer.invoke('adapters:list'),
  rebindProcess: (req: RebindRequest): Promise<RebindResult> =>
    ipcRenderer.invoke('process:rebind', req),
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  setTheme: (theme: ThemeMode): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:setTheme', theme),
  setAutostart: (enabled: boolean): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:setAutostart', enabled),
  setAppAdapter: (appName: string, adapterIp: string): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:setAppAdapter', appName, adapterIp)
}

contextBridge.exposeInMainWorld('api', api)

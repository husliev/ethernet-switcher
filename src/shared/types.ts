export type ThemeMode = 'dark' | 'light'

export interface NetworkAdapter {
  /** Friendly interface name, e.g. "Ethernet" / "Wi-Fi". */
  name: string
  /** IPv4 address assigned to the adapter. */
  ip: string
  mac: string
}

export interface NetworkProcess {
  pid: number
  name: string
  /** Absolute path to the executable, when resolvable. */
  path: string | null
  /** PNG icon as a data URL, when extractable. */
  icon: string | null
  /** Round-trip latency in ms, or null when not measured yet. */
  ping: number | null
  /** Download speed in KB/s. */
  rxSpeed: number
  /** Upload speed in KB/s. */
  txSpeed: number
  /** Local IP the process is currently bound to (best effort). */
  adapter: string
  /** Distinct remote IPs the process is talking to. */
  remoteAddresses: string[]
}

export interface AppSettings {
  theme: ThemeMode
  autostart: boolean
  /** Map of executable name -> adapter IP the user pinned it to. */
  adapterByApp: Record<string, string>
}

export interface RebindRequest {
  pid: number
  processName: string
  /** IP of the adapter to bind the relaunched process to. */
  adapterIp: string
}

export interface RebindResult {
  ok: boolean
  message: string
}

/** Shape exposed on window.api by the preload bridge. */
export interface ExposedApi {
  getProcesses: () => Promise<NetworkProcess[]>
  getAdapters: () => Promise<NetworkAdapter[]>
  rebindProcess: (req: RebindRequest) => Promise<RebindResult>
  getSettings: () => Promise<AppSettings>
  setTheme: (theme: ThemeMode) => Promise<AppSettings>
  setAutostart: (enabled: boolean) => Promise<AppSettings>
  setAppAdapter: (appName: string, adapterIp: string) => Promise<AppSettings>
}

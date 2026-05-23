import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  AppSettings,
  NetworkAdapter,
  NetworkProcess,
  ThemeMode
} from '../../shared/types'
import { ProcessTable } from './components/ProcessTable'
import { Settings } from './components/Settings'

const POLL_MS = 1000

interface Toast {
  text: string
  kind: 'ok' | 'err'
}

function App(): JSX.Element {
  const [processes, setProcesses] = useState<NetworkProcess[]>([])
  const [adapters, setAdapters] = useState<NetworkAdapter[]>([])
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState<Toast | null>(null)
  const [lastUpdate, setLastUpdate] = useState<number | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Load persisted settings once and apply the theme.
  useEffect(() => {
    window.api.getSettings().then((s) => {
      setSettings(s)
      document.documentElement.dataset.theme = s.theme
    })
  }, [])

  // Poll processes + adapters every second.
  useEffect(() => {
    let cancelled = false
    const tick = async (): Promise<void> => {
      try {
        const [procs, adps] = await Promise.all([
          window.api.getProcesses(),
          window.api.getAdapters()
        ])
        if (cancelled) return
        setProcesses(procs)
        setAdapters(adps)
        setLastUpdate(Date.now())
      } catch {
        /* transient PowerShell failures are ignored; next tick retries */
      }
    }
    tick()
    const id = setInterval(tick, POLL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const flash = useCallback((text: string, kind: 'ok' | 'err') => {
    setToast({ text, kind })
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 4000)
  }, [])

  const handleSelectAdapter = useCallback(
    async (proc: NetworkProcess, adapterIp: string) => {
      // Persist the choice immediately so it survives restarts.
      const updated = await window.api.setAppAdapter(proc.name, adapterIp)
      setSettings(updated)

      if (!adapterIp) {
        flash(`Привязка для ${proc.name} сброшена.`, 'ok')
        return
      }

      setBusy((prev) => new Set(prev).add(proc.name))
      const res = await window.api.rebindProcess({
        pid: proc.pid,
        processName: proc.name,
        adapterIp
      })
      flash(res.message, res.ok ? 'ok' : 'err')
      setBusy((prev) => {
        const next = new Set(prev)
        next.delete(proc.name)
        return next
      })
    },
    [flash]
  )

  const handleTheme = useCallback(async (theme: ThemeMode) => {
    const updated = await window.api.setTheme(theme)
    setSettings(updated)
    document.documentElement.dataset.theme = theme
  }, [])

  const handleAutostart = useCallback(async (enabled: boolean) => {
    const updated = await window.api.setAutostart(enabled)
    setSettings(updated)
  }, [])

  return (
    <div className="app">
      <div className="topbar">
        <h1>Ethernet Switcher</h1>
        <span className="status">
          {lastUpdate
            ? `${processes.length} процессов • обновлено ${new Date(
                lastUpdate
              ).toLocaleTimeString()}`
            : 'Загрузка…'}
        </span>
        <button className="icon-btn" onClick={() => setShowSettings(true)}>
          Настройки
        </button>
      </div>

      <div className="content">
        <ProcessTable
          processes={processes}
          adapters={adapters}
          pinned={settings?.adapterByApp ?? {}}
          busy={busy}
          onSelectAdapter={handleSelectAdapter}
        />
      </div>

      {showSettings && settings && (
        <Settings
          settings={settings}
          onClose={() => setShowSettings(false)}
          onThemeChange={handleTheme}
          onAutostartChange={handleAutostart}
        />
      )}

      {toast && <div className={`toast ${toast.kind}`}>{toast.text}</div>}
    </div>
  )
}

export default App

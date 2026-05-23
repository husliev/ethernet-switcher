import { execFile } from 'child_process'
import { app } from 'electron'
import { runPowerShell } from './powershell'
import { getAdapters } from './adapters'
import type { NetworkProcess } from '../shared/types'

interface RawConn {
  OwningProcess: number
  LocalAddress: string
  RemoteAddress: string
}
interface RawProc {
  Id: number
  ProcessName: string
  Path: string | null
}
interface RawPerf {
  IDProcess: number
  IOReadBytesPersec: number
  IOWriteBytesPersec: number
}
interface Snapshot {
  conns: RawConn[]
  procs: RawProc[]
  perf: RawPerf[]
}

const SNAPSHOT_SCRIPT = `
$conns = Get-NetTCPConnection -State Established -ErrorAction SilentlyContinue | Select-Object OwningProcess,LocalAddress,RemoteAddress
$procs = Get-Process -ErrorAction SilentlyContinue | Select-Object Id,ProcessName,Path
$perf  = Get-CimInstance Win32_PerfRawData_PerfProc_Process -ErrorAction SilentlyContinue | Select-Object IDProcess,IOReadBytesPersec,IOWriteBytesPersec
[pscustomobject]@{ conns = @($conns); procs = @($procs); perf = @($perf) } | ConvertTo-Json -Depth 4 -Compress
`

const LOOPBACK = new Set(['127.0.0.1', '::1', '0.0.0.0', '::', ''])

// Cumulative IO byte counters from the previous sample, keyed by pid.
const lastPerf = new Map<number, { read: number; write: number; time: number }>()
const pingCache = new Map<string, { ping: number | null; ts: number }>()
const iconCache = new Map<string, string | null>()

const PING_TTL = 5000

function toArray<T>(value: T | T[] | undefined | null): T[] {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
}

function mostCommon(values: string[]): string | undefined {
  const counts = new Map<string, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: string | undefined
  let bestCount = 0
  for (const [v, c] of counts) {
    if (c > bestCount) {
      best = v
      bestCount = c
    }
  }
  return best
}

async function getIcon(path: string | null): Promise<string | null> {
  if (!path) return null
  if (iconCache.has(path)) return iconCache.get(path) ?? null
  try {
    const img = await app.getFileIcon(path, { size: 'small' })
    const dataUrl = img.isEmpty() ? null : img.toDataURL()
    iconCache.set(path, dataUrl)
    return dataUrl
  } catch {
    iconCache.set(path, null)
    return null
  }
}

/** Pings an IPv4 host once; caches the result to bound how often we shell out. */
function pingHost(ip: string): void {
  const cached = pingCache.get(ip)
  if (cached && Date.now() - cached.ts < PING_TTL) return
  // Mark as in-flight so we don't spawn duplicates within the TTL window.
  pingCache.set(ip, { ping: cached?.ping ?? null, ts: Date.now() })

  execFile(
    'ping',
    ['-n', '1', '-w', '1000', ip],
    { windowsHide: true, timeout: 2000 },
    (error, stdout) => {
      let ping: number | null = null
      if (!error) {
        const m = /[=<](\d+)\s*ms/i.exec(stdout)
        if (m) ping = Number(m[1])
      }
      pingCache.set(ip, { ping, ts: Date.now() })
    }
  )
}

function adapterLabelFor(localAddresses: string[]): string {
  const adapters = getAdapters()
  const local = localAddresses.find((a) => !LOOPBACK.has(a))
  if (!local) return 'Auto'
  const match = adapters.find((a) => a.ip === local)
  return match ? match.name : local
}

/**
 * Builds the live list of internet-using processes: every process with at least
 * one established TCP connection to a non-loopback remote host. Speeds are
 * derived from the delta of cumulative IO byte counters between samples.
 */
export async function getNetworkProcesses(): Promise<NetworkProcess[]> {
  if (process.platform !== 'win32') return []

  const raw = await runPowerShell(SNAPSHOT_SCRIPT)
  let snap: Snapshot
  try {
    snap = JSON.parse(raw.trim())
  } catch {
    return []
  }

  const conns = toArray(snap.conns)
  const procs = toArray(snap.procs)
  const perf = toArray(snap.perf)
  const now = Date.now()

  const procById = new Map<number, RawProc>()
  for (const p of procs) procById.set(p.Id, p)

  const perfById = new Map<number, RawPerf>()
  for (const p of perf) perfById.set(p.IDProcess, p)

  // Aggregate connections per owning pid.
  const remoteByPid = new Map<number, string[]>()
  const localByPid = new Map<number, string[]>()
  for (const c of conns) {
    if (LOOPBACK.has(c.RemoteAddress)) continue
    if (!remoteByPid.has(c.OwningProcess)) {
      remoteByPid.set(c.OwningProcess, [])
      localByPid.set(c.OwningProcess, [])
    }
    remoteByPid.get(c.OwningProcess)!.push(c.RemoteAddress)
    localByPid.get(c.OwningProcess)!.push(c.LocalAddress)
  }

  const result: NetworkProcess[] = []

  for (const [pid, remotes] of remoteByPid) {
    const proc = procById.get(pid)
    if (!proc) continue

    const uniqueRemotes = Array.from(new Set(remotes))
    const locals = localByPid.get(pid) ?? []

    // Speed from cumulative IO byte deltas.
    let rxSpeed = 0
    let txSpeed = 0
    const pf = perfById.get(pid)
    if (pf) {
      const prev = lastPerf.get(pid)
      if (prev) {
        const dt = (now - prev.time) / 1000
        if (dt > 0) {
          rxSpeed = Math.max(0, (pf.IOReadBytesPersec - prev.read) / dt / 1024)
          txSpeed = Math.max(0, (pf.IOWriteBytesPersec - prev.write) / dt / 1024)
        }
      }
      lastPerf.set(pid, {
        read: pf.IOReadBytesPersec,
        write: pf.IOWriteBytesPersec,
        time: now
      })
    }

    // Ping the busiest remote endpoint (async; reflected next refresh).
    const target = mostCommon(uniqueRemotes)
    let ping: number | null = null
    if (target) {
      pingHost(target)
      ping = pingCache.get(target)?.ping ?? null
    }

    const icon = await getIcon(proc.Path)

    result.push({
      pid,
      name: proc.ProcessName,
      path: proc.Path,
      icon,
      ping,
      rxSpeed: Math.round(rxSpeed * 10) / 10,
      txSpeed: Math.round(txSpeed * 10) / 10,
      adapter: adapterLabelFor(locals),
      remoteAddresses: uniqueRemotes
    })
  }

  // Drop stale perf entries for processes that disappeared.
  for (const pid of lastPerf.keys()) {
    if (!remoteByPid.has(pid)) lastPerf.delete(pid)
  }

  // Stable alphabetical order so rows never jump around between refreshes.
  result.sort((a, b) => a.name.localeCompare(b.name) || a.pid - b.pid)
  return result
}

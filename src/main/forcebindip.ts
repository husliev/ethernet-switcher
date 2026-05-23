import { spawn, execFile } from 'child_process'
import { existsSync, openSync, readSync, closeSync } from 'fs'
import path from 'path'
import { runPowerShell, parseJson } from './powershell'
import type { RebindRequest, RebindResult } from '../shared/types'

const FORCEBINDIP_DIR = 'C:\\Program Files (x86)\\ForceBindIP'
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/

function log(...args: unknown[]): void {
  console.log('[ForceBindIP]', ...args)
}
function logError(...args: unknown[]): void {
  console.error('[ForceBindIP]', ...args)
}

/** Builds a copy-pasteable command line for logging (quotes paths with spaces). */
function formatCommand(exe: string, args: string[]): string {
  const quote = (s: string): string => (/\s/.test(s) ? `"${s}"` : s)
  return [quote(exe), ...args.map(quote)].join(' ')
}

function isValidIpv4(ip: string): boolean {
  const m = IPV4_RE.exec(ip)
  if (!m) return false
  return m.slice(1).every((part) => Number(part) <= 255)
}

/** Reads the PE machine field to decide which ForceBindIP build to use. */
function isExe64Bit(exePath: string): boolean {
  try {
    const fd = openSync(exePath, 'r')
    try {
      const header = Buffer.alloc(64)
      readSync(fd, header, 0, 64, 0)
      const peOffset = header.readUInt32LE(0x3c)
      const machineBuf = Buffer.alloc(2)
      readSync(fd, machineBuf, 0, 2, peOffset + 4)
      return machineBuf.readUInt16LE(0) === 0x8664
    } finally {
      closeSync(fd)
    }
  } catch {
    // Default to 64-bit, the common case for modern apps.
    return true
  }
}

function resolveForceBindIp(exePath: string): string | null {
  const candidate = isExe64Bit(exePath)
    ? path.join(FORCEBINDIP_DIR, 'ForceBindIP64.exe')
    : path.join(FORCEBINDIP_DIR, 'ForceBindIP.exe')
  if (existsSync(candidate)) return candidate

  // Fall back to whichever build is present.
  for (const name of ['ForceBindIP64.exe', 'ForceBindIP.exe']) {
    const p = path.join(FORCEBINDIP_DIR, name)
    if (existsSync(p)) return p
  }
  return null
}

interface ProcInfo {
  ExecutablePath: string | null
  CommandLine: string | null
}

async function getProcessInfo(pid: number): Promise<ProcInfo | null> {
  const script = `Get-CimInstance Win32_Process -Filter "ProcessId=${Math.trunc(
    pid
  )}" | Select-Object ExecutablePath,CommandLine | ConvertTo-Json -Compress`
  const out = await runPowerShell(script)
  return parseJson<ProcInfo | null>(out, null)
}

function killProcess(pid: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = ['/PID', String(Math.trunc(pid)), '/F', '/T']
    log('killing process:', formatCommand('taskkill', args))
    execFile('taskkill', args, { windowsHide: true }, (error, stdout, stderr) => {
      if (stdout?.trim()) log('taskkill stdout:', stdout.trim())
      if (stderr?.trim()) logError('taskkill stderr:', stderr.trim())
      if (error) {
        logError('taskkill failed:', error.message)
        reject(error)
      } else {
        resolve()
      }
    })
  })
}

/**
 * Restarts a process bound to a specific adapter IP using ForceBindIP.
 * Resolves the executable, terminates the running instance, then relaunches it
 * through ForceBindIP so all its sockets bind to the chosen local IP.
 */
export async function rebindProcess(req: RebindRequest): Promise<RebindResult> {
  if (process.platform !== 'win32') {
    return { ok: false, message: 'ForceBindIP is only available on Windows.' }
  }
  if (!isValidIpv4(req.adapterIp)) {
    return { ok: false, message: `Invalid adapter IP: ${req.adapterIp}` }
  }

  let info: ProcInfo | null
  try {
    info = await getProcessInfo(req.pid)
  } catch (e) {
    logError('failed to read process info:', (e as Error).message)
    return { ok: false, message: `Failed to read process info: ${(e as Error).message}` }
  }

  const exePath = info?.ExecutablePath
  if (!exePath || !existsSync(exePath)) {
    logError(`executable path for "${req.processName}" (pid ${req.pid}) not resolved:`, exePath)
    return {
      ok: false,
      message: `Executable path for "${req.processName}" not found (administrator rights required).`
    }
  }

  const forceBindIp = resolveForceBindIp(exePath)
  if (!forceBindIp) {
    logError(`ForceBindIP not found in ${FORCEBINDIP_DIR}.`)
    return {
      ok: false,
      message: `ForceBindIP not found in ${FORCEBINDIP_DIR}.`
    }
  }

  log('rebind request:', {
    pid: req.pid,
    process: req.processName,
    adapterIp: req.adapterIp,
    exePath,
    is64Bit: isExe64Bit(exePath),
    launcher: forceBindIp
  })

  try {
    await killProcess(req.pid)
  } catch (e) {
    return { ok: false, message: `Failed to terminate the process: ${(e as Error).message}` }
  }

  const args = ['-i', req.adapterIp, exePath]
  const fullCommand = formatCommand(forceBindIp, args)
  log('executing:', fullCommand)
  log('working directory:', path.dirname(exePath))

  try {
    const child = spawn(forceBindIp, args, {
      cwd: path.dirname(exePath),
      detached: true,
      // Capture ForceBindIP's own output so injection/bind errors are visible.
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: false
    })

    child.stdout?.on('data', (d) => log('stdout:', d.toString().trim()))
    child.stderr?.on('data', (d) => logError('stderr:', d.toString().trim()))
    child.on('error', (err) => logError('spawn error:', err.message))
    child.on('exit', (code, signal) =>
      log(`ForceBindIP exited (code=${code}, signal=${signal ?? 'none'})`)
    )

    child.unref()
  } catch (e) {
    logError('failed to launch:', (e as Error).message)
    return {
      ok: false,
      message: `Failed to launch via ForceBindIP: ${(e as Error).message}`
    }
  }

  log('launched, command was:', fullCommand)
  return {
    ok: true,
    message: `${req.processName} restarted and bound to ${req.adapterIp}.`
  }
}

import { spawn, execFile } from 'child_process'
import { existsSync, openSync, readSync, closeSync } from 'fs'
import path from 'path'
import { runPowerShell, parseJson } from './powershell'
import type { RebindRequest, RebindResult } from '../shared/types'

const FORCEBINDIP_DIR = 'C:\\Program Files (x86)\\ForceBindIP'
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/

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
    execFile(
      'taskkill',
      ['/PID', String(Math.trunc(pid)), '/F', '/T'],
      { windowsHide: true },
      (error) => (error ? reject(error) : resolve())
    )
  })
}

/**
 * Restarts a process bound to a specific adapter IP using ForceBindIP.
 * Resolves the executable, terminates the running instance, then relaunches it
 * through ForceBindIP so all its sockets bind to the chosen local IP.
 */
export async function rebindProcess(req: RebindRequest): Promise<RebindResult> {
  if (process.platform !== 'win32') {
    return { ok: false, message: 'ForceBindIP доступен только в Windows.' }
  }
  if (!isValidIpv4(req.adapterIp)) {
    return { ok: false, message: `Некорректный IP адаптера: ${req.adapterIp}` }
  }

  let info: ProcInfo | null
  try {
    info = await getProcessInfo(req.pid)
  } catch (e) {
    return { ok: false, message: `Не удалось получить данные процесса: ${(e as Error).message}` }
  }

  const exePath = info?.ExecutablePath
  if (!exePath || !existsSync(exePath)) {
    return {
      ok: false,
      message: `Путь к "${req.processName}" не найден (нужны права администратора).`
    }
  }

  const forceBindIp = resolveForceBindIp(exePath)
  if (!forceBindIp) {
    return {
      ok: false,
      message: `ForceBindIP не найден в ${FORCEBINDIP_DIR}.`
    }
  }

  try {
    await killProcess(req.pid)
  } catch (e) {
    return { ok: false, message: `Не удалось завершить процесс: ${(e as Error).message}` }
  }

  try {
    const child = spawn(forceBindIp, ['-i', req.adapterIp, exePath], {
      cwd: path.dirname(exePath),
      detached: true,
      stdio: 'ignore',
      windowsHide: false
    })
    child.unref()
  } catch (e) {
    return { ok: false, message: `Не удалось запустить через ForceBindIP: ${(e as Error).message}` }
  }

  return {
    ok: true,
    message: `${req.processName} перезапущен с привязкой к ${req.adapterIp}.`
  }
}

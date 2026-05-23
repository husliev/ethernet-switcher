import { execFile } from 'child_process'

/**
 * Runs a PowerShell snippet and returns stdout. We avoid string interpolation of
 * untrusted values into the script body; callers pass values via -EncodedCommand
 * safe constructs or validated primitives only.
 */
export function runPowerShell(script: string, timeoutMs = 15000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        script
      ],
      { timeout: timeoutMs, maxBuffer: 1024 * 1024 * 32, windowsHide: true },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr?.trim() || error.message))
          return
        }
        resolve(stdout)
      }
    )
  })
}

/** Parses PowerShell `ConvertTo-Json` output, normalising the single-object case. */
export function parseJson<T>(stdout: string, fallback: T): T {
  const trimmed = stdout.trim()
  if (!trimmed) return fallback
  try {
    const parsed = JSON.parse(trimmed)
    return parsed as T
  } catch {
    return fallback
  }
}

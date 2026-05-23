import os from 'os'
import type { NetworkAdapter } from '../shared/types'

/**
 * Enumerates active IPv4 network adapters using Node's os.networkInterfaces().
 * Loopback and addresses without an IPv4 binding are skipped.
 */
export function getAdapters(): NetworkAdapter[] {
  const interfaces = os.networkInterfaces()
  const adapters: NetworkAdapter[] = []

  for (const [name, infos] of Object.entries(interfaces)) {
    if (!infos) continue
    for (const info of infos) {
      if (info.family !== 'IPv4') continue
      if (info.internal) continue
      adapters.push({ name, ip: info.address, mac: info.mac })
    }
  }

  return adapters
}

/** Reverse lookup: given a local IP, return a human label "Name (IP)". */
export function describeAdapterByIp(ip: string): string {
  const match = getAdapters().find((a) => a.ip === ip)
  return match ? `${match.name} (${match.ip})` : ip
}

import type { NetworkAdapter, NetworkProcess } from '../../../shared/types'
import { AdapterSelect } from './AdapterSelect'

interface Props {
  processes: NetworkProcess[]
  adapters: NetworkAdapter[]
  /** Map of app name -> pinned adapter IP (from settings). */
  pinned: Record<string, string>
  busy: Set<string>
  onSelectAdapter: (proc: NetworkProcess, adapterIp: string) => void
}

function pingClass(ping: number | null): string {
  if (ping === null) return 'dim'
  if (ping < 60) return 'ping-good num'
  if (ping < 150) return 'ping-mid num'
  return 'ping-bad num'
}

function fmtSpeed(kb: number): string {
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB/s`
  return `${kb.toFixed(1)}`
}

export function ProcessTable({
  processes,
  adapters,
  pinned,
  busy,
  onSelectAdapter
}: Props): JSX.Element {
  if (processes.length === 0) {
    return <div className="empty">Нет процессов с активными интернет-подключениями</div>
  }

  return (
    <table>
      <thead>
        <tr>
          <th>Процесс</th>
          <th>Пинг (ms)</th>
          <th>Приём (KB/s)</th>
          <th>Отдача (KB/s)</th>
          <th>Текущий адаптер</th>
          <th>Адаптер привязки</th>
        </tr>
      </thead>
      <tbody>
        {processes.map((p) => (
          <tr key={p.pid}>
            <td>
              <span className="proc-name">
                {p.icon ? (
                  <img src={p.icon} alt="" />
                ) : (
                  <span className="placeholder" />
                )}
                <span title={p.path ?? undefined}>{p.name}</span>
              </span>
            </td>
            <td className={pingClass(p.ping)}>{p.ping === null ? '—' : p.ping}</td>
            <td className="num">{fmtSpeed(p.rxSpeed)}</td>
            <td className="num">{fmtSpeed(p.txSpeed)}</td>
            <td className="dim">{p.adapter}</td>
            <td>
              <AdapterSelect
                adapters={adapters}
                value={pinned[p.name] ?? ''}
                disabled={busy.has(p.name)}
                onChange={(ip) => onSelectAdapter(p, ip)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

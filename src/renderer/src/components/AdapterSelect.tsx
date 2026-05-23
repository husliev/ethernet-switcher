import type { NetworkAdapter } from '../../../shared/types'

interface Props {
  adapters: NetworkAdapter[]
  /** Currently pinned adapter IP for this app, if any. */
  value: string
  disabled?: boolean
  onChange: (adapterIp: string) => void
}

export function AdapterSelect({ adapters, value, disabled, onChange }: Props): JSX.Element {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Авто (по умолчанию)</option>
      {adapters.map((a) => (
        <option key={a.ip} value={a.ip}>
          {a.name} — {a.ip}
        </option>
      ))}
    </select>
  )
}

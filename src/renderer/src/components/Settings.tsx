import type { AppSettings, ThemeMode } from '../../../shared/types'

interface Props {
  settings: AppSettings
  onClose: () => void
  onThemeChange: (theme: ThemeMode) => void
  onAutostartChange: (enabled: boolean) => void
}

export function Settings({
  settings,
  onClose,
  onThemeChange,
  onAutostartChange
}: Props): JSX.Element {
  return (
    <div className="settings" onClick={onClose}>
      <div className="settings-panel" onClick={(e) => e.stopPropagation()}>
        <h2>Settings</h2>

        <div className="setting-row">
          <div>
            <label>Theme</label>
            <div className="hint">Saved between launches</div>
          </div>
          <div className="switch-group">
            <button
              className={settings.theme === 'dark' ? 'active' : ''}
              onClick={() => onThemeChange('dark')}
            >
              Dark
            </button>
            <button
              className={settings.theme === 'light' ? 'active' : ''}
              onClick={() => onThemeChange('light')}
            >
              Light
            </button>
          </div>
        </div>

        <div className="setting-row">
          <div>
            <label htmlFor="autostart">Launch on Windows startup</label>
            <div className="hint">Adds the app to autostart</div>
          </div>
          <input
            id="autostart"
            type="checkbox"
            checked={settings.autostart}
            onChange={(e) => onAutostartChange(e.target.checked)}
          />
        </div>

        <div className="setting-row">
          <div>
            <label>Saved bindings</label>
            <div className="hint">
              {Object.keys(settings.adapterByApp).length === 0
                ? 'No saved bindings yet'
                : `${Object.keys(settings.adapterByApp).length} apps`}
            </div>
          </div>
        </div>

        <button className="icon-btn" onClick={onClose} style={{ marginTop: 'auto' }}>
          Close
        </button>
      </div>
    </div>
  )
}

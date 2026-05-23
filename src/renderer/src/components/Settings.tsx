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
        <h2>Настройки</h2>

        <div className="setting-row">
          <div>
            <label>Тема оформления</label>
            <div className="hint">Сохраняется между запусками</div>
          </div>
          <div className="switch-group">
            <button
              className={settings.theme === 'dark' ? 'active' : ''}
              onClick={() => onThemeChange('dark')}
            >
              Тёмная
            </button>
            <button
              className={settings.theme === 'light' ? 'active' : ''}
              onClick={() => onThemeChange('light')}
            >
              Светлая
            </button>
          </div>
        </div>

        <div className="setting-row">
          <div>
            <label htmlFor="autostart">Запуск при старте Windows</label>
            <div className="hint">Добавляет приложение в автозагрузку</div>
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
            <label>Запомненные привязки</label>
            <div className="hint">
              {Object.keys(settings.adapterByApp).length === 0
                ? 'Пока нет сохранённых привязок'
                : `${Object.keys(settings.adapterByApp).length} приложений`}
            </div>
          </div>
        </div>

        <button className="icon-btn" onClick={onClose} style={{ marginTop: 'auto' }}>
          Закрыть
        </button>
      </div>
    </div>
  )
}

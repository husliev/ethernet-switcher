<div align="center">

# Ethernet Switcher

**Привязка отдельных приложений к нужному сетевому адаптеру в Windows — в пару кликов.**

[![Скачать последнюю версию](https://img.shields.io/github/v/release/husliev/ethernet-switcher?label=Скачать&style=for-the-badge&logo=github)](https://github.com/husliev/ethernet-switcher/releases/latest)

[![Release](https://github.com/husliev/ethernet-switcher/actions/workflows/build-installer.yml/badge.svg)](https://github.com/husliev/ethernet-switcher/actions/workflows/build-installer.yml)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D6)](#требования)
[![Electron](https://img.shields.io/badge/Electron-31-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](#лицензия)

</div>

---

Десктоп-утилита, которая в реальном времени показывает запущенные приложения с
активными интернет-подключениями и позволяет «перекинуть» любое из них на
выбранный сетевой адаптер. Под капотом — перезапуск процесса через
[ForceBindIP](https://r1ch.net/projects/forcebindip) с привязкой всех его
сокетов к IP нужного интерфейса. Удобно, когда несколько каналов (Ethernet,
Wi‑Fi, LTE‑модем, VPN) и хочется пустить конкретную программу через конкретный
из них.

## Возможности

- **Живой список процессов** с интернет-трафиком, обновление раз в секунду.
- По каждому процессу видно:
  - иконку и название;
  - пинг (ms) до самого активного удалённого хоста;
  - скорость приёма и отдачи (KB/s);
  - текущий сетевой адаптер;
  - выпадающий список адаптеров (название + IP) для привязки.
- **Привязка к адаптеру** одним выбором — процесс перезапускается через
  ForceBindIP уже с нужным IP.
- **Запоминание выбора** для каждого приложения (хранится в JSON).
- **Автозагрузка** — галочка «Запуск при старте Windows».
- **Тёмная / светлая тема**, выбор сохраняется. По умолчанию — тёмная.
- Минималистичный интерфейс без лишнего.

## Скриншот

> _Скриншот будет добавлен позже._
>
> <!-- ![Главный экран](docs/screenshot.png) -->

## Установка

1. Открой страницу
   **[Releases → Latest](https://github.com/husliev/ethernet-switcher/releases/latest)**
   (или нажми бейдж «Скачать» вверху).
2. Скачай файл `Ethernet Switcher-<версия>-setup.exe`.
3. Запусти установщик и следуй шагам мастера.

Готово — иконка приложения появится в меню «Пуск».
[ForceBindIP](https://r1ch.net/projects/forcebindip) ставить отдельно **не
нужно**: наш установщик ставит его автоматически (если он ещё не установлен).

## Требования

- **Windows** — функции опираются на PowerShell и ForceBindIP.
- **[ForceBindIP](https://r1ch.net/projects/forcebindip)** — входит в установщик
  и ставится автоматически в `C:\Program Files (x86)\ForceBindIP`. Отдельно
  скачивать не нужно (при сборке из исходников установщик ForceBindIP лежит в
  `ForceBindIP-1.32-Setup.exe` в корне репозитория).
- **Права администратора** — нужны для перезапуска чужих процессов и записи в
  автозагрузку. Установщик помечен как `requireAdministrator`.

## Сборка из исходников

Понадобится [Node.js](https://nodejs.org/) 20+ и Windows:

```bash
git clone https://github.com/husliev/ethernet-switcher.git
cd ethernet-switcher
npm install
npm run dist
```

Готовый установщик появится в папке `dist/`.

## Публикация новой версии (для мейнтейнера)

Установщик автоматически собирается на Windows-раннере и публикуется в
[GitHub Releases](https://github.com/husliev/ethernet-switcher/releases). Запуск:

- **Кнопкой:** вкладка **Actions → Release → Run workflow**; либо
- **тегом версии:**

  ```bash
  npm version patch        # поднимет версию в package.json и создаст тег
  git push --follow-tags
  ```

После успешной сборки релиз с `.exe` появится в Releases, а бейдж «Скачать»
автоматически укажет на новую версию.

## Разработка

```bash
npm install
npm run dev        # запуск с горячей перезагрузкой
npm run typecheck  # проверка типов (main + renderer)
npm run build      # сборка бандлов без упаковки в .exe
```

## Как это работает

| Что | Чем |
| --- | --- |
| Список сетевых процессов | `Get-NetTCPConnection` (установленные соединения, не-loopback) |
| Сетевые адаптеры | `os.networkInterfaces()` (IPv4) |
| Скорость приёма/отдачи | дельта счётчиков `Win32_PerfRawData_PerfProc_Process` |
| Пинг | системная утилита `ping` до активного хоста |
| Привязка к адаптеру | перезапуск процесса через `ForceBindIP -i <IP>` |
| Хранение настроек | `electron-store` → `config.json` в `%APPDATA%` |

## Структура проекта

```
src/
  main/        процесс Electron: мониторинг сети, ForceBindIP, настройки, автозагрузка
  preload/     безопасный мост contextBridge между main и renderer
  renderer/    интерфейс на React (таблица процессов, настройки)
  shared/      общие типы для main и renderer
.github/
  workflows/   CI-сборка установщика на Windows-раннере
```

## Стек

Electron · React · TypeScript · Vite (electron-vite) · electron-builder ·
electron-store

## Ограничения

Скорость приёма/отдачи берётся из счётчиков ввода-вывода процесса
(`Win32_PerfRawData_PerfProc_Process`). Эти счётчики включают **весь** I/O
процесса, а не только сетевой — точного per-process сетевого счётчика в Windows
без ETW нет, поэтому значение приблизительное.

## Дисклеймер

Утилита перезапускает процессы и меняет привязку сетевых сокетов. Используйте на
свой риск. Для перезапуска приложение завершает выбранный процесс — убедитесь,
что несохранённые данные в нём не потеряются.

## Лицензия

[MIT](LICENSE)

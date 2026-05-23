<div align="center">

# Ethernet Switcher

Bind individual applications to a specific network adapter on Windows.

[![Download](https://img.shields.io/github/v/release/husliev/ethernet-switcher?label=Download&style=for-the-badge&logo=github)](https://github.com/husliev/ethernet-switcher/releases/latest)
[![Release](https://github.com/husliev/ethernet-switcher/actions/workflows/build-installer.yml/badge.svg)](https://github.com/husliev/ethernet-switcher/actions/workflows/build-installer.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

</div>

Ethernet Switcher lists running applications with active internet connections and
routes any of them through a chosen network adapter. It does this by relaunching
the process under [ForceBindIP](https://r1ch.net/projects/forcebindip), binding all
of its sockets to the adapter's IP — useful on machines with multiple links
(Ethernet, Wi-Fi, LTE modem, VPN).

## Features

- Live table of internet-using processes (icon, name, ping, download/upload speed, current adapter), refreshed every second.
- One-click binding of a process to any adapter via ForceBindIP.
- Per-application adapter choice is remembered.
- Optional launch on Windows startup.
- Dark / light theme.

## Install

1. Download the latest installer from [Releases](https://github.com/husliev/ethernet-switcher/releases/latest).
2. Run `Ethernet-Switcher-<version>-setup.exe` and approve the UAC prompt.

ForceBindIP is bundled and installed automatically if it is not already present.

## Requirements

- Windows.
- Administrator rights (required to relaunch processes and edit autostart; the installer requests elevation).

## Build from source

Requires Node.js 20+ on Windows.

```bash
npm install
npm run dist
```

The installer is produced in `dist/`.

## How it works

- Connections are enumerated with `Get-NetTCPConnection`; adapters with `os.networkInterfaces()`.
- Per-process throughput is derived from `Win32_PerfRawData_PerfProc_Process` IO counters (whole-process IO, an approximation — Windows exposes no per-process network counter without ETW).
- Settings are stored via `electron-store`.

## Stack

Electron · React · TypeScript · electron-vite · electron-builder

## License

[MIT](LICENSE)

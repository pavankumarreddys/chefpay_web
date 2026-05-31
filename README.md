# ChefPay Desktop Application

A point-of-sale desktop application built with **React + Vite + Electron** for restaurant order management, offline support, and thermal receipt printing.

---

## Prerequisites

| Tool | Version | Download |
|------|---------|----------|
| Node.js | v18+ | [nodejs.org](https://nodejs.org) |
| npm | v9+ | Comes with Node.js |
| Git | Latest | [git-scm.com](https://git-scm.com) |

---

## Setup

```bash
# 1. Clone the repository
git clone https://github.com/Xtsservices/ChefPay_Client.git
cd ChefPay_Client

# 2. Install dependencies
npm install
```

---

## Development Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server (browser only, no Electron) |
| `npm run electron:dev` | Start Vite + Electron together (live reload) |
| `npm run electron:preview` | Build + launch Electron app locally (quick test) |
| `npm run build` | Build the React app into `dist/` |
| `npm run preview` | Preview the Vite build in browser |
| `npm run lint` | Run ESLint on the codebase |

---

## Build Desktop App (Installers)

### Windows (run on a Windows machine)
```bash
npm run electron:build
```
**Output:**
- `release/ChefPay-Setup-1.0.0.exe` — NSIS installer (with desktop shortcut)
- `release/win-unpacked/ChefPay.exe` — Portable executable (no install needed)

### macOS
```bash
npm run electron:build:mac
```
**Output:**
- `release/ChefPay-1.0.0.dmg` — macOS disk image installer

### Linux
```bash
npm run electron:build:linux
```
**Output:**
- `release/ChefPay-1.0.0.AppImage` — Linux AppImage

> **Note:** Cross-compilation is not supported. Build Windows `.exe` on Windows, macOS `.dmg` on macOS, etc.

---

## Project Structure

```
ChefPay_Client/
├── electron/
│   ├── main.cjs          # Electron main process
│   └── preload.cjs       # Secure preload script (contextBridge)
├── public/               # Static assets
├── src/
│   ├── api/              # API service layer (axios)
│   ├── common/           # Shared modals & components
│   ├── components/
│   │   ├── auth/         # Login screens
│   │   ├── layout/       # App header, sidebar, footer
│   │   └── ui/           # Reusable UI components (shadcn/ui)
│   ├── hooks/            # Custom React hooks
│   ├── lib/              # Utility functions
│   ├── offline/          # Offline-first logic (Dexie/IndexedDB)
│   │   ├── db.ts         # Database schema
│   │   ├── services.ts   # Order creation, user auth, orderNo generation
│   │   ├── syncOrders.ts # Sync local orders to server
│   │   └── syncService.ts# Sync server data to local DB
│   ├── pages/            # Page components (staff, manager, admin)
│   ├── store/            # Global state (Zustand/Redux)
│   └── utils/            # Printer utilities, helpers
├── release/              # Built installers (generated)
├── dist/                 # Vite build output (generated)
├── package.json
├── vite.config.ts
└── tailwind.config.ts
```

---

## Key Features

- **Offline-first:** Orders are saved to IndexedDB (via Dexie) and synced when back online
- **Thermal printing:** Receipts sent to local print agent (`localhost:5001`) with browser fallback
- **Secure Electron:** `nodeIntegration: false`, `contextIsolation: true`, DevTools disabled in production, ASAR packaged
- **Auto-routing:** Uses `HashRouter` in Electron, `BrowserRouter` in browser — auto-detected

---

## Useful Tips

- **Windows SmartScreen warning:** On first run, click "More info" → "Run anyway" (app is not code-signed yet)
- **Quick test without installer:** Use `npm run electron:preview` to build and launch immediately
- **After code changes:** Run `npm run electron:preview` to test, or `npm run electron:build:mac` / `npm run electron:build` to create a new installer






<!-- ==================create zip file=============== -->
cd /Users/metadevpro/Developer/Chef_App/ChefPay_Client/release && zip -r ChefPay-Windows-Portable.zip win-unpacked/

Breakdown:
Part	Meaning
cd .../release	Go to the release folder
zip -r	Create a ZIP file recursively (includes all subfolders)
ChefPay-Windows-Portable.zip	Output file name
win-unpacked/	Folder to ZIP

cd /Users/metadevpro/Developer/Chef_App/ChefPay_Client
npm run electron:build:mac
cd release && zip -r ChefPay-Windows-Portable.zip win-unpacked/

The ZIP file will be at: ChefPay-Windows-Portable.zip
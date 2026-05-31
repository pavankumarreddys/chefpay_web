# Electron Desktop App Setup

## Project Structure (Electron-related)

```
ChefPay_Client/
├── electron/
│   ├── main.js          # Electron main process
│   └── preload.js       # Secure bridge between main & renderer
├── dist/                # Vite build output (React app) — loaded by Electron
├── release/             # Electron-builder output (installers)
├── public/
│   ├── eatpot.jpeg      # App icon
│   └── favicon.ico      # Installer icon
├── src/
│   ├── electron.d.ts    # TypeScript types for electronAPI
│   └── ...              # React source code
├── package.json         # Scripts + electron-builder config
└── vite.config.ts       # Vite config with relative base path
```

## How It Works

1. **Vite** builds your React app into `dist/` with relative paths (`base: "./"`)
2. **Electron** loads `dist/index.html` via `file://` protocol
3. **HashRouter** is used in Electron (auto-detected) so routes work with `file://`
4. **BrowserRouter** is still used when running as a regular web app
5. **ASAR packaging** bundles all files into an encrypted archive
6. **DevTools** are disabled in production builds
7. **No backend** runs locally — only remote API calls + IndexedDB (Dexie) offline

## Security Features

- ✅ `nodeIntegration: false` — renderer cannot access Node.js APIs
- ✅ `contextIsolation: true` — preload script runs in isolated context
- ✅ DevTools disabled in production (`devTools: false` when packaged)
- ✅ ASAR packaging hides source files
- ✅ Navigation restricted to app URLs only
- ✅ New window popups blocked
- ✅ Single instance lock (prevents running multiple copies)
- ✅ Permission requests denied by default

## Commands

### Development

```bash
# Install dependencies (run once)
npm install

# Run React dev server only (web browser)
npm run dev

# Run Electron + Vite dev server together
npm run electron:dev

# Build React and preview in Electron (no installer)
npm run electron:preview
```

### Production Build (Installer)

```bash
# Build Windows installer (.exe)
npm run electron:build

# Build macOS installer (.dmg)
npm run electron:build:mac

# Build Linux installer (.AppImage + .deb)
npm run electron:build:linux
```

### Output

After running `npm run electron:build`, the installer will be in:

```
release/
└── ChefPay-Setup-1.0.0.exe
```

## Installer Behavior (Windows)

- Presents an installation wizard (not one-click)
- User can choose installation directory
- Creates a **Desktop shortcut** named "ChefPay"
- Creates a **Start Menu shortcut**
- Includes an uninstaller
- The app launches by double-clicking the desktop icon

## Offline Support

The app already uses **Dexie (IndexedDB)** for offline data storage:

- When **online**: API calls go to the remote server
- When **offline**: Data is read/written to IndexedDB
- Syncing happens when connectivity is restored

## Updating the App Version

Edit the `version` field in `package.json`:

```json
{
  "version": "1.1.0"
}
```

Then rebuild: `npm run electron:build`

## Troubleshooting

### Blank screen in production Electron

- Ensure `vite.config.ts` has `base: "./"` for production mode
- Ensure `HashRouter` is used (auto-detected via `window.electronAPI`)

### ASAR-related issues

- Use `asar: true` in `package.json` build config (already set)
- If you need to exclude large files from ASAR, use `asarUnpack` in config

### Icon not showing

- Windows `.exe` icons need `.ico` format (256×256 recommended)
- Convert `eatpot.jpeg` to `.ico` for best results:
  ```bash
  # Use an online converter or ImageMagick:
  magick eatpot.jpeg -resize 256x256 icon.ico
  ```

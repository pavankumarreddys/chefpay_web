// ============================================================
// Electron Main Process
// ChefPay Desktop Application
// ============================================================
const { app, BrowserWindow, Menu, shell, dialog } = require("electron");
const path = require("path");

// ── Determine environment ──────────────────────────────────
const isDev = !app.isPackaged;

// ── Prevent multiple instances ─────────────────────────────
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 680,
    title: "ChefPay",
    icon: path.join(__dirname, "../public/eatpot.jpeg"),
    autoHideMenuBar: true, // Hide menu bar in production
    webPreferences: {
      // Security: disable nodeIntegration so renderer cannot access Node APIs
      nodeIntegration: false,
      contextIsolation: true,
      // Security: disable devtools in production
  devTools: isDev,
      // Preload script for any secure IPC bridges (optional, future use)
      preload: path.join(__dirname, "preload.cjs"),
    },
  });

  // ── Load the React app ──────────────────────────────────
  if (isDev) {
    // In development, load from Vite dev server
    mainWindow.loadURL("http://localhost:8080");
    // Open DevTools in dev mode
    mainWindow.webContents.openDevTools();
  } else {
    // In production, load from the built files
    const indexPath = path.join(__dirname, "../dist/index.html");
    mainWindow.loadFile(indexPath);
  }

  // ── Security: prevent navigation to external URLs ───────
  mainWindow.webContents.on("will-navigate", (event, url) => {
    // Allow navigation within the app (file:// protocol for built app)
    if (!url.startsWith("file://") && !url.startsWith("http://localhost")) {
      event.preventDefault();
    }
  });

  // ── Security: prevent new windows from opening ──────────
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // Open external links in the default browser
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  // ── Remove the default menu in production ───────────────
  if (!isDev) {
    Menu.setApplicationMenu(null);
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// ── App lifecycle ─────────────────────────────────────────
app.on("ready", createWindow);

app.on("window-all-closed", () => {
  // On macOS, apps stay active until Cmd+Q
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  // On macOS, re-create window when dock icon is clicked
  if (mainWindow === null) {
    createWindow();
  }
});

// ── Handle second instance (focus existing window) ────────
app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

// ── Security: disable permission requests from renderer ───
app.on("web-contents-created", (_, contents) => {
  contents.session.setPermissionRequestHandler(
    (_webContents, _permission, callback) => {
      // Deny all permission requests except for specific ones
      const allowedPermissions = ["clipboard-read", "clipboard-sanitized-write", "notifications"];
      if (allowedPermissions.includes(_permission)) {
        callback(true);
      } else {
        callback(false);
      }
    }
  );
});

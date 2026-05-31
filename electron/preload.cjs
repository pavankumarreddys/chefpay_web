// ============================================================
// Electron Preload Script
// Provides a secure bridge between the renderer and main process
// ============================================================
const { contextBridge, ipcRenderer } = require("electron");

// Expose a safe, limited API to the renderer process
contextBridge.exposeInMainWorld("electronAPI", {
  // App information
  platform: process.platform,
  isElectron: true,

  // Version info
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),

  // Network status helpers
  isOnline: () => navigator.onLine,

  // Window controls (optional)
  minimizeWindow: () => ipcRenderer.send("window-minimize"),
  maximizeWindow: () => ipcRenderer.send("window-maximize"),
  closeWindow: () => ipcRenderer.send("window-close"),
});

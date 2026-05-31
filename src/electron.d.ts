// ============================================================
// Type declarations for the Electron API exposed via preload.js
// ============================================================
export {};

declare global {
  interface Window {
    electronAPI?: {
      platform: string;
      isElectron: boolean;
      getAppVersion: () => Promise<string>;
      getDeviceId: () => Promise<string | null>;
      printBill: (htmlContent: string, printerName?: string) => Promise<{ success: boolean; error?: string }>;
      getPrinters: () => Promise<string[]>;
      isOnline: () => boolean;
      minimizeWindow: () => void;
      maximizeWindow: () => void;
      closeWindow: () => void;
    };
  }
}

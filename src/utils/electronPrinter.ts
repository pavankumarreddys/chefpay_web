/**
 * Electron Silent Printer Utility
 *
 * Flow:
 *   React App → window.electronAPI.print() → Electron Main Process → Silent Print → 80mm Thermal Printer
 *
 * This replaces QZ Tray. No extra software needed on POS machines.
 * The POS machine simply runs EatpotPOS.exe (Electron desktop app).
 *
 * How it works:
 *   - Electron exposes a safe `window.electronAPI` bridge via contextBridge (preload.js)
 *   - React calls `window.electronAPI.printBill(htmlContent, printerName)`
 *   - Electron main process renders HTML silently and sends to printer — NO dialog
 *
 * Fallback:
 *   - If NOT running inside Electron (e.g. browser), falls back to window.print()
 */

// ─── Type Declaration for Electron Bridge ──────────────
// Declared here so TypeScript knows about window.electronAPI

declare global {
  interface Window {
    electronAPI?: {
      /** Print HTML content silently to a named printer */
      printBill: (htmlContent: string, printerName?: string) => Promise<{ success: boolean; error?: string }>;
      /** Get list of available printers */
      getPrinters: () => Promise<string[]>;
      /** Get real hardware-based device ID (MAC + hostname hash) */
      getDeviceId: () => Promise<string | null>;
      /** Check if running inside Electron */
      isElectron: boolean;
    };
  }
}

// ─── Environment Detection ──────────────────────────────

/**
 * Returns true if the app is running inside the Electron desktop wrapper.
 * Returns false if opened in a regular browser (Chrome, Firefox, etc.)
 */
export const isRunningInElectron = (): boolean => {
  return !!(window.electronAPI?.isElectron);
};

// ─── Printer Storage (localStorage) ────────────────────

const ELECTRON_PRINTER_KEY = "electron_printer_name";

export const saveElectronPrinterName = (name: string): void => {
  localStorage.setItem(ELECTRON_PRINTER_KEY, name);
};

export const getSavedElectronPrinterName = (): string => {
  return localStorage.getItem(ELECTRON_PRINTER_KEY) || "";
};

export const clearElectronPrinterName = (): void => {
  localStorage.removeItem(ELECTRON_PRINTER_KEY);
};

// ─── Printer Discovery ──────────────────────────────────

/**
 * Get all available printers from Electron.
 * Returns an empty array if not running in Electron.
 */
export const getElectronPrinters = async (): Promise<string[]> => {
  if (!isRunningInElectron()) {
    console.warn("[ElectronPrinter] Not running in Electron — cannot list printers");
    return [];
  }
  try {
    const printers = await window.electronAPI!.getPrinters();
    console.log("[ElectronPrinter] Available printers:", printers);
    return printers;
  } catch (error) {
    console.error("[ElectronPrinter] Failed to get printers:", error);
    return [];
  }
};

// ─── Receipt HTML Builder ───────────────────────────────

export interface ReceiptItem {
  itemName: string;
  quantity: number;
  price?: number;
}

export interface ReceiptData {
  orderId: string;
  orderNo?: string;
  customerNumber?: string;
  items: ReceiptItem[];
  amount: number;
  time: string;
  date?: string;
  restaurantName?: string;
  paymentStatus?: string;
}

/**
 * Build a full HTML receipt string optimised for 80mm thermal printers.
 * Width: 80mm paper, printable area ~72mm.
 */
export const buildReceiptHTML = (receipt: ReceiptData): string => {
  const restaurantName = receipt.restaurantName || "Eatpot";
  const date = receipt.date || new Date().toLocaleDateString("en-IN");

  const itemsRows = receipt.items
    .map(
      (item) => `
      <tr>
        <td style="padding:2px 0; word-break:break-word;">${item.itemName}</td>
        <td style="padding:2px 0; text-align:center; white-space:nowrap;">${item.quantity}</td>
        ${item.price != null ? `<td style="padding:2px 0; text-align:right; white-space:nowrap;">₹${(item.price * item.quantity).toFixed(2)}</td>` : ""}
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <style>
    /* ── 80mm Thermal Receipt Styles ── */
    * { box-sizing: border-box; margin: 0; padding: 0; }

    @page {
      size: 80mm auto;
      margin: 4mm 4mm;
    }

    body {
      width: 72mm;
      font-family: 'Courier New', Courier, monospace;
      font-size: 12px;
      color: #000;
      background: #fff;
    }

    .receipt {
      width: 72mm;
    }

    .center  { text-align: center; }
    .bold    { font-weight: bold; }
    .large   { font-size: 15px; }
    .small   { font-size: 10px; }
    .divider { border-top: 1px dashed #000; margin: 4px 0; }
    .spacer  { height: 4px; }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }

    th {
      border-bottom: 1px solid #000;
      padding: 2px 0;
      text-align: left;
    }

    th:nth-child(2) { text-align: center; }
    th:nth-child(3) { text-align: right; }

    .total-row td {
      font-weight: bold;
      font-size: 13px;
      padding-top: 4px;
    }

    .total-row td:last-child { text-align: right; }

    .footer {
      margin-top: 8px;
      font-size: 10px;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="receipt">
    <!-- Restaurant Header -->
    <div class="center bold large">${restaurantName}</div>
    <div class="center small">Powered by EatPot</div>
    <div class="divider"></div>

    <!-- Order Info -->
    <div>Order #: <strong>${receipt.orderId}</strong></div>
    ${receipt.orderNo ? `<div>Bill No: ${receipt.orderNo}</div>` : ""}
    <div>Date: ${date}</div>
    <div>Time: ${receipt.time}</div>
    ${receipt.customerNumber ? `<div>Mobile: ${receipt.customerNumber}</div>` : ""}
    <div class="divider"></div>

    <!-- Items Table -->
    <table>
      <thead>
        <tr>
          <th>Item</th>
          <th style="text-align:center;">Qty</th>
          ${receipt.items.some((i) => i.price != null) ? '<th style="text-align:right;">Amt</th>' : ""}
        </tr>
      </thead>
      <tbody>
        ${itemsRows}
      </tbody>
    </table>

    <div class="divider"></div>

    <!-- Total -->
    <table>
      <tbody>
        <tr class="total-row">
          <td>TOTAL</td>
          <td></td>
          <td style="text-align:right;">₹${receipt.amount.toFixed(2)}</td>
        </tr>
      </tbody>
    </table>

    ${receipt.paymentStatus ? `<div class="spacer"></div><div>Payment: ${receipt.paymentStatus}</div>` : ""}

    <div class="divider"></div>

    <!-- Footer -->
    <div class="footer">
      <div>Thank you for your order!</div>
      <div>Visit again 😊</div>
    </div>

    <!-- Feed space for paper cutter -->
    <div style="height:20mm;"></div>
  </div>
</body>
</html>`;
};

// ─── Main Print Function ────────────────────────────────

/**
 * Print a receipt silently using Electron (no dialog).
 *
 * If running in a browser (not Electron), opens a print preview window as fallback.
 *
 * @param receipt     - Receipt data object
 * @param printerName - Printer name (e.g. "POS-80", "XP-80"). If empty, uses saved name or Electron default.
 */
export const printReceipt = async (
  receipt: ReceiptData,
  printerName?: string
): Promise<{ success: boolean; error?: string }> => {
  const html = buildReceiptHTML(receipt);
  const printer = printerName || getSavedElectronPrinterName() || "";

  // ── Path 1: Electron — silent, no dialog ─────────────
  if (isRunningInElectron()) {
    try {
      console.log("[ElectronPrinter] Sending to printer:", printer || "(Electron default)");
      const result = await window.electronAPI!.printBill(html, printer);
      if (result.success) {
        console.log("[ElectronPrinter] Print successful");
      } else {
        console.error("[ElectronPrinter] Print failed:", result.error);
      }
      return result;
    } catch (error: unknown) {
      console.error("[ElectronPrinter] Exception during print:", error);
      return { success: false, error: String(error) };
    }
  }

  // ── Path 2: Browser fallback — opens print dialog ────
  console.warn("[ElectronPrinter] Not in Electron — using browser print dialog fallback");
  return browserPrintFallback(html);
};

/**
 * Browser fallback: opens the receipt HTML in a new popup window and triggers window.print().
 * The user will see the print dialog.
 */
const browserPrintFallback = (html: string): Promise<{ success: boolean; error?: string }> => {
  return new Promise((resolve) => {
    try {
      const printWindow = window.open("", "_blank", "width=400,height=600");
      if (!printWindow) {
        return resolve({ success: false, error: "Could not open print window. Check popup blocker." });
      }

      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();

      // Wait for content to load then print
      printWindow.onload = () => {
        printWindow.focus();
        printWindow.print();
        // Close after print dialog is dismissed
        printWindow.onafterprint = () => {
          printWindow.close();
          resolve({ success: true });
        };
        // Safety timeout in case onafterprint doesn't fire
        setTimeout(() => resolve({ success: true }), 3000);
      };
    } catch (error: unknown) {
        resolve({ success: false, error: String(error) });
      }
    });
  };
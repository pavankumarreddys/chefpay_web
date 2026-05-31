/**
 * PrinterSettingsModal
 *
 * Lets the user:
 *   1. See if they are running inside the Electron desktop app
 *   2. Discover all printers available on this machine
 *   3. Select and save the thermal printer name to localStorage
 *
 * Only renders usefully inside the Electron desktop app.
 * In a regular browser it shows a warning that Electron is required.
 */

import React, { useEffect, useState } from "react";
import {
  isRunningInElectron,
  getElectronPrinters,
  getSavedElectronPrinterName,
  saveElectronPrinterName,
  clearElectronPrinterName,
} from "@/utils/electronPrinter";
import { Printer, CheckCircle, AlertTriangle, RefreshCw, X } from "lucide-react";

interface PrinterSettingsModalProps {
  onClose: () => void;
}

const PrinterSettingsModal: React.FC<PrinterSettingsModalProps> = ({ onClose }) => {
  const inElectron = isRunningInElectron();

  const [printers, setPrinters] = useState<string[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState<string>(getSavedElectronPrinterName());
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const loadPrinters = async () => {
    if (!inElectron) return;
    setLoading(true);
    const list = await getElectronPrinters();
    setPrinters(list);
    setLoading(false);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadPrinters(); }, []);

  const handleSave = () => {
    if (selectedPrinter.trim()) {
      saveElectronPrinterName(selectedPrinter.trim());
    } else {
      clearElectronPrinterName();
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-background rounded-2xl shadow-xl w-full max-w-md border border-border"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <Printer size={20} className="text-primary" />
            <h2 className="text-lg font-bold text-foreground">Printer Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-accent rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Electron status */}
          {inElectron ? (
            <div className="flex items-center gap-2 text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400 rounded-lg px-3 py-2 text-sm">
              <CheckCircle size={16} />
              Running in EatPot Desktop App — silent printing available
            </div>
          ) : (
            <div className="flex items-start gap-2 text-amber-700 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-400 rounded-lg px-3 py-2 text-sm">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>
                <strong>Not running in EatPot Desktop App.</strong> Silent printing requires the
                EatpotPOS desktop application. In browser, the print dialog will appear instead.
              </span>
            </div>
          )}

          {/* Printer selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Thermal Printer Name
            </label>

            {inElectron && printers.length > 0 ? (
              <>
                <select
                  value={selectedPrinter}
                  onChange={(e) => setSelectedPrinter(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">— Use system default printer —</option>
                  {printers.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Select your 80mm thermal printer (e.g. POS-80, XP-80, EPSON TM-T82)
                </p>
              </>
            ) : (
              <input
                type="text"
                value={selectedPrinter}
                onChange={(e) => setSelectedPrinter(e.target.value)}
                placeholder="e.g. POS-80, XP-80, EPSON TM-T82"
                className="w-full px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            )}
          </div>

          {/* Refresh printers button */}
          {inElectron && (
            <button
              onClick={loadPrinters}
              disabled={loading}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              {loading ? "Scanning printers..." : "Refresh printer list"}
            </button>
          )}

          {/* Currently saved */}
          {getSavedElectronPrinterName() && (
            <p className="text-xs text-muted-foreground">
              Currently saved:{" "}
              <span className="font-medium text-foreground">
                {getSavedElectronPrinterName()}
              </span>
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 px-5 pb-5">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-foreground bg-secondary border border-border rounded-lg hover:bg-accent transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm font-medium text-primary-foreground bg-primary rounded-lg hover:opacity-90 transition-opacity flex items-center gap-2"
          >
            {saved ? (
              <>
                <CheckCircle size={14} />
                Saved!
              </>
            ) : (
              "Save Printer"
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrinterSettingsModal;

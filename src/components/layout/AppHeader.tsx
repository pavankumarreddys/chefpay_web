import { useEffect, useState } from "react";
import { checkInternet } from "@/utils/network";
import {
  User,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { HelpScreen } from "@/common/HelpScreen";
import PrinterSettingsModal from "@/common/PrinterSettingsModal";
import { useNavigate } from "react-router-dom";
import { useTheme } from "@/hooks/use-theme-hook";
import { useDispatch, useSelector } from "react-redux";
import { syncAllFromServer, pushUnsyncedOrders } from "@/offline";
import { apiPost } from "@/api/apis";
import { getDeviceId } from "@/utils/utils";
import type { AppState } from "@/store/storeTypes";
export function AppHeader() {
  const [helpOpen, setHelpOpen] = useState(false);
  const [printerSettingsOpen, setPrinterSettingsOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currentUserData = useSelector(
    (state: AppState) => state.currentUserData,
  );
  const { state, toggleSidebar } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const isCollapsed = state === "collapsed";

  const handleSync = async () => {
    if (isSyncing) return;
    console.log("Starting sync...");
    const online = await checkInternet();
    if (!online) {
      setSyncStatus({ message: "No internet connection", type: "error" });
      setTimeout(() => setSyncStatus(null), 3000);
      return;
    }

    setIsSyncing(true);
    setSyncStatus(null);
    try {
      // 1. Push unsynced orders to server first
      await pushUnsyncedOrders();

      // 2. Pull latest master data from server
      const canteenId = currentUserData?.canteenId ?? undefined;
      console.log("Syncing data for canteen ID:", canteenId);
      const result = await syncAllFromServer(canteenId);
      if (result.success) {
        console.log("Sync complete ✅");
        setSyncStatus({ message: "Sync complete ✅", type: "success" });
      } else {
        console.log("Sync failed ❌", result.error);
        setSyncStatus({
          message: result.error || "Sync failed",
          type: "error",
        });
      }
    } catch (err) {
      console.log("Sync failed ❌", err);
      setSyncStatus({ message: "Sync failed", type: "error" });
    }
    setIsSyncing(false);
    setTimeout(() => setSyncStatus(null), 3000);
  };

  //handleSync  is call once we came to this page
  useEffect(() => {
    handleSync();
  }, []);

  const handleLogout = async () => {
    console.log("Logging out...");

    // Sync before logout (if online)
    if (await checkInternet()) {
      try {
        setIsSyncing(true);
        setSyncStatus({ message: "Syncing before logout...", type: "success" });
        await pushUnsyncedOrders();
        const canteenId = currentUserData?.canteenId ?? undefined;
        await syncAllFromServer(canteenId);
        console.log("Pre-logout sync complete ✅");
      } catch (err) {
        console.warn("⚠️ Pre-logout sync failed, logging out anyway:", err);
      } finally {
        setIsSyncing(false);
        setSyncStatus(null);
      }
    }

    // Call logout API (if online) to invalidate session on server
    if (await checkInternet()) {
      try {
        await apiPost("/session/logout", { deviceId: await getDeviceId() });
        console.log("Server logout successful ✅");
      } catch (err) {
        console.warn(
          "⚠️ Server logout failed, clearing local session anyway:",
          err,
        );
      }
    }

    // Clear token from localStorage
    localStorage.removeItem("accessToken");
    // Clear user data from Redux store
    dispatch({ type: "currentUserData", payload: null });
    dispatch({ type: "role", payload: "" });
    // Navigate to login screen
    navigate("/", { replace: true });
  };

  return (
    <>
      <header className="h-16 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="flex items-center justify-between h-full px-6 gap-4">
          {/* Left: Sidebar Toggle + Sync */}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleSidebar}
              aria-label={isCollapsed ? "Open sidebar" : "Close sidebar"}
              className="shrink-0"
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-5 w-5" />
              ) : (
                <PanelLeftClose className="h-5 w-5" />
              )}
            </Button>

            {/* Sync Button */}
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleSync}
                disabled={isSyncing}
                aria-label="Sync offline data"
                title="Sync data from server"
                className="shrink-0"
              >
                <RefreshCw
                  className={`h-5 w-5 ${isSyncing ? "animate-spin" : ""}`}
                />
              </Button>

              {/* Sync status tooltip */}
              {syncStatus && (
                <div
                  className={`absolute top-full left-0 mt-1 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shadow-lg z-50 ${
                    syncStatus.type === "success"
                      ? "bg-green-500/90 text-white"
                      : "bg-red-500/90 text-white"
                  }`}
                >
                  {syncStatus.message}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Toggle Button */}
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              {theme === "dark" ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex items-center gap-2 px-2 h-auto py-1.5"
                >
                  <User className="h-5 w-5 shrink-0" />
                  {currentUserData && (
                    <div className="hidden sm:flex flex-col items-start text-xs leading-tight">
                      <span className="font-semibold truncate max-w-[120px]">
                        {currentUserData.firstName || currentUserData.lastName
                          ? `${currentUserData.firstName ?? ""} ${currentUserData.lastName ?? ""}`.trim()
                          : "User"}
                      </span>
                      <span className="text-muted-foreground">
                        {currentUserData.mobile}
                      </span>
                    </div>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {/* Show user info inside dropdown for small screens */}
                <div className="sm:hidden px-2 py-1.5 border-b border-border mb-1">
                  <p className="text-sm font-semibold">
                    {currentUserData?.firstName || currentUserData?.lastName
                      ? `${currentUserData.firstName ?? ""} ${currentUserData.lastName ?? ""}`.trim()
                      : "User"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {currentUserData?.mobile}
                  </p>
                </div>
                <DropdownMenuItem onClick={() => setHelpOpen(true)}>
                  Help
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout}>
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Help Dialog */}
      <HelpScreen open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  );
}

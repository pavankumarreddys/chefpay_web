// ============================================================
// useSessionSocket – React hook for login-session guard
// Connects after login, registers the session, and listens
// for "session:force-logout" (another device logged in).
// ============================================================
import { useEffect, useRef, useCallback } from "react";
import { checkInternet } from "@/utils/network";
import { getSocket, disconnectSocket } from "../socket/socket";
import {
  EVENT_SESSION_REGISTER,
  EVENT_SESSION_FORCE_LOGOUT,
} from "../socket/events";
import { getDeviceId } from "@/utils/utils";

interface UseSessionSocketOptions {
  /** Current user ID (null = not logged in → socket stays off) */
  userId: number | null;
  /** Called when the server tells this device to log out */
  onForceLogout: () => void;
}

/**
 * Manages the Socket.IO connection purely for session guard.
 *
 * Flow:
 *  1. User logs in → hook connects & emits `session:register { userId, deviceId }`
 *  2. Server stores (userId ↔ socketId ↔ deviceId)
 *  3. If the same userId logs in elsewhere, server sends `session:force-logout`
 *     to every OTHER socket of that user.
 *  4. This hook receives it → calls `onForceLogout()` → app logs out.
 */
export function useSessionSocket({ userId, onForceLogout }: UseSessionSocketOptions) {
  const registeredRef = useRef(false);

  useEffect(() => {
    // Don't connect if no user or offline
    const check = async () => {
      if (!userId || !(await checkInternet())) return;
      // ...existing code...
      const socket = getSocket();
      registeredRef.current = false;
      // ── Register this session once connected ────────────
      const registerSession = async () => {
        if (registeredRef.current) return;
        try {
          const deviceId = await getDeviceId();
          socket.emit(EVENT_SESSION_REGISTER, { userId, deviceId });
          registeredRef.current = true;
          console.log("📡 Session registered via socket", { userId, deviceId });
        } catch (err) {
          console.error("Failed to register session:", err);
        }
      };
      // If already connected, register immediately; otherwise wait
      if (socket.connected) {
        registerSession();
      }
      socket.on("connect", registerSession);
      // ── Listen for force-logout ──────────────────────────
      socket.on(EVENT_SESSION_FORCE_LOGOUT, onForceLogout);
      return () => {
        socket.off("connect", registerSession);
        socket.off(EVENT_SESSION_FORCE_LOGOUT, onForceLogout);
        disconnectSocket();
      };
    };
    check();
    // eslint-disable-next-line react-hooks/exhaustive-deps

    const socket = getSocket();
    registeredRef.current = false;

    // ── Register this session once connected ────────────
    const registerSession = async () => {
      if (registeredRef.current) return;
      try {
        const deviceId = await getDeviceId();
        socket.emit(EVENT_SESSION_REGISTER, { userId, deviceId });
        registeredRef.current = true;
        console.log("📡 Session registered via socket", { userId, deviceId });
      } catch (err) {
        console.error("Failed to register session:", err);
      }
    };

    // If already connected, register immediately; otherwise wait
    if (socket.connected) {
      registerSession();
    }
    socket.on("connect", registerSession);

    // ── Listen for force-logout ──────────────────────────
    const handleForceLogout = () => {
      console.warn("🚨 Another device logged in — forcing logout on this device");
      onForceLogout();
    };
    socket.on(EVENT_SESSION_FORCE_LOGOUT, handleForceLogout);

    // ── Cleanup ──────────────────────────────────────────
    return () => {
      socket.off("connect", registerSession);
      socket.off(EVENT_SESSION_FORCE_LOGOUT, handleForceLogout);
    };
  }, [userId, onForceLogout]);

  /** Call this on manual logout to tear down the socket */
  const disconnect = useCallback(() => {
    registeredRef.current = false;
    disconnectSocket();
  }, []);

  return { disconnect };
}

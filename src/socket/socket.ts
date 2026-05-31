// ============================================================
// Socket.IO client – singleton instance
// Used only for login-session guard (force-logout on new login)
// ============================================================
import { SOCKET_URL } from "@/api/apis";
import { io, Socket } from "socket.io-client";

// Same host as the REST API (uncomment the one you need)
// const SOCKET_URL = "http://72.60.102.11:3100";
// const SOCKET_URL = "http://localhost:3100";

let socket: Socket | null = null;

/**
 * Get (or create) the shared Socket.IO client instance.
 * Sends the JWT token so the server can identify the user.
 */
export function getSocket(): Socket {
  if (socket && socket.connected) return socket;

  const token = localStorage.getItem("accessToken");

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 10000,
    autoConnect: true,
  });

  socket.on("connect", () => {
    console.log("🔌 Socket connected:", socket?.id);
  });

  socket.on("disconnect", (reason) => {
    console.warn("⚡ Socket disconnected:", reason);
  });

  socket.on("connect_error", (err) => {
    console.error("❌ Socket connection error:", err.message);
  });

  return socket;
}

/**
 * Disconnect and destroy the socket instance.
 * Call on logout.
 */
export function disconnectSocket(): void {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
    console.log("🔌 Socket disconnected & cleaned up");
  }
}

/**
 * Whether the socket is currently connected.
 */
export function isSocketConnected(): boolean {
  return socket?.connected ?? false;
}

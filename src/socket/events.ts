// ============================================================
// Socket.IO – event name constants
// Only used for session / login-guard functionality
// ============================================================

/** Client tells server "I just logged in" with userId + deviceId */
export const EVENT_SESSION_REGISTER = "session:register";

/** Server tells OTHER devices of the same user to log out */
export const EVENT_SESSION_FORCE_LOGOUT = "session:force-logout";

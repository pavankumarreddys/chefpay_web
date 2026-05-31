const USER_ROLE ={
    ADMIN: "Admin",
    CANTEEN_MANAGER: "CanteenManager",
    STAFF: "CanteenStaff"
}

/**
 * Get a stable device ID.
 * - Electron: real hardware ID (SHA-256 of MAC address + hostname) via IPC
 * - Web browser: fingerprint hash from browser/device properties (best effort)
 */
export async function getDeviceId(): Promise<string> {
  // Return cached value if already computed this session
  const cached = sessionStorage.getItem("deviceId");
  if (cached) return cached;

  // ── Electron: get real hardware-based device ID ──
  if (window.electronAPI?.isElectron) {
    try {
      const hwId = await window.electronAPI.getDeviceId();
      if (hwId) {
        sessionStorage.setItem("deviceId", hwId);
        return hwId;
      }
    } catch (err) {
      console.warn("Failed to get Electron device ID, falling back to fingerprint:", err);
    }
  }

  // ── Web browser: fingerprint fallback ──
  const components: string[] = [];
  components.push(navigator.userAgent);
  components.push(navigator.language);
  components.push(navigator.platform);
  components.push(String(navigator.hardwareConcurrency || "unknown"));
  const nav = navigator as unknown as Record<string, unknown>;
  components.push(String(nav.deviceMemory || "unknown"));
  components.push(`${screen.width}x${screen.height}x${screen.colorDepth}`);
  components.push(Intl.DateTimeFormat().resolvedOptions().timeZone);

  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (gl && gl instanceof WebGLRenderingContext) {
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      if (debugInfo) {
        components.push(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || "");
        components.push(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || "");
      }
    }
  } catch (_) {
    // WebGL not available
  }

  components.push(String(navigator.maxTouchPoints || 0));

  const raw = components.join("|||");
  let deviceId: string;

  // crypto.subtle is only available in Secure Contexts (https or localhost).
  // For plain HTTP on a deployed IP, fall back to a simple hash.
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(raw);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    deviceId = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  } else {
    // Simple fallback hash (djb2-based) for non-secure contexts (HTTP)
    let hash = 5381;
    for (let i = 0; i < raw.length; i++) {
      hash = ((hash << 5) + hash + raw.charCodeAt(i)) >>> 0;
    }
    deviceId = "fb-" + hash.toString(16).padStart(8, "0");
  }

  // Cache for this session so we don't recompute every call
  sessionStorage.setItem("deviceId", deviceId);
  return deviceId;
}

/**
 * Generate an order timestamp — current time as Unix epoch milliseconds.
 * e.g. 1710589200000
 */
export function getOrderTimestamp(): number {
  return Date.now();
}

export default USER_ROLE;
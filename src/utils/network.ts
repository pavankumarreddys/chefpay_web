// src/utils/network.ts

/**
 * Checks if the backend server is reachable (internet available for app).
 * Returns true if reachable, false otherwise.
 */
export const checkInternet = async (): Promise<boolean> => {
  try {
    const res = await fetch("http://72.60.102.11:3100/health", { cache: "no-store", mode: "cors" });
    return res.ok;
  } catch {
    return false;
  }
};

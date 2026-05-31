/**
 * QZ Tray Utility — Silent thermal printing via QZ Tray
 *
 * Flow:
 *   React App → QZ Tray WebSocket → Send Print Data → Printer Prints Automatically (no dialog)
 *
 * Prerequisites:
 *   1. Install QZ Tray on the machine: https://qz.io/download/
 *   2. Start QZ Tray (it runs in system tray)
 *   3. First time only: click "Allow" + check "Remember this decision"
 *
 * Signing:
 *   Requests are signed with a Worldtek/ChefPay certificate + private key.
 *   Each POS machine must run install-cert.bat once to trust this certificate.
 *   After that → "Allow + Remember" → silent printing forever on that machine.
 */

import qz from "qz-tray";

// ─── Certificate & Private Key for Signing ──────────────
// ChefPay certificate (CN=ChefPay, O=Worldtek, valid 10 years).
// Works on ALL machines — each machine just needs to run install-cert.bat once
// to install override.crt which tells QZ Tray to trust this certificate.
// The private key signs each request so QZ Tray can verify authenticity.

const QZ_CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIIDHjCCAgagAwIBAgIJAP71Szhd+RsFMA0GCSqGSIb3DQEBCwUAMDIxEDAOBgNV
BAMMB0NoZWZQYXkxETAPBgNVBAoMCFdvcmxkdGVrMQswCQYDVQQGEwJJTjAeFw0y
NjAzMDkwNjE5MjVaFw0zNjAzMDYwNjE5MjVaMDIxEDAOBgNVBAMMB0NoZWZQYXkx
ETAPBgNVBAoMCFdvcmxkdGVrMQswCQYDVQQGEwJJTjCCASIwDQYJKoZIhvcNAQEB
BQADggEPADCCAQoCggEBALiduWFoCb88RpbizWOzoubR5rLkBnRv+HaneZNBX0u0
8swcYoapsmHHcKptUr51qlOLcTSp7gPYDnmyMXv93qDVHOqWZTVMfWqWZUs85IDg
35AM158NgyQYTz7FJkggg+6uSQkDhecT4G5HogrI8yGBvnKggQr6SDZ6HYRk0AX+
VAchhDEsJREAQP93cLj/7A5bQ+K5GVujf9D4p10YcaG5Gq55mfJwp8MAzu6K5dcD
MpBXeKiCbLRBeYSLgawTLHCEqu3NoLali/VeeB4n9NkvFJ7OLUWHkeb6I2dJLdqE
jX2InX1vTKsSEqx47M9Hh2+29XpiF9L5GO6D2FuNbjECAwEAAaM3MDUwMwYDVR0R
BCwwKoIJbG9jYWxob3N0ggsqLmxvY2FsaG9zdIcEfwAAAYcEAAAAAIcESDxmCzAN
BgkqhkiG9w0BAQsFAAOCAQEAsGAiS3vqI8kUF31Zn4h4j6uaJyXHGMa0eHRzw45P
3YN3NuSlHRaDQKL96D9VYp7MozThMaplWWJhw7MZuCH6afJbv6oQubApTOXSZda6
fUue5DqkgCKtvwclvlHcxgllPpNI4CCKht6YkVEMz3FuaZzTZLMiF7bJtFPv8wqB
MO/go4XDe1WuA/m4QmMMLXLVjqxmdOfDXAykQJx03UxYRcAFEVOqNVJbN/jfIYIg
alcFVk6LnhN09qrbzBHOcL/JMKkBgm6xC7R5Qq6PNQVOKnWoTL3PAM630cd9pOP4
ygcAMaUpXg51l/a5oOAf4yhI+Pve+ig8q0ax566VcLUdGA==
-----END CERTIFICATE-----`;

const QZ_PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----
MIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQC4nblhaAm/PEaW
4s1js6Lm0eay5AZ0b/h2p3mTQV9LtPLMHGKGqbJhx3CqbVK+dapTi3E0qe4D2A55
sjF7/d6g1RzqlmU1TH1qlmVLPOSA4N+QDNefDYMkGE8+xSZIIIPurkkJA4XnE+Bu
R6IKyPMhgb5yoIEK+kg2eh2EZNAF/lQHIYQxLCURAED/d3C4/+wOW0PiuRlbo3/Q
+KddGHGhuRqueZnycKfDAM7uiuXXAzKQV3iogmy0QXmEi4GsEyxwhKrtzaC2pYv1
XngeJ/TZLxSezi1Fh5Hm+iNnSS3ahI19iJ19b0yrEhKseOzPR4dvtvV6YhfS+Rju
g9hbjW4xAgMBAAECggEAP2vfrXjCMHIShe8wQ9oIUmc1a6suFH4KyyhJea7xf96P
slLl/gD6COEs8T9RN6DQfJbgswjVfXiRsHjoywGxo2rS3jwAVMkMJLu53Jj0ntmh
s6jVwgwwSwwW3Sd5OToCWNKCwJf3PiTz6q6tGitiatZZiKNe8Vh9ykk1LrA7TnM1
GPZwfE95hNW5259SjPPVecOlrLE9JnXnPdKXYvFQ74gxNoqwxw8yFJRNlD/JELlm
YnVXBlhTZynXaKy/ZMjFaN9092Oo84ASYHYzXOjQmTun4XDXJ3eJapmRBjEyuqL5
ZERkzetyPvGlw0rWGmDPn4PAIHzEXHv2rIglIr0o4QKBgQDfrD8Xc7FkqejeAjLj
keNotUiKNpiyLF07FvtBcWcHHwHsi3JA+Q5glJ/SBhEVlh7AdfBk+W1tooDjyUip
8dVxMSqn2tFDLFymEWG+Qan5bj5CTlcYJx4DEtLDsqTQps7+d+p59+8Ju9O7JwjB
MLnAv5sXN8iYE9Wo4vEZg90jHQKBgQDTTGdJTO7HuM9PsHTly6/CQVdR2p9TG4AO
yXqHw+M4mzfMEUqf1tcKzifWQ6Fv0vpVRMXkRYvp/m5BJnwsSQ4nelU89tMncqrk
YjIIq55qvILgfhODjC1fxnPKDBSJdWmaIN1HilHA3zwa7W2EOpJ7y/lldIG/UT+O
PXs2P2LXJQKBgGesph3PsVTQcLCe4kmbMIYzKOlvfv1vFNOzxkhCMRga5kBnLlEx
X9miaiXmS/rud1iMEh4rgu5DWWy7uqOTBXUO7g+ZnE9/e346Jk0SkJ+d2tvPBg2a
7A1Op0SwRDa2atGGcbeRFUo0tmJUKHmrhR3zcgakA6WB5BIBBvHlrhV9AoGAeWJt
/4ULs36u0dfL/+s4h/7je+l9F9A3i8cg9feJhA5fSoMwfIx+Mv3lksh9aHEqUGvW
x2FQlFcO3ayPLx203OcBKqmc+g98rwDeP27f7e9nvDGRYkPYGSo3gH3aGnFx/hId
LKkAeC2GKO32uTywxB+UoT0CAHdbbIpTSwG09WUCgYAdfyTgSdQal/LVaYyvPrGv
CjUPgr2G2oqyEP0y+eNleO14PG/sZEV3OQ+WnRruu8lT24Pz1xM896AOKzKqLBmc
sQDUggDkBFGdfityyPrjqidwGAM8WkPJLvCvMd4ArZDcfysIOFJlAmrtVgrI6gz0
fT0IryWt4+Js/2s0xx+G2A==
-----END PRIVATE KEY-----`;

// ─── Web Crypto Signing Helpers ─────────────────────────

/**
 * Convert a PEM-encoded private key to an ArrayBuffer for Web Crypto API.
 */
function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/** Cached CryptoKey so we only import once */
let _cachedSigningKey: CryptoKey | null = null;

/**
 * Import the RSA private key as a CryptoKey for signing.
 * Uses SHA-512 to match QZ Tray 2.1+ default signAlgorithm.
 */
async function getSigningKey(): Promise<CryptoKey> {
  if (_cachedSigningKey) return _cachedSigningKey;

  const keyBuffer = pemToArrayBuffer(QZ_PRIVATE_KEY);
  _cachedSigningKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBuffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-512" },
    false,
    ["sign"],
  );
  return _cachedSigningKey;
}

/**
 * Sign a string using the private key and return a base64-encoded signature.
 * This is what QZ Tray uses to verify the request is from a trusted source.
 */
async function signData(toSign: string): Promise<string> {
  const key = await getSigningKey();
  const encoder = new TextEncoder();
  const data = encoder.encode(toSign);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, data);
  // Convert ArrayBuffer → base64
  const bytes = new Uint8Array(signature);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// ─── Set up QZ Security IMMEDIATELY at module load ──────
// CRITICAL: This MUST run before qz.websocket.connect() is called.
// The certificate is sent during the websocket handshake.
// If security is set up after connect, QZ Tray sees "anonymous request".

(function initQZSecurity() {
  // 1. Provide the certificate — QZ Tray reads this during connection handshake
  qz.security.setCertificatePromise(function (
    resolve: (cert: string) => void,
  ) {
    resolve(QZ_CERTIFICATE);
  });

  // 2. Use SHA512 — QZ Tray 2.1+ default signing algorithm.
  qz.security.setSignatureAlgorithm("SHA512");

  // 3. Sign every request so QZ Tray can verify identity
  qz.security.setSignaturePromise(function (dataToSign: string) {
    return function (resolve: (sig: string) => void, reject: (e: unknown) => void) {
      signData(dataToSign)
        .then(function (signature: string) {
          console.log("[QZ] Signature generated successfully, length:", signature.length);
          resolve(signature);
        })
        .catch(function (err: unknown) {
          console.error("[QZ] Signing FAILED:", err);
          reject(err);
        });
    };
  });

  console.log("[QZ] Security initialized at module load — cert + SHA512 signing ready");
})();

// ─── Connection ─────────────────────────────────────────

let connectionPromise: Promise<void> | null = null;

/**
 * Connect to QZ Tray. Re-uses existing connection if already active.
 * If there's an existing connection that was made before signing was set up,
 * it will disconnect and reconnect so the certificate is sent properly.
 */
export const connectQZ = async (): Promise<boolean> => {
  try {
    if (qz.websocket.isActive()) {
      console.log("[QZ] Already connected");
      return true;
    }

    // ── Protocol detection ────────────────────────────────────────────────
    // QZ Tray exposes two ports on the LOCAL machine:
    //   wss://localhost:8181  — secure WebSocket (TLS, self-signed cert)
    //   ws://localhost:8182   — plain WebSocket (no TLS)
    //
    // When the app is served over plain HTTP from a remote IP (e.g. 72.60.102.11),
    // browsers BLOCK wss://localhost:8181 because the QZ self-signed cert is
    // untrusted in the browser's TLS layer (different from QZ's own trust store).
    // In that case we MUST use usingSecure:false so qz-tray connects on ws://8182.
    //
    // qz.websocket.connect() options:
    //   host        — hostname ONLY (e.g. "localhost"), NOT a full ws:// URL
    //   usingSecure — true  → uses wss:// ports [8181, 8282, 8383, 8484]
    //                 false → uses ws://  ports [8182, 8283, 8384, 8485]
    const isSecurePage =
      window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";

    const connectOptions = {
      host: "localhost",       // always connect to QZ on the local machine
      usingSecure: isSecurePage, // false = use ws:// port 8182 (no TLS needed for HTTP pages)
      retries: 5,
      delay: 1,
    };

    console.log(
      `[QZ] Page: ${window.location.protocol}//${window.location.hostname}`,
      `→ usingSecure: ${connectOptions.usingSecure}`,
      `→ port: ${connectOptions.usingSecure ? "8181 (wss)" : "8182 (ws)"}`
    );

    // Prevent multiple simultaneous connection attempts
    if (!connectionPromise) {
      connectionPromise = qz.websocket.connect(connectOptions);
    }

    await connectionPromise;
    connectionPromise = null;
    console.log("[QZ] Connected successfully (signed)");
    return true;
  } catch (error: unknown) {
    connectionPromise = null;
    // Handle "already active" gracefully
    if (error instanceof Error && error.message?.includes("already active")) {
      console.log("[QZ] Connection already active");
      return true;
    }
    console.error("[QZ] Connection failed:", error);
    return false;
  }
};

/**
 * Disconnect from QZ Tray.
 */
export const disconnectQZ = async (): Promise<void> => {
  try {
    if (qz.websocket.isActive()) {
      await qz.websocket.disconnect();
      console.log("[QZ] Disconnected");
    }
  } catch (error) {
    console.error("[QZ] Disconnect error:", error);
  }
};

/**
 * Check if QZ Tray is connected.
 */
export const isQZConnected = (): boolean => {
  return qz.websocket.isActive();
};

// ─── Printer Discovery ──────────────────────────────────

/**
 * Find all available printers. Returns an array of printer name strings.
 */
export const findPrinters = async (): Promise<string[]> => {
  try {
    const connected = await connectQZ();
    if (!connected) return [];

    // qz.printers.find() with no args returns all printers
    const result = await qz.printers.find();
    console.log("[QZ] Raw printers result:", result, typeof result);

    let printers: string[] = [];
    if (Array.isArray(result)) {
      printers = result.filter((p) => typeof p === "string" && p.trim() !== "");
    } else if (typeof result === "string" && result.trim() !== "") {
      printers = [result];
    } else if (result && typeof result === "object") {
      // Some versions return an object — convert values to array
      printers = Object.values(result as Record<string, string>).filter(
        (p) => typeof p === "string" && p.trim() !== "",
      );
    }

    console.log("[QZ] Available printers:", printers);
    return printers;
  } catch (error) {
    console.error("[QZ] Printer discovery failed:", error);
    return [];
  }
};

/**
 * Find a specific printer by name (exact match).
 */
export const findPrinter = async (
  printerName: string,
): Promise<string | null> => {
  try {
    const connected = await connectQZ();
    if (!connected) return null;

    const printer = await qz.printers.find(printerName);
    console.log("[QZ] Found printer:", printer);
    return printer || null;
  } catch (error) {
    console.error("[QZ] Printer not found:", printerName, error);
    return null;
  }
};

// ─── Printing ───────────────────────────────────────────

/**
 * Print raw text to a thermal/POS printer (ESC/POS compatible).
 * This sends plain text directly — ideal for receipt printers.
 *
 * @param printerName - Exact printer name (use findPrinters() to discover)
 * @param textData    - The raw text string to print
 */
export const printRawText = async (
  printerName: string,
  textData: string,
): Promise<boolean> => {
  try {
    const connected = await connectQZ();
    if (!connected) {
      console.error("[QZ] Not connected — cannot print");
      return false;
    }

    const config = qz.configs.create(printerName);

    const data = [
      {
        type: "raw" as const,
        format: "plain" as const,
        data: textData,
      },
    ];

    await qz.print(config, data);
    console.log("[QZ] Raw text print successful");
    return true;
  } catch (error) {
    console.error("[QZ] Raw text print failed:", error);
    return false;
  }
};

/**
 * Print HTML content to a printer.
 * QZ Tray renders the HTML and sends it to the printer.
 *
 * @param printerName - Exact printer name
 * @param htmlContent - Full HTML string to print
 */
export const printHTML = async (
  printerName: string,
  htmlContent: string,
): Promise<boolean> => {
  try {
    const connected = await connectQZ();
    if (!connected) {
      console.error("[QZ] Not connected — cannot print");
      return false;
    }

    const config = qz.configs.create(printerName, {
      margins: { top: 0, right: 0, bottom: 0, left: 0 },
      units: "mm",
      scaleContent: true,
    });

    const data = [
      {
        type: "pixel" as const,
        format: "html" as const,
        data: htmlContent,
      },
    ];

    await qz.print(config, data);
    console.log("[QZ] HTML print successful");
    return true;
  } catch (error) {
    console.error("[QZ] HTML print failed:", error);
    return false;
  }
};

/**
 * Print ESC/POS commands for thermal printers.
 * This gives full control over formatting (bold, cut, etc.)
 *
 * @param printerName - Exact printer name
 * @param escPosData  - Array of ESC/POS byte commands or strings
 */
export const printESCPOS = async (
  printerName: string,
  escPosData: Array<string | number[]>,
): Promise<boolean> => {
  try {
    const connected = await connectQZ();
    if (!connected) {
      console.error("[QZ] Not connected — cannot print");
      return false;
    }

    const config = qz.configs.create(printerName);

    const data = escPosData.map((item) => {
      if (typeof item === "string") {
        return { type: "raw" as const, format: "plain" as const, data: item };
      }
      return { type: "raw" as const, format: "command" as const, data: item };
    });

    await qz.print(config, data);
    console.log("[QZ] ESC/POS print successful");
    return true;
  } catch (error) {
    console.error("[QZ] ESC/POS print failed:", error);
    return false;
  }
};

// ─── Saved Printer Name (localStorage) ──────────────────

const PRINTER_STORAGE_KEY = "qz_printer_name";

/**
 * Save the selected printer name to localStorage.
 */
export const savePrinterName = (name: string): void => {
  localStorage.setItem(PRINTER_STORAGE_KEY, name);
};

/**
 * Get the saved printer name from localStorage.
 */
export const getSavedPrinterName = (): string | null => {
  return localStorage.getItem(PRINTER_STORAGE_KEY);
};

/**
 * Remove the saved printer name from localStorage.
 */
export const clearSavedPrinterName = (): void => {
  localStorage.removeItem(PRINTER_STORAGE_KEY);
};

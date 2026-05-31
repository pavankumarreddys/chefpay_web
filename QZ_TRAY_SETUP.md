# QZ Tray Setup — Silent Printing for ChefPay

## One-Time Setup on the POS Machine (Windows)

### Step 1: Install QZ Tray
- Download from https://qz.io/download/
- Install and run it (appears in system tray)

### Step 2: Install the ChefPay certificate into QZ Tray

#### EASY WAY — Run the installer script (Recommended)

1. Copy the **entire `certs` folder** to the Windows POS machine
2. Right-click **`install-cert.bat`** → **"Run as administrator"**
3. Done! It does everything automatically:
   - Copies `override.crt` to QZ Tray root folder (trusted root override)
   - Copies `digital-certificate.txt` to QZ Tray `override/` subfolder
   - Adds `authcert.override` entry to `qz-tray.properties`
   - Whitelists the cert in `allowed.dat` via `--allow` command
   - Restarts QZ Tray

#### MANUAL WAY — If the script doesn't work

You need to do **4 things**:

**1. Copy `override.crt`** → to QZ Tray root folder:
```
C:\Program Files\QZ Tray\override.crt
```
> ⚠️ This goes directly in the QZ Tray folder, NOT inside a subfolder.

**2. Copy `digital-certificate.txt`** → to `override` subfolder:
```
C:\Program Files\QZ Tray\override\digital-certificate.txt
```
> ⚠️ Create the `override` folder if it doesn't exist.

**3. Add to `qz-tray.properties`** (create the file if it doesn't exist):
```
C:\Program Files\QZ Tray\qz-tray.properties
```
Add this line:
```
authcert.override=C:\Program Files\QZ Tray\override.crt
```

**4. Whitelist the certificate** — Run in **Command Prompt (as Administrator)**:
```
cd "C:\Program Files\QZ Tray"
qz-tray-console.exe --allow "C:\Program Files\QZ Tray\override\digital-certificate.txt"
qz-tray-console.exe --allow "C:\Program Files\QZ Tray\override.crt"
```

### Step 3: Restart QZ Tray
- Right-click QZ Tray icon in system tray → **Exit**
- Start QZ Tray again
- **IMPORTANT**: QZ Tray must be restarted AFTER the files are placed

### Step 4: First Print — Should Be Silent
- After running the install script, printing should be **fully silent** (no popup at all)
- If a popup still appears, the "Remember this decision" checkbox should now work properly — check it and click "Allow"
- After that, all future prints will be 100% silent forever

### Certificate Details
- **Common Name:** ChefPay
- **Organization:** Worldtek
- **Valid:** 2026-03-09 to 2036-03-06 (10 years)
- **Trusted Domains:** localhost, *.localhost, 127.0.0.1, 0.0.0.0, **72.60.102.11**
- **Note:** When you get a final production domain, regenerate the certificate with that domain added

---

## How It Works

```
React App (ChefPay)
      ↓  (signed request with certificate)
QZ Tray (trusts ChefPay certificate via override.crt + authcert.override + allowed.dat)
      ↓  (sends data to printer)
POS-80 Thermal Printer → Prints silently!
```

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "Remember" checkbox disables "Allow" button | Run `install-cert.bat` as admin, then restart QZ Tray. This is caused by the certificate not being trusted as root. |
| QZ Tray popup every time | Make sure `override.crt` is in QZ Tray root AND `authcert.override` is in `qz-tray.properties` |
| "WebSocket connection failed" | Start QZ Tray — it must be running in system tray |
| "Printer not found" | Check exact printer name in Printer Settings dialog |
| Firewall blocking | Allow `qz-tray.exe` in Windows Firewall |
| Still shows "Untrusted" | Check QZ Tray logs: tray icon → Advanced → Troubleshooting → Zip Logs |

# ChefPay — Windows Build Guide

> **Purpose:** Build the ChefPay `.exe` installer on a Windows machine.  
> **Time needed:** ~10 minutes  
> **Who:** Anyone with a Windows laptop (no coding knowledge needed)

---

## Step 1: Install Node.js

1. Open browser → Go to **https://nodejs.org**
2. Download the **LTS** version (green button)
3. Double-click the downloaded file → Click **Next → Next → Next → Install**
4. Wait for installation to finish → Click **Finish**

### Verify it worked:
Open **Command Prompt** (press `Win + R`, type `cmd`, press Enter) and run:
```
node --version
```
You should see something like `v18.x.x` or `v20.x.x` ✅

---

## Step 2: Install Git

1. Open browser → Go to **https://git-scm.com/download/win**
2. Download will start automatically
3. Double-click the downloaded file → Click **Next → Next → Next → Install**
4. Wait for installation to finish → Click **Finish**

### Verify it worked:
Open a **NEW** Command Prompt and run:
```
git --version
```
You should see something like `git version 2.x.x` ✅

---

## Step 3: Download the Project

Open **Command Prompt** and run these commands one by one:

```
cd Desktop
git clone https://github.com/Xtsservices/ChefPay_Client.git
cd ChefPay_Client
```

---

## Step 4: Install Dependencies

Run this command (wait for it to finish, may take 2-3 minutes):

```
npm install
```

You'll see a lot of text scrolling. Wait until you see something like:
```
added XXX packages in XXs
```
That means it's done ✅

---

## Step 5: Build the Windows Installer

Run this command (wait for it to finish, may take 3-5 minutes):

```
npm run electron:build
```

You'll see build output. Wait until it finishes completely.

---

## Step 6: Find the Built Files

When the build is done, the files will be at:

```
Desktop\ChefPay_Client\release\
```

You'll find:

| File | What it is |
|------|------------|
| `ChefPay-Setup-1.0.0.exe` | **Installer** — double-click to install on any Windows PC |
| `win-unpacked\ChefPay.exe` | **Portable** — just run directly, no install needed |

---

## Step 7: Copy the Installer

1. Open File Explorer
2. Go to `Desktop → ChefPay_Client → release`
3. Copy **`ChefPay-Setup-1.0.0.exe`** to a USB drive or Google Drive
4. That's the ONLY file you need to share with customers!

---

## Done! 🎉

### To install on customer's Windows PC:
1. Copy `ChefPay-Setup-1.0.0.exe` to their computer
2. Double-click it
3. If SmartScreen warning appears → Click **"More info"** → **"Run anyway"**
4. Follow the installer → Click **Next → Install → Finish**
5. App will appear on Desktop with shortcut ✅

---

## Quick Reference (All Commands in Order)

Copy-paste these into Command Prompt one by one:

```
cd Desktop
git clone https://github.com/Xtsservices/ChefPay_Client.git
cd ChefPay_Client
npm install
npm run electron:build
```

Then find the `.exe` at: `Desktop\ChefPay_Client\release\ChefPay-Setup-1.0.0.exe`

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `node` not recognized | Restart Command Prompt after installing Node.js |
| `git` not recognized | Restart Command Prompt after installing Git |
| `npm install` fails | Run `npm cache clean --force` then `npm install` again |
| Build fails | Make sure you have at least **2 GB free disk space** |
| SmartScreen blocks the app | Click "More info" → "Run anyway" (app is not code-signed yet) |

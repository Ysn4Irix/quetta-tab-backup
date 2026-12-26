# Cloud Tab Sync Setup Guide (Quetta Android → Private GitHub Repo → Helium / Chromium PC)

This guide sets up the **separate** companion MV3 extension pair under `companion/`:
- **Android Sender (`companion/android-sender/`):** Encrypts regular open Quetta tabs client-side (`PBKDF2-SHA256` + `AES-256-GCM`) and uploads the ciphertext to a private GitHub repository.
- **PC Viewer (`companion/pc-viewer/`):** Pulls and decrypts snapshots inside **Helium** or any standard Chromium browser (Chrome, Edge, Brave, Vivaldi).

Your existing offline backup extension in `extension/` (`v1.3.1`) remains completely untouched and offline-only.

## 1. Create a Dedicated Private GitHub Repository & Token

1. Create a **new private repository** (for example `quetta-tabs-sync`). Initialize it with a default branch `main` (empty or with a README).
2. Create a **fine-grained Personal Access Token (PAT)** in GitHub **Settings → Developer settings → Personal access tokens → Fine-grained tokens**:
   - **Repository access:** *Only select repositories* → pick `quetta-tabs-sync`.
   - **Permissions:** *Repository permissions → Contents*:
     - **Read and write** for the Android Sender (can also be reused on PC, or create a separate **Read-only** token for Windows PC Viewer!).
3. Choose a strong **encryption passphrase** (at least 8 characters; 16+ recommended). Write it down in your password manager — snapshots cannot be decrypted without it.

## 2. Build the Companion Packages

```powershell
# Windows PowerShell (use python3 on macOS/Linux)
py -3 scripts/build_companion.py
```

This outputs:
- `dist/unpacked/android-sender/` and `dist/Quetta_Sync_Android_v0.1.0.zip`
- `dist/unpacked/pc-viewer/` and `dist/Quetta_PC_Tab_Viewer_v0.1.0.zip`

Tag-driven GitHub Releases (`.github/workflows/release.yml`) also build and attach both companion `.zip` archives and signed `.crx` packages (signed with dedicated `CRX_SYNC_ANDROID_KEY_PEM` and `CRX_PC_VIEWER_KEY_PEM` secrets so each extension keeps its own unique ID). On Windows Chromium browsers, loading `dist/unpacked/pc-viewer/` unpacked remains recommended if off-store `.crx` installation is blocked.

## 3. Install & Verify on Quetta Android

1. Import `dist/Quetta_Sync_Android_v0.1.0.zip` into Quetta Android's extension settings.
2. Open **Quetta Tab Sync** → expand **GitHub & encryption settings**.
3. Enter your GitHub **owner**, **private repository name**, **branch** (`main`), **file path** (`snapshots/quetta-tabs.enc.json`), **device label**, **fine-grained PAT**, and **encryption passphrase**.
4. Leave **Auto-sync on browser/device activity** off during the first check; press **Save settings**.
5. Press **Check Quetta APIs** and verify:
   - `tabs.query: ok` and how many regular tabs include a `title`.
   - `crypto.subtle: ok` (required for client-side E2EE).
   - `idle:` state reported.
6. Press **Sync now**. Check your private GitHub repository for `snapshots/quetta-tabs.enc.json` — verify it contains only encrypted JSON (`format: "quetta-tab-sync-e2ee-v1"`) and no plaintext URLs.
7. Optionally enable **Auto-sync on browser/device activity** with your preferred minimum interval (default `60` minutes; no repeating background polling alarms are used).

## 4. Install on Windows (Helium or Other Chromium Browsers)

1. Open your browser's extensions page (for example `chrome://extensions` in Helium/Chrome/Brave or `edge://extensions` in Edge).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `dist/unpacked/pc-viewer/` (or import `dist/Quetta_PC_Tab_Viewer_v0.1.0.zip` if supported).
4. Open the **Quetta Tab Viewer** toolbar icon → **Settings**.
5. Enter the exact same **owner**, **repository**, **branch**, **file path**, your PAT (**Read-only** is sufficient on Windows), and your **encryption passphrase**.
6. Press **Save & sync now**, then click **Back to viewer**.

## 5. Security & Troubleshooting Notes

- **Multi-phone setup:** Use a distinct snapshot path per phone (for example `snapshots/pixel.enc.json`) so devices never overwrite each other.
- **No incognito sync:** `"incognito": "not_allowed"` and `!tab.incognito` exclude private tabs; internal `chrome://` and `javascript:` URLs are never synced or rendered as clickable links.
- **Token/passphrase storage:** Secrets stay in `chrome.storage.local` (never `chrome.storage.sync`) and are sent only to `api.github.com`. Use **Clear credentials & cache** in Settings to remove them locally.
- **401 / 403 errors:** Confirm the PAT has not expired and has `Contents` access to that exact private repository.
- **900 KB limit:** Snapshots exceeding 900 KB encrypted are blocked cleanly before upload to stay within GitHub's 1 MB inline Contents API limit.

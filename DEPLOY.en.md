# Deployment Guide — `misu` (English)

[Ghid în română](DEPLOY.md)

Follow these steps to deploy **misu** in under 15 minutes with minimal or zero running costs.

---

## 1. Set Up Google Sheets
1. Create a new Spreadsheet in Google Drive (e.g. `Misu — Community Cat`).
2. Copy the Spreadsheet ID from its URL (`https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit`).
3. Open **Extensions → Apps Script**.
4. Replace `Code.gs` with the contents of [`Code.gs`](Code.gs) and save.
5. In the Apps Script editor, select `setupSheets` and click **Run** (approve permissions).
   - All 8 tabs are created automatically: `Config`, `Jurnal_Hranire`, `Stoc_Hrana`, `Donatii_Bani`, `Vizite_Vet`, `Tratamente_Vet`, `Limite_Zi`, `Jurnal_Proactiv`.
6. See full column specifications in [`google-sheets/sheet_structure_en.md`](google-sheets/sheet_structure_en.md).

---

## 2. Configure Settings (`Config` Tab & Script Properties)
1. In the `Config` tab, replace the template values from [`config.template.json`](config.template.json):
   - `Revolut_Link`: your treasurer's real Revolut link (replace `https://revolut.me/exemplu`)
   - `Titular_Revolut`: account holder name (replace `Ion Popescu (Ap. 12)`)
   - `ID_Autorizat_Pusculita`: normalized phone/ID of the authorized treasurer, e.g. `407xxxxxxxx` (replace `40700000000`)
   - `Link_Sheet_Public`: the Spreadsheet's **Viewer** share URL
2. **Recommended Privacy (for public Viewer Sheets):** So personal phone numbers and Revolut details are not exposed in the public `Config` tab, run `migrateSensitiveConfigToProperties()` once in the Apps Script editor (or set `ID_AUTORIZAT_PUSCULITA`, `REVOLUT_LINK`, `TITULAR_REVOLUT` directly in **Project Settings (⚙️) → Script Properties**). This keeps `[Privat — Script Properties]` in `Config` and pseudonymizes `User_ID` columns (`usr_xxxxxxxx`).
3. In Apps Script, go to **Project Settings (⚙️) → Script Properties** and add:
   - `GEMINI_API_KEY`: Google AI Studio API key (optional if using Zero-AI mode only)
   - `GEMINI_MODEL`: `gemini-3.5-flash-lite` (optional, default)
   - `SHEET_ID`: Spreadsheet ID (optional when container-bound)
   - `ADMIN_EMAIL`: treasurer/admin email for instant Revolut Group Pocket invite notifications (optional — defaults to the deploying owner's Google email; run `authorizeNotifications()` once in the Apps Script editor to grant `MailApp` permission)
   - Optional external webhook/group push settings: `WHATSAPP_API_URL`, `WHATSAPP_TOKEN`, `GROUP_CHAT_ID`, `BOT_PHONE_NUMBER`, `WEBHOOK_VERIFY_TOKEN`, `WEBHOOK_SECRET` (recommended to prevent spoofed `POST` requests — pass `?secret=...` in the Web App URL or `secret` in JSON)

---

## 3. Full Transparency (Google Sheets Viewer)
- **Manual:** Click **Share → General access → Anyone with the link → Viewer**, copy the link, and paste it into `Config` → `Link_Sheet_Public`.
- **Automated (optional):** Add [`extras/auto_viewer_access.gs`](extras/auto_viewer_access.gs) to your Apps Script project and run `configurePublicViewerAccess()`.

---

## 4. Choose Your Operating Mode

### Option A: Conversational AI Bot (Webhook `doPost`)
1. In Apps Script: **Deploy → New deployment → Web app**.
2. **Execute as:** `Me` | **Who has access:** `Anyone`.
3. Point your WhatsApp bridge / webhook to the deployed Web App URL (sending JSON with `text`, `senderId`, `senderName`, `isGroup`, `isReplyToBot`, `chatId`, or Meta Cloud API payload).
4. Incoming traffic passes 0-token filters before calling Gemini:
   - Group chats require mention (`misu`, `mișu`, `mishu`) or reply to bot;
   - Long off-topic messages (> `Max_Caractere_Offtopic`) are rejected at 0 tokens;
   - Daily per-user quota (`Limita_Mesaje_Zi_User`) is enforced via `Limite_Zi`.

### Option B: Optional Zero-AI Mode (Google Form, 0 tokens)
1. In Google Sheets: **Tools → Create a new form** (or link an existing Form).
2. Add the questions documented in [`google-sheets/sheet_structure_en.md`](google-sheets/sheet_structure_en.md#optional-zero-ai-mode-google-form).
3. In Apps Script: **Triggers (⏰) → Add Trigger**:
   - Function: `onFormSubmit`
   - Event source: `From spreadsheet`
   - Event type: `On form submit`
4. Neighbors can log feedings, donations, and vet visits **with no Gemini API key and zero API cost**.

---

## 5. Optional Scheduled Triggers (Cleanup & Proactive Alerts)
1. **Safe Cleanup (`curataDateNerelevante`):**
   - Schedule `curataDateNerelevante` weekly via a time-driven trigger (or add [`extras/cleanup_stale_data.gs`](extras/cleanup_stale_data.gs) and run `installCleanupTrigger()`).
   - Built-in safety guards always preserve `Donatii_Bani` and `Vizite_Vet`.
2. **Proactive Group Alerts (`verificaSiAnuntaPeGrup`):**
   - **Recommended (Pull over HTTPS from bridge — 0 open ports on VM):** [`bridge/index.js`](bridge/index.js) automatically polls Apps Script every `60` minutes (`PROACTIVE_POLL_MS=3600000`) with `{ "source": "proactive_poll" }` and posts due alerts to `ALLOWED_GROUP_JIDS`. Requires no extra Apps Script trigger or firewall changes.
   - **Push Alternative:** hourly trigger on `verificaSiAnuntaPeGrup` + reachable `WHATSAPP_API_URL`.
   - Automatically honors `Ore_Liniste_Grup` (`22-08`), `Max_Proactive_Grup_Zi` (`2`), `Min_Ore_Intre_Proactive` (`6`), active/upcoming treatments, and the feeding watchdog (`Ore_Alerta_Nehranit`: `14` hours).

---

## 6. Optional: `clasp` CLI Deploy & Local Tests
- Copy [`.clasp.json.example`](.clasp.json.example) to `.clasp.json`, set your `scriptId`, and run `clasp push` ([`.claspignore`](.claspignore) excludes non-GAS docs/tests).
- Run the local stress test suite (Node.js 18+): `node tests/stress_test.js`.

---

## 7. Optional: Revolut Push-Notification Auto-Sync (0 tokens)
The Web App accepts Revolut push notifications forwarded directly from the treasurer's phone, strictly guarded by `WEBHOOK_SECRET`:
- **Safety Filter:** by default logs notifications matching `Mișu`, `Pocket`, pet shops (`Animax`, `Zooplus`, `PetMart`, `MaxiPet`), or vet care (`vet`, `clinic`, `cabinet`). To **strictly track only your Pocket** (avoiding personal pet purchases), set **Script Properties** `REVOLUT_STRICT_POCKET=true` and `REVOLUT_POCKET_NAME=Mișu` (or run `enableStrictRevolutPocket()` once). In strict mode, only notifications mentioning the pocket name or requests with `"dedicatedCard": true` / `"force": true` (e.g., iPhone Shortcuts on a dedicated virtual card) are logged.
- **Endpoint:** `POST <WEB_APP_URL>?secret=<WEBHOOK_SECRET>`
- **JSON Body:**
  ```json
  {
    "source": "revolut_notification",
    "revolutNotification": "<Revolut notification text>"
  }
  ```
- **Android (MacroDroid):** Trigger **Notification Received** (`Revolut`) → Action **HTTP Request (`POST`)** with the URL above and JSON body (`Content-Type: application/json`).
- **iPhone (Apple Shortcuts):** *Automation → Transaction* → Action **Get Contents of URL** (`Method: POST`, `Request Body: JSON` with `source` and `revolutNotification`, optionally adding `"force": true` when filtered in the shortcut).

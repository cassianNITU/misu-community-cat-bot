# Ghid de instalare — `misu` (Română)

[English Deployment Guide](DEPLOY.en.md)

Acest ghid explică pas cu pas cum pui în funcțiune botul **misu** în mai puțin de 15 minute, cu costuri minime.

---

## 1. Pregătirea Google Sheets
1. Creează un Spreadsheet nou în Google Drive (ex: `Misu — Pisoiul Blocului`).
2. Copiază ID-ul fișierului din URL (`https://docs.google.com/spreadsheets/d/<ID_FISIER>/edit`).
3. Deschide **Extensions → Apps Script**.
4. Înlocuiește conținutul din `Code.gs` cu cel din [`Code.gs`](Code.gs) și salvează.
5. Din editorul Apps Script, selectează funcția `setupSheets` și apasă **Run** (acordă permisiunile cerute).
   - Se vor crea automat toate cele 8 tab-uri: `Config`, `Jurnal_Hranire`, `Stoc_Hrana`, `Donatii_Bani`, `Vizite_Vet`, `Tratamente_Vet`, `Limite_Zi`, `Jurnal_Proactiv`.
6. Vezi descrierea completă a coloanelor în [`google-sheets/sheet_structure_ro.md`](google-sheets/sheet_structure_ro.md).

---

## 2. Configurarea parametrilor (`Config` și Script Properties)
1. În tab-ul `Config` al Spreadsheet-ului, actualizează valorile după [`config.template.json`](config.template.json):
   - `Revolut_Link`: link-ul real Revolut al trezorierului (înlocuiește `https://revolut.me/exemplu`)
   - `Titular_Revolut`: numele afișat la donații (înlocuiește `Ion Popescu (Ap. 12)`)
   - `ID_Autorizat_Pusculita`: numărul de telefon normalizat al trezorierului, ex. `407xxxxxxxx` (înlocuiește `40700000000`)
   - `Link_Sheet_Public`: link-ul cu permisiune **Viewer** al Spreadsheet-ului
2. **Confidențialitate recomandată (pentru Sheet public):** Pentru ca numărul de telefon și datele Revolut să nu fie vizibile în tab-ul public `Config`, rulează o singură dată funcția `migrateSensitiveConfigToProperties()` din editorul Apps Script (sau setează direct în **Project Settings (⚙️) → Script Properties** cheile `ID_AUTORIZAT_PUSCULITA`, `REVOLUT_LINK`, `TITULAR_REVOLUT`). Astfel, `Config` rămâne cu `[Privat — Script Properties]`, iar toate `User_ID`-urile noi și vechi din jurnal sunt pseudonimizate (`usr_xxxxxxxx`).
3. În Apps Script, mergi la **Project Settings (⚙️) → Script Properties** și adaugă:
   - `GEMINI_API_KEY`: cheia API din Google AI Studio (opțională dacă folosești doar modul Zero-AI)
   - `GEMINI_MODEL`: `gemini-3.5-flash-lite` (opțional, implicit)
   - `SHEET_ID`: ID-ul Spreadsheet-ului (opțional dacă scriptul este legat direct de Sheet)
   - `ADMIN_EMAIL`: emailul administratorului/trezorierului pentru alertele instant la cererile de invitație în Group Pocket (opțional — implicit folosește emailul contului Google al proprietarului; rulează o dată `authorizeNotifications()` în editorul Apps Script ca să acorzi permisiunea `MailApp`)
   - Opțional pentru webhook/grup extern: `WHATSAPP_API_URL`, `WHATSAPP_TOKEN`, `GROUP_CHAT_ID`, `BOT_PHONE_NUMBER`, `WEBHOOK_VERIFY_TOKEN`, `WEBHOOK_SECRET` (recomandat pentru a preveni apeluri `POST` falsificate — trimite `?secret=...` în URL-ul Web App sau `secret` în JSON)

---

## 3. Transparență completă (Google Sheets Viewer)
- **Manual:** Click pe **Share → General access → Anyone with the link → Viewer**, copiază link-ul și pune-l în `Config` → `Link_Sheet_Public`.
- **Automat (opțional):** Adaugă fișierul [`extras/auto_viewer_access.gs`](extras/auto_viewer_access.gs) în proiectul Apps Script și rulează `configurePublicViewerAccess()`.

---

## 4. Alegerea modului de operare

### Varianta A: Bot conversațional cu AI (Webhook `doPost`)
1. În Apps Script: **Deploy → New deployment → Web app**.
2. **Execute as:** `Me` | **Who has access:** `Anyone`.
3. Copiază URL-ul Web App rezultat și conectează-l în bridge-ul tău WhatsApp / webhook (care trimite JSON cu `text`, `senderId`, `senderName`, `isGroup`, `isReplyToBot`, `chatId` sau payload Meta Cloud API).
4. Botul aplică filtrele de 0 tokeni înainte de Gemini:
   - pe grup răspunde doar la menționare (`misu`, `mișu`, `mishu`) sau reply;
   - ignoră mesajele lungi off-topic (> `Max_Caractere_Offtopic`);
   - respectă `Limita_Mesaje_Zi_User` în `Limite_Zi`.

### Varianta B: Mod opțional Zero-AI (Google Form, 0 tokeni)
1. Din Google Sheets: **Tools → Create a new form** (sau leagă un Google Form existent).
2. Adaugă întrebările descrise în [`google-sheets/sheet_structure_ro.md`](google-sheets/sheet_structure_ro.md#mod-opțional-zero-ai-google-form).
3. În Apps Script: **Triggers (⏰) → Add Trigger**:
   - Funcție: `onFormSubmit`
   - Event source: `From spreadsheet`
   - Event type: `On form submit`
4. Vecinii pot raporta hrăniri, donații și vizite vet din formular **fără cheie Gemini și fără costuri API**.

---

## 5. Triggere opționale (Curățare & Alerte proactive)
1. **Curățare sigură (`curataDateNerelevante`):**
   - Rulează funcția `curataDateNerelevante` săptămânal printr-un trigger time-driven (sau folosește [`extras/cleanup_stale_data.gs`](extras/cleanup_stale_data.gs) și rulează `installCleanupTrigger()`).
   - Gărzile de siguranță păstrează permanent `Donatii_Bani` și `Vizite_Vet`.
2. **Alerte proactive pe grup (`verificaSiAnuntaPeGrup`):**
   - **Varianta recomandată (Pull HTTPS din bridge — 0 porturi deschise pe VM):** [`bridge/index.js`](bridge/index.js) întreabă automat Apps Script la fiecare `60` minute (`PROACTIVE_POLL_MS=3600000`) cu `{ "source": "proactive_poll" }` și postează eventualele alerte pe grupul din `ALLOWED_GROUP_JIDS`. Nu necesită trigger separat și nici porturi deschise în firewall.
   - **Alternativă Push:** trigger orar pentru `verificaSiAnuntaPeGrup` + `WHATSAPP_API_URL` deschis către VM.
   - În ambele variante respectă automat `Ore_Liniste_Grup` (`22-08`), `Max_Proactive_Grup_Zi` (`2`), `Min_Ore_Intre_Proactive` (`6`), tratamente active/viitoare și watchdog-ul de nehrănire (`Ore_Alerta_Nehranit`: `14` ore).

---

## 6. Opțional: Deploy cu `clasp` și Teste Locale
- Copiază [`.clasp.json.example`](.clasp.json.example) în `.clasp.json`, completează `scriptId` și rulează `clasp push` (fișierele ne-GAS sunt excluse de [`.claspignore`](.claspignore)).
- Rulează suita locală de teste (cu Node.js 18+): `node tests/stress_test.js`.

---

## 7. Opțional: Auto-sync din notificările Revolut (0 tokeni)
Botul acceptă notificări Revolut trimise direct de pe telefonul trezorierului (fără a scrie pe WhatsApp), protejate obligatoriu prin `WEBHOOK_SECRET`:
- **Filtrare de siguranță:** implicit acceptă notificările care menționează `Mișu`, `Pocket`, pet-shop (`Animax`, `Zooplus`, `PetMart`, `MaxiPet`) sau veterinar (`vet`, `clinică`, `cabinet`). Pentru **izolare strictă exclusiv pe Pocket** (ca să nu prindă cumpărăturile tale personale), setează în **Script Properties** `REVOLUT_STRICT_POCKET=true` și `REVOLUT_POCKET_NAME=Mișu` (sau rulează o dată `enableStrictRevolutPocket()` din Apps Script). În modul strict, intră doar notificările care conțin numele Pocket-ului sau cererile cu `"dedicatedCard": true` / `"force": true` (ex. din Apple Shortcuts pe cardul virtual dedicat).
- **Endpoint:** `POST <WEB_APP_URL>?secret=<WEBHOOK_SECRET>`
- **Body JSON:**
  ```json
  {
    "source": "revolut_notification",
    "revolutNotification": "<textul notificării Revolut>"
  }
  ```
- **Pe Android (MacroDroid):** Trigger **Notification Received** (aplicația `Revolut`, opțional filtrat pe text `Mișu` / `Animax` / `Vet`) → Action **HTTP Request (`POST`)** cu URL-ul și JSON-ul de mai sus (`Content-Type: application/json`).
- **Pe iPhone (Apple Shortcuts):** *Automation → Transaction* (Revolut / card) sau *Notification* → Action **Get Contents of URL** (`Method: POST`, `Request Body: JSON` cu `source` și `revolutNotification` + `"force": true` dacă filtrezi manual din Shortcut).

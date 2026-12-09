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
1. În tab-ul `Config` al Spreadsheet-ului, actualizează după [`config.template.json`](config.template.json):
   - `Link_Sheet_Public`: link-ul cu permisiune **Viewer** al Spreadsheet-ului.
2. În Apps Script, mergi la **Project Settings (⚙️) → Script Properties** și adaugă:
   - `GEMINI_API_KEY`: cheia API din Google AI Studio (opțională dacă folosești doar modul Zero-AI)
   - `GEMINI_MODEL`: `gemini-3.5-flash-lite` (opțional, implicit)
   - `SHEET_ID`: ID-ul Spreadsheet-ului (opțional dacă scriptul este legat direct de Sheet)
   - `ADMIN_EMAIL`: emailul administratorului pentru alertele instant la cererile de acces în Group Pocket (opțional — implicit folosește emailul proprietarului Spreadsheet-ului; rulează o dată `authorizeNotifications()` în editorul Apps Script ca să acorzi permisiunea `MailApp`)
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
   - Gărzile de siguranță păstrează permanent `Vizite_Vet` și `Tratamente_Vet`.
2. **Alerte proactive pe grup (`verificaSiAnuntaPeGrup`):**
   - **Varianta recomandată (Pull HTTPS din bridge — 0 porturi deschise pe VM):** [`bridge/index.js`](bridge/index.js) întreabă automat Apps Script la fiecare `60` minute (`PROACTIVE_POLL_MS=3600000`) cu `{ "source": "proactive_poll" }` și postează eventualele alerte pe grupul din `ALLOWED_GROUP_JIDS`. Nu necesită trigger separat și nici porturi deschise în firewall.
   - **Alternativă Push:** trigger orar pentru `verificaSiAnuntaPeGrup` + `WHATSAPP_API_URL` deschis către VM.
   - În ambele variante respectă automat `Ore_Liniste_Grup` (`22-08`), `Max_Proactive_Grup_Zi` (`2`), `Min_Ore_Intre_Proactive` (`6`), tratamente active/viitoare și watchdog-ul de nehrănire (`Ore_Alerta_Nehranit`: `14` ore).

---

## 6. Opțional: Deploy cu `clasp` și Teste Locale
- Copiază [`.clasp.json.example`](.clasp.json.example) în `.clasp.json`, completează `scriptId` și rulează `clasp push` (fișierele ne-GAS sunt excluse de [`.claspignore`](.claspignore)).
- Rulează suita locală de teste (cu Node.js 18+): `node tests/stress_test.js`.

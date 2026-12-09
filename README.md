# misu — Community Cat Bot 🐾

[English version](README.en.md) • [**📖 Ghid rapid pentru vecini (pentru grupul WhatsApp)**](GHID_VECINI.md)

<p align="center">
  <img src="assets/misu.jpg" alt="Mișu — pisoiul comunitar" width="480" />
</p>

**misu** este un bot open-source (licență MIT) creat pentru îngrijirea colectivă a pisoiului comunitar al unui bloc sau cartier, construit pentru **costuri minime** (Google Apps Script + Google Sheets + Gemini Flash / mod opțional **Zero-AI** cu Google Form) și **transparență completă** pentru toți vecinii printr-un Google Sheet public (**Viewer**).

---

## De ce „misu”?
- **Un singur fișier principal (`Code.gs`)**: ușor de copiat în Google Apps Script, fără servere plătite sau baze de date externe.
- **Costuri aproape zero (0 tokeni pe zgomot)**:
  - Pe grup răspunde **doar la menționare** (`misu`, `Misu`, `mișu`, `Mișu`, `mishu`, `Mishu` — normalizate cu `stripDiacritics` + `toLowerCase`) sau la **reply** către bot.
  - Mesajele lungi off-topic (> `max_caractere_offtopic`) sunt filtrate înainte de Gemini.
  - Comanda rapidă **`misu ajutor`** / **`misu comenzi`** / **`ce știi să faci`** afișează instant ghidul și link-ul Sheet-ului cu **0 tokeni**.
  - Limită zilnică configurabilă pe utilizator (`limita_mesaje_zi_user`, stocată în `Limite_Zi`).
  - **Mod opțional Zero-AI**: vecinii pot raporta hrăniri, donații sau vizite vet printr-un simplu Google Form (`onFormSubmit`), fără nicio cheie Gemini.
- **Anti-duplicat la hrănire**: înregistrează `HRANIRE` doar la acțiune confirmată (nu la întrebări/presupuneri) și blochează dublările în fereastra `fereastra_anti_duplicat_min` (implicit 15 minute).
- **2 surse clare de hrană (fără contabilitate complexă):**
  - `Bani_Proprii` (implicit): adus de acasă / din banii vecinului (nu scade stocul comun).
  - `Din_Casa`: scade din stocul comun (`Stoc_Hrana`) doar când este menționat explicit (`din stoc`, `de pe scară`).
  - `ACTUALIZARE_STOC` (inclusiv din poză!) + `CORECTARE_HRANIRE` direct din chat.
- **Revolut Group Pocket (invitație la cerere):** banii se gestionează privat în Group Pocket-ul Revolut (`CERERE_POCKET` cere `@revtag` + telefon și trimite alertă instant pe email administratorului).
- **Securitate & Memorie scurtă:** `WEBHOOK_SECRET` (anti-spoofing pe `doPost`), pseudonimizare `User_ID` (`usr_xxxxxxxx`) și `CacheService` pentru memorie conversațională (2–3 replici) + cache rapid pe `Limite_Zi`.
- **Suport poze fără text (`Gemini Vision` + cooldown):** la pozele fără descriere de pe grup folosește `jpegThumbnail` (258 tokeni), comentează scurt doar dacă apare pisoiul/hrana (`IGNORE` pentru poze irelevante), trece automat starea pe `Prezent` și aplică protecție la calupuri (`cooldown_poze_min`, `max_poze_grup_zi`).
- **Mod opțional Zero-AI + sincronizare grup:** `onFormSubmit` salvează fără API key și anunță scurt grupul când `GROUP_CHAT_ID` este setat.
- **Veterinar, Prezență (`Prezent`/`Plecat`) & Watchdog:** înregistrează/actualizează/anulează `Vizite_Vet` pe același rând, programează/finalizează `Tratamente_Vet` cu pre-alerte, protecție anti-supradozaj, alerte stoc mic (`prag_alerte_plicuri`, `prag_alerte_bobite_kg`), sezon special (`sezon_special`), nehrănire prelungită (`ore_alerta_nehranit`, o singură alertă per episod + pauză automată când vecinii anunță `Plecat`) și scheduler HTTPS pull din bridge (`PROACTIVE_POLL_MS`).
- **Protecție date:** funcția `curataDateNerelevante()` păstrează permanent istoricul medical (`Vizite_Vet` și `Tratamente_Vet`).

---

## Structura repository-ului
- [`LICENSE`](LICENSE) — Licență MIT (2026)
- [`GHID_VECINI.md`](GHID_VECINI.md) & [`NEIGHBOR_GUIDE.md`](NEIGHBOR_GUIDE.md) — Tutorial simplu pentru vecinii din grupul de WhatsApp
- [`config.template.json`](config.template.json) — Șablon complet de configurare cu date fictive
- [`Code.gs`](Code.gs) — Backend-ul complet Google Apps Script (webhook `doPost`, mod Zero-AI `onFormSubmit`, `curataDateNerelevante`, `verificaSiAnuntaPeGrup`, `setupSheets`)
- [`prompts/misu_system_prompt_ro.txt`](prompts/misu_system_prompt_ro.txt) & [`prompts/misu_system_prompt_en.txt`](prompts/misu_system_prompt_en.txt) — Prompturi de sistem bilingve
- [`google-sheets/sheet_structure_ro.md`](google-sheets/sheet_structure_ro.md) & [`google-sheets/sheet_structure_en.md`](google-sheets/sheet_structure_en.md) — Structura completă a tab-urilor Google Sheets și a formularului Zero-AI
- [`DEPLOY.md`](DEPLOY.md) & [`DEPLOY.en.md`](DEPLOY.en.md) — Ghid pas cu pas de instalare și configurare
- [`extras/auto_viewer_access.gs`](extras/auto_viewer_access.gs) — Script opțional pentru activarea automată a accesului public Viewer
- [`extras/cleanup_stale_data.gs`](extras/cleanup_stale_data.gs) — Script opțional pentru programarea și rularea curățării periodice
- [`bridge/`](bridge/README.md) — Bridge WhatsApp gratuit pe Node.js + Baileys (`index.js`, `Dockerfile`, `docker-compose.yml`) pentru VPS (ex. București)
- [`tests/stress_test.js`](tests/stress_test.js) & [`.github/workflows/ci.yml`](.github/workflows/ci.yml) — Suită automată de 14 scenarii de stress test și verificare CI
- [`.clasp.json.example`](.clasp.json.example), [`.claspignore`](.claspignore) & [`appsscript.json`](appsscript.json) — Configurare opțională pentru deploy din CLI cu `clasp`

---

## Pornire rapidă
Vezi ghidul complet în [`DEPLOY.md`](DEPLOY.md) (sau [`DEPLOY.en.md`](DEPLOY.en.md)). Pe scurt:
1. Creează un Google Sheet nou și deschide **Extensions → Apps Script**.
2. Copiază conținutul din [`Code.gs`](Code.gs) și rulează funcția `setupSheets()`.
3. Editează valorile din tab-ul `Config` (după [`config.template.json`](config.template.json)) și setează `GEMINI_API_KEY` în **Script Properties** (sau folosește exclusiv modul Zero-AI cu Google Form).
4. Publică ca **Web App** (pentru chatbot) și/sau adaugă trigger `onFormSubmit` (pentru Google Form).

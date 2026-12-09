# misu — Community Cat Bot 🐾

[Versiunea în română](README.md) • [**📖 Neighbor Guide (for WhatsApp Group)**](NEIGHBOR_GUIDE.md)

<p align="center">
  <img src="assets/misu.jpg" alt="Mișu — our community cat" width="480" />
</p>

**misu** is an open-source (MIT-licensed) bilingual community cat assistant designed for apartment buildings and neighborhoods, built for **minimal cost** (Google Apps Script + Google Sheets + Gemini Flash / optional **Zero-AI** Google Form mode) and **full transparency** for all neighbors via a public read-only (**Viewer**) Google Sheet.

---

## Key Features
- **Single main file (`Code.gs`)**: drop directly into Google Apps Script with zero paid servers or external databases.
- **Ultra-low cost (0 tokens on noise)**:
  - In groups, responds **only when mentioned** (`misu`, `Misu`, `mișu`, `Mișu`, `mishu`, `Mishu` — normalized via `stripDiacritics` + `toLowerCase`) or when **replied to**.
  - Long off-topic messages (> `max_caractere_offtopic`) are rejected before calling Gemini.
  - Instant **`misu help`** / **`misu menu`** / **`misu ajutor`** command returns the capabilities guide and public Sheet link using **0 tokens**.
  - Daily per-user AI message quota (`limita_mesaje_zi_user`, tracked in `Limite_Zi`).
  - **Optional Zero-AI mode**: neighbors can log feedings, donations, or vet actions via a Google Form (`onFormSubmit`) with zero Gemini API calls.
- **Anti-duplicate feeding**: logs `HRANIRE` only on confirmed actions (never on questions or guesses) and blocks duplicates within `fereastra_anti_duplicat_min` (default 15 minutes).
- **2 clear food sources (no complex money ledger):**
  - `Bani_Proprii` (default): brought from home / neighbor's own food (never deducts shared stock).
  - `Din_Casa`: deducts from shared stock (`Stoc_Hrana`) only when explicitly mentioned (`din stoc`, `shared stock`).
  - Open `ACTUALIZARE_STOC` (text or photo) + `CORECTARE_HRANIRE` directly from chat.
- **Private Revolut Group Pocket (invite on request):** pooling lives privately in Revolut (`CERERE_POCKET` prompts for `@revtag` + phone and emails the admin instantly).
- **Security & Short Memory:** `WEBHOOK_SECRET` anti-spoofing check on `doPost`, `User_ID` pseudonymization (`usr_xxxxxxxx`), and `CacheService` short memory + fast `Limite_Zi` quota checks.
- **Captionless Group Photos (`Gemini Vision` + Cooldown):** checks lightweight `jpegThumbnail` (~258 tokens) on unmentioned group photos, replies only if a cat/food is detected (`IGNORE` for unrelated photos), restores `Prezent` status automatically, and enforces burst debounce + `cooldown_poze_min` / `max_poze_grup_zi`.
- **Zero-AI + Group Sync:** `onFormSubmit` runs with zero API keys and optionally posts a concise summary to `GROUP_CHAT_ID`.
- **Vet, Presence (`Prezent`/`Plecat`) & Watchdog:** creates/updates/cancels `Vizite_Vet` in place, manages `Tratamente_Vet` with future pre-alerts and anti-overdose protection, flags low stock, prolonged unfed intervals (`ore_alerta_nehranit`), and runs HTTPS proactive polling from the bridge (`PROACTIVE_POLL_MS`).
- **Data safety guards:** `curataDateNerelevante()` always preserves medical history (`Vizite_Vet` and `Tratamente_Vet`).

---

## Repository Structure
- [`LICENSE`](LICENSE) — MIT License (2026)
- [`NEIGHBOR_GUIDE.md`](NEIGHBOR_GUIDE.md) & [`GHID_VECINI.md`](GHID_VECINI.md) — Neighbor-friendly tutorial for sharing in the building WhatsApp group
- [`config.template.json`](config.template.json) — Complete configuration template with fictional sample values
- [`Code.gs`](Code.gs) — Single-file Google Apps Script backend (`doPost`, Zero-AI `onFormSubmit`, `curataDateNerelevante`, `verificaSiAnuntaPeGrup`, `setupSheets`)
- [`prompts/misu_system_prompt_ro.txt`](prompts/misu_system_prompt_ro.txt) & [`prompts/misu_system_prompt_en.txt`](prompts/misu_system_prompt_en.txt) — Bilingual system prompts
- [`google-sheets/sheet_structure_ro.md`](google-sheets/sheet_structure_ro.md) & [`google-sheets/sheet_structure_en.md`](google-sheets/sheet_structure_en.md) — Google Sheets tab specifications and Zero-AI Form schema
- [`DEPLOY.md`](DEPLOY.md) & [`DEPLOY.en.md`](DEPLOY.en.md) — Step-by-step deployment guide
- [`extras/auto_viewer_access.gs`](extras/auto_viewer_access.gs) — Optional helper to enable public Viewer access automatically
- [`extras/cleanup_stale_data.gs`](extras/cleanup_stale_data.gs) — Optional scheduled cleanup helper
- [`bridge/`](bridge/README.md) — Free Node.js + Baileys WhatsApp bridge (`index.js`, `Dockerfile`, `docker-compose.yml`) for Linux VPS hosting
- [`tests/stress_test.js`](tests/stress_test.js) & [`.github/workflows/ci.yml`](.github/workflows/ci.yml) — Automated 14-suite stress test and CI verification
- [`.clasp.json.example`](.clasp.json.example), [`.claspignore`](.claspignore) & [`appsscript.json`](appsscript.json) — Optional `clasp` CLI deployment config

---

## Quick Start
See [`DEPLOY.en.md`](DEPLOY.en.md) (or [`DEPLOY.md`](DEPLOY.md)). In short:
1. Create a new Google Sheet and open **Extensions → Apps Script**.
2. Paste [`Code.gs`](Code.gs) and run `setupSheets()`.
3. Customize the `Config` tab (matching [`config.template.json`](config.template.json)) and add `GEMINI_API_KEY` in **Script Properties** (or use Zero-AI Google Form mode without an API key).
4. Deploy as a **Web App** (for chat webhooks) and/or attach an `onFormSubmit` trigger (for Google Forms).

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
- **Transparent piggy bank (3 payment situations)**:
  - `Din_Casa`: deducts from shared building stock (`Stoc_Hrana`).
  - `Bani_Proprii`: neighbor paid personally (never deducts from the shared piggy bank).
  - `Buget_Bloc`: negative `suma_ron` deductions in `Donatii_Bani` are allowed **only** if `este_autorizat_pusculita == true` (normalized phone/ID match against `id_autorizat_pusculita`) and payment is clearly from `Buget_Bloc`.
- **Clear donations**: always displays `revolut_link`, `titular_revolut`, and `nota_donatie`.
- **Security & Short Memory**: optional `WEBHOOK_SECRET` anti-spoofing check on `doPost`, treasurer `CONFIRMARE_DONATIE` flow for pending donations, and `CacheService` for 2–3 turn short memory + fast `Limite_Zi` quota checks.
- **Captionless Group Photos (`Gemini Vision` + Cooldown)**: checks lightweight `jpegThumbnail` (~258 tokens) on unmentioned group photos, replies only if a cat/food is detected (`IGNORE` for unrelated photos), restores `Prezent` status automatically, and enforces burst debounce + `cooldown_poze_min` / `max_poze_grup_zi`.
- **Zero-AI + Group Sync**: `onFormSubmit` runs with zero API keys and optionally posts a concise summary to `GROUP_CHAT_ID`.
- **Vet, Presence (`Prezent`/`Plecat`) & Feeding Watchdog**: logs `VIZITA_VET`, checks off `TRATAMENT_VET`, flags low stock (`prag_alerte_plicuri`, `prag_alerte_bobite_kg`), `sezon_special`, prolonged unfed intervals (`ore_alerta_nehranit`, 1 alert per episode + auto-paused when neighbors report via `STATUS_PREZENTA` that Mișu is away wandering), and sends proactive group reminders respecting `ore_liniste_grup`, `max_proactive_grup_zi`, and `min_ore_intre_proactive`.
- **Data safety guards**: `curataDateNerelevante()` enforces minimum safety guards that always preserve `Donatii_Bani` and `Vizite_Vet`.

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

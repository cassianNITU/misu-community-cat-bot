# Neighbor Guide — How to Use “Mișu” 🐾

[Ghid în română](GHID_VECINI.md)

<p align="center">
  <img src="assets/misu.jpg" alt="Mișu — our community cat" width="440" />
</p>

**Mișu** is our building's community cat assistant. It helps us coordinate meals, food stock, the shared piggy bank, and vet visits — with **100% transparency** via a public read-only (*Viewer*) Google Sheet.

---

## 1. How to Talk to Mișu in the WhatsApp Group
In the building group, Mișu stays quiet during normal neighbor conversations. To get a reply:
1. Mention his name anywhere in the message: **`Mișu`**, **`Misu`**, or **`Mishu`**;
2. Or **Reply** directly to one of Mișu's previous messages (`🐾 *Mișu:* ...`).
3. **Photos of Mișu:** if you post a photo of the cat or his food (even without any caption!), Mișu recognizes him and replies warmly (and automatically switches him back to **Prezent** if he was marked away; ignores unrelated photos).

> 🤖 **No fixed commands to memorize!** Mișu uses **AI** to understand natural conversation and **automatically extract your intent** from almost any phrasing (Romanian or English, with or without diacritics, colloquialisms or typos like *"papă"*, *"bobitze"*, *"vetrinar"*). Just write naturally!
>
> 💡 **Instant shortcuts:** Send **`Mișu ajutor`** / **`Mișu help`** for a quick command summary, or **`Mișu ghid`** / **`Mișu guide`** for the guide & live sheet links.

---

## 2. Example Messages (Flexible Natural Phrasing)

### 🍗 Feeding (with Anti-Duplicate Protection)
Mișu only logs a meal when you **confirm it already happened** (not on questions).
- **Brought from home / personal (`Bani_Proprii` — default):** *"Mișu, i-am dat pateu"* / *"Mișu, I gave him a pouch from home"* — when shared stock isn't mentioned, Mișu assumes you brought it from home and leaves `Stoc_Hrana` and the piggy bank untouched.
- **From Mișu's shared stock (`Din_Casa`):** *"Mișu, i-am dat un plic din stoc"* / *"Mișu, I gave him kibble from shared stock"* — explicitly mentioning stock (`din stoc`, `shared stock`) decrements `Stoc_Hrana` (`Pateu` and `Conserva` are logged distinctly without touching `Plicuri` stock).
- **Stock Updates & Chat Corrections (anyone, including from photos):**
  - *"Mișu, am pus 5 plicuri în stoc"* / *"Mișu, mai sunt 4 plicuri"* — or attach a photo (*"Mișu, actualizează stocul"*) and Mișu counts and updates `Stoc_Hrana`.
  - To fix a number or a recent feeding, reply: *"Nu sunt 5, corectează la 6 plicuri"* or *"Scuze, era pateu de acasă"*.
- **Questions:** *"Mișu, a mâncat azi?"* / *"Did Mișu eat today?"* (only checks the log).
- **15-minute anti-duplicate:** if someone already fed him within the last 15 minutes, Mișu tells you who fed him so he doesn't get double-fed by mistake.

### 💰 Donations & Piggy Bank
- **Ask how to donate:** *"Mișu, cum pot să donez?"* (always displays the Revolut link & holder).
- **Revolut Group Pocket (invite on request):** Mișu also has a shared Revolut **Group Pocket** — write *"Mișu, vreau invitație în Group Pocket"* (or ask in English) and Mișu automatically emails the treasurer and guides you (send your `@revtag` / phone in DM and enable *Profile → Privacy → Make me discoverable* in Revolut).
- **Check balance & stock:** *"Mișu, câți bani mai sunt?"* / *"What's the stock?"*
- **Only the authorized treasurer** can deduct expenses from Mișu's shared piggy bank / Group Pocket (`Buget_Bloc`) or confirm pending donations.

### 🚶 When Mișu Is Out Wandering (or Back)
- **Away:** *"Mișu e plecat la plimbare"* / *"Nu e pe la scară azi"* → pauses feeding alerts so the group isn't spammed.
- **Back:** *"S-a întors Mișu, e la ușă!"* (or logging any confirmed feeding) → automatically resumes normal monitoring.

### 🏥 Vet & Treatments
- **Schedule, update, complete, or cancel visits (or send receipt/Rx photo):**
  - *"Mișu, am programat vet mâine pentru vaccin"* / *"Am mutat vizita pe vineri"* / *"Anulează programarea"* / *"Am fost la vaccin azi, 120 lei"* (updates the same row in place).
- **Schedule, track, update, or finish treatments:**
  - *"Mișu, antibiotic 7 zile de mâine, la 12h"* (pre-alerts before start and reminds when doses are due).
  - *"Mișu, i-am pus picăturile azi"* (warns automatically if someone already gave a dose too recently!).
  - *"Mișu, am terminat tratamentul"* (marks `Finalizat` and stops alerts).

---

## 3. How Proactive Group Alerts Work 🔔
In addition to replying to messages, Mișu can post automatic group reminders when something needs attention, with **strict anti-spam rules**:

- **Quiet hours (`22:00 – 08:00`):** Never posts proactive alerts at night.
- **Anti-spam cap:** At most **2 proactive alerts per day**, spaced at least **6 hours** apart.

**What triggers an alert:**
1. **Long gap without a meal (`≥ 14 hours`):** If 14 hours pass without a confirmed feeding, Mișu asks **once** whether anyone has seen him or if he is out wandering *(automatically paused while marked **Plecat** / away, and never spams twice for the same meal)*.
2. **Low food stock:** Alerts when shared stock drops to **≤ 5 pouches** or **≤ 1 kg kibble** *(also appends a brief note after a `Din_Casa` feeding)*.
3. **Empty piggy bank (`≤ 0 RON`):** Reminds the group with the Revolut donation link and holder.
4. **Upcoming vet visits:** Reminds starting **2 days before** (and up to 2 days past) while status is `Programata`.
5. **Upcoming & active treatments:** alerts `1–2` days before a scheduled treatment starts and reminds when doses are due (`Zilnic`, `la 12h`, etc.) through `Data_Sfarsit` *(paused while marked **Plecat**, and stopped once marked `Finalizat`)*.
6. **Seasonal care (`Iarna` / `Canicula` / `Primavara_Purici`):** When enabled, reminds neighbors to check fresh water and shelter.

---

## 4. Public Transparency (Google Sheets)
Every neighbor gets a **Viewer (read-only)** link to inspect `Jurnal_Hranire`, `Stoc_Hrana`, `Donatii_Bani` (permanent financial history), `Vizite_Vet` (permanent medical history), and `Tratamente_Vet`.

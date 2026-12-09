# Neighbor Guide — How to Use “Mișu” 🐾

[Ghid în română](GHID_VECINI.md)

<p align="center">
  <img src="assets/misu.jpg" alt="Mișu — our community cat" width="440" />
</p>

**Mișu** is our building's community cat assistant. It helps us coordinate meals, food stock, and vet visits/treatments via a **mobile-friendly live dashboard ([Live Status](https://misu.158.101.178.78.nip.io))** and public read-only (*Viewer*) Google Sheet, while the shared kitty runs separately inside a **Revolut Group Pocket**.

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

### 🍗 Feeding & Stock (with Anti-Duplicate Protection)
Mișu only logs a meal when you **confirm it already happened** (not on questions).
- **Brought from home / personal (`Bani_Proprii` — default):** *"Mișu, i-am dat pateu"* / *"Mișu, I gave him a pouch from home"* — when shared stock isn't mentioned, Mișu assumes you brought it from home and leaves `Stoc_Hrana` untouched.
- **From Mișu's shared stock (`Din_Casa`):** *"Mișu, i-am dat un plic din stoc"* / *"Mișu, I gave him kibble from shared stock"* — explicitly mentioning stock (`din stoc`, `shared stock`) decrements `Stoc_Hrana` (`Pateu` and `Conserva` are logged distinctly without touching `Plicuri` stock).
- **Stock Updates & Chat Corrections (anyone, including from photos):**
  - *"Mișu, am pus 5 plicuri în stoc"* / *"Mișu, mai sunt 4 plicuri"* — or attach a photo (*"Mișu, actualizează stocul"*) and Mișu counts and updates `Stoc_Hrana`.
  - To fix a number or a recent feeding, reply: *"Nu sunt 5, corectează la 6 plicuri"* or *"Scuze, era pateu de acasă"*.
- **Questions & checking stock / full status:** *"Mișu, a mâncat azi?"* / *"Did Mișu eat today?"* / *"Mișu, ce stoc avem?"* / *"What's the stock?"* (shows current `Stoc_Hrana`, last meal, presence, and upcoming vet visits/treatments).
- **15-minute anti-duplicate:** if someone already fed him within the last 15 minutes, Mișu tells you who fed him so he doesn't get double-fed by mistake.

### 💰 Shared Revolut Group Pocket (How It Works Now)
- **No ledger in Sheets or via a single person:** contributions live exclusively inside Mișu's **Revolut Group Pocket** (only invited members see the balance and history in real time inside Revolut; neither the bot nor Google Sheets tracks money balances).
- **Every member can deposit and withdraw:** **all Group Pocket members can both deposit and withdraw money** directly in the Revolut app so anyone can quickly buy food or supplies when needed.
- **Important trust request:** please make sure money withdrawn from the Group Pocket goes **strictly toward what Mișu needs** (food, supplies, vet visits, medication). Whenever you restock his shared box (from the Pocket or out of pocket), drop a quick message or photo in the group (e.g., *"Mișu, I added 6 pouches to stock"*) so `Stoc_Hrana` stays accurate!
- **How to request access:** write *"Mișu, vreau acces în Group Pocket — tag-ul meu e @revtag"* (or ask in English). Mișu notifies the admin by email and reminds you to share your **Revolut tag (`@revtag`)** + phone number and enable *Profile → Privacy → Make me discoverable* in Revolut.

### 🚶 When Mișu Is Out Wandering (Live in Google Sheets, Group Description & Chat)
Mișu's live status (`🟢 Prezent la scară` / `🚶 Plecat la plimbare`, today's meals, stock, and quick links) updates automatically in the mobile-friendly **`Despre_Misu`** tab (with quick navigation links to every sheet), in the **WhatsApp Group Description** (zero-spam), and in chat.

**Why keeping his location status updated matters:**
1. **Prevents false group alarms:** otherwise, after **12 hours** without a logged meal, the bot assumes he wasn't fed and alerts the group unnecessarily.
2. **Pauses treatment reminders temporarily:** while `Plecat`, active dose reminders also pause cleanly until he returns.
3. **Peace of mind & safety:** everyone can see at a glance that a neighbor noticed him wandering (and if he stays away **≥ 24h**, the bot checks in once a day to make sure someone has spotted him).

- **Away:** *"Mișu e plecat la plimbare"* / *"Nu e pe la scară azi"* → switches `Despre_Misu` to `Plecat`, pauses feeding alerts (and broadcasts to the group if reported via private DM). If he stays away **≥ 24h**, Mișu sends at most one daily group check-in.
- **Back:** *"S-a întors Mișu, e la ușă!"* (or logging any confirmed feeding / posting a **photo of Mișu**) → automatically flips both `Despre_Misu` and chat status back to **Prezent**.
- **Instant chat check (0 tokens, includes live link):** *"Mișu status"* / *"Mișu, unde e? E plecat?"* / *"Mișu, care e situația?"* → replies with current status plus the mobile dashboard link: https://misu.158.101.178.78.nip.io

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
1. **Long gap without a meal (`≥ 12 hours`) & 24h away check-in:** Mișu is optimized for **2 meals/day** (morning & evening). If **12 hours** pass without a confirmed feeding (ensuring a missed dinner alerts before `22:00` quiet hours), Mișu asks **once** whether anyone has seen him *(paused while marked **Plecat** / away, with at most one gentle daily check-in if away ≥ 24h)*. The bot also tracks today's meal progress (`X/2`) and gently notes if a 3rd+ meal is logged the same day.
2. **Low food stock:** Alerts when shared stock drops to **≤ 5 pouches** or **≤ 1 kg kibble** *(also appends a brief note after a `Din_Casa` feeding)*.
3. **Upcoming vet visits:** Reminds starting **2 days before** (and up to 2 days past) while status is `Programata`.
4. **Upcoming & active treatments:** alerts `1–2` days before a scheduled treatment starts and reminds when doses are due (`Zilnic`, `la 12h`, etc.) through `Data_Sfarsit` *(paused while marked **Plecat**, and stopped once marked `Finalizat`)*.
5. **Seasonal care (`Iarna` / `Canicula` / `Primavara_Purici`):** When enabled, reminds neighbors to check fresh water and shelter.

---

## 4. Live Mobile Web UI & Public Google Sheet
- **📱 Live Mobile Dashboard:** [https://misu.158.101.178.78.nip.io](https://misu.158.101.178.78.nip.io) *(instant mobile view with zero Google login; automatically included by the bot in status, help, guide, and the WhatsApp Group Description).*
- **📊 Google Sheet (Viewer / read-only):** inspect `Despre_Misu`, `Jurnal_Hranire`, `Stoc_Hrana`, `Vizite_Vet` (permanent medical history), and `Tratamente_Vet`.

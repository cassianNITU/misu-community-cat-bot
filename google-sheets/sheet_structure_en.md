# Google Sheets Structure — `misu` (English)

The Google Spreadsheet is the single source of truth and provides **full transparency** to every neighbor via a **Viewer (read-only)** share link (`link_sheet_public`).

You can auto-create every tab with headers and default rows by running `setupSheets()` in `Code.gs`.

---

## 1. `Config` Tab
| Key | Sample Value | Description |
|---|---|---|
| `Limba_Implicita` | `ro` | Default reply language (`ro` = always Romanian with diacritics, `en`, `auto`) |
| `Bot_Name_Variants` | `misu, Misu, mișu, Mișu, mishu, Mishu` | Accepted name variants (normalized via `stripDiacritics` + `toLowerCase`) |
| `Group_Requires_Mention_Or_Reply` | `TRUE` | In groups, reply only when mentioned or replied to (0 tokens otherwise) |
| `Private_Chat_Style` | `friendly_humorous_short` | Private chat persona style |
| `Max_Sentences_Per_Reply` | `2` | Maximum sentences per bot reply |
| `Context_Grup_Scurt` | `TRUE` | Compact group context to minimize token usage |
| `Frecventa_Barfa_Grup_1la1` | `3` | 1 playful cat remark every N group replies |
| `Revolut_Link` | `https://revolut.me/exemplu` | Revolut donation link |
| `Titular_Revolut` | `Ion Popescu (Ap. 12)` | Revolut account holder name |
| `ID_Autorizat_Pusculita` | `40700000000` | Normalized phone/ID authorized to deduct from the piggy bank |
| `Nota_Donatie` | `Donație voluntară pentru hrana și îngrijirea veterinară a lui Mișu. Pentru acces în Group Pocket-ul Revolut, cere invitație pe grup!` | Donation note shown on donation requests |
| `Link_Sheet_Public` | `https://docs.google.com/spreadsheets/d/ID_FISIER_MISU/edit?usp=sharing` | Public Viewer Spreadsheet link |
| `Link_Ghid_Vecini` | `https://github.com/cassianNITU/misu-community-cat-bot/blob/main/GHID_VECINI.md` | Neighbor guide URL (returned by `Misu ghid` / `guide`) |
| `Fereastra_Anti_Duplicat_Min` | `15` | Anti-duplicate feeding window in minutes |
| `Limita_Mesaje_Zi_User` | `12` | Max AI messages per user per day |
| `Max_Caractere_Offtopic` | `250` | Character threshold for 0-token off-topic filter |
| `Max_Tokeni_Raspuns` | `160` | Gemini `maxOutputTokens` cap |
| `Zile_Preaviz_Vet` | `2` | Days before scheduled vet visit to send reminder |
| `Zile_Expirare_Alerta_Vet` | `2` | Days past scheduled date before alert expires |
| `Alarme_Tratament_Vet` | `TRUE` | Enable daily active vet treatment reminders |
| `Sezon_Special` | `Normal` | `Normal` / `Iarna` / `Canicula` / `Primavara_Purici` |
| `Prag_Alerte_Plicuri` | `5` | Low-stock threshold for wet food pouches |
| `Prag_Alerte_Bobite_Kg` | `1` | Low-stock threshold for dry kibble (kg) |
| `Max_Proactive_Grup_Zi` | `2` | Max proactive group announcements per day |
| `Min_Ore_Intre_Proactive` | `6` | Minimum hours between proactive announcements |
| `Ore_Liniste_Grup` | `22-08` | Quiet hours window (no proactive alerts) |
| `Ore_Alerta_Nehranit` | `14` | Hours without a confirmed feeding before watchdog group alert |
| `Comenteaza_La_Poze_Grup` | `TRUE` | Comment on captionless group photos when a cat/food is detected |
| `Max_Poze_Grup_Zi` | `6` | Max unmentioned group photo comments per day |
| `Cooldown_Poze_Min` | `10` | Cooldown in minutes between unmentioned photo comments |
| `Retentie_Jurnal_Zile` | `60` | Retention days for `Jurnal_Hranire` and `Jurnal_Proactiv` |
| `Sterge_Neconfirmate_Zile` | `7` | Days before deleting unconfirmed log rows |
| `Pastreaza_Istoric_Financiar` | `TRUE` | Always preserve `Donatii_Bani` |
| `Pastreaza_Istoric_Medical` | `TRUE` | Always preserve `Vizite_Vet` and `Tratamente_Vet` |

> **Public Sheet Privacy:** Sensitive keys (`Revolut_Link`, `Titular_Revolut`, `ID_Autorizat_Pusculita`) can be stored privately in **Apps Script → Project Settings → Script Properties** (`REVOLUT_LINK`, `TITULAR_REVOLUT`, `ID_AUTORIZAT_PUSCULITA`), keeping `[Privat — Script Properties]` in the public `Config` tab (automated via `migrateSensitiveConfigToProperties()`). Additionally, neighbor phone numbers (`User_ID`) logged to `Jurnal_Hranire`, `Donatii_Bani`, and `Limite_Zi` are automatically pseudonymized (`usr_xxxxxxxx`).

---

## 2. `Jurnal_Hranire` Tab
| Column | Type | Description |
|---|---|---|
| `Timestamp` | Date/Time | Entry timestamp |
| `User_ID` | Text | Pseudonymized neighbor ID (`usr_xxxxxxxx`) |
| `Nume_Vecin` | Text | Display name |
| `Tip_Hrana` | Text | `Plicuri`, `Bobite_Kg`, `Pateu`, `Conserva`, `Apa`, `Altceva` |
| `Cantitate` | Number | Reported quantity |
| `Sursa_Hrana` | Text | `Bani_Proprii` (brought from home, default), `Din_Casa` (shared stock), `Buget_Bloc` (Mișu's piggy bank) |
| `Confirmat` | Boolean (`TRUE`/`FALSE`) | `TRUE` only for confirmed feedings |
| `Sursa_Canal` | Text | `Group`, `Private`, `GoogleForm` |
| `Observatii` | Text | Short notes |

---

## 3. `Stoc_Hrana` Tab
| Column | Example | Description |
|---|---|---|
| `Element` | `Plicuri` / `Bobite_Kg` | Inventory item |
| `Cantitate_Curenta` | `10` / `2` | Current shared stock |
| `Unitate` | `buc` / `kg` | Unit |
| `Prag_Alerta` | `5` / `1` | Alert threshold |
| `Ultima_Actualizare` | Date/Time | Last update timestamp |
| `Actualizat_De` | Text | Neighbor or Bot |

---

## 4. `Donatii_Bani` Tab
> **Safety Guard:** Protected by `curataDateNerelevante()` and never auto-purged.

| Column | Type | Description |
|---|---|---|
| `Timestamp` | Date/Time | Transaction timestamp |
| `User_ID` | Text | Normalized phone/ID |
| `Nume_Vecin` | Text | Person name |
| `Tip_Miscare` | Text | `Donatie`, `Cheltuiala_Hrana`, `Cheltuiala_Buget_Bloc`, `Cheltuiala_Vet`, `Achizitie_Bani_Proprii` |
| `Suma_RON` | Number | Positive for donations, negative only for authorized `Buget_Bloc`, `0` for `Bani_Proprii` |
| `Sursa_Plata` | Text | `Revolut`, `Buget_Bloc`, `Bani_Proprii` |
| `Autorizat_Pusculita` | Boolean | Computed deterministically against `id_autorizat_pusculita` |
| `Confirmat` | Boolean | `TRUE` for confirmed entries |
| `Descriere` | Text | Short description |

*Tip:* Add `=SUMIFS(E2:E, H2:H, TRUE)` in a summary cell (e.g. `K2`) to display live piggy bank balance.

---

## 5. `Vizite_Vet` Tab
> **Safety Guard:** Protected by `curataDateNerelevante()` and never auto-purged.

| Column | Description |
|---|---|
| `ID_Vizita` | Unique ID (`VET-yyyyMMdd-HHmmss`) |
| `Data_Programata` | Visit date (`yyyy-MM-dd`) |
| `Motiv` | Reason (vaccine, checkup, deworming, etc.) |
| `Clinica_Vet` | Vet clinic name |
| `Cost_Estimativ_RON` | Estimated cost |
| `Cost_Final_RON` | Final cost |
| `Status` | `Programata`, `Efectuata`, `Anulata` |
| `Responsabil` | Neighbor handling the visit |
| `Observatii` | Notes and payment source |

---

## 6. `Tratamente_Vet` Tab
| Column | Description |
|---|---|
| `ID_Tratament` | Unique ID (`TR-yyyyMMdd-HHmmss`) |
| `Nume_Tratament` | Medication / treatment name |
| `Doza_Frecventa` | e.g. `1/day`, `every 12h` |
| `Data_Start` | Start date |
| `Data_Sfarsit` | End date |
| `Ultima_Administrare` | Last check-off timestamp (`TRATAMENT_VET`) |
| `Administrat_De` | Last neighbor who administered it |
| `Status` | `Activ`, `Finalizat` |
| `Observatii` | Vet instructions |

---

## 7. `Limite_Zi` Tab
| Column | Description |
|---|---|
| `Data` | Date (`yyyy-MM-dd`) |
| `User_ID` | Normalized ID |
| `Nume_Vecin` | Name |
| `Mesaje_Astazi` | Message count today |
| `Ultimul_Mesaj_Timestamp` | Last message timestamp |

---

## 8. `Jurnal_Proactiv` Tab
| Column | Description |
|---|---|
| `Timestamp` | Proactive post timestamp |
| `Tip_Alerta` | e.g. `Proactive_Alert` |
| `Mesaj` | Text sent to group |
| `Canal` | Group chat ID or `Log_Only` |

---

## Optional Zero-AI Mode (Google Form)
Link a Google Form to the same Spreadsheet with these exact questions:
1. `Name / Apartment` (Short answer)
2. `Action type` (Dropdown: `Confirmed feeding`, `Revolut donation`, `Food purchase`, `Vet visit`, `Vet treatment`, `Stock update`)
3. `Food type / Details` (Short answer: e.g. `Plicuri`, `Bobite_Kg`, vet reason)
4. `Quantity / Amount RON` (Number)
5. `Payment source` (Dropdown: `Din_Casa`, `Bani_Proprii`, `Buget_Bloc`)
6. `Phone / ID` (Short answer, optional — used to validate `id_autorizat_pusculita`)

Add an installable `On form submit` trigger pointing to `onFormSubmit` in `Code.gs`.

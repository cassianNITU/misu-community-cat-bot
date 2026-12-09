# Structura Google Sheets — `misu` (Română)

Spreadsheet-ul Google Sheets este sursa unică de adevăr și oferă **transparență completă** pentru toți vecinii prin link-ul public cu permisiune **Viewer (Doar citire)** (`link_sheet_public`).

Poți crea toate tab-urile automat rulând funcția `setupSheets()` din `Code.gs`.

---

## 1. Tab `Config`
| Cheie | Valoare (exemplu) | Descriere |
|---|---|---|
| `Limba_Implicita` | `ro` | Limbă implicită pentru răspunsuri (`ro` = mereu română cu diacritice, `en`, `auto`) |
| `Bot_Name_Variants` | `misu, Misu, mișu, Mișu, mishu, Mishu` | Variante de nume acceptate (normalizate cu `stripDiacritics` + `toLowerCase`) |
| `Group_Requires_Mention_Or_Reply` | `TRUE` | Pe grup răspunde doar la menționare sau reply la bot (0 tokeni altfel) |
| `Private_Chat_Style` | `friendly_humorous_short` | Stil conversație în chat privat |
| `Max_Sentences_Per_Reply` | `2` | Număr maxim de propoziții per răspuns |
| `Context_Grup_Scurt` | `TRUE` | Context compact pe grup pentru cost minim de tokeni |
| `Frecventa_Barfa_Grup_1la1` | `3` | 1 replică jucăușă la fiecare N mesaje pe grup |
| `Link_Sheet_Public` | `https://docs.google.com/spreadsheets/d/ID_FISIER_MISU/edit?usp=sharing` | Link public Viewer către acest Spreadsheet |
| `Link_Dashboard_Public` | `https://misu.158.101.178.78.sslip.io` | Link pagină web live (Oracle Web UI) afișat în status |
| `Link_Ghid_Vecini` | `https://github.com/cassianNITU/misu-community-cat-bot/blob/main/GHID_VECINI.md` | Link către ghidul pentru vecini (afișat la `Mișu ghid`) |
| `Fereastra_Anti_Duplicat_Min` | `15` | Fereastra (minute) în care o a doua hrănire este blocată ca duplicat |
| `Limita_Mesaje_Zi_User` | `12` | Limita zilnică de mesaje AI per utilizator |
| `Max_Caractere_Offtopic` | `250` | Lungimea peste care mesajele fără cuvinte-cheie sunt filtrate la 0 tokeni |
| `Max_Tokeni_Raspuns` | `160` | Limită `maxOutputTokens` pentru Gemini |
| `Zile_Preaviz_Vet` | `2` | Zile înainte de vizita vet pentru alertă proactivă |
| `Zile_Expirare_Alerta_Vet` | `2` | Zile după dată până când expiră alerta vet |
| `Alarme_Tratament_Vet` | `TRUE` | Activează alertele zilnice pentru tratamente active |
| `Sezon_Special` | `Normal` | `Normal` / `Iarna` / `Canicula` / `Primavara_Purici` |
| `Prag_Alerte_Plicuri` | `5` | Prag minim de plicuri înainte de alertă |
| `Prag_Alerte_Bobite_Kg` | `1` | Prag minim de bobițe (kg) înainte de alertă |
| `Max_Proactive_Grup_Zi` | `2` | Maxim alerte proactive pe grup pe zi |
| `Min_Ore_Intre_Proactive` | `6` | Minim ore între două alerte proactive |
| `Ore_Liniste_Grup` | `22-08` | Interval orar de liniște (fără mesaje proactive) |
| `Ore_Alerta_Nehranit` | `12` | Ore fără hrănire confirmată înainte de alertă watchdog pe grup (optim pentru 2 mese/zi) |
| `Mese_Recomandate_Zi` | `2` | Număr țintă de mese pe zi pentru Mișu (`Mese azi: X/2`) |
| `Comenteaza_La_Poze_Grup` | `TRUE` | Comentează pe grup și la poze fără text dacă apare pisica/hrana |
| `Max_Poze_Grup_Zi` | `6` | Maxim comentarii la poze fără menționare pe zi |
| `Cooldown_Poze_Min` | `10` | Cooldown (minute) între comentarii la poze fără menționare |
| `Retentie_Jurnal_Zile` | `60` | Zile de retenție pentru `Jurnal_Hranire` și `Jurnal_Proactiv` |
| `Sterge_Neconfirmate_Zile` | `7` | Zile până la curățarea rândurilor neconfirmate din jurnal |
| `Pastreaza_Istoric_Medical` | `TRUE` | Păstrează permanent istoricul din `Vizite_Vet` și `Tratamente_Vet` |

> **Confidențialitate (Sheet public):** Numerele de telefon (`User_ID`) scrise de bot în `Jurnal_Hranire` și `Limite_Zi` sunt mascate automat cu hash (`usr_xxxxxxxx`). Contabilitatea banilor se ține privat în **Revolut Group Pocket** (nu în Sheet).

---

## 2. Tab `Jurnal_Hranire`
| Coloană | Tip | Descriere |
|---|---|---|
| `Timestamp` | Dată/Oră | Momentul înregistrării |
| `User_ID` | Text | Identificator pseudonimizat al vecinului (`usr_xxxxxxxx`) |
| `Nume_Vecin` | Text | Numele afișat |
| `Tip_Hrana` | Text | `Plicuri`, `Bobite_Kg`, `Pateu`, `Conserva`, `Apa`, `Altceva` |
| `Cantitate` | Număr | Cantitatea raportată |
| `Sursa_Hrana` | Text | `Bani_Proprii` (adus de acasă, implicit), `Din_Casa` (stoc comun) |
| `Confirmat` | Boolean (`TRUE`/`FALSE`) | `TRUE` doar pentru acțiune confirmată |
| `Sursa_Canal` | Text | `Group`, `Private`, `GoogleForm` |
| `Observatii` | Text | Detalii scurte |

---

## 3. Tab `Stoc_Hrana`
| Coloană | Exemplu | Descriere |
|---|---|---|
| `Element` | `Plicuri` / `Bobite_Kg` | Tip produs |
| `Cantitate_Curenta` | `10` / `2` | Cantitate rămasă în casa scării |
| `Unitate` | `buc` / `kg` | Unitate de măsură |
| `Prag_Alerta` | `5` / `1` | Prag de avertizare |
| `Ultima_Actualizare` | Dată/Oră | Ultima modificare |
| `Actualizat_De` | Text | Cine a actualizat stocul |

---

## 4. Tab `Vizite_Vet`
> **Protecție:** Acest tab este protejat de gărzile de siguranță din `curataDateNerelevante()`.

| Coloană | Descriere |
|---|---|
| `ID_Vizita` | Identificator unic (`VET-yyyyMMdd-HHmmss`) |
| `Data_Programata` | Data vizitei (`yyyy-MM-dd`) |
| `Motiv` | Motivul vizitei (ex. vaccin, control, deparazitare) |
| `Clinica_Vet` | Numele cabinetului veterinar |
| `Cost_Estimativ_RON` | Cost estimat |
| `Cost_Final_RON` | Cost efectiv |
| `Status` | `Programata`, `Efectuata`, `Anulata` |
| `Responsabil` | Vecinul care duce pisoiul |
| `Observatii` | Note și sursa plății |

---

## 5. Tab `Tratamente_Vet`
| Coloană | Descriere |
|---|---|
| `ID_Tratament` | Identificator unic (`TR-yyyyMMdd-HHmmss`) |
| `Nume_Tratament` | Denumirea medicamentului / procedurii |
| `Doza_Frecventa` | Ex: `1/zi`, `la 12h` |
| `Data_Start` | Data începerii |
| `Data_Sfarsit` | Data estimată de final |
| `Ultima_Administrare` | Timestamp ultima bifare (`TRATAMENT_VET`) |
| `Administrat_De` | Vecinul care a administrat ultima doză |
| `Status` | `Activ`, `Finalizat` |
| `Observatii` | Instrucțiuni de la veterinar |

---

## 6. Tab `Limite_Zi`
| Coloană | Descriere |
|---|---|
| `Data` | Ziua (`yyyy-MM-dd`) |
| `User_ID` | ID normalizat |
| `Nume_Vecin` | Nume |
| `Mesaje_Astazi` | Contor mesaje procesate azi |
| `Ultimul_Mesaj_Timestamp` | Timestamp ultimul mesaj |

---

## 7. Tab `Jurnal_Proactiv`
| Coloană | Descriere |
|---|---|
| `Timestamp` | Data și ora anunțului proactiv |
| `Tip_Alerta` | Ex. `Proactive_Alert` |
| `Mesaj` | Textul trimis pe grup |
| `Canal` | ID-ul grupului sau `Log_Only` |

---

## Mod opțional Zero-AI (Google Form)
Conectează un Google Form la același Spreadsheet cu următoarele câmpuri exacte:
1. `Nume / Apartament` (Text scurt)
2. `Tip acțiune` (Listă: `Hranire confirmata`, `Cumparatura hrana`, `Vizita vet`, `Tratament vet`, `Actualizare stoc`)
3. `Tip hrană / Detalii` (Text scurt: ex. `Plicuri`, `Bobite_Kg`, `Pateu`, motiv vet)
4. `Cantitate` (Număr)
5. `Sursa hrănă` (Listă: `Bani_Proprii`, `Din_Casa`)
6. `Telefon / ID` (Text scurt, opțional — salvat mascat cu hash `usr_xxxxxxxx`)

Instalează un trigger `On form submit` -> funcția `onFormSubmit` din `Code.gs`.

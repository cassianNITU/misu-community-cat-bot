# Ghid pentru vecini — Cum îl folosim pe „Mișu” 🐾

[English Neighbor Guide](NEIGHBOR_GUIDE.md)

<p align="center">
  <img src="assets/misu.jpg" alt="Mișu — pisoiul nostru comunitar" width="440" />
</p>

**Mișu** este asistentul pisoiului nostru comunitar. Ne ajută să ținem evidența meselor, stocului de hrană, pușculiței comune și vizitelor la veterinar — totul **100% transparent** într-un Google Sheet public (*Doar citire*).

---

## 1. Cum vorbești cu Mișu pe grupul de WhatsApp
Pe grupul blocului, Mișu **nu intervine** în discuțiile obișnuite dintre vecini. Ca să îți răspundă, fă una din aceste două acțiuni:
1. Scrie numele lui oriunde în mesaj: **`Mișu`**, **`Misu`** sau **`Mishu`** *(cu sau fără diacritice)*;
2. Sau dă **Reply** direct la un mesaj trimis anterior de Mișu (`🐾 *Mișu:* ...`).
3. **Poze cu Mișu:** dacă postezi o poză cu pisoiul sau mâncarea lui (chiar și fără niciun text!), Mișu o recunoaște și comentează drăguț (iar dacă era plecat, îl trece automat pe **Prezent**; la poze fără legătură tace).

> 🤖 **Nu trebuie să memorezi comenzi fixe!** Mișu folosește **AI** ca să înțeleagă limbajul natural și **să extragă automat intenția** din aproape orice formulare (în română sau engleză, cu sau fără diacritice, cu prescurtări sau greșeli de tastare gen *„papă”*, *„bobitze”*, *„somnic”*, *„vetrinar”*). Scrie-i firesc, ca unui vecin!
>
> 💡 **Scurtături instant:** Dacă vrei rapid lista pe scurt sau link-ul ghidului, scrie **`Mișu ajutor`** sau **`Mișu ghid`**.

---

## 2. Ce poți să îi scrii (exemple orientative)

### 🍗 Hrănire (și prevenirea dublărilor)
Mișu înregistrează o masă **doar când confirmi clar că i-ai dat deja** (nu când doar întrebi).
- **Din stocul comun al blocului (`Din_Casa`):**
  - *„Mișu, i-am dat un plic din casă.”*
  - *„Mișu, i-am pus bobițe din stoc.”* *(sau conservă / papă / apă)*
  > Scade automat din tab-ul `Stoc_Hrana`.
- **Cumpărat/adus de tine (`Bani_Proprii`):**
  - *„Mișu, i-am dat un plic din banii mei.”*
  > Notează masa în jurnal **fără** să atingă stocul comun sau pușculița.
- **Întrebări (nu loghează o masă nouă):**
  - *„Mișu, a mâncat azi?”* / *„Când a primit ultima dată papă?”*
- **Protecție anti-duplicat (15 minute):**
  - Dacă cineva l-a hrănit pe Mișu în ultimele **15 minute**, botul te anunță cine i-a dat și la ce oră, ca să nu îi dăm dublu din greșeală.

---

### 💰 Pușculiță, Donații & Cumpărături
- **Vrei să donezi sau să vezi link-ul Revolut:**
  - *„Mișu, cum pot să donez?”* / *„Mișu, unde trimit bani?”*
  > Botul afișează automat link-ul **Revolut** și numele titularului.
- **Verifici câți bani mai sunt:**
  - *„Mișu, câți bani mai sunt în pușculiță?”* / *„Ce stoc avem?”*
- **Ai donat sau ai cumpărat ceva:**
  - *„Mișu, am trimis 50 lei pe Revolut.”* *(donațiile raportate stau în așteptare până le confirmă trezorierul, pentru acuratețe)*
  - *„Mișu, am cumpărat 2 kg de bobițe din banii mei.”*
  - *(Doar trezorierul autorizat al pușculiței poate scădea cheltuieli din `Buget_Bloc`.)*

---

### 🚶 Când Mișu e plecat la plimbare (sau s-a întors)
Fiind pisoi comunitar, Mișu mai pleacă prin cartier. Ca să nu trimită alerte de mâncare degeaba când nu e la scară:
- **Când nu e prin preajmă:**
  - *„Mișu e plecat la plimbare.”* / *„Nu e pe la scară azi.”* / *„Nu l-am văzut de ieri.”*
  > Pune automat pe pauză alertele de nehrănire.
- **Când revine:**
  - *„S-a întors Mișu, e la ușă!”* / *„A apărut la scară.”* *(sau orice hrănire confirmată îl trece automat înapoi pe **Prezent**)*
- **Verificare rapidă:**
  - *„Mișu, unde e? E plecat?”*

---

### 🏥 Veterinar & Tratamente
- **Programare sau vizită efectuată:**
  - *„Mișu, am programat vet mâine pentru vaccin.”*
  - *„Mișu, am fost la veterinar azi, control ok.”*
- **Bifare tratament zilnic:**
  - *„Mișu, i-am pus picăturile azi.”* / *„I-am dat pastila de deparazitare.”*

---

## 3. Ce găsești în tabelul public (Google Sheets)
Toți vecinii au link de **Viewer (Doar citire)** — nimeni nu poate modifica manual datele din tabel, în afară de administrator/bot:
1. **`Jurnal_Hranire`** — cine, când și ce i-a dat lui Mișu.
2. **`Stoc_Hrana`** — câte plicuri și kg de bobițe mai avem.
3. **`Donatii_Bani`** — fiecare donație și cheltuială (istoricul financiar se păstrează permanent).
4. **`Vizite_Vet`** — programări și vizite la cabinet (istoricul medical se păstrează permanent).
5. **`Tratamente_Vet`** — tratamente active și ultima administrare.

---

## 4. Bune practici pe grup
- Scrie mesaje **scurte și la obiect** (botul răspunde și el scurt, în 1–2 propoziții).
- Există o limită zilnică anti-spam (implicit **12 mesaje/zi** per persoană către bot); tabelul public poate fi consultat oricând nelimitat.

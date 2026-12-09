# Ghid pentru vecini — Cum îl folosim pe „Mișu” 🐾

[English Neighbor Guide](NEIGHBOR_GUIDE.md)

<p align="center">
  <img src="assets/misu.jpg" alt="Mișu — pisoiul nostru comunitar" width="440" />
</p>

**Mișu** este asistentul pisoiului nostru comunitar. Ne ajută să ținem evidența meselor, stocului de hrană și vizitelor/tratamentelor la veterinar cu **pagină live pentru telefon ([Status Live](https://misu.158.101.178.78.nip.io))** + Google Sheet public (*Doar citire*), iar pușculița comună funcționează separat în **Revolut Group Pocket**.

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

### 🍗 Hrănire și Stocuri (cu prevenirea dublărilor)
Mișu înregistrează o masă **doar când confirmi clar că i-ai dat deja** (nu când doar întrebi).
- **Adus de tine / de acasă (`Bani_Proprii` — implicit):**
  - *„Mișu, i-am dat pateu.”* / *„Mișu, i-am dat un plic de acasă.”*
  > Dacă nu menționezi nimic de stocul comun, botul îl trece automat ca adus de acasă (`Bani_Proprii`) — **nu** scade din stocul comun (`Stoc_Hrana`).
- **Din stocul comun al lui Mișu (`Din_Casa`):**
  - *„Mișu, i-am dat un plic din stoc.”* / *„Mișu, i-am pus bobițe din cutia de pe scară.”*
  > Când menționezi explicit stocul comun (`din stoc`, `de pe scară`, `din cutia comună`), scade automat din tab-ul `Stoc_Hrana` (pentru `Plicuri` și `Bobite_Kg`; `Pateu` și `Conserva` se notează distinct fără să atingă stocul de plicuri).
- **Actualizare stoc & Corectare din chat (oricine poate face asta, inclusiv cu poză!):**
  - *„Mișu, am pus 5 plicuri în stoc.”* / *„Mișu, în cutie mai sunt 4 plicuri și 1.5 kg bobițe.”*
  - **Cu poză:** trimite poza cutiei cu hrană și scrie *„Mișu, actualizează stocul din poză”* — botul numără și îți spune ce a salvat.
  - **Dacă greșește ceva:** dă-i **Reply** (sau menționează-l) și corectează direct: *„Corectează, sunt 6 plicuri, nu 5”* sau *„Scuze, mai devreme era pateu de acasă, nu plic din stoc”*.
- **Întrebări & verificare stoc / situație (nu loghează o masă nouă):**
  - *„Mișu, a mâncat azi?”* / *„Când a primit ultima dată papă?”*
  - *„Mișu, ce stoc avem?”* / *„Mișu, care e situația?”* *(arată stocul din `Stoc_Hrana`, ultima masă, prezența și eventualele vizite/tratamente active)*
- **Protecție anti-duplicat (15 minute):**
  - Dacă cineva l-a hrănit pe Mișu în ultimele **15 minute**, botul te anunță cine i-a dat și la ce oră, ca să nu îi dăm dublu din greșeală.

---

### 💰 Pușculiță comună în Revolut Group Pocket (cum funcționează acum)
- **Fără contabilitate în tabel sau la o singură persoană:** banii pentru Mișu se țin exclusiv în **Revolut Group Pocket** (doar membrii invitați au acces și văd soldul și mișcările în timp real direct în aplicația Revolut; botul și Google Sheet-ul nu urmăresc sume de bani).
- **Depuneri și retrageri pentru toți membrii:** **toți membrii Group Pocket-ului pot atât să depună, cât și să retragă bani** direct din aplicația Revolut, ca să poată cumpăra oricine hrană sau cele necesare când e nevoie.
- **Rugăminte importantă (de bun-simț):** vă rugăm ca banii din Group Pocket să fie folosiți și retrași **doar pentru ce îi trebuie lui Mișu** (hrană, accesorii, veterinar, tratamente). Când cumperi hrană pentru stocul comun (din Pocket sau personal), anunță și pe grup (ex. *„Mișu, am pus 6 plicuri în stoc”* sau trimite o poză) ca să rămână `Stoc_Hrana` la zi!
- **Cum ceri acces în Group Pocket:**
  - Scrie pe grup: *„Mișu, vreau acces în Group Pocket — tag-ul meu e @revtag”*.
  - Botul îl anunță automat pe administrator prin email și îți confirmă pașii (lasă **tag-ul Revolut `@revtag`** + numărul de telefon și activează *Profile → Privacy → Make me discoverable* în Revolut ca să poți primi invitația).

---

### 🚶 Când Mișu e plecat la plimbare (tracking live în Google Sheet, Descrierea grupului & Chat)
Fiind pisoi comunitar, Mișu mai pleacă prin cartier. Starea lui (`🟢 Prezent la scară` / `🚶 Plecat la plimbare`, mesele de azi, stocul și link-urile utile) apare **live** în capul primului tab **`Despre_Misu`** (optimizat și pentru telefon, cu meniu rapid către celelalte pagini), în **Descrierea grupului WhatsApp** (actualizată automat de bot fără spam) și în chat.

**De ce e important să anunți când pleacă sau se întoarce:**
1. **Evităm alertele false pe grup:** altfel, după **12 ore** fără masă confirmată, botul crede că a rămas nemâncat și trimite alarmă inutilă pe grup.
2. **Pauză inteligentă și la tratamente:** cât timp e `Plecat`, oprește temporar și reminderele de tratament până revine la scară.
3. **Liniștea vecinilor și siguranța lui:** toată lumea vede imediat dacă e plecat în cartier (nu ne panicăm degeaba), iar dacă lipsește **≥ 24 de ore**, botul întreabă o dată pe zi pe grup dacă l-a văzut cineva ca să fim siguri că e bine.

- **Când nu e prin preajmă:**
  - *„Mișu e plecat la plimbare.”* / *„Nu e pe la scară azi.”* / *„Nu l-am văzut de ieri.”*
  > Actualizează instant statusul live în `Despre_Misu`, pune pe pauză alertele de nehrănire (iar dacă îi scrii botului în privat, anunță automat și pe grup!). După **24 de ore** de `Plecat`, botul întreabă o dată pe zi în chat dacă l-a văzut cineva.
- **Când revine:**
  - *„S-a întors Mișu, e la ușă!”* / *„A apărut la scară.”* *(plus orice hrănire confirmată sau **poză cu Mișu** postată pe grup îl trece automat înapoi pe **🟢 Prezent**)*
- **Verificare rapidă în chat (instant, 0 tokeni — include și link-ul live):**
  - *„Mișu status”* / *„Mișu, unde e? E plecat?”* / *„Mișu, care e situația?”* → primești starea curentă și link-ul către pagina mobilă: https://misu.158.101.178.78.nip.io

---

### 🏥 Veterinar & Tratamente
- **Programare, actualizare, finalizare sau anulare:**
  - *„Mișu, am programat vet mâine pentru vaccin la VetPlus.”*
  - *„Mișu, am mutat programarea la vet pe vineri.”* / *„Anulează vizita la vet.”*
  - *„Mișu, am fost la veterinar azi pentru vaccin, a costat 120 lei.”* *(actualizează automat aceeași programare în `Efectuata`, sau trimite poza bonului/rețetei: „Mișu, uite bonul de la vet”)*
- **Programare tratament nou, doză, bifare și oprire:**
  - *„Mișu, trebuie să ia antibiotic 7 zile de mâine, la 12h.”* *(programează și trimite pre-alerte când începe)*
  - *„Mișu, i-am pus picăturile azi.”* *(dacă cineva i-a dat deja recent, botul avertizează ca să nu îi dați dublu!)*
  - *„Mișu, prelungește tratamentul încă 3 zile.”* / *„Am terminat tratamentul cu picături.”* *(oprește alertele)*

---

## 3. Cum funcționează alertele automate pe grup 🔔
Pe lângă răspunsurile la mesaje, Mișu poate trimite automat alerte pe grup când are nevoie de ajutor, dar **cu reguli stricte anti-spam**:

- **Program de liniște (`22:00 – 08:00`):** Nu deranjează grupul noaptea.
- **Limită anti-spam:** Maxim **2 anunțuri proactive pe zi** și cel puțin **6 ore** între două alerte.

**Ce monitorizează și când anunță:**
1. **Pauză lungă fără masă (`≥ 12 ore`) & verificare la `24h` de `Plecat`:** Mișu mănâncă optim **2 mese/zi** (dimineața și seara). Dacă trec **12 ore** de la ultima hrănire confirmată (astfel încât masa lipsă de seară să fie semnalată înainte de ora de liniște `22:00`), întreabă **o singură dată** dacă l-a văzut cineva *(se pune automat pe pauză dacă îi spuneți că e **Plecat**, iar dacă rămâne plecat peste **24h**, face cel mult o verificare blândă pe zi în chat)*. Botul arată și contorul zilnic (`Mese azi: X/2`) și avertizează discret dacă sare de 2 mese pe zi.
2. **Stoc mic de hrană:** Anunță când rezervele din casă ajung la **≤ 5 plicuri** sau **≤ 1 kg bobițe** *(și adaugă o notă scurtă și după ultima masă din casă)*.
3. **Programări la veterinar:** Amintește cu **2 zile înainte** (și până la 2 zile după data programată) cât timp vizita apare `Programata`.
4. **Tratamente programate și active:** dacă urmează să înceapă un tratament (cu `1–2` zile înainte) sau există doze scadente azi (`Zilnic`, `la 12h` etc.) până la `Data_Sfarsit`, trimite reminder automat *(pauzat cât timp e **Plecat**, și se oprește imediat când spuneți că s-a finalizat)*.
5. **Atenționări de sezon (`Iarna` / `Canicula` / `Primavara_Purici`):** Când este activ un sezon special, reamintește să verificăm apa și adăpostul.

---

## 4. Pagina Live (Telefon) & Tabelul Public (Google Sheets)
- **📱 Status Live pentru telefon & web:** [https://misu.158.101.178.78.nip.io](https://misu.158.101.178.78.nip.io) *(se deschide instant fără login, fără scroll lateral pe iPhone/Android; botul îl trimite automat la `Mișu status`, `Mișu ajutor`, `Mișu ghid` și în Descrierea grupului).*
- **📊 Google Sheet (Viewer / Doar citire)** — nimeni nu poate modifica manual datele din tabel, în afară de administrator/bot:
0. **`Despre_Misu` (Status Live & Meniu Mobil)** — arată instant dacă Mișu e **`🟢 Prezent la scară`** sau **`🚶 Plecat la plimbare`**, mesele de azi și butoane clickabile direct către fiecare pagină (optime și pe telefon).
1. **`Jurnal_Hranire`** — cine, când și ce i-a dat lui Mișu.
2. **`Stoc_Hrana`** — câte plicuri și kg de bobițe mai avem.
3. **`Vizite_Vet`** — programări și vizite la cabinet (istoricul medical se păstrează permanent).
4. **`Tratamente_Vet`** — tratamente active și ultima administrare.

---

## 5. Bune practici pe grup
- Scrie mesaje **scurte și la obiect** (botul răspunde și el scurt, în 1–2 propoziții).
- Există o limită zilnică anti-spam (implicit **12 mesaje/zi** per persoană către bot); tabelul public poate fi consultat oricând nelimitat.

# misu WhatsApp Bridge (Baileys — VPS București / Linux)

Bridge ușor pe Node.js + `@whiskeysockets/baileys` care conectează un număr WhatsApp secundar (grupul blocului + chat privat) la Web App-ul tău Google Apps Script (`Code.gs`).

> **Recomandare importantă:** Folosește o **cartelă SIM secundară** dedicată pentru bot (nu numărul tău personal principal).

---

## 1. Pregătire rapidă pe VPS (Ubuntu / Debian)

Conectează-te prin SSH pe VPS-ul din București și instalează Docker + Git (sau Node.js 20+):

```bash
sudo apt update && sudo apt install -y git docker.io docker-compose-v2
git clone https://github.com/cassianNITU/misu-community-cat-bot.git
cd misu-community-cat-bot/bridge
cp .env.example .env
```

Editează `.env`:
```env
WEBHOOK_URL=https://script.google.com/macros/s/ID_DEPLOYMENT/exec?secret=SECRETUL_TAU
BRIDGE_PORT=3001
BRIDGE_TOKEN=un_token_aleatoriu_pentru_send
AUTH_DIR=./auth_info
ALLOWED_GROUP_JIDS=120363...@g.us
ALLOW_PRIVATE_CHATS=true
PROCESS_OWN_MESSAGES=false
```
*(Sfat: dacă testezi pe un număr personal care este și în alte grupuri, setează `ALLOWED_GROUP_JIDS` cu JID-ul grupului pisoiului, `ALLOW_PRIVATE_CHATS=false` și `PROCESS_OWN_MESSAGES=true` — astfel poți scrie și tu comenzi către Mișu, cu protecție anti-buclă pe ultimele 50 de ID-uri + prefix `🐾 *Mișu:* `.)*

---

## 2. Pornire și scanare cod QR

### Varianta A: Cu Docker Compose (recomandat)
```bash
mkdir -p auth_info
docker compose up -d --build
docker compose logs -f
```
Scanează codul QR din terminal cu WhatsApp (**Dispozitive asociate → Asociați un dispozitiv**). După conectare apasă `Ctrl+C` (containerul rămâne pornit în fundal cu `restart: unless-stopped`).

### Varianta B: Direct cu Node.js 20+ și PM2
```bash
npm install --omit=dev
node index.js
# Scanează codul QR, apoi Ctrl+C și pornește permanent cu PM2:
npm i -g pm2
pm2 start index.js --name misu-bridge
pm2 save && pm2 startup
```

---

## 3. Cum funcționează & Alerte proactive (opțional)
- **Răspunsuri la mesaje:** bridge-ul trimite mesajele către `WEBHOOK_URL` cu `syncReply: true` și postează imediat răspunsul întors de `Code.gs` (fără dublări și fără să expui neapărat portul `3001` în internet!).
- **Alerte proactive pe grup (`verificaSiAnuntaPeGrup`) & sincronizare Form:**
  1. La pornire, bridge-ul afișează în log lista grupurilor și JID-ul lor (`120363...@g.us`).
  2. Pune un reverse proxy HTTPS (ex. `caddy` cu un subdomeniu, sau port deschis `3001`) către `127.0.0.1:3001/send`.
  3. În **Apps Script → Project Settings → Script Properties**, adaugă:
     - `WHATSAPP_API_URL` = `https://domeniu-sau-ip/send`
     - `WHATSAPP_TOKEN` = valoarea `BRIDGE_TOKEN` din `.env`
     - `GROUP_CHAT_ID` = `120363...@g.us`
     - `BOT_PHONE_NUMBER` = numărul botului (`407xxxxxxxx`)
  4. Adaugă un trigger orar în Apps Script pentru `verificaSiAnuntaPeGrup`.

/**
 * misu — Lightweight WhatsApp Bridge (Baileys -> Google Apps Script)
 * License: MIT (2026)
 *
 * - Connects to WhatsApp via Baileys multi-device WebSocket (QR code on first run)
 * - Forwards incoming group & private text messages to Google Apps Script doPost(e)
 * - Replies synchronously with the JSON `reply` returned by Apps Script
 * - Exposes optional `POST /send` for outbound proactive group alerts (`verificaSiAnuntaPeGrup`)
 */

const fs = require('fs');
const http = require('http');
const path = require('path');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  downloadMediaMessage
} = require('@whiskeysockets/baileys');

// Load .env manually if present (zero extra dependency)
loadDotEnv(path.join(__dirname, '.env'));

const WEBHOOK_URL = (process.env.WEBHOOK_URL || '').trim();
const BRIDGE_PORT = Number(process.env.BRIDGE_PORT || 3001);
const BRIDGE_TOKEN = (process.env.BRIDGE_TOKEN || '').trim();
const AUTH_DIR = path.resolve(__dirname, process.env.AUTH_DIR || './auth_info');
const ALLOWED_GROUP_JIDS = (process.env.ALLOWED_GROUP_JIDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const ALLOW_PRIVATE_CHATS = String(process.env.ALLOW_PRIVATE_CHATS || 'true').toLowerCase() !== 'false';
const PROCESS_OWN_MESSAGES = String(process.env.PROCESS_OWN_MESSAGES || 'false').toLowerCase() === 'true';
const BOT_REPLY_PREFIX = process.env.BOT_REPLY_PREFIX !== undefined
  ? process.env.BOT_REPLY_PREFIX
  : (PROCESS_OWN_MESSAGES ? '🐾 *Mișu:* ' : '');
const MAX_SENT_IDS = 50;
const ENABLE_PHOTO_BRIDGE = String(process.env.ENABLE_PHOTO_BRIDGE || 'true').toLowerCase() !== 'false';
const ENABLE_GROUP_DESC_SYNC = String(process.env.ENABLE_GROUP_DESC_SYNC || 'true').toLowerCase() !== 'false';
const ENABLE_UI_SERVER = String(process.env.ENABLE_UI_SERVER || 'true').toLowerCase() !== 'false';
const UI_PORT = Number(process.env.UI_PORT || 3002);
const UI_HOST = (process.env.UI_HOST || '127.0.0.1').trim();
const UI_CACHE_TTL_MS = Number(process.env.UI_CACHE_TTL_MS || 30000);
const UI_DIR = path.join(__dirname, 'ui');
const ASSET_MISU_JPG = path.resolve(__dirname, '..', 'assets', 'misu.jpg');
const PHOTO_BURST_DEBOUNCE_MS = 15000;
const PROACTIVE_POLL_MS = Number(process.env.PROACTIVE_POLL_MS !== undefined ? process.env.PROACTIVE_POLL_MS : 3600000);
const PROACTIVE_GROUP_JID = (process.env.PROACTIVE_GROUP_JID || ALLOWED_GROUP_JIDS[0] || '').trim();
const lastPhotoForwardedAt = new Map();
const lastSyncedGroupDescByJid = new Map();
let dashboardCache = null;
let dashboardCacheAt = 0;
let dashboardInFlight = null;

if (!WEBHOOK_URL) {
  console.error('ERROR: WEBHOOK_URL is not set. Copy .env.example to .env and configure WEBHOOK_URL.');
  process.exit(1);
}

const logger = pino({ level: process.env.LOG_LEVEL || 'warn' });
const sentMessageIds = new Set();
let activeSock = null;
let isConnected = false;
let proactiveTimer = null;
let proactiveInFlight = false;

function trackSentMessageId(id) {
  if (!id) return;
  if (sentMessageIds.has(id)) sentMessageIds.delete(id);
  sentMessageIds.add(id);
  while (sentMessageIds.size > MAX_SENT_IDS) {
    const oldest = sentMessageIds.values().next().value;
    sentMessageIds.delete(oldest);
  }
}

function formatBotReply(rawText) {
  const txt = String(rawText || '').trim();
  if (!BOT_REPLY_PREFIX) return txt;
  return BOT_REPLY_PREFIX + txt.replace(/^🐾\s*/, '');
}

async function sendBotMessage(sock, target, rawText, quotedMsg) {
  const formatted = formatBotReply(rawText);
  const sent = await sock.sendMessage(
    target,
    { text: formatted },
    quotedMsg ? { quoted: quotedMsg } : undefined
  );
  if (sent && sent.key && sent.key.id) {
    trackSentMessageId(sent.key.id);
  }
  return sent;
}

async function syncGroupDescription(sock, targetJid, rawDesc) {
  if (!ENABLE_GROUP_DESC_SYNC || !sock || !isConnected || !targetJid || !rawDesc) return;
  const desc = String(rawDesc).trim();
  if (!desc || lastSyncedGroupDescByJid.get(targetJid) === desc) return;
  try {
    await sock.groupUpdateDescription(targetJid, desc);
    lastSyncedGroupDescByJid.set(targetJid, desc);
    console.log('Updated WhatsApp group description for', targetJid);
  } catch (err) {
    console.warn('Group description update skipped (make bot group admin if restricted):', err.message);
  }
}

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function baseJidUser(jid) {
  if (!jid) return '';
  return String(jid).split('@')[0].split(':')[0].replace(/[^0-9a-zA-Z_]/g, '');
}

async function extractImagePayload(msg, sock, hasMentionOrReply) {
  if (!ENABLE_PHOTO_BRIDGE || !msg || !msg.message || !msg.message.imageMessage) {
    return null;
  }
  const img = msg.message.imageMessage;
  if (hasMentionOrReply) {
    try {
      const buf = await downloadMediaMessage(
        msg,
        'buffer',
        {},
        { logger, reuploadRequest: sock.updateMediaMessage }
      );
      if (buf && buf.length > 0 && buf.length <= 1500000) {
        return {
          imageBase64: buf.toString('base64'),
          imageMimeType: img.mimetype || 'image/jpeg'
        };
      }
    } catch (err) {
      logger.warn('Full photo download failed, falling back to thumbnail: ' + err.message);
    }
  }
  if (img.jpegThumbnail && img.jpegThumbnail.length > 0) {
    return {
      imageBase64: Buffer.from(img.jpegThumbnail).toString('base64'),
      imageMimeType: 'image/jpeg'
    };
  }
  return null;
}

function hasQuickBotMention(text) {
  const norm = String(text || '')
    .replace(/[șş]/gi, 's')
    .replace(/[țţ]/gi, 't')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return /(^|[^a-z0-9])(misu|mishu)([^a-z0-9]|$)/.test(norm);
}
function extractTextFromMessage(messageObj) {
  if (!messageObj) return '';
  return (
    messageObj.conversation ||
    (messageObj.extendedTextMessage && messageObj.extendedTextMessage.text) ||
    (messageObj.imageMessage && messageObj.imageMessage.caption) ||
    (messageObj.videoMessage && messageObj.videoMessage.caption) ||
    ''
  ).trim();
}

function isMessageReplyToBot(msg, sock) {
  const ctx = msg.message && msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo;
  if (!ctx || !ctx.quotedMessage || !sock || !sock.user || !sock.user.id) return false;
  const quotedUser = baseJidUser(ctx.participant);
  const botUser = baseJidUser(sock.user.id);
  if (!quotedUser || !botUser || quotedUser !== botUser) return false;
  if (PROCESS_OWN_MESSAGES) {
    const quotedText = extractTextFromMessage(ctx.quotedMessage);
    return quotedText.startsWith('🐾');
  }
  return true;
}

async function forwardToAppsScript(payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller.signal
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { ok: false, error: 'Non-JSON response from Apps Script', raw: text.slice(0, 200) };
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function startWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    syncFullHistory: false,
    markOnlineOnConnect: false
  });
  activeSock = sock;

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log('\n=== Scan this QR code in WhatsApp (Linked Devices -> Link a Device) ===\n');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      isConnected = true;
      console.log('WhatsApp connected as:', sock.user && sock.user.id);
      try {
        const groups = await sock.groupFetchAllParticipating();
        const list = Object.values(groups || {});
        if (list.length > 0) {
          console.log('Participating groups (use JID as GROUP_CHAT_ID in Apps Script):');
          for (const g of list) {
            console.log(' -', g.subject, '=>', g.id);
          }
        }
      } catch (err) {
        console.warn('Could not list groups:', err.message);
      }
    } else if (connection === 'close') {
      isConnected = false;
      const statusCode = lastDisconnect && lastDisconnect.error && lastDisconnect.error.output
        ? lastDisconnect.error.output.statusCode
        : 0;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      console.warn('WhatsApp connection closed. Status:', statusCode, '| Reconnect:', shouldReconnect);
      if (shouldReconnect) {
        setTimeout(() => startWhatsApp().catch(console.error), 5000);
      } else {
        console.error('Logged out from WhatsApp. Delete auth_info/ and restart to scan a new QR.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify' || !Array.isArray(messages)) return;

    for (const msg of messages) {
      try {
        if (!msg.message) continue;
        const chatId = msg.key.remoteJid || '';
        if (!chatId || chatId === 'status@broadcast' || chatId.endsWith('@newsletter')) continue;

        const text = extractTextFromMessage(msg.message);
        const hasImageMsg = Boolean(msg.message.imageMessage);
        if (!text && !hasImageMsg) continue;

        if (msg.key.fromMe) {
          if (!PROCESS_OWN_MESSAGES) continue;
          if (sentMessageIds.has(msg.key.id) || text.startsWith('🐾')) continue;
        }

        const isGroup = chatId.endsWith('@g.us');
        if (isGroup && ALLOWED_GROUP_JIDS.length > 0 && !ALLOWED_GROUP_JIDS.includes(chatId)) {
          continue;
        }
        if (!isGroup && !ALLOW_PRIVATE_CHATS) {
          continue;
        }
        const rawSender = msg.key.fromMe
          ? (sock.user && sock.user.id)
          : (isGroup ? (msg.key.participantAlt || msg.key.participant || '') : (msg.key.remoteJidAlt || chatId));
        const senderId = baseJidUser(rawSender);
        const senderName = msg.pushName || senderId || 'Vecin';
        const isReplyToBot = isGroup ? isMessageReplyToBot(msg, sock) : false;
        const hasMentionOrReply = isReplyToBot || hasQuickBotMention(text);

        // Local 15s burst debounce for unmentioned album photos in a group
        if (hasImageMsg && !hasMentionOrReply) {
          const nowMs = Date.now();
          const lastAt = lastPhotoForwardedAt.get(chatId) || 0;
          if (nowMs - lastAt < PHOTO_BURST_DEBOUNCE_MS) {
            continue;
          }
          lastPhotoForwardedAt.set(chatId, nowMs);
        }

        const imgPayload = hasImageMsg ? await extractImagePayload(msg, sock, hasMentionOrReply) : null;
        if (!text && !imgPayload) continue;

        const payload = {
          text,
          senderId,
          senderName,
          chatId,
          isGroup,
          isReplyToBot,
          syncReply: true,
          fromMe: false
        };
        if (imgPayload) {
          payload.imageBase64 = imgPayload.imageBase64;
          payload.imageMimeType = imgPayload.imageMimeType;
        }

        const result = await forwardToAppsScript(payload);

        if (result && result.reply) {
          await sendBotMessage(sock, chatId, result.reply, isGroup ? msg : undefined);
        }
        if (result && result.groupBroadcast && PROACTIVE_GROUP_JID && chatId !== PROACTIVE_GROUP_JID) {
          await sendBotMessage(sock, PROACTIVE_GROUP_JID, result.groupBroadcast);
        }
        if (result && result.groupDescription) {
          const descTarget = PROACTIVE_GROUP_JID || (isGroup ? chatId : '');
          await syncGroupDescription(sock, descTarget, result.groupDescription);
        }
      } catch (err) {
        console.error('Failed handling incoming message:', err.message);
      }
    }
  });
}

function startHttpServer() {
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, connected: isConnected }));
      return;
    }

    if (req.method === 'POST' && req.url === '/send') {
      if (BRIDGE_TOKEN) {
        const auth = req.headers.authorization || '';
        if (auth !== 'Bearer ' + BRIDGE_TOKEN) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
          return;
        }
      }

      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
        if (raw.length > 65536) req.destroy();
      });
      req.on('end', async () => {
        try {
          const data = JSON.parse(raw || '{}');
          const target = data.chatId || data.to;
          const text = String(data.text || '').trim();
          if (!target || !text) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Missing chatId/to or text' }));
            return;
          }
          if (!activeSock || !isConnected) {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'WhatsApp not connected' }));
            return;
          }
          await sendBotMessage(activeSock, target, text);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: err.message }));
        }
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  });

  server.listen(BRIDGE_PORT, () => {
    console.log('Bridge HTTP server listening on port', BRIDGE_PORT);
  });
}

async function runProactivePoll() {
  if (proactiveInFlight || !activeSock || !isConnected || !PROACTIVE_GROUP_JID) return;
  proactiveInFlight = true;
  try {
    const res = await forwardToAppsScript({
      source: 'proactive_poll',
      chatId: PROACTIVE_GROUP_JID
    });
    if (res && res.ok && res.sent && res.message) {
      await sendBotMessage(activeSock, PROACTIVE_GROUP_JID, res.message);
      console.log('Proactive alert sent to', PROACTIVE_GROUP_JID);
    }
    if (res && res.ok && res.groupDescription) {
      await syncGroupDescription(activeSock, PROACTIVE_GROUP_JID, res.groupDescription);
    }
  } catch (err) {
    console.error('Proactive poll failed:', err.message);
  } finally {
    proactiveInFlight = false;
  }
}

function startProactiveScheduler() {
  if (proactiveTimer || PROACTIVE_POLL_MS <= 0 || !PROACTIVE_GROUP_JID) return;
  setTimeout(runProactivePoll, 60000);
  proactiveTimer = setInterval(runProactivePoll, PROACTIVE_POLL_MS);
  console.log('Proactive HTTPS poll scheduled every', Math.round(PROACTIVE_POLL_MS / 60000), 'min for', PROACTIVE_GROUP_JID);
}

function buildDashboardUrl() {
  const u = new URL(WEBHOOK_URL);
  u.searchParams.set('action', 'dashboard');
  return u.toString();
}

async function fetchDashboardCached(forceRefresh) {
  const now = Date.now();
  if (!forceRefresh && dashboardCache && (now - dashboardCacheAt) < UI_CACHE_TTL_MS) {
    return dashboardCache;
  }
  if (dashboardInFlight) {
    return dashboardInFlight;
  }
  dashboardInFlight = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(buildDashboardUrl(), { method: 'GET', redirect: 'follow', signal: controller.signal });
      const data = await res.json();
      if (data && data.ok) {
        dashboardCache = data;
        dashboardCacheAt = Date.now();
        return data;
      }
      if (dashboardCache) {
        return Object.assign({}, dashboardCache, { stale: true });
      }
      return data || { ok: false, reason: 'invalid_dashboard_response' };
    } catch (err) {
      if (dashboardCache) {
        return Object.assign({}, dashboardCache, { stale: true });
      }
      throw err;
    } finally {
      clearTimeout(timeout);
      dashboardInFlight = null;
    }
  })();
  return dashboardInFlight;
}

function startUiServer() {
  if (!ENABLE_UI_SERVER || UI_PORT <= 0) return;
  const uiServer = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');
      if (req.method !== 'GET') {
        res.writeHead(405, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
        return;
      }
      if (reqUrl.pathname === '/' || reqUrl.pathname === '/index.html') {
        const htmlPath = path.join(UI_DIR, 'index.html');
        if (!fs.existsSync(htmlPath)) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('UI not found');
          return;
        }
        const html = fs.readFileSync(htmlPath, 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.end(html);
        return;
      }
      if (reqUrl.pathname === '/misu.jpg') {
        if (!fs.existsSync(ASSET_MISU_JPG)) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Image not found');
          return;
        }
        const img = fs.readFileSync(ASSET_MISU_JPG);
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' });
        res.end(img);
        return;
      }
      if (reqUrl.pathname === '/api/status') {
        const force = reqUrl.searchParams.get('refresh') === '1';
        const data = await fetchDashboardCached(force);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(data));
        return;
      }
      if (reqUrl.pathname === '/api/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, connected: isConnected, cachedAt: dashboardCacheAt || null }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Not found' }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
  });
  uiServer.listen(UI_PORT, UI_HOST, () => {
    console.log('Public read-only Web UI listening on http://' + UI_HOST + ':' + UI_PORT);
  });
}

startHttpServer();
startUiServer();
startProactiveScheduler();
startWhatsApp().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});

process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

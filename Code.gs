/**
 * misu — Community Cat Bot (Google Apps Script)
 * License: MIT (2026)
 *
 * Single-file Google Apps Script backend for managing a community cat's
 * feeding log, food stock, Revolut Group Pocket invite requests (no money ledger),
 * vet visits, treatments, anti-spam/0-token filters, proactive group alerts,
 * and optional Zero-AI Google Form submissions.
 *
 * Script Properties (Project Settings -> Script Properties):
 * - GEMINI_API_KEY       (required for AI chat mode; not required for Zero-AI Form mode)
 * - GEMINI_MODEL         (optional, default: "gemini-3.5-flash-lite")
 * - SHEET_ID             (optional if bound to the Spreadsheet; fallback to Config / active sheet)
 * - WHATSAPP_API_URL     (optional webhook endpoint to push replies / proactive alerts)
 * - WHATSAPP_TOKEN       (optional Bearer token for WHATSAPP_API_URL)
 * - GROUP_CHAT_ID        (optional target group ID for proactive alerts)
 * - BOT_PHONE_NUMBER     (optional bot phone/ID to prevent self-reply loops)
 * - WEBHOOK_SECRET       (optional shared secret checked on doPost via ?secret= or JSON secret)
 * - WEBHOOK_VERIFY_TOKEN (optional verify token for Meta GET hub.verify_token)
 * - ADMIN_EMAIL          (optional email for Group Pocket access alerts; defaults to owner)
 * - ADMIN_PHONES         (optional comma-separated phones allowed 24h feeding corrections)
 */

const SHEET_TABS = {
  CONFIG: 'Config',
  HRANIRE: 'Jurnal_Hranire',
  STOC: 'Stoc_Hrana',
  VIZITE_VET: 'Vizite_Vet',
  TRATAMENTE_VET: 'Tratamente_Vet',
  LIMITE_ZI: 'Limite_Zi',
  PROACTIV: 'Jurnal_Proactiv'
};

const DEFAULT_CONFIG = {
  sheet_id: 'ID_FISIER_MISU',
  limba_implicita: 'ro',
  bot_name_variants: ['misu', 'Misu', 'mișu', 'Mișu', 'mishu', 'Mishu'],
  group_requires_mention_or_reply: true,
  private_chat_style: 'friendly_humorous_short',
  max_sentences_per_reply: 2,
  context_grup_scurt: true,
  frecventa_barfa_grup_1la1: 3,
  link_sheet_public: 'https://docs.google.com/spreadsheets/d/ID_FISIER_MISU/edit?usp=sharing',
  link_dashboard_public: 'https://misu.158.101.178.78.nip.io',
  link_ghid_vecini: 'https://github.com/cassianNITU/misu-community-cat-bot/blob/main/GHID_VECINI.md',
  fereastra_anti_duplicat_min: 15,
  limita_mesaje_zi_user: 12,
  max_caractere_offtopic: 250,
  max_tokeni_raspuns: 160,
  zile_preaviz_vet: 2,
  zile_expirare_alerta_vet: 2,
  alarme_tratament_vet: true,
  sezon_special: 'Normal',
  prag_alerte_plicuri: 5,
  prag_alerte_bobite_kg: 1,
  max_proactive_grup_zi: 2,
  min_ore_intre_proactive: 6,
  ore_liniste_grup: '22-08',
  ore_alerta_nehranit: 12,
  mese_recomandate_zi: 2,
  comenteaza_la_poze_grup: true,
  max_poze_grup_zi: 6,
  cooldown_poze_min: 10,
  retentie_jurnal_zile: 60,
  sterge_neconfirmate_zile: 7,
  pastreaza_istoric_medical: true
};

const DOMAIN_KEYWORDS = [
  'misu', 'mishu', 'pisic', 'pisoi', 'motan', 'cat', 'kitty',
  'hrana', 'hranit', 'hranire', 'mancare', 'mancat', 'manca', 'papa', 'papica', 'papat', 'pape',
  'plic', 'plicuri', 'pliculet', 'pliculete', 'conserva', 'conserve', 'pate', 'pateu',
  'bobite', 'bobitze', 'boabe', 'boabitze', 'umeda', 'uscata', 'gustare', 'recompense',
  'apa', 'apica', 'apita', 'lapte', 'bol', 'castron', 'farfurie', 'flamand', 'foame', 'satul',
  'food', 'feed', 'fed', 'water', 'kibble', 'pouch',
  'sominic', 'somnic', 'somn', 'doarme', 'dormit', 'adoarme', 'treaz', 'trezit', 'culcus', 'adapost',
  'toarce', 'miorlaie', 'miau', 'joaca', 'scara', 'subsol', 'curte', 'bine', 'sanatos',
  'vet', 'veterinar', 'veterinaru', 'veterinarul', 'vetrinar', 'vetrinaru', 'vetrinarul',
  'doctor', 'doctora', 'doctoru', 'doctorul', 'cabinet', 'clinica', 'consult', 'consultatie',
  'vaccin', 'vaccinat', 'deparazitare', 'deparazitat', 'tratament', 'pastila', 'pastile',
  'picaturi', 'sirop', 'antibiotic', 'pipeta', 'zgarda', 'purici', 'capuse', 'bolnav', 'bolnavior',
  'schiop', 'rana', 'stranut', 'ochi', 'urechi', 'sanatate', 'treatment', 'pill', 'health',
  'donat', 'donatie', 'donez', 'revolut', 'bani', 'banuti', 'pusculita', 'buget', 'fond',
  'cumparat', 'achizitie', 'bon', 'cheltuiala', 'ron', 'lei', 'contribuit', 'transfer', 'cont',
  'money', 'budget', 'donate', 'bought',
  'stoc', 'provizii', 'nevoie', 'lipsa', 'terminat', 'gol', 'sheet', 'tabel', 'situatie', 'raport', 'status',
  'stock', 'supply', 'need', 'salut', 'buna', 'neata', 'seara', 'hello', 'hi', 'ajutor', 'help',
  'ce face', 'pe unde', 'unde e',
  'plecat', 'plimbare', 'intors', 'venit', 'aparut', 'disparut', 'hoinar', 'cartier', 'vecini',
  'usa', 'pres', 'lipseste', 'absent', 'prezent', 'acasa', 'afara', 'away', 'back', 'wandering', 'returned',
  'pocket', 'invite', 'invitatie', 'invita', 'revtag', 'acces', 'piggy', 'piggybank',
  'inventar', 'corecteaza', 'corectare', 'corectie', 'modifica', 'seteaza', 'actualizeaza', 'actualizare', 'poza', 'cutia', 'numara',
  'anulat', 'anuleaza', 'amana', 'reprogram', 'reteta', 'incheiat'
];

// ============================================================================
// HTTP ENTRYPOINTS (Webhook & Healthcheck)
// ============================================================================

/**
 * GET endpoint for webhook verification / basic healthcheck.
 */
function doGet(e) {
  const params = (e && e.parameter) || {};
  // Support Meta/WhatsApp webhook verification challenge if configured
  if (params['hub.mode'] === 'subscribe' && params['hub.challenge']) {
    const verifyToken = getProp_('WEBHOOK_VERIFY_TOKEN', '');
    if (!verifyToken || params['hub.verify_token'] === verifyToken) {
      return ContentService.createTextOutput(params['hub.challenge'])
        .setMimeType(ContentService.MimeType.TEXT);
    }
    return jsonResponse_({ ok: false, error: 'Invalid verify token' });
  }
  if (params.action === 'dashboard') {
    const webhookSecret = getProp_('WEBHOOK_SECRET', '');
    if (webhookSecret && String(params.secret || '') !== String(webhookSecret)) {
      return jsonResponse_({ ok: false, ignored: true, reason: 'unauthorized_webhook' });
    }
    const ss = getSpreadsheet_();
    const cfg = loadConfig_(ss);
    return jsonResponse_(buildDashboardPayload_(ss, cfg));
  }
  return jsonResponse_({ ok: true, service: 'misu-community-cat-bot', status: 'running' });
}

/**
 * POST webhook entrypoint with 0-token cheap filters before calling Gemini.
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, ignored: true, reason: 'empty_payload' });
    }

    const raw = JSON.parse(e.postData.contents);

    // 0) Optional anti-spoofing webhook secret check (0 tokens, 0 sheet reads)
    const webhookSecret = getProp_('WEBHOOK_SECRET', '');
    if (webhookSecret) {
      const providedSecret = (e.parameter && e.parameter.secret) || raw.secret || raw.webhookSecret || '';
      if (String(providedSecret) !== String(webhookSecret)) {
        return jsonResponse_({ ok: false, ignored: true, reason: 'unauthorized_webhook', tokensUsed: 0 });
      }
    }

    // 0.5) Pull-based proactive group check (HTTPS poll from WhatsApp bridge, 0 tokens)
    if (raw.source === 'proactive_poll' || raw.type === 'proactive_poll') {
      const pollRes = verificaSiAnuntaPeGrup({
        skipExternalPush: true,
        targetChannel: String(raw.chatId || '')
      });
      const pollSs = getSpreadsheet_();
      const pollCfg = loadConfig_(pollSs);
      pollRes.ok = true;
      pollRes.tokensUsed = 0;
      pollRes.groupDescription = buildGroupDescriptionText_(pollSs, pollCfg);
      return jsonResponse_(pollRes);
    }

    const incoming = extractIncomingMessage_(raw);
    const hasImage = Boolean(incoming && incoming.imageBase64);
    if (!incoming || (!incoming.text && !hasImage) || incoming.fromMe) {
      return jsonResponse_({ ok: true, ignored: true, reason: 'empty_or_self' });
    }

    const ss = getSpreadsheet_();
    const cfg = loadConfig_(ss);
    const text = incoming.text.trim();
    const lang = resolveLanguage_(text, cfg);

    // 1) Cheap filter (0 tokens): group messages require mention/reply OR eligible unmentioned group photo
    let hasMentionOrReply = true;
    let isUnmentionedGroupPhoto = false;
    if (incoming.isGroup && toBool_(cfg.group_requires_mention_or_reply, true)) {
      const mentioned = text ? containsBotMention_(text, cfg.bot_name_variants) : false;
      hasMentionOrReply = mentioned || incoming.isReplyToBot;
      if (!hasMentionOrReply) {
        if (hasImage && toBool_(cfg.comenteaza_la_poze_grup, true)) {
          const photoGate = checkGroupPhotoGate_(cfg);
          if (!photoGate.allowed) {
            return jsonResponse_({ ok: true, ignored: true, reason: photoGate.reason, tokensUsed: 0 });
          }
          isUnmentionedGroupPhoto = true;
        } else {
          return jsonResponse_({ ok: true, ignored: true, reason: 'group_no_mention_or_reply', tokensUsed: 0 });
        }
      }
    }

    // 2) Cheap filter (0 tokens): reject long off-topic messages
    const maxOfftopic = toNumber_(cfg.max_caractere_offtopic, 250);
    if (text.length > maxOfftopic && !hasRelevantKeywords_(text)) {
      const reply = lang === 'en'
        ? 'Meow! That sounds off-topic and a bit too long for my cat brain — ask me about food, donations, or vet care.'
        : 'Miau! Mesajul e cam lung și pare off-topic — întreabă-mă scurt despre hrană, pușculiță sau veterinar.';
      maybeSendReply_(incoming, reply);
      return jsonResponse_({ ok: true, ignored: true, reason: 'long_offtopic', tokensUsed: 0, reply: reply });
    }

    // 3) Cheap filter (0 tokens): daily message limit per user (Limite_Zi)
    const limitCheck = checkAndIncrementDailyLimit_(ss, incoming.senderId, incoming.senderName, cfg);
    if (!limitCheck.allowed) {
      const portalUrl = getStatusPortalUrl_(cfg);
      const reply = lang === 'en'
        ? `Meow! You reached today's limit (${limitCheck.limit} messages). Check live status: ${portalUrl}`
        : `Miau! Ai atins limita zilnică (${limitCheck.limit} mesaje). Vezi statusul live: ${portalUrl}`;
      maybeSendReply_(incoming, reply);
      return jsonResponse_({ ok: true, ignored: true, reason: 'daily_limit_exceeded', tokensUsed: 0, reply: reply });
    }

    // 3.5) Cheap shortcuts (0 tokens): instant help or neighbor guide
    if (isGuideRequest_(text, cfg.bot_name_variants)) {
      const guideReply = buildGuideReply_(cfg, lang);
      maybeSendReply_(incoming, guideReply);
      return jsonResponse_({
        ok: true,
        intent: 'GUIDE',
        tokensUsed: 0,
        reply: guideReply
      });
    }

    if (isHelpRequest_(text, cfg.bot_name_variants)) {
      const helpReply = buildHelpReply_(cfg, lang);
      maybeSendReply_(incoming, helpReply);
      return jsonResponse_({
        ok: true,
        intent: 'HELP',
        tokensUsed: 0,
        reply: helpReply
      });
    }

    if (isStatusShortcut_(text, cfg.bot_name_variants)) {
      const quickReply = buildQuickStatusText_(ss, cfg, lang);
      maybeSendReply_(incoming, quickReply);
      return jsonResponse_({
        ok: true,
        intent: 'STATUS',
        tokensUsed: 0,
        reply: quickReply
      });
    }

    const isAdmin = isAuthorizedAdmin_(incoming.senderId);

    // 4) Call Gemini only after passing all 0-token filters
    const apiKey = getProp_('GEMINI_API_KEY', '');
    if (!apiKey) {
      const setupMsg = lang === 'en'
        ? 'GEMINI_API_KEY is not configured in Script Properties. Use Google Form (Zero-AI mode) or set GEMINI_API_KEY.'
        : 'GEMINI_API_KEY nu este setat în Script Properties. Folosește formularul Google (mod Zero-AI) sau setează cheia.';
      maybeSendReply_(incoming, setupMsg);
      return jsonResponse_({ ok: false, reason: 'missing_gemini_key', reply: setupMsg });
    }

    const stateSnapshot = buildStateSnapshot_(ss, cfg, incoming.isGroup);
    const recentHistory = getRecentChatHistory_(incoming.chatId, incoming.isGroup, cfg);
    const aiResult = callGemini_(
      apiKey,
      text,
      incoming,
      cfg,
      stateSnapshot,
      lang,
      recentHistory,
      hasMentionOrReply
    );

    // 5) Execute sheet actions under LockService and enforce adaptive business constraints
    const aiIntent = stripDiacritics_(String(aiResult.intent || 'CHAT')).toUpperCase();
    if (aiIntent === 'IGNORE' && !hasMentionOrReply) {
      return jsonResponse_({ ok: true, ignored: true, reason: 'image_not_relevant' });
    }

    const prevPresenceState = getPresenceState_().state;
    const autoReturnedFromPhoto = aiResult.pisica_detectata === true && prevPresenceState === 'Plecat';

    if (autoReturnedFromPhoto) {
      setPresenceState_(true, incoming.senderName, 'Poză pe grup', ss);
      clearWatchdogAlerted_();
    }

    const finalReply = executeActionAndBuildReply_(ss, cfg, incoming, aiResult, isAdmin, lang);
    const boundedReply = enforceReplyConstraints_(finalReply, cfg, incoming.isGroup, lang, aiIntent);
    const nextPresenceState = getPresenceState_().state;

    if (isUnmentionedGroupPhoto && boundedReply) {
      markGroupPhotoCommented_();
    }

    appendChatHistory_(incoming.chatId, text || '[Poză]', boundedReply, incoming.isGroup, cfg);
    maybeSendReply_(incoming, boundedReply);

    const respObj = {
      ok: true,
      intent: aiResult.intent || 'CHAT',
      reply: boundedReply
    };
    const isStateChangingIntent = (
      aiResult.actiune_confirmata === true &&
      /^(HRANIRE|CUMPARATURA|ACTUALIZARE_STOC|CORECTARE_HRANIRE|STATUS_PREZENTA)$/.test(aiIntent)
    ) || autoReturnedFromPhoto;
    if (isStateChangingIntent) {
      respObj.groupDescription = buildGroupDescriptionText_(ss, cfg);
    }
    if (!incoming.isGroup && prevPresenceState !== nextPresenceState) {
      respObj.groupBroadcast = nextPresenceState === 'Plecat'
        ? '🚶 ' + incoming.senderName + ' a anunțat că Mișu a plecat la plimbare — am pus pauză pe alertele de mâncare.'
        : '🟢 ' + incoming.senderName + ' a anunțat că Mișu s-a întors la scară!';
    }
    return jsonResponse_(respObj);
  } catch (err) {
    Logger.log('doPost error: ' + err + '\n' + (err && err.stack ? err.stack : ''));
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

// ============================================================================
// ZERO-AI MODE (Google Form Trigger)
// ============================================================================

/**
 * Installable trigger handler for Zero-AI mode via Google Form.
 * Processes form submissions directly into Google Sheets with 0 AI tokens.
 */
function onFormSubmit(e) {
  if (!e || !e.namedValues) {
    Logger.log('onFormSubmit called without namedValues.');
    return;
  }

  const ss = getSpreadsheet_();
  const cfg = loadConfig_(ss);
  const nv = e.namedValues;

  const pick = function(keys) {
    for (let i = 0; i < keys.length; i++) {
      if (nv[keys[i]] && nv[keys[i]][0] !== undefined) {
        return String(nv[keys[i]][0]).trim();
      }
    }
    return '';
  };

  const senderName = pick(['Nume / Apartament', 'Nume', 'Name / Apartment', 'Name']) || 'Vecin (Form)';
  const senderIdRaw = pick(['Telefon / ID', 'Telefon', 'Phone / ID', 'Phone']) || senderName;
  const senderId = normalizeId_(senderIdRaw) || senderName;
  const actionType = stripDiacritics_(pick(['Tip actiune', 'Tip acțiune', 'Action type']).toLowerCase());
  const details = pick(['Tip hrana / Detalii', 'Tip hrană / Detalii', 'Details', 'Food type / Details']);
  const qtyOrAmount = toNumber_(pick(['Cantitate', 'Cantitate / Suma RON', 'Cantitate / Sumă RON', 'Quantity']).replace(',', '.'), 1);
  const paymentSourceRaw = pick(['Sursa hrana', 'Sursa hrană', 'Sursa platii', 'Sursa plății', 'Food source', 'Payment source']);
  const paymentSource = normalizePaymentSource_(paymentSourceRaw);

  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  let formGroupNotice = '';
  try {
    const lang = resolveLanguage_('', cfg);
    if (actionType.indexOf('hran') !== -1 || actionType.indexOf('papa') !== -1 || actionType.indexOf('manc') !== -1 || actionType.indexOf('feed') !== -1) {
      const foodType = normalizeFoodType_(details);
      const feedRes = handleConfirmedFeeding_(ss, cfg, {
        senderId: senderId,
        senderName: senderName,
        foodType: foodType,
        quantity: qtyOrAmount > 0 ? qtyOrAmount : 1,
        paymentSource: paymentSource,
        channel: 'GoogleForm',
        notes: details
      });
      if (!feedRes.duplicate) {
        const lowNote = getLowStockWarning_(ss, cfg, lang);
        formGroupNotice = (lang === 'en'
          ? `Form: ${senderName} fed Mișu (${foodType}, ${paymentSource}).`
          : `Formular: ${senderName} l-a hrănit pe Mișu (${foodType}, ${paymentSource}).`) + (lowNote ? ' ' + lowNote : '');
      }
    } else if (actionType.indexOf('cumpar') !== -1 || actionType.indexOf('achiz') !== -1 || actionType.indexOf('purch') !== -1 || actionType.indexOf('stoc') !== -1 || actionType.indexOf('stock') !== -1) {
      const foodType = normalizeFoodType_(details);
      const delta = qtyOrAmount > 0 ? qtyOrAmount : 1;
      setOrAdjustStock_(ss, foodType, delta, 'add', senderName);
      formGroupNotice = lang === 'en'
        ? `Form: ${senderName} added stock (${foodType} +${delta}).`
        : `Formular: ${senderName} a adăugat la stoc (${foodType} +${delta}).`;
    } else if (actionType.indexOf('vizita') !== -1 || actionType.indexOf('vet') !== -1 || actionType.indexOf('doctor') !== -1) {
      logVetVisit_(ss, {
        dataProgramata: formatDate_(new Date()),
        motiv: details || 'Control veterinar (Form)',
        clinica: '',
        costEstimativ: 0,
        costFinal: 0,
        status: 'Programata',
        responsabil: senderName,
        observatii: details || 'Din Google Form'
      });
      formGroupNotice = lang === 'en'
        ? `Form: ${senderName} logged a vet visit (${details || 'checkup'}).`
        : `Formular: ${senderName} a înregistrat o vizită vet (${details || 'control'}).`;
    } else if (actionType.indexOf('tratament') !== -1 || actionType.indexOf('treat') !== -1) {
      checkOffVetTreatment_(ss, details || 'Tratament activ', senderName, '');
      formGroupNotice = lang === 'en'
        ? `Form: ${senderName} checked off vet treatment (${details || 'active'}).`
        : `Formular: ${senderName} a bifat tratamentul (${details || 'activ'}).`;
    }
  } finally {
    lock.releaseLock();
  }

  if (formGroupNotice && !isQuietHours_(new Date(), cfg.ore_liniste_grup)) {
    const groupId = getProp_('GROUP_CHAT_ID', '');
    if (groupId) {
      const msg = enforceReplyConstraints_(formGroupNotice, cfg, true, resolveLanguage_('', cfg));
      sendExternalMessage_(groupId, msg);
    }
  }
}

// ============================================================================
// SCHEDULED MAINTENANCE & PROACTIVE GROUP ALERTS
// ============================================================================

/**
 * Cleans stale non-essential rows while enforcing minimum safety guards that
 * ALWAYS preserve Donatii_Bani (financial history) and Vizite_Vet (medical history).
 */
function curataDateNerelevante() {
  const ss = getSpreadsheet_();
  const cfg = loadConfig_(ss);
  const now = new Date();

  // Minimum safety floors prevent accidental data wipe from bad config values
  const retentieZile = Math.max(toNumber_(cfg.retentie_jurnal_zile, 60), 7);
  const stergeNeconfirmateZile = Math.max(toNumber_(cfg.sterge_neconfirmate_zile, 7), 1);
  const keepMedical = toBool_(cfg.pastreaza_istoric_medical, true);

  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const stats = { deletedFeeding: 0, deletedLimits: 0, deletedProactive: 0 };

    // 1) Jurnal_Hranire: prune stale unconfirmed rows + rows past retention
    const hrSheet = ss.getSheetByName(SHEET_TABS.HRANIRE);
    if (hrSheet && hrSheet.getLastRow() > 1) {
      const data = hrSheet.getDataRange().getValues();
      for (let r = data.length - 1; r >= 1; r--) {
        const ts = parseDate_(data[r][0]);
        if (!ts) continue;
        const ageDays = (now.getTime() - ts.getTime()) / 86400000;
        const confirmed = String(data[r][6]).toUpperCase() === 'TRUE';
        if ((!confirmed && ageDays > stergeNeconfirmateZile) || ageDays > retentieZile) {
          hrSheet.deleteRow(r + 1);
          stats.deletedFeeding++;
        }
      }
    }

    // 2) Limite_Zi: keep only recent days (safety floor: at least 2 days kept)
    const limSheet = ss.getSheetByName(SHEET_TABS.LIMITE_ZI);
    if (limSheet && limSheet.getLastRow() > 1) {
      const limitKeepDays = Math.max(Math.min(retentieZile, 30), 2);
      const data = limSheet.getDataRange().getValues();
      for (let r = data.length - 1; r >= 1; r--) {
        const rowDate = parseDate_(data[r][0]);
        if (!rowDate) continue;
        const ageDays = (now.getTime() - rowDate.getTime()) / 86400000;
        if (ageDays > limitKeepDays) {
          limSheet.deleteRow(r + 1);
          stats.deletedLimits++;
        }
      }
    }

    // 3) Jurnal_Proactiv: prune logs older than retention
    const proSheet = ss.getSheetByName(SHEET_TABS.PROACTIV);
    if (proSheet && proSheet.getLastRow() > 1) {
      const data = proSheet.getDataRange().getValues();
      for (let r = data.length - 1; r >= 1; r--) {
        const ts = parseDate_(data[r][0]);
        if (!ts) continue;
        const ageDays = (now.getTime() - ts.getTime()) / 86400000;
        if (ageDays > retentieZile) {
          proSheet.deleteRow(r + 1);
          stats.deletedProactive++;
        }
      }
    }

    // 4) SAFETY GUARDS: Vizite_Vet and Tratamente_Vet (and any legacy Donatii_Bani) are ALWAYS preserved!
    if (keepMedical) {
      // Explicit no-op: Vizite_Vet and Tratamente_Vet rows are never deleted by curataDateNerelevante
    }
    Logger.log('curataDateNerelevante completed (Vizite_Vet & Tratamente_Vet preserved): ' + JSON.stringify(stats));
    return stats;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Optional proactive group alert check (run via time-driven trigger, e.g. hourly).
 * Respects Max_Proactive_Grup_Zi, Min_Ore_Intre_Proactive, and Ore_Liniste_Grup.
 */
function verificaSiAnuntaPeGrup(options) {
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const ss = getSpreadsheet_();
    const cfg = loadConfig_(ss);
    const now = new Date();
    const skipExternal = Boolean(options && options.skipExternalPush);

    // 1) Respect quiet hours (e.g. "22-08")
    if (isQuietHours_(now, cfg.ore_liniste_grup)) {
      return { sent: false, reason: 'quiet_hours' };
    }

    // 2) Respect daily proactive cap and minimum hours between proactive posts
    const props = PropertiesService.getScriptProperties();
    const todayStr = formatDate_(now);
    const lastDate = props.getProperty('PROACTIVE_LAST_DATE') || '';
    let sentToday = lastDate === todayStr ? toNumber_(props.getProperty('PROACTIVE_COUNT_TODAY'), 0) : 0;

    const maxDaily = toNumber_(cfg.max_proactive_grup_zi, 2);
    if (sentToday >= maxDaily) {
      return { sent: false, reason: 'max_proactive_grup_zi_reached' };
    }

    const lastTs = toNumber_(props.getProperty('PROACTIVE_LAST_TS'), 0);
    const minHours = toNumber_(cfg.min_ore_intre_proactive, 6);
    if (lastTs > 0 && (now.getTime() - lastTs) < minHours * 3600000) {
      return { sent: false, reason: 'min_ore_intre_proactive_not_elapsed' };
    }

    // 3) Inspect needs: vet visits, vet treatments, stock, budget, special season
    const alerts = collectProactiveAlerts_(ss, cfg, now);
    if (alerts.length === 0) {
      return { sent: false, reason: 'nothing_to_announce' };
    }

    const message = enforceReplyConstraints_(alerts.slice(0, 2).join(' '), cfg, true, resolveLanguage_('', cfg), 'STATUS');
    const groupId = (options && options.targetChannel) || getProp_('GROUP_CHAT_ID', '');
    const delivered = !skipExternal && groupId ? sendExternalMessage_(groupId, message) : false;

    const proSheet = ss.getSheetByName(SHEET_TABS.PROACTIV);
    if (proSheet) {
      proSheet.appendRow([new Date(), 'Proactive_Alert', message, groupId || (skipExternal ? 'Bridge_Pull' : 'Log_Only')]);
    }

    props.setProperty('PROACTIVE_LAST_DATE', todayStr);
    props.setProperty('PROACTIVE_COUNT_TODAY', String(sentToday + 1));
    props.setProperty('PROACTIVE_LAST_TS', String(now.getTime()));

    return { sent: true, delivered: delivered, message: message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * One-time helper to initialize all required tabs and default Config/Stoc rows.
 */
function setupSheets() {
  const ss = getSpreadsheet_();

  const specs = [
    {
      name: SHEET_TABS.CONFIG,
      headers: ['Cheie', 'Valoare', 'Descriere']
    },
    {
      name: SHEET_TABS.HRANIRE,
      headers: ['Timestamp', 'User_ID', 'Nume_Vecin', 'Tip_Hrana', 'Cantitate', 'Sursa_Hrana', 'Confirmat', 'Sursa_Canal', 'Observatii']
    },
    {
      name: SHEET_TABS.STOC,
      headers: ['Element', 'Cantitate_Curenta', 'Unitate', 'Prag_Alerta', 'Ultima_Actualizare', 'Actualizat_De']
    },
    {
      name: SHEET_TABS.VIZITE_VET,
      headers: ['ID_Vizita', 'Data_Programata', 'Motiv', 'Clinica_Vet', 'Cost_Estimativ_RON', 'Cost_Final_RON', 'Status', 'Responsabil', 'Observatii']
    },
    {
      name: SHEET_TABS.TRATAMENTE_VET,
      headers: ['ID_Tratament', 'Nume_Tratament', 'Doza_Frecventa', 'Data_Start', 'Data_Sfarsit', 'Ultima_Administrare', 'Administrat_De', 'Status', 'Observatii']
    },
    {
      name: SHEET_TABS.LIMITE_ZI,
      headers: ['Data', 'User_ID', 'Nume_Vecin', 'Mesaje_Astazi', 'Ultimul_Mesaj_Timestamp']
    },
    {
      name: SHEET_TABS.PROACTIV,
      headers: ['Timestamp', 'Tip_Alerta', 'Mesaj', 'Canal']
    }
  ];

  for (let i = 0; i < specs.length; i++) {
    let sh = ss.getSheetByName(specs[i].name);
    if (!sh) {
      sh = ss.insertSheet(specs[i].name);
    }
    if (sh.getLastRow() === 0) {
      sh.appendRow(specs[i].headers);
      sh.getRange(1, 1, 1, specs[i].headers.length).setFontWeight('bold');
    }
  }

  const cfgSheet = ss.getSheetByName(SHEET_TABS.CONFIG);
  if (cfgSheet.getLastRow() <= 1) {
    const rows = [
      ['Limba_Implicita', DEFAULT_CONFIG.limba_implicita, 'Limbă implicită răspunsuri: ro | en | auto'],
      ['Bot_Name_Variants', DEFAULT_CONFIG.bot_name_variants.join(', '), 'Variante acceptate pentru menționare'],
      ['Group_Requires_Mention_Or_Reply', 'TRUE', 'Răspunde pe grup doar la menționare sau reply'],
      ['Private_Chat_Style', DEFAULT_CONFIG.private_chat_style, 'Stil conversație în privat'],
      ['Max_Sentences_Per_Reply', DEFAULT_CONFIG.max_sentences_per_reply, 'Maxim propoziții per răspuns'],
      ['Context_Grup_Scurt', 'TRUE', 'Context compact pe grup pentru cost minim'],
      ['Frecventa_Barfa_Grup_1la1', DEFAULT_CONFIG.frecventa_barfa_grup_1la1, 'Frecvența replicilor jucăușe pe grup (1 din N)'],
      ['Link_Sheet_Public', DEFAULT_CONFIG.link_sheet_public, 'Link Google Sheets (Viewer) pentru transparență'],
      ['Link_Dashboard_Public', DEFAULT_CONFIG.link_dashboard_public, 'Link pagină web live (Oracle Web UI) afișat în status'],
      ['Link_Ghid_Vecini', DEFAULT_CONFIG.link_ghid_vecini, 'Link către ghidul de utilizare pentru vecini'],
      ['Fereastra_Anti_Duplicat_Min', DEFAULT_CONFIG.fereastra_anti_duplicat_min, 'Fereastră anti-duplicat hrănire (minute)'],
      ['Limita_Mesaje_Zi_User', DEFAULT_CONFIG.limita_mesaje_zi_user, 'Mesaje AI maxime/zi per utilizator'],
      ['Max_Caractere_Offtopic', DEFAULT_CONFIG.max_caractere_offtopic, 'Prag caractere pentru filtru off-topic (0 tokeni)'],
      ['Max_Tokeni_Raspuns', DEFAULT_CONFIG.max_tokeni_raspuns, 'Limită maxOutputTokens pentru Gemini'],
      ['Zile_Preaviz_Vet', DEFAULT_CONFIG.zile_preaviz_vet, 'Zile înainte pentru alertă vizită vet'],
      ['Zile_Expirare_Alerta_Vet', DEFAULT_CONFIG.zile_expirare_alerta_vet, 'Zile după dată pentru expirare alertă vet'],
      ['Alarme_Tratament_Vet', 'TRUE', 'Activează alertele zilnice de tratament'],
      ['Sezon_Special', DEFAULT_CONFIG.sezon_special, 'Normal | Iarna | Canicula | Primavara_Purici'],
      ['Prag_Alerte_Plicuri', DEFAULT_CONFIG.prag_alerte_plicuri, 'Prag alertă stoc plicuri'],
      ['Prag_Alerte_Bobite_Kg', DEFAULT_CONFIG.prag_alerte_bobite_kg, 'Prag alertă stoc bobițe (kg)'],
      ['Max_Proactive_Grup_Zi', DEFAULT_CONFIG.max_proactive_grup_zi, 'Maxim mesaje proactive pe grup/zi'],
      ['Min_Ore_Intre_Proactive', DEFAULT_CONFIG.min_ore_intre_proactive, 'Minim ore între alerte proactive'],
      ['Ore_Liniste_Grup', DEFAULT_CONFIG.ore_liniste_grup, 'Interval orar fără alerte proactive (ex: 22-08)'],
      ['Ore_Alerta_Nehranit', DEFAULT_CONFIG.ore_alerta_nehranit, 'Ore fără hrănire confirmată înainte de alertă watchdog'],
      ['Mese_Recomandate_Zi', DEFAULT_CONFIG.mese_recomandate_zi, 'Număr țintă de mese pe zi pentru Mișu (ex: 2 = dimineața și seara)'],
      ['Comenteaza_La_Poze_Grup', 'TRUE', 'Comentează pe grup la poze fără text doar dacă apare pisica/hrana'],
      ['Max_Poze_Grup_Zi', DEFAULT_CONFIG.max_poze_grup_zi, 'Maxim comentarii la poze fără menționare pe zi'],
      ['Cooldown_Poze_Min', DEFAULT_CONFIG.cooldown_poze_min, 'Cooldown (minute) între comentarii la poze fără menționare'],
      ['Retentie_Jurnal_Zile', DEFAULT_CONFIG.retentie_jurnal_zile, 'Zile păstrare jurnal hrănire și loguri'],
      ['Sterge_Neconfirmate_Zile', DEFAULT_CONFIG.sterge_neconfirmate_zile, 'Zile până la ștergerea intrărilor neconfirmate'],
      ['Pastreaza_Istoric_Medical', 'TRUE', 'Păstrează permanent Vizite_Vet și Tratamente_Vet']
    ];
    cfgSheet.getRange(2, 1, rows.length, 3).setValues(rows);
  }

  const stocSheet = ss.getSheetByName(SHEET_TABS.STOC);
  if (stocSheet.getLastRow() <= 1) {
    const now = new Date();
    stocSheet.getRange(2, 1, 2, 6).setValues([
      ['Plicuri', 10, 'buc', DEFAULT_CONFIG.prag_alerte_plicuri, now, 'Setup'],
      ['Bobite_Kg', 2, 'kg', DEFAULT_CONFIG.prag_alerte_bobite_kg, now, 'Setup']
    ]);
  }
}

/**
 * Diagnostic helper to verify GEMINI_API_KEY and model connectivity from the Apps Script editor.
 * Logs HTTP status and error message (never logs the API key).
 */
function testGeminiConnection() {
  const apiKey = getProp_('GEMINI_API_KEY', '');
  if (!apiKey) {
    Logger.log('GEMINI_API_KEY is empty in Script Properties.');
    return { ok: false, error: 'missing_key' };
  }
  const model = getProp_('GEMINI_MODEL', 'gemini-3.5-flash-lite');
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent';
  const resp = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': String(apiKey).trim() },
    payload: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Spune doar: {"ok":true}' }] }],
      generationConfig: { maxOutputTokens: 32 }
    }),
    muteHttpExceptions: true
  });
  const code = resp.getResponseCode();
  const body = resp.getContentText();
  Logger.log('Model=' + model + ' | KeyLen=' + String(apiKey).trim().length + ' | HTTP=' + code);
  Logger.log('Body=' + body.slice(0, 500));
  return { ok: code >= 200 && code < 300, code: code, body: body.slice(0, 500) };
}

// ============================================================================
// CORE BUSINESS LOGIC & GEMINI INTEGRATION
// ============================================================================

function callGemini_(apiKey, userText, incoming, cfg, snapshot, lang, recentHistory, hasMentionOrReply) {
  const model = getProp_('GEMINI_MODEL', 'gemini-3.5-flash-lite');
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) + ':generateContent';

  const systemPrompt = buildCompactSystemPrompt_(cfg, snapshot, incoming, lang, hasMentionOrReply);
  // Reserve headroom for JSON wrapper tokens and detailed multi-sentence responses
  const maxTokens = Math.max(toNumber_(cfg.max_tokeni_raspuns, 160) + 220, 360);

  const contents = [];
  if (Array.isArray(recentHistory) && recentHistory.length > 0) {
    for (let i = 0; i < recentHistory.length; i++) {
      contents.push(recentHistory[i]);
    }
  }
  const userParts = [{
    text: 'Sender: ' + incoming.senderName +
      ' | IsGroup: ' + incoming.isGroup +
      ' | ExplicitMentionOrReply: ' + (hasMentionOrReply !== false) +
      '\nMessage: ' + (userText || '[Neighbor shared a photo with no caption]')
  }];
  if (incoming.imageBase64) {
    userParts.push({
      inlineData: {
        mimeType: incoming.imageMimeType || 'image/jpeg',
        data: incoming.imageBase64
      }
    });
  }
  contents.push({ role: 'user', parts: userParts });

  const generationConfig = {
    temperature: 0.3,
    maxOutputTokens: maxTokens,
    responseMimeType: 'application/json'
  };
  if (model.indexOf('2.5') !== -1) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const payload = {
    system_instruction: { parts: [{ text: systemPrompt }] },
    contents: contents,
    generationConfig: generationConfig
  };

  const fetchOpts = {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': String(apiKey).trim() },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  let resp = UrlFetchApp.fetch(url, fetchOpts);
  let code = resp.getResponseCode();
  if (code === 429 || code >= 500) {
    // Brief retry for free-tier RPM bursts or transient 5xx
    if (typeof Utilities !== 'undefined' && typeof Utilities.sleep === 'function') {
      Utilities.sleep(1200);
    }
    resp = UrlFetchApp.fetch(url, fetchOpts);
    code = resp.getResponseCode();
  }

  const body = resp.getContentText();
  if (code < 200 || code >= 300) {
    Logger.log('Gemini HTTP ' + code + ': ' + body);
    const norm = stripDiacritics_(userText).toLowerCase();
    if (/\b(donat|donez|revolut|pocket|piggy|cont|iban|transfer)\b/.test(norm)) {
      return { intent: 'CERERE_POCKET', actiune_confirmata: false, reply: '' };
    }
    return {
      intent: 'STATUS',
      actiune_confirmata: false,
      reply: ''
    };
  }

  const parsed = JSON.parse(body);
  const candidateText = parsed &&
    parsed.candidates &&
    parsed.candidates[0] &&
    parsed.candidates[0].content &&
    parsed.candidates[0].content.parts &&
    parsed.candidates[0].content.parts[0] &&
    parsed.candidates[0].content.parts[0].text;

  if (!candidateText) {
    return { intent: 'CHAT', actiune_confirmata: false, reply: '' };
  }

  try {
    return JSON.parse(candidateText);
  } catch (parseErr) {
    // Recover intent and reply safely if JSON was truncated; never leak raw JSON to users
    const rawStr = String(candidateText);
    const intentMatch = rawStr.match(/"intent"\s*:\s*"([^"]+)"/);
    const replyMatch = rawStr.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/);
    let recoveredReply = '';
    if (replyMatch && replyMatch[1]) {
      recoveredReply = replyMatch[1].replace(/\\"/g, '"').replace(/\\n/g, ' ').trim();
    } else if (rawStr.trim().charAt(0) !== '{') {
      recoveredReply = rawStr;
    }
    return {
      intent: intentMatch ? intentMatch[1] : 'STATUS',
      actiune_confirmata: false,
      reply: recoveredReply
    };
  }
}

function buildCompactSystemPrompt_(cfg, snapshot, incoming, lang, hasMentionOrReply) {
  const gossipMode = shouldAddGossip_(incoming.isGroup, cfg);
  const styleNote = incoming.isGroup && toBool_(cfg.context_grup_scurt, true)
    ? 'Group mode: extra concise, practical.' + (gossipMode ? ' Include 1 tiny playful cat remark.' : '')
    : 'Private mode (' + cfg.private_chat_style + '): warm, brief, slightly humorous.';

  const baseMax = Math.max(toNumber_(cfg.max_sentences_per_reply, 2), 1);
  return [
    'You are "misu" (Mișu), a friendly community cat cared for by neighbors in an apartment building.',
    lang === 'en'
      ? 'Reply ONLY in English: keep simple chat/confirmations to 1-' + baseMax + ' sentences, and use 3-5 sentences when full details are needed (STATUS report, VIZITA_VET, TRATAMENT_VET, CERERE_POCKET, CUMPARATURA).'
      : 'Reply ONLY in natural Romanian WITH proper Romanian diacritics (ă, â, î, ș, ț) in every word, even if user wrote without diacritics: keep simple chat/confirmations to 1-' + baseMax + ' sentences, and use 3-5 sentences when full details are needed (STATUS report, VIZITA_VET, TRATAMENT_VET, CERERE_POCKET, CUMPARATURA).',
    'Understand colloquial Romanian, diminutives, slang, and typos with or without diacritics: mancare/hrana/papa/papica, bobite/bobitze/boabe, conserva/pateu/plic, sominic/somnic/doarme, vet/vetrinar/veterinar/doctor.',
    styleNote,
    'Return ONLY compact single-line valid JSON (omit null/empty/unused fields) with keys:',
    '{"reply":string,"intent":"HRANIRE|CUMPARATURA|ACTUALIZARE_STOC|CORECTARE_HRANIRE|VIZITA_VET|TRATAMENT_VET|STATUS_PREZENTA|CERERE_POCKET|GHID|AJUTOR|STATUS|CHAT|IGNORE",',
    '"actiune_confirmata":boolean,"prezent":boolean,"pisica_detectata":boolean,"tip_hrana":"Plicuri|Bobite_Kg|Pateu|Conserva|Apa|Altceva","cantitate":number,',
    '"mod_stoc":"set|add|subtract","articole_stoc":[{"tip_hrana":string,"cantitate":number,"mod_stoc":"set|add|subtract"}],',
    '"sursa_plata":"Din_Casa|Bani_Proprii",',
    '"motiv_vet":string,"data_vet":string,"clinica_vet":string,"status_vet":"Programata|Efectuata|Anulata",',
    '"nume_tratament":string,"actiune_tratament":"administrate|start|update|complete|cancel","doza_frecventa":string,"zile_tratament":number,"data_start_tratament":string,"data_sfarsit_tratament":string}',
    'Rules:',
    '1) HRANIRE: set actiune_confirmata=true if user confirms Mișu was ALREADY fed OR explicitly sees fresh food in his bowl ("are pateu/mâncare în castron", never for questions like "did he eat?"). Target is 2 meals/day (see mese_azi in State).',
    '2) 2 food sources: Din_Casa (ONLY if user explicitly mentions shared stock: din stoc, din rezerva, cutia de pe scară, din casă), Bani_Proprii (DEFAULT if stock is NOT mentioned, or brought from home / de acasă / din banii mei).',
    '3) Money is managed privately inside the Revolut Group Pocket — the bot never tracks money, balances, or personal Revolut links.',
    '4) CERERE_POCKET: Use intent="CERERE_POCKET" whenever a user asks how to donate, asks about money/piggy bank/Revolut, or requests access/invite to Mișu\'s Revolut Group Pocket.',
    '5) STATUS_PREZENTA: set actiune_confirmata=true when neighbor reports Mișu is away/wandering (plecat, la plimbare, nu e la scară, nu l-am văzut, a ieșit, e hoinar, prin cartier -> prezent=false) or back (s-a întors, a apărut, e la ușă, pe preș, a venit -> prezent=true). For questions ("unde e?", "e plecat?"), set actiune_confirmata=false.',
    '6) Use intent="GHID" if user asks for the neighbor guide/tutorial/instructions link, or intent="AJUTOR" if user asks for a list of commands/what Mișu can do.',
    '7) PHOTOS: If an image is attached, set pisica_detectata=true if you see a cat/kitten, cat food bowl, or vet/pet care item. If ExplicitMentionOrReply=false (unmentioned group photo) and the photo is NOT about a cat/cat food/vet care (e.g. parking, utility bill, meme, random people), return {"intent":"IGNORE","pisica_detectata":false,"reply":""}. Never log HRANIRE/CUMPARATURA from a captionless photo unless clearly a pet receipt with caption.',
    '8) ACTUALIZARE_STOC: Any neighbor may set, add, or subtract food stock in Stoc_Hrana (including counting pouches/bags/cans from a photo with mention/caption). Use mod_stoc="set" for inventory totals ("mai sunt 4 plicuri", "corectează la 6 plicuri", photo stock counts) and "add"/"subtract" for adding/removing. Fill articole_stoc (or tip_hrana+cantitate) and clearly state updated numbers so the user can correct them.',
    '9) CORECTARE_HRANIRE: When user corrects a recent feeding entry ("scuze, era pateu", "erau 2 plicuri", "am adus de acasă, nu din stoc"), set actiune_confirmata=true and return only corrected fields (tip_hrana, cantitate, sursa_plata).',
    '10) VIZITA_VET & TRATAMENT_VET: Extract vet/treatment details from chat OR vet receipt/prescription photos. For VIZITA_VET use status_vet="Programata" (new or reschedule), "Efectuata", or "Anulata". For TRATAMENT_VET set actiune_tratament: "start" (schedule future/new treatment without giving a dose yet), "update" (change dose/duration), "administrate" (dose given now), or "complete"/"cancel" (finish treatment).',
    'State: ' + JSON.stringify(snapshot)
  ].join('\n');
}

function executeActionAndBuildReply_(ss, cfg, incoming, ai, isAdmin, lang) {
  const intent = stripDiacritics_(String(ai.intent || 'CHAT')).toUpperCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    if (intent === 'HRANIRE') {
      if (!ai.actiune_confirmata) {
        const lastFeed = getLastConfirmedFeeding_(ss);
        const targetMeals = Math.max(1, toNumber_(cfg.mese_recomandate_zi, 2));
        const todayCount = getTodayFeedingCount_(ss);
        if (ai.reply) return ai.reply;
        return lastFeed
          ? (lang === 'en'
            ? `Today: ${todayCount}/${targetMeals} meals. Last confirmed feeding: ${lastFeed.foodType} by ${lastFeed.user} at ${lastFeed.timeStr}.`
            : `Azi: ${todayCount}/${targetMeals} mese. Ultima hrănire confirmată: ${lastFeed.foodType} de către ${lastFeed.user} la ${lastFeed.timeStr}.`)
          : (lang === 'en'
            ? `No confirmed feeding logged yet today (0/${targetMeals} meals).`
            : `Nu am nicio hrănire confirmată încă azi (0/${targetMeals} mese).`);
      }

      let paymentSource = ai.sursa_plata
        ? normalizePaymentSource_(ai.sursa_plata)
        : (hasExplicitSharedStockMention_(incoming.text) ? 'Din_Casa' : 'Bani_Proprii');
      if (paymentSource === 'Din_Casa' && !hasExplicitSharedStockMention_(incoming.text)) {
        paymentSource = 'Bani_Proprii';
      }

      const feedRes = handleConfirmedFeeding_(ss, cfg, {
        senderId: incoming.senderId,
        senderName: incoming.senderName,
        foodType: normalizeFoodType_(ai.tip_hrana),
        quantity: toNumber_(ai.cantitate, 1) || 1,
        paymentSource: paymentSource,
        channel: incoming.isGroup ? 'Group' : 'Private',
        notes: incoming.text.slice(0, 120)
      });

      if (feedRes.duplicate) {
        return lang === 'en'
          ? `Hold on! ${feedRes.lastUser} already fed Mișu ${feedRes.minutesAgo} min ago (anti-duplicate ${cfg.fereastra_anti_duplicat_min} min).`
          : `Stai așa! ${feedRes.lastUser} l-a hrănit deja pe Mișu acum ${feedRes.minutesAgo} min (anti-duplicat ${cfg.fereastra_anti_duplicat_min} min).`;
      }

      const lowStockNote = getLowStockWarning_(ss, cfg, lang);
      const targetMeals = Math.max(1, toNumber_(cfg.mese_recomandate_zi, 2));
      const todayCount = feedRes.todayFeedings || getTodayFeedingCount_(ss);
      const overMealNote = todayCount > targetMeals
        ? (lang === 'en'
          ? `Note: that makes ${todayCount}/${targetMeals} meals today (target is ${targetMeals}/day).`
          : `Notă: cu aceasta sunt ${todayCount}/${targetMeals} mese azi (ținta e ${targetMeals}/zi).`)
        : '';
      const extraNote = [lowStockNote, overMealNote].filter(Boolean).join(' ');
      let baseReply = ai.reply || (lang === 'en' ? 'Purr! Feeding logged.' : 'Miau, mulțumesc! Am notat hrănirea.');
      if (extraNote) {
        // Reserve 1 sentence slot so critical alert/note is never truncated
        const reducedCfg = Object.assign({}, cfg, {
          max_sentences_per_reply: Math.max(1, toNumber_(cfg.max_sentences_per_reply, 2) - 1)
        });
        baseReply = enforceReplyConstraints_(baseReply, reducedCfg, incoming.isGroup, lang);
        return baseReply + ' ' + extraNote;
      }
      if (todayCount === targetMeals && !baseReply.includes('/')) {
        return baseReply + (lang === 'en' ? ` (${todayCount}/${targetMeals} meals today)` : ` (${todayCount}/${targetMeals} mese azi)`);
      }
      return baseReply;
    }

    if (intent === 'DONATIE' || intent === 'CONFIRMARE_DONATIE' || intent === 'CERERE_POCKET') {
      return handlePocketInviteRequest_(ss, cfg, incoming, lang);
    }

    if (intent === 'CUMPARATURA') {
      if (ai.actiune_confirmata) {
        handlePurchase_(ss, {
          senderName: incoming.senderName,
          foodType: normalizeFoodType_(ai.tip_hrana),
          stockDelta: toNumber_(ai.cantitate, 1) || 1
        });
      }
      return ai.reply || (lang === 'en' ? 'Stock updated from your purchase.' : 'Am actualizat stocul din cumpărătură.');
    }

    if (intent === 'VIZITA_VET') {
      if (ai.actiune_confirmata) {
        const statusVet = /^(efectuata?|finalizata?|completed|done)$/i.test(stripDiacritics_(String(ai.status_vet || '')))
          ? 'Efectuata'
          : (/^(anulata?|cancelled|canceled)$/i.test(stripDiacritics_(String(ai.status_vet || ''))) ? 'Anulata' : 'Programata');
        const res = logVetVisit_(ss, {
          dataProgramata: ai.data_vet || '',
          motiv: ai.motiv_vet || '',
          clinica: ai.clinica_vet || '',
          costEstimativ: 0,
          costFinal: 0,
          status: statusVet,
          responsabil: incoming.senderName,
          observatii: incoming.text.slice(0, 100)
        });
        if (ai.reply) return ai.reply;
        return lang === 'en'
          ? `Vet visit (${res.id}) ${res.updated ? 'updated' : 'saved'} as ${res.status}.`
          : `Vizita vet (${res.id}) a fost ${res.updated ? 'actualizată' : 'înregistrată'} cu status ${res.status}.`;
      }
      return ai.reply || (lang === 'en' ? 'Checked Vizite_Vet.' : 'Am verificat programările din Vizite_Vet.');
    }

    if (intent === 'TRATAMENT_VET') {
      if (ai.actiune_confirmata) {
        const trRes = manageVetTreatment_(ss, {
          treatmentName: ai.nume_tratament || incoming.text.slice(0, 60),
          action: ai.actiune_tratament || 'administrate',
          doseFreq: ai.doza_frecventa || '',
          durationDays: toNumber_(ai.zile_tratament, 0),
          startDateStr: ai.data_start_tratament || ai.data_vet || '',
          endDateStr: ai.data_sfarsit_tratament || '',
          statusRaw: ai.status_tratament || '',
          adminName: incoming.senderName,
          notes: incoming.text.slice(0, 100),
          forceOverride: /\b(corecteaza|fortat|override|sigur)\b/i.test(stripDiacritics_(incoming.text))
        });
        if (trRes.duplicateDose) {
          return lang === 'en'
            ? `Careful! ${trRes.lastBy} already gave "${trRes.treatmentName}" (${trRes.lastTimeStr}). Skipped double dose!`
            : `Atenție! ${trRes.lastBy} i-a administrat deja „${trRes.treatmentName}” (${trRes.lastTimeStr}). Nu am mai notat încă o doză ca să evităm supradozajul!`;
        }
        if (trRes.notFound) {
          return lang === 'en'
            ? `I couldn't find an active treatment matching "${trRes.treatmentName}".`
            : `Nu am găsit niciun tratament activ pentru „${trRes.treatmentName}”.`;
        }
        if (ai.reply) return ai.reply;
        if (trRes.action === 'complete') {
          return lang === 'en'
            ? `Treatment "${trRes.treatmentName}" marked Finalizat — reminders stopped.`
            : `Tratamentul „${trRes.treatmentName}” a fost marcat Finalizat — am oprit alertele.`;
        }
        if (trRes.action === 'start' || trRes.action === 'update') {
          return lang === 'en'
            ? `Treatment "${trRes.treatmentName}" scheduled/updated (${trRes.doseFreq}, start ${trRes.startDate}).`
            : `Tratamentul „${trRes.treatmentName}” a fost ${trRes.updated ? 'actualizat' : 'programat'} (${trRes.doseFreq}, start ${trRes.startDate}).`;
        }
        return lang === 'en'
          ? `Checked off dose for "${trRes.treatmentName}" in Tratamente_Vet!`
          : `Am bifat doza pentru „${trRes.treatmentName}” în Tratamente_Vet!`;
      }
      return ai.reply || (lang === 'en' ? 'Checked Tratamente_Vet.' : 'Am verificat tratamentele din Tratamente_Vet.');
    }

    if (intent === 'STATUS_PREZENTA') {
      if (ai.actiune_confirmata) {
        const isBack = ai.prezent !== false;
        let bowlFeedRes = null;
        const bowlFood = isBack ? extractBowlFoodMention_(incoming.text) : null;
        if (bowlFood) {
          bowlFeedRes = handleConfirmedFeeding_(ss, cfg, {
            senderId: incoming.senderId,
            senderName: incoming.senderName,
            foodType: bowlFood,
            quantity: 1,
            paymentSource: hasExplicitSharedStockMention_(incoming.text) ? 'Din_Casa' : 'Bani_Proprii',
            channel: incoming.isGroup ? 'Group' : 'Private',
            notes: incoming.text.slice(0, 120),
            antiDuplicateWindowMin: Math.max(toNumber_(cfg.fereastra_anti_duplicat_min, 15), 120)
          });
        }
        setPresenceState_(isBack, incoming.senderName, incoming.text.slice(0, 100), ss);
        if (bowlFeedRes && !bowlFeedRes.duplicate) {
          const targetMeals = Math.max(1, toNumber_(cfg.mese_recomandate_zi, 2));
          return lang === 'en'
            ? `🟢 Marked Mișu present and logged ${bowlFood} (${bowlFeedRes.todayFeedings}/${targetMeals} meals today).`
            : `🟢 L-am trecut pe Mișu Prezent și am notat și masa (${bowlFood}, ${bowlFeedRes.todayFeedings}/${targetMeals} mese azi).`;
        }
        if (ai.reply) return ai.reply;
        return isBack
          ? (lang === 'en'
            ? 'Purr! Glad Mișu is back at the building — feeding alerts resumed.'
            : 'Miau! Mă bucur că s-a întors Mișu la scară — am reactivat monitorizarea meselor.')
          : (lang === 'en'
            ? 'Got it! Marked Mișu as out wandering — feeding alerts are paused until he returns.'
            : 'Am înțeles! L-am notat pe Mișu ca plecat la plimbare — pun pauză pe alertele de mâncare până revine.');
      }
      const pres = getPresenceState_();
      const statusUrl = getStatusPortalUrl_(cfg);
      const urlSuffix = statusUrl ? (' | 📱 Status live: ' + statusUrl) : '';
      if (pres.state === 'Plecat') {
        return lang === 'en'
          ? `🚶 Mișu was reported out wandering (${pres.timeStr} by ${pres.by})${urlSuffix}`
          : `🚶 Mișu a fost raportat plecat la plimbare (${pres.timeStr}, de către ${pres.by})${urlSuffix}`;
      }
      return lang === 'en'
        ? `🟢 Mișu is currently marked present around the building${pres.timeStr ? ' (updated ' + pres.timeStr + (pres.by ? ' by ' + pres.by : '') + ')' : ''}${urlSuffix}`
        : `🟢 Mișu este prezent pe lângă bloc${pres.timeStr ? ' (actualizat ' + pres.timeStr + (pres.by ? ', ' + pres.by : '') + ')' : ''}${urlSuffix}`;
    }

    if (intent === 'ACTUALIZARE_STOC') {
      return handleStockUpdateIntent_(ss, cfg, incoming, ai, lang);
    }

    if (intent === 'CORECTARE_HRANIRE') {
      return handleCorrectFeedingIntent_(ss, cfg, incoming, ai, isAdmin, lang);
    }

    if (intent === 'CERERE_POCKET') {
      return handlePocketInviteRequest_(ss, cfg, incoming, lang);
    }

    if (intent === 'GHID') {
      return buildGuideReply_(cfg, lang);
    }

    if (intent === 'AJUTOR') {
      return buildHelpReply_(cfg, lang);
    }

    if (intent === 'STATUS') {
      const statusUrl = getStatusPortalUrl_(cfg);
      const base = ai.reply || buildQuickStatusText_(ss, cfg, lang);
      if (statusUrl && String(base).indexOf(statusUrl) === -1) {
        return String(base).trim() + '\n📱 Status live: ' + statusUrl;
      }
      return base;
    }

    return ai.reply || buildQuickStatusText_(ss, cfg, lang);
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// SHEET OPERATIONS (Feeding, Stock, Piggy Bank, Vet, Limits)
// ============================================================================

function handleConfirmedFeeding_(ss, cfg, opts) {
  const hrSheet = ss.getSheetByName(SHEET_TABS.HRANIRE);
  const now = new Date();
  const windowMin = opts.antiDuplicateWindowMin !== undefined
    ? toNumber_(opts.antiDuplicateWindowMin, 15)
    : toNumber_(cfg.fereastra_anti_duplicat_min, 15);

  // Anti-duplicate check within Fereastra_Anti_Duplicat_Min
  const lastFeed = getLastConfirmedFeeding_(ss);
  if (lastFeed) {
    const diffMin = (now.getTime() - lastFeed.date.getTime()) / 60000;
    if (diffMin >= 0 && diffMin < windowMin) {
      return {
        duplicate: true,
        minutesAgo: Math.max(1, Math.round(diffMin)),
        lastUser: lastFeed.user
      };
    }
  }

  hrSheet.appendRow([
    now,
    maskUserId_(opts.senderId),
    opts.senderName,
    opts.foodType,
    opts.quantity,
    opts.paymentSource,
    'TRUE',
    opts.channel || 'Chat',
    opts.notes || ''
  ]);

  // Decrement common building stock only when fed from Din_Casa
  if (opts.paymentSource === 'Din_Casa') {
    const stockDelta = computeStockFeedingDelta_(ss, opts.foodType, opts.quantity);
    if (stockDelta < 0) {
      adjustStock_(ss, opts.foodType, stockDelta, opts.senderName);
    }
  }

  // Feeding resumes presence automatically if Mișu was marked away
  setPresenceState_(true, opts.senderName, 'Hrănit', ss);
  clearWatchdogAlerted_();

  return {
    duplicate: false,
    foodType: opts.foodType,
    paymentSource: opts.paymentSource,
    todayFeedings: getTodayFeedingCount_(ss)
  };
}

function handlePurchase_(ss, opts) {
  if (opts.foodType === 'Plicuri' || opts.foodType === 'Bobite_Kg' || opts.foodType === 'Pateu' || opts.foodType === 'Conserva') {
    setOrAdjustStock_(ss, opts.foodType, Math.abs(opts.stockDelta || 1), 'add', opts.senderName);
  }
  return { ok: true };
}

function logVetVisit_(ss, visit) {
  const vetSheet = ss.getSheetByName(SHEET_TABS.VIZITE_VET);
  const now = new Date();
  const targetStatus = visit.status || 'Programata';
  const normMotiv = stripDiacritics_(String(visit.motiv || '').toLowerCase()).trim();
  const normClinic = stripDiacritics_(String(visit.clinica || '').toLowerCase()).trim();

  // Try to match an existing Programata visit to update in place (prevent duplicate rows)
  let matchRowIdx = -1;
  if (vetSheet.getLastRow() > 1) {
    const data = vetSheet.getDataRange().getValues();
    let latestProgramataIdx = -1;
    let programataCount = 0;
    for (let r = data.length - 1; r >= 1; r--) {
      if (String(data[r][6]) !== 'Programata') continue;
      programataCount++;
      if (latestProgramataIdx === -1) latestProgramataIdx = r;
      const rowMotiv = stripDiacritics_(String(data[r][2] || '').toLowerCase());
      const rowClinic = stripDiacritics_(String(data[r][3] || '').toLowerCase());
      const motivOverlap = normMotiv && rowMotiv && (rowMotiv.indexOf(normMotiv) !== -1 || normMotiv.indexOf(rowMotiv) !== -1);
      const clinicOverlap = normClinic && rowClinic && (rowClinic.indexOf(normClinic) !== -1 || normClinic.indexOf(rowClinic) !== -1);
      if (motivOverlap || clinicOverlap) {
        matchRowIdx = r;
        break;
      }
    }
    if (matchRowIdx === -1 && latestProgramataIdx !== -1 && (targetStatus !== 'Programata' || programataCount === 1)) {
      matchRowIdx = latestProgramataIdx;
    }
  }

  let id = '';
  let updated = false;
  if (matchRowIdx !== -1) {
    const existing = vetSheet.getDataRange().getValues()[matchRowIdx];
    id = String(existing[0]);
    const finalDate = visit.dataProgramata || existing[1] || formatDate_(now);
    const finalMotiv = visit.motiv || existing[2] || 'Vizită vet';
    const finalClinic = visit.clinica || existing[3] || '';
    const finalEst = targetStatus === 'Programata' && visit.costEstimativ > 0 ? visit.costEstimativ : (existing[4] || 0);
    const finalCost = targetStatus === 'Efectuata' ? (visit.costFinal || existing[4] || 0) : (existing[5] || 0);
    const finalResp = visit.responsabil || existing[7] || '';
    const finalObs = visit.observatii || existing[8] || '';
    vetSheet.getRange(matchRowIdx + 1, 2, 1, 8).setValues([[
      finalDate, finalMotiv, finalClinic, finalEst, finalCost, targetStatus, finalResp, finalObs
    ]]);
    updated = true;
  } else {
    id = 'VET-' + Utilities.formatDate(now, Session.getScriptTimeZone() || 'Europe/Bucharest', 'yyyyMMdd-HHmmss');
    vetSheet.appendRow([
      id,
      visit.dataProgramata || formatDate_(now),
      visit.motiv || visit.observatii || 'Vizită vet',
      visit.clinica || '',
      visit.costEstimativ || 0,
      visit.costFinal || 0,
      targetStatus,
      visit.responsabil,
      visit.observatii || ''
    ]);
  }

  return { id: id, updated: updated, status: targetStatus };
}

function parseTreatmentIntervalHours_(doseFreq) {
  const s = stripDiacritics_(String(doseFreq || '').toLowerCase());
  const hMatch = s.match(/la\s*(\d+)\s*h/);
  if (hMatch) {
    const h = parseInt(hMatch[1], 10);
    if (h > 0) return { alertHours: h, minSafeHours: Math.max(1, h - 2), dailyCalCheck: h >= 20 };
  }
  if (/3\s*\/\s*zi|de\s*3\s*ori|3x/.test(s)) return { alertHours: 8, minSafeHours: 6, dailyCalCheck: false };
  if (/2\s*\/\s*zi|de\s*2\s*ori|2x/.test(s)) return { alertHours: 12, minSafeHours: 10, dailyCalCheck: false };
  if (/saptaman|7\s*zile|1\s*\/\s*sapt/.test(s)) return { alertHours: 168, minSafeHours: 120, dailyCalCheck: false };
  return { alertHours: 24, minSafeHours: 18, dailyCalCheck: true };
}

function manageVetTreatment_(ss, opts) {
  const trSheet = ss.getSheetByName(SHEET_TABS.TRATAMENTE_VET);
  const data = trSheet.getDataRange().getValues();
  const targetNorm = stripDiacritics_(String(opts.treatmentName || '').toLowerCase()).trim();
  const now = new Date();
  const todayStr = formatDate_(now);

  let action = String(opts.action || 'administrate').toLowerCase().trim();
  const stRaw = stripDiacritics_(String(opts.statusRaw || '').toLowerCase());
  if (stRaw === 'finalizat' || stRaw === 'incheiat' || stRaw === 'terminat' || action === 'finish' || action === 'stop' || action === 'cancel') {
    action = 'complete';
  }

  let matchIdx = -1;
  let singleActiveIdx = -1;
  let activeCount = 0;
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][7] || '').toLowerCase() !== 'activ') continue;
    activeCount++;
    if (singleActiveIdx === -1) singleActiveIdx = r;
    const rowName = stripDiacritics_(String(data[r][1] || '').toLowerCase()).trim();
    if (
      targetNorm === 'tratament activ' ||
      (targetNorm && rowName && (rowName.indexOf(targetNorm) !== -1 || targetNorm.indexOf(rowName) !== -1))
    ) {
      matchIdx = r;
      break;
    }
  }
  if (matchIdx === -1 && activeCount === 1 && (action === 'complete' || action === 'update' || !targetNorm)) {
    matchIdx = singleActiveIdx;
  }

  const startDate = opts.startDateStr || todayStr;
  let endDate = opts.endDateStr || '';
  if (!endDate && opts.durationDays > 0) {
    const baseStart = parseDate_(startDate) || now;
    endDate = formatDate_(new Date(baseStart.getTime() + opts.durationDays * 86400000));
  }

  if (action === 'complete') {
    if (matchIdx === -1) {
      return { notFound: true, treatmentName: opts.treatmentName, action: 'complete' };
    }
    const existingEnd = parseDate_(data[matchIdx][4]);
    const finalEnd = (!existingEnd || existingEnd.getTime() > now.getTime()) ? todayStr : data[matchIdx][4];
    trSheet.getRange(matchIdx + 1, 5).setValue(finalEnd);
    trSheet.getRange(matchIdx + 1, 8, 1, 2).setValues([['Finalizat', opts.notes || data[matchIdx][8] || 'Finalizat din chat']]);
    return { action: 'complete', updated: true, treatmentName: String(data[matchIdx][1]) };
  }

  if (matchIdx !== -1) {
    const rowName = String(data[matchIdx][1]);
    const curFreq = String(data[matchIdx][2] || 'Zilnic');
    const curStart = data[matchIdx][3] ? (parseDate_(data[matchIdx][3]) ? formatDate_(parseDate_(data[matchIdx][3])) : String(data[matchIdx][3])) : todayStr;
    const curEnd = data[matchIdx][4] ? (parseDate_(data[matchIdx][4]) ? formatDate_(parseDate_(data[matchIdx][4])) : String(data[matchIdx][4])) : '';
    const nextFreq = opts.doseFreq || curFreq;
    const nextStart = opts.startDateStr || curStart;
    const nextEnd = endDate || curEnd;

    if (action === 'update' || action === 'start') {
      trSheet.getRange(matchIdx + 1, 3, 1, 3).setValues([[nextFreq, nextStart, nextEnd]]);
      if (opts.notes) trSheet.getRange(matchIdx + 1, 9).setValue(opts.notes);
      return { action: 'update', updated: true, treatmentName: rowName, doseFreq: nextFreq, startDate: nextStart };
    }

    // action === 'administrate': check anti-overdose interval
    const lastAdmin = parseDate_(data[matchIdx][5]);
    if (lastAdmin && !opts.forceOverride) {
      const interval = parseTreatmentIntervalHours_(nextFreq);
      const hoursSince = (now.getTime() - lastAdmin.getTime()) / 3600000;
      const isTooSoon = interval.dailyCalCheck
        ? (formatDate_(lastAdmin) === todayStr || hoursSince < interval.minSafeHours)
        : (hoursSince < interval.minSafeHours);
      if (isTooSoon) {
        return {
          duplicateDose: true,
          treatmentName: rowName,
          lastBy: String(data[matchIdx][6] || 'cineva'),
          lastTimeStr: Utilities.formatDate(lastAdmin, Session.getScriptTimeZone() || 'Europe/Bucharest', 'dd.MM HH:mm')
        };
      }
    }

    trSheet.getRange(matchIdx + 1, 3, 1, 5).setValues([[nextFreq, nextStart, nextEnd, now, opts.adminName]]);
    if (opts.notes) trSheet.getRange(matchIdx + 1, 9).setValue(opts.notes);
    return { action: 'administrate', updated: true, treatmentName: rowName, doseFreq: nextFreq, startDate: nextStart };
  }

  // Create new active treatment row
  const id = 'TR-' + Utilities.formatDate(now, Session.getScriptTimeZone() || 'Europe/Bucharest', 'yyyyMMdd-HHmmss');
  const freq = opts.doseFreq || 'Zilnic';
  const lastGivenVal = action === 'start' || action === 'update' ? '' : now;
  const lastByVal = action === 'start' || action === 'update' ? '' : opts.adminName;
  trSheet.appendRow([id, opts.treatmentName || 'Tratament vet', freq, startDate, endDate, lastGivenVal, lastByVal, 'Activ', opts.notes || '']);
  return { action: action, updated: false, treatmentName: opts.treatmentName || 'Tratament vet', doseFreq: freq, startDate: startDate };
}

function checkOffVetTreatment_(ss, treatmentName, adminName, notes) {
  return manageVetTreatment_(ss, {
    treatmentName: treatmentName,
    action: 'administrate',
    adminName: adminName,
    notes: notes
  });
}

function computeStockFeedingDelta_(ss, foodType, quantity) {
  const isDefaultTracked = foodType === 'Plicuri' || foodType === 'Bobite_Kg';
  const isOptionalTracked = (foodType === 'Pateu' || foodType === 'Conserva') && getStockMap_(ss)[foodType] !== undefined;
  if (!isDefaultTracked && !isOptionalTracked) return 0;
  const q = Math.abs(toNumber_(quantity, 1) || 1);
  if (foodType === 'Bobite_Kg') {
    // Treat >= 10 as grams, 1..9 as meal portions (~80g each), < 1 as direct kg
    return q >= 10 ? -(q / 1000) : (q >= 1 ? -(q * 0.08) : -q);
  }
  return -q;
}

function adjustStock_(ss, element, delta, updatedBy) {
  const stocSheet = ss.getSheetByName(SHEET_TABS.STOC);
  if (!stocSheet) return null;
  const data = stocSheet.getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][0]) === element) {
      const current = toNumber_(data[r][1], 0);
      const next = Math.max(0, Math.round((current + delta) * 100) / 100);
      stocSheet.getRange(r + 1, 2).setValue(next);
      stocSheet.getRange(r + 1, 5, 1, 2).setValues([[new Date(), updatedBy || 'Bot']]);
      return next;
    }
  }
  return null;
}

function setOrAdjustStock_(ss, element, quantity, mod, updatedBy) {
  const stocSheet = ss.getSheetByName(SHEET_TABS.STOC);
  if (!stocSheet) return null;
  const cleanQty = Math.max(0, Math.round(toNumber_(quantity, 0) * 100) / 100);
  const normMod = String(mod || 'set').toLowerCase().trim();

  if (normMod === 'add') {
    const updated = adjustStock_(ss, element, cleanQty, updatedBy);
    if (updated !== null) return updated;
  } else if (normMod === 'subtract' || normMod === 'remove') {
    const updated = adjustStock_(ss, element, -cleanQty, updatedBy);
    if (updated !== null) return updated;
  } else {
    const data = stocSheet.getDataRange().getValues();
    for (let r = 1; r < data.length; r++) {
      if (String(data[r][0]) === element) {
        stocSheet.getRange(r + 1, 2).setValue(cleanQty);
        stocSheet.getRange(r + 1, 5, 1, 2).setValues([[new Date(), updatedBy || 'Bot']]);
        return cleanQty;
      }
    }
  }

  // Create row on demand when neighbors explicitly stock Pateu / Conserva
  if (element === 'Pateu' || element === 'Conserva' || element === 'Plicuri' || element === 'Bobite_Kg') {
    const initialVal = normMod === 'subtract' || normMod === 'remove' ? 0 : cleanQty;
    const unit = element === 'Bobite_Kg' ? 'kg' : 'buc';
    const threshold = element === 'Bobite_Kg' ? 1 : 2;
    stocSheet.appendRow([element, initialVal, unit, threshold, new Date(), updatedBy || 'Bot']);
    return initialVal;
  }
  return null;
}

function handleStockUpdateIntent_(ss, cfg, incoming, ai, lang) {
  const rawItems = Array.isArray(ai.articole_stoc) && ai.articole_stoc.length > 0
    ? ai.articole_stoc
    : [{ tip_hrana: ai.tip_hrana, cantitate: ai.cantitate, mod_stoc: ai.mod_stoc || 'set' }];

  const updates = [];
  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i] || {};
    const qtyRaw = item.cantitate;
    if (qtyRaw === undefined || qtyRaw === null || qtyRaw === '' || isNaN(Number(qtyRaw))) continue;
    const food = normalizeFoodType_(item.tip_hrana);
    if (food !== 'Plicuri' && food !== 'Bobite_Kg' && food !== 'Pateu' && food !== 'Conserva') continue;
    const mod = item.mod_stoc || ai.mod_stoc || 'set';
    const nextVal = setOrAdjustStock_(ss, food, Number(qtyRaw), mod, incoming.senderName);
    if (nextVal !== null) {
      updates.push(`${food}: ${nextVal}`);
    }
  }

  if (updates.length === 0) {
    const stock = getStockMap_(ss);
    const curStr = Object.keys(stock).map(function(k) { return k + ': ' + stock[k]; }).join(', ');
    return lang === 'en'
      ? `Current stock: ${curStr}. Tell me the exact item and quantity to update (e.g. "6 pouches" or "1.5 kg kibble").`
      : `Stoc curent: ${curStr}. Spune-mi produsul și cantitatea exactă ca să actualizez (ex. „6 plicuri” sau „1.5 kg bobițe”).`;
  }

  const lowStockNote = getLowStockWarning_(ss, cfg, lang);
  const updatedList = updates.join(', ');
  let reply = lang === 'en'
    ? `Updated Stoc_Hrana (${updatedList}). Let me know if anything needs correcting!`
    : `Am actualizat Stoc_Hrana (${updatedList}). Spune-mi dacă trebuie corectat ceva!`;
  if (lowStockNote) {
    reply += ' ' + lowStockNote;
  }
  return reply;
}

function handleCorrectFeedingIntent_(ss, cfg, incoming, ai, isAdmin, lang) {
  const hrSheet = ss.getSheetByName(SHEET_TABS.HRANIRE);
  if (!hrSheet || hrSheet.getLastRow() <= 1) {
    return lang === 'en' ? 'There is no recent feeding entry to correct.' : 'Nu am găsit nicio hrănire recentă de corectat.';
  }

  const data = hrSheet.getDataRange().getValues();
  const maskedUid = maskUserId_(incoming.senderId);
  const nowMs = new Date().getTime();
  const maxAgeMs = (isAdmin ? 24 : 2) * 3600000;

  let targetIdx = -1;
  for (let r = data.length - 1; r >= 1; r--) {
    const rowDate = parseDate_(data[r][0]);
    if (!rowDate || (nowMs - rowDate.getTime()) > maxAgeMs) break;
    if (isAdmin || String(data[r][1]) === maskedUid) {
      targetIdx = r;
      break;
    }
  }

  if (targetIdx === -1) {
    return lang === 'en'
      ? 'I could only find older entries; only your recent feedings (last 2h) can be corrected from chat.'
      : 'Nu am găsit o hrănire recentă a ta (din ultimele 2 ore) pe care să o corectez din chat.';
  }

  const oldFood = String(data[targetIdx][3] || 'Altceva');
  const oldQty = toNumber_(data[targetIdx][4], 1) || 1;
  const oldSource = String(data[targetIdx][5] || 'Bani_Proprii');

  const newFood = ai.tip_hrana ? normalizeFoodType_(ai.tip_hrana) : oldFood;
  const newQty = ai.cantitate !== undefined && ai.cantitate !== null && ai.cantitate !== '' && toNumber_(ai.cantitate, 0) > 0
    ? toNumber_(ai.cantitate, oldQty)
    : oldQty;

  let newSource = oldSource;
  if (ai.sursa_plata) {
    const parsedSrc = normalizePaymentSource_(ai.sursa_plata);
    if (parsedSrc === 'Din_Casa' && !hasExplicitSharedStockMention_(incoming.text) && oldSource !== 'Din_Casa') {
      newSource = 'Bani_Proprii';
    } else {
      newSource = parsedSrc;
    }
  } else if (hasExplicitSharedStockMention_(incoming.text)) {
    newSource = 'Din_Casa';
  } else if (/\b(de\s+acasa|banii\s+mei|bani\s+proprii|nu\s+din\s+stoc)\b/i.test(stripDiacritics_(incoming.text))) {
    newSource = 'Bani_Proprii';
  }

  // Revert previous stock deduction if old entry used Din_Casa
  if (oldSource === 'Din_Casa') {
    const revertDelta = -computeStockFeedingDelta_(ss, oldFood, oldQty);
    if (revertDelta > 0) adjustStock_(ss, oldFood, revertDelta, incoming.senderName);
  }

  hrSheet.getRange(targetIdx + 1, 4, 1, 3).setValues([[newFood, newQty, newSource]]);

  // Apply new stock deduction if corrected entry uses Din_Casa
  if (newSource === 'Din_Casa') {
    const applyDelta = computeStockFeedingDelta_(ss, newFood, newQty);
    if (applyDelta < 0) adjustStock_(ss, newFood, applyDelta, incoming.senderName);
  }

  return lang === 'en'
    ? `Corrected feeding entry: ${newFood} x${newQty} (${newSource}).`
    : `Am corectat hrănirea: ${newFood} x${newQty} (${newSource}).`;
}

function checkAndIncrementDailyLimit_(ss, senderId, senderName, cfg) {
  const maxPerDay = toNumber_(cfg.limita_mesaje_zi_user, 12);
  const todayStr = formatDate_(new Date());
  const maskedId = maskUserId_(senderId) || 'anon';
  const cacheKey = 'lim_' + todayStr + '_' + maskedId;

  // Fast CacheService short-circuit when user already hit daily limit (0 Sheet reads)
  const cachedCount = getCacheValue_(cacheKey);
  if (cachedCount !== null) {
    const cNum = toNumber_(cachedCount, 0);
    if (cNum >= maxPerDay) {
      return { allowed: false, count: cNum, limit: maxPerDay, fromCache: true };
    }
  }

  const limSheet = ss.getSheetByName(SHEET_TABS.LIMITE_ZI);
  if (!limSheet) return { allowed: true, limit: maxPerDay };

  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const data = limSheet.getDataRange().getValues();

    for (let r = data.length - 1; r >= 1; r--) {
      const rowDate = formatDate_(parseDate_(data[r][0]) || data[r][0]);
      const rowId = String(data[r][1]);
      if (rowDate === todayStr && rowId === maskedId) {
        const count = toNumber_(data[r][3], 0);
        if (count >= maxPerDay) {
          putCacheValue_(cacheKey, String(count), 21600);
          return { allowed: false, count: count, limit: maxPerDay };
        }
        const nextCount = count + 1;
        limSheet.getRange(r + 1, 4, 1, 2).setValues([[nextCount, new Date()]]);
        putCacheValue_(cacheKey, String(nextCount), 21600);
        return { allowed: true, count: nextCount, limit: maxPerDay };
      }
    }

    limSheet.appendRow([todayStr, maskedId, senderName || maskedId, 1, new Date()]);
    putCacheValue_(cacheKey, '1', 21600);
    return { allowed: true, count: 1, limit: maxPerDay };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// STATE SNAPSHOTS & PROACTIVE ALERT COLLECTORS
// ============================================================================

function buildStateSnapshot_(ss, cfg, isGroup) {
  const stock = getStockMap_(ss);
  const lastFeed = getLastConfirmedFeeding_(ss);
  const presence = getPresenceState_();

  const targetMeals = Math.max(1, toNumber_(cfg.mese_recomandate_zi, 2));
  const todayFeedings = getTodayFeedingCount_(ss);

  const snapshot = {
    prezenta: presence.state === 'Plecat'
      ? ('Plecat (' + presence.timeStr + ', raportat de ' + presence.by + ')')
      : 'Prezent',
    mese_azi: todayFeedings + '/' + targetMeals,
    stoc_plicuri: stock.Plicuri || 0,
    stoc_bobite_kg: stock.Bobite_Kg || 0,
    sezon_special: cfg.sezon_special,
    ultima_hranire: lastFeed ? (lastFeed.foodType + ' (' + lastFeed.user + ' @ ' + lastFeed.timeStr + ')') : 'necunoscută'
  };

  const upcomingVet = [];
  const vetSheet = ss.getSheetByName(SHEET_TABS.VIZITE_VET);
  if (vetSheet && vetSheet.getLastRow() > 1) {
    const vData = vetSheet.getDataRange().getValues();
    for (let r = 1; r < vData.length; r++) {
      if (String(vData[r][6]) === 'Programata') {
        const d = parseDate_(vData[r][1]);
        upcomingVet.push((d ? formatDate_(d) : String(vData[r][1])) + ': ' + vData[r][2]);
        if (upcomingVet.length >= 2) break;
      }
    }
  }
  if (upcomingVet.length > 0) {
    snapshot.vizite_programate = upcomingVet;
  }

  const activeTreatments = [];
  const trSheet = ss.getSheetByName(SHEET_TABS.TRATAMENTE_VET);
  if (trSheet && trSheet.getLastRow() > 1) {
    const tData = trSheet.getDataRange().getValues();
    for (let r = 1; r < tData.length; r++) {
      if (String(tData[r][7] || '').toLowerCase() === 'activ') {
        const stD = parseDate_(tData[r][3]);
        const endD = parseDate_(tData[r][4]);
        activeTreatments.push(
          tData[r][1] + ' (' + (tData[r][2] || 'Zilnic') +
          (stD ? ', start ' + formatDate_(stD) : '') +
          (endD ? ', până ' + formatDate_(endD) : '') + ')'
        );
        if (activeTreatments.length >= 3) break;
      }
    }
  }
  if (activeTreatments.length > 0) {
    snapshot.tratamente_active = activeTreatments;
  }

  snapshot.link_status_live = getStatusPortalUrl_(cfg);
  return snapshot;
}

/**
 * Builds public-safe dashboard JSON payload for the Oracle Web UI (`doGet?action=dashboard`).
 * Consumes 0 AI tokens and exposes only masked User_IDs and neighbor first/display names.
 */
function buildDashboardPayload_(ss, cfg) {
  const pres = getPresenceState_();
  const targetMeals = Math.max(1, toNumber_(cfg.mese_recomandate_zi, 2));
  const todayCount = getTodayFeedingCount_(ss);
  const lastFeed = getLastConfirmedFeeding_(ss);
  const tz = (typeof Session !== 'undefined' && Session.getScriptTimeZone) ? (Session.getScriptTimeZone() || 'Europe/Bucharest') : 'Europe/Bucharest';

  const stock = [];
  const stocSheet = ss.getSheetByName(SHEET_TABS.STOC);
  if (stocSheet && stocSheet.getLastRow() > 1) {
    const sData = stocSheet.getDataRange().getValues();
    for (let r = 1; r < sData.length; r++) {
      if (!sData[r][0]) continue;
      const dt = parseDate_(sData[r][4]);
      stock.push({
        name: String(sData[r][0]),
        quantity: toNumber_(sData[r][1], 0),
        unit: String(sData[r][2] || 'buc'),
        threshold: toNumber_(sData[r][3], 0),
        updatedAt: dt ? Utilities.formatDate(dt, tz, 'yyyy-MM-dd HH:mm') : '',
        updatedBy: String(sData[r][5] || '')
      });
    }
  }

  const recentFeedings = [];
  const hrSheet = ss.getSheetByName(SHEET_TABS.HRANIRE);
  if (hrSheet && hrSheet.getLastRow() > 1) {
    const hData = hrSheet.getDataRange().getValues();
    const todayStr = formatDate_(new Date());
    for (let r = hData.length - 1; r >= 1 && recentFeedings.length < 15; r--) {
      if (String(hData[r][6]).toUpperCase() !== 'TRUE') continue;
      const dt = parseDate_(hData[r][0]);
      recentFeedings.push({
        timestamp: dt ? Utilities.formatDate(dt, tz, 'yyyy-MM-dd HH:mm') : '',
        timeShort: dt ? Utilities.formatDate(dt, tz, 'HH:mm') : '',
        isToday: Boolean(dt && formatDate_(dt) === todayStr),
        userId: String(hData[r][1] || ''),
        userName: String(hData[r][2] || 'Vecin'),
        foodType: String(hData[r][3] || 'Hrană'),
        quantity: toNumber_(hData[r][4], 1),
        source: String(hData[r][5] || 'Bani_Proprii')
      });
    }
  }

  const vetVisits = [];
  const vetSheet = ss.getSheetByName(SHEET_TABS.VIZITE_VET);
  if (vetSheet && vetSheet.getLastRow() > 1) {
    const vData = vetSheet.getDataRange().getValues();
    for (let r = vData.length - 1; r >= 1 && vetVisits.length < 15; r--) {
      const d = parseDate_(vData[r][1]);
      vetVisits.push({
        id: String(vData[r][0] || ''),
        date: d ? formatDate_(d) : String(vData[r][1] || ''),
        reason: String(vData[r][2] || ''),
        clinic: String(vData[r][3] || ''),
        estimatedCost: toNumber_(vData[r][5], 0),
        status: String(vData[r][6] || ''),
        by: String(vData[r][7] || '')
      });
    }
  }

  const treatments = [];
  const trSheet = ss.getSheetByName(SHEET_TABS.TRATAMENTE_VET);
  if (trSheet && trSheet.getLastRow() > 1) {
    const tData = trSheet.getDataRange().getValues();
    for (let r = tData.length - 1; r >= 1 && treatments.length < 15; r--) {
      const sd = parseDate_(tData[r][3]);
      const ed = parseDate_(tData[r][4]);
      const ld = parseDate_(tData[r][5]);
      treatments.push({
        id: String(tData[r][0] || ''),
        name: String(tData[r][1] || ''),
        frequency: String(tData[r][2] || 'Zilnic'),
        startDate: sd ? formatDate_(sd) : '',
        endDate: ed ? formatDate_(ed) : '',
        lastDose: ld ? Utilities.formatDate(ld, tz, 'yyyy-MM-dd HH:mm') : '',
        lastBy: String(tData[r][6] || ''),
        status: String(tData[r][7] || 'Activ')
      });
    }
  }

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    presence: pres,
    meals: {
      today: todayCount,
      target: targetMeals,
      last: lastFeed ? {
        timeStr: lastFeed.timeStr,
        user: lastFeed.user,
        foodType: lastFeed.foodType
      } : null
    },
    stock: stock,
    recentFeedings: recentFeedings,
    vetVisits: vetVisits,
    treatments: treatments,
    config: {
      sezonSpecial: String(cfg.sezon_special || 'Normal'),
      antiDuplicatMin: toNumber_(cfg.fereastra_anti_duplicat_min, 15),
      pragPlicuri: toNumber_(cfg.prag_alerte_plicuri, 5),
      pragBobiteKg: toNumber_(cfg.prag_alerte_bobite_kg, 1),
      oreAlertaNehranit: toNumber_(cfg.ore_alerta_nehranit, 12)
    },
    links: {
      dashboard: getStatusPortalUrl_(cfg),
      sheetPublic: String(cfg.link_sheet_public || ''),
      guide: String(cfg.link_ghid_vecini || DEFAULT_CONFIG.link_ghid_vecini)
    }
  };
}

function collectProactiveAlerts_(ss, cfg, now) {
  const alerts = [];
  const stock = getStockMap_(ss);
  const presence = getPresenceState_();
  const isAway = presence.state === 'Plecat';

  // Feeding watchdog: alert once per feeding episode if Mișu is Present and >= Ore_Alerta_Nehranit;
  // if marked away >= 24h, run at most one gentle daily check-in in chat.
  const maxUnfedHours = toNumber_(cfg.ore_alerta_nehranit, 12);
  if (isAway) {
    if (presence.ts > 0 && (now.getTime() - presence.ts) >= 24 * 3600000) {
      const lastCheckinTs = toNumber_(getProp_('PRESENCE_AWAY_CHECKIN_TS', '0'), 0);
      if (lastCheckinTs === 0 || (now.getTime() - lastCheckinTs) >= 24 * 3600000) {
        alerts.push(
          '🚶 Mișu apare plecat de pe ' + (presence.timeStr || 'ieri') +
          ' (raportat de ' + (presence.by || 'Vecin') +
          ') — l-a văzut cineva azi prin cartier sau s-a întors la scară?'
        );
        setProp_('PRESENCE_AWAY_CHECKIN_TS', String(now.getTime()));
      }
    }
  } else if (maxUnfedHours > 0) {
    const lastFeed = getLastConfirmedFeeding_(ss);
    if (lastFeed) {
      const feedKey = String(lastFeed.date.getTime());
      const alreadyAlerted = getProp_('WATCHDOG_LAST_FEED_ALERTED_TS', '') === feedKey;
      const hoursSince = (now.getTime() - lastFeed.date.getTime()) / 3600000;
      if (!alreadyAlerted && hoursSince >= maxUnfedHours) {
        alerts.push('Au trecut ' + Math.floor(hoursSince) + ' ore de la ultima masă confirmată — l-a văzut cineva pe Mișu pe la scară sau e plecat la plimbare?');
        setProp_('WATCHDOG_LAST_FEED_ALERTED_TS', feedKey);
      }
    }
  }

  // Low stock
  if ((stock.Plicuri || 0) <= toNumber_(cfg.prag_alerte_plicuri, 5)) {
    alerts.push('Stoc mic de plicuri (' + (stock.Plicuri || 0) + ' buc).');
  }
  if ((stock.Bobite_Kg || 0) <= toNumber_(cfg.prag_alerte_bobite_kg, 1)) {
    alerts.push('Stoc mic de bobițe (' + (stock.Bobite_Kg || 0) + ' kg).');
  }

  // Upcoming / expiring vet visits
  const vetSheet = ss.getSheetByName(SHEET_TABS.VIZITE_VET);
  if (vetSheet && vetSheet.getLastRow() > 1) {
    const preaviz = toNumber_(cfg.zile_preaviz_vet, 2);
    const expirare = toNumber_(cfg.zile_expirare_alerta_vet, 2);
    const data = vetSheet.getDataRange().getValues();
    for (let r = 1; r < data.length; r++) {
      if (String(data[r][6]) !== 'Programata') continue;
      const d = parseDate_(data[r][1]);
      if (!d) continue;
      const diffDays = (d.getTime() - now.getTime()) / 86400000;
      if (diffDays <= preaviz && diffDays >= -expirare) {
        alerts.push('Vizită vet programată (' + formatDate_(d) + '): ' + data[r][2] + '.');
        break;
      }
    }
  }

  // Active or upcoming vet treatments (pause while Mișu is marked away)
  if (!isAway && toBool_(cfg.alarme_tratament_vet, true)) {
    const trSheet = ss.getSheetByName(SHEET_TABS.TRATAMENTE_VET);
    if (trSheet && trSheet.getLastRow() > 1) {
      const todayStr = formatDate_(now);
      const todayDay = parseDate_(todayStr);
      const preavizDays = toNumber_(cfg.zile_preaviz_vet, 2);
      const data = trSheet.getDataRange().getValues();
      for (let r = 1; r < data.length; r++) {
        if (String(data[r][7]).toLowerCase() !== 'activ') continue;
        const tName = data[r][1];
        const tFreq = data[r][2] || 'Zilnic';
        const startD = parseDate_(data[r][3]);
        const endD = parseDate_(data[r][4]);
        const startDay = startD ? parseDate_(formatDate_(startD)) : todayDay;
        const endDay = endD ? parseDate_(formatDate_(endD)) : null;

        if (startDay && todayDay && startDay.getTime() > todayDay.getTime()) {
          const daysUntilStart = (startDay.getTime() - todayDay.getTime()) / 86400000;
          if (daysUntilStart <= preavizDays) {
            alerts.push('Urmează tratament (' + formatDate_(startDay) + '): ' + tName + ' (' + tFreq + ').');
          }
          continue;
        }
        if (endDay && todayDay && todayDay.getTime() > endDay.getTime()) {
          continue;
        }

        const lastAdmin = parseDate_(data[r][5]);
        const interval = parseTreatmentIntervalHours_(tFreq);
        const isDue = interval.dailyCalCheck
          ? (!lastAdmin || formatDate_(lastAdmin) !== todayStr)
          : (!lastAdmin || ((now.getTime() - lastAdmin.getTime()) / 3600000) >= interval.alertHours);
        if (isDue) {
          alerts.push('Reminder tratament azi: ' + tName + ' (' + tFreq + ').');
          break;
        }
      }
    }
  }

  // Special season notice
  if (cfg.sezon_special && String(cfg.sezon_special).toLowerCase() !== 'normal') {
    alerts.push('Atenție sezon (' + cfg.sezon_special + '): verificați apa și adăpostul lui Mișu.');
  }

  return alerts;
}

function getTodayFeedingCount_(ss) {
  const hrSheet = ss.getSheetByName(SHEET_TABS.HRANIRE);
  if (!hrSheet || hrSheet.getLastRow() <= 1) return 0;
  const todayStr = formatDate_(new Date());
  const data = hrSheet.getDataRange().getValues();
  let count = 0;
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][6]).toUpperCase() !== 'TRUE') continue;
    const dt = parseDate_(data[r][0]);
    if (dt && formatDate_(dt) === todayStr) {
      count++;
    }
  }
  return count;
}

function getLastConfirmedFeeding_(ss) {
  const hrSheet = ss.getSheetByName(SHEET_TABS.HRANIRE);
  if (!hrSheet || hrSheet.getLastRow() <= 1) return null;
  const data = hrSheet.getDataRange().getValues();
  for (let r = data.length - 1; r >= 1; r--) {
    if (String(data[r][6]).toUpperCase() === 'TRUE') {
      const dt = parseDate_(data[r][0]);
      if (!dt) continue;
      return {
        date: dt,
        timeStr: Utilities.formatDate(dt, Session.getScriptTimeZone() || 'Europe/Bucharest', 'HH:mm'),
        user: String(data[r][2] || data[r][1]),
        foodType: String(data[r][3] || 'Hrană')
      };
    }
  }
  return null;
}

function getStockMap_(ss) {
  const map = {};
  const stocSheet = ss.getSheetByName(SHEET_TABS.STOC);
  if (!stocSheet || stocSheet.getLastRow() <= 1) return map;
  const data = stocSheet.getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    map[String(data[r][0])] = toNumber_(data[r][1], 0);
  }
  return map;
}

function getLowStockWarning_(ss, cfg, lang) {
  const stock = getStockMap_(ss);
  const low = [];
  if ((stock.Plicuri || 0) <= toNumber_(cfg.prag_alerte_plicuri, 5)) {
    low.push('Plicuri: ' + (stock.Plicuri || 0));
  }
  if ((stock.Bobite_Kg || 0) <= toNumber_(cfg.prag_alerte_bobite_kg, 1)) {
    low.push('Bobițe: ' + (stock.Bobite_Kg || 0) + ' kg');
  }
  if (low.length === 0) return '';
  return (lang === 'en' ? 'Low stock alert: ' : 'Atenție stoc mic: ') + low.join(', ') + '.';
}

function getStatusPortalUrl_(cfg) {
  const dash = cfg && cfg.link_dashboard_public ? String(cfg.link_dashboard_public).trim() : '';
  if (dash && dash !== 'ID_FISIER_MISU') return dash;
  const defDash = DEFAULT_CONFIG.link_dashboard_public ? String(DEFAULT_CONFIG.link_dashboard_public).trim() : '';
  if (defDash) return defDash;
  return (cfg && cfg.link_sheet_public) || DEFAULT_CONFIG.link_sheet_public;
}

function buildGroupDescriptionText_(ss, cfg) {
  const stock = getStockMap_(ss);
  const lastFeed = getLastConfirmedFeeding_(ss);
  const pres = getPresenceState_();
  const targetMeals = Math.max(1, toNumber_(cfg.mese_recomandate_zi, 2));
  const todayCount = getTodayFeedingCount_(ss);
  const presLine = pres.state === 'Plecat'
    ? ('🚶 Plecat' + (pres.timeStr ? ' (' + pres.timeStr + ', ' + pres.by + ')' : ''))
    : ('🟢 Prezent la scară' + (pres.timeStr ? ' (' + pres.timeStr + ')' : ''));
  const statusUrl = getStatusPortalUrl_(cfg);
  const guideUrl = cfg.link_ghid_vecini || DEFAULT_CONFIG.link_ghid_vecini;
  return [
    '🐾 Mișu — Pisoiul nostru comunitar',
    'Status: ' + presLine,
    '🍽️ Mese azi: ' + todayCount + '/' + targetMeals + (lastFeed ? (' | Ultima: ' + lastFeed.timeStr + ' (' + lastFeed.user + ')') : ''),
    '🥣 Stoc: ' + (stock.Plicuri || 0) + ' plicuri, ' + (stock.Bobite_Kg || 0) + ' kg bobițe',
    '💬 Scrie "Mișu status" | "Mișu ajutor"',
    '📱 Status Live: ' + statusUrl,
    '📖 Ghid: ' + guideUrl
  ].join('\n').slice(0, 512);
}

function buildQuickStatusText_(ss, cfg, lang) {
  const stock = getStockMap_(ss);
  const lastFeed = getLastConfirmedFeeding_(ss);
  const pres = getPresenceState_();
  const targetMeals = Math.max(1, toNumber_(cfg.mese_recomandate_zi, 2));
  const todayCount = getTodayFeedingCount_(ss);
  const statusUrl = getStatusPortalUrl_(cfg);
  if (lang === 'en') {
    const presLine = pres.state === 'Plecat'
      ? `🚶 Out wandering (${pres.timeStr}${pres.by ? ', reported by ' + pres.by : ''})`
      : `🟢 Present at the building${pres.timeStr ? ' (since ' + pres.timeStr + ')' : ''}`;
    return `Status: ${presLine} | Meals today: ${todayCount}/${targetMeals} | Stock: ${stock.Plicuri || 0} pouches, ${stock.Bobite_Kg || 0} kg kibble` +
      (lastFeed ? ` | Last fed: ${lastFeed.timeStr} (${lastFeed.user})` : '') +
      (statusUrl ? ` | Live UI: ${statusUrl}` : '.');
  }
  const presLine = pres.state === 'Plecat'
    ? `🚶 Plecat la plimbare (${pres.timeStr}${pres.by ? ', raportat de ' + pres.by : ''})`
    : `🟢 Prezent la scară${pres.timeStr ? ' (din ' + pres.timeStr + ')' : ''}`;
  return `Status: ${presLine} | Mese azi: ${todayCount}/${targetMeals} | Stoc: ${stock.Plicuri || 0} plicuri, ${stock.Bobite_Kg || 0} kg bobițe` +
    (lastFeed ? ` | Ultima masă: ${lastFeed.timeStr} (${lastFeed.user})` : '') +
    (statusUrl ? ` | Status live: ${statusUrl}` : '.');
}

function getPresenceState_() {
  const state = getProp_('MISU_PRESENCE_STATE', 'Prezent') === 'Plecat' ? 'Plecat' : 'Prezent';
  const ts = toNumber_(getProp_('MISU_PRESENCE_TS', '0'), 0);
  const by = getProp_('MISU_PRESENCE_BY', 'Vecin');
  const note = getProp_('MISU_PRESENCE_NOTE', '');
  const timeStr = ts > 0
    ? Utilities.formatDate(new Date(ts), Session.getScriptTimeZone() || 'Europe/Bucharest', 'yyyy-MM-dd HH:mm')
    : '';
  return { state: state, ts: ts, timeStr: timeStr, by: by, note: note };
}

function setPresenceState_(isPresent, byName, note, ss) {
  setProp_('MISU_PRESENCE_STATE', isPresent ? 'Prezent' : 'Plecat');
  setProp_('MISU_PRESENCE_TS', String(new Date().getTime()));
  setProp_('MISU_PRESENCE_BY', String(byName || 'Vecin'));
  setProp_('MISU_PRESENCE_NOTE', String(note || ''));
  if (isPresent) {
    setProp_('PRESENCE_AWAY_CHECKIN_TS', '');
  }
  const targetSs = ss || (typeof SpreadsheetApp !== 'undefined' ? getSpreadsheet_() : null);
  syncPresenceToDespreMisu_(targetSs, getPresenceState_());
}

/**
 * Updates rows 2-3 (A2:B3, 2-column mobile-friendly layout) on `Despre_Misu`
 * so neighbors opening the live Google Sheet on phone or desktop immediately see
 * whether Mișu is Prezent or Plecat plus today's meal counter.
 */
function syncPresenceToDespreMisu_(ss, pres) {
  if (!ss) return false;
  const tab = ss.getSheetByName('Despre_Misu');
  if (!tab) return false;
  const p = pres || getPresenceState_();
  const isAway = p.state === 'Plecat';
  const cfg = loadConfig_(ss);
  const targetMeals = Math.max(1, toNumber_(cfg.mese_recomandate_zi, 2));
  const todayCount = getTodayFeedingCount_(ss);
  const detailParts = [];
  if (p.timeStr) detailParts.push(p.timeStr);
  if (p.by) detailParts.push(p.by);
  if (p.note && p.note !== 'Hrănit') detailParts.push(p.note);
  detailParts.push('Mese azi: ' + todayCount + '/' + targetMeals);

  const rows = [
    ['Status Live', isAway ? '🚶 Plecat la plimbare' : '🟢 Prezent la scară'],
    ['Ultima actualizare', detailParts.join(' • ')]
  ];
  const rng = tab.getRange(2, 1, 2, 2);
  rng.setValues(rows);
  if (typeof rng.setBackground === 'function') {
    rng.setBackground(isAway ? '#fce5cd' : '#d9ead3');
  }
  if (typeof rng.setWrap === 'function') {
    rng.setWrap(true);
  }
  const boldRng = tab.getRange(2, 1, 1, 2);
  if (typeof boldRng.setFontWeight === 'function') {
    boldRng.setFontWeight('bold');
  }
  return true;
}

/**
 * Formats `Despre_Misu` for mobile-friendly vertical viewing (2 columns, A+B = 410px),
 * adds clickable `#gid=` menu links to key tabs, updates rows 2-3 live status,
 * and positions the floating cat photo cleanly below the menu without overlapping.
 */
function setupDespreMisuMobileLayout() {
  const ss = getSpreadsheet_();
  let tab = ss.getSheetByName('Despre_Misu');
  if (!tab) {
    tab = ss.insertSheet('Despre_Misu', 0);
  }

  const cfg = loadConfig_(ss);
  const guideUrl = cfg.link_ghid_vecini || DEFAULT_CONFIG.link_ghid_vecini;

  // Clear old wide columns C:E from previous 5-column banner if present
  const clearOld = tab.getRange(1, 3, 12, 4);
  if (typeof clearOld.clearContent === 'function') clearOld.clearContent();
  if (typeof clearOld.setBackground === 'function') clearOld.setBackground(null);

  // Title row (A1:B1)
  const titleRng = tab.getRange(1, 1, 1, 2);
  if (typeof titleRng.breakApart === 'function') titleRng.breakApart();
  tab.getRange(1, 1, 1, 2).setValues([['🐾 Mișu — Pisoiul nostru comunitar', '']]);
  if (typeof titleRng.merge === 'function') titleRng.merge();
  if (typeof titleRng.setFontWeight === 'function') titleRng.setFontWeight('bold');
  if (typeof titleRng.setFontSize === 'function') titleRng.setFontSize(13);
  if (typeof titleRng.setBackground === 'function') titleRng.setBackground('#f8f9fa');
  if (typeof titleRng.setWrap === 'function') titleRng.setWrap(true);

  // Rows 2-3: live presence status & meal counter
  syncPresenceToDespreMisu_(ss, getPresenceState_());

  // Row 4: Section header for clickable tab menu
  const menuHdr = tab.getRange(4, 1, 1, 2);
  if (typeof menuHdr.breakApart === 'function') menuHdr.breakApart();
  menuHdr.setValues([['📑 MENIU RAPID — apasă pe link ca să schimbi pagina:', '']]);
  if (typeof menuHdr.merge === 'function') menuHdr.merge();
  if (typeof menuHdr.setFontWeight === 'function') menuHdr.setFontWeight('bold');
  if (typeof menuHdr.setFontSize === 'function') menuHdr.setFontSize(10);
  if (typeof menuHdr.setBackground === 'function') menuHdr.setBackground('#e8f0fe');
  if (typeof menuHdr.setFontColor === 'function') menuHdr.setFontColor('#174ea6');
  if (typeof menuHdr.setWrap === 'function') menuHdr.setWrap(true);

  const linkSpecs = [
    ['🍗 Jurnal Hrănire', SHEET_TABS.HRANIRE, '👉 Cine și când i-a dat papă'],
    ['🥣 Stoc Hrană', SHEET_TABS.STOC, '👉 Câte plicuri și bobițe mai sunt'],
    ['🏥 Vizite Veterinar', SHEET_TABS.VIZITE_VET, '👉 Programări și istoric medical'],
    ['💊 Tratamente Vet', SHEET_TABS.TRATAMENTE_VET, '👉 Tratamente active și doze'],
    ['⚙️ Config & Reguli', SHEET_TABS.CONFIG, '👉 Praguri și setări bot']
  ];

  const menuRows = [];
  for (let i = 0; i < linkSpecs.length; i++) {
    const spec = linkSpecs[i];
    const targetTab = ss.getSheetByName(spec[1]);
    const gid = targetTab && typeof targetTab.getSheetId === 'function' ? targetTab.getSheetId() : null;
    const actionCell = gid !== null
      ? '=HYPERLINK("#gid=' + gid + '", "' + spec[2] + '")'
      : spec[2];
    menuRows.push([spec[0], actionCell]);
  }
  menuRows.push([
    '📖 Ghid Vecini',
    '=HYPERLINK("' + String(guideUrl).replace(/"/g, '""') + '", "👉 Reguli WhatsApp & Group Pocket")'
  ]);
  menuRows.push(['📸 Poză cu Mișu', 'Apasă link-urile de sus pentru detalii']);

  const menuRng = tab.getRange(5, 1, menuRows.length, 2);
  menuRng.setValues(menuRows);
  if (typeof menuRng.setWrap === 'function') menuRng.setWrap(true);
  if (typeof menuRng.setFontSize === 'function') menuRng.setFontSize(10);

  for (let r = 0; r < menuRows.length; r++) {
    const rowRng = tab.getRange(5 + r, 1, 1, 2);
    if (typeof rowRng.setBackground === 'function') {
      rowRng.setBackground(r === menuRows.length - 1 ? '#ffffff' : (r % 2 === 0 ? '#ffffff' : '#f8f9fa'));
    }
    const labelCell = tab.getRange(5 + r, 1, 1, 1);
    if (typeof labelCell.setFontWeight === 'function') labelCell.setFontWeight('bold');
  }

  // Mobile-friendly widths (total ~410px across A+B so it fits smartphone screens without side-scroll)
  if (typeof tab.setColumnWidth === 'function') {
    tab.setColumnWidth(1, 155);
    tab.setColumnWidth(2, 255);
  }
  if (typeof tab.setRowHeight === 'function') {
    tab.setRowHeight(1, 34);
    tab.setRowHeight(2, 28);
    tab.setRowHeight(3, 34);
    tab.setRowHeight(4, 28);
    for (let r = 5; r <= 11; r++) tab.setRowHeight(r, 28);
  }

  // Reposition existing floating image cleanly below row 11 so it fits within A:B (~390px wide)
  if (typeof tab.getImages === 'function') {
    const imgs = tab.getImages();
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      if (typeof img.setAnchorCell === 'function') {
        img.setAnchorCell(tab.getRange(12, 1));
      }
      if (typeof img.setWidth === 'function' && typeof img.setHeight === 'function') {
        img.setWidth(390);
        img.setHeight(293);
      }
    }
  }

  const summary = {
    ok: true,
    menuItems: linkSpecs.length + 1,
    photoAdjusted: typeof tab.getImages === 'function' ? tab.getImages().length : 0
  };
  Logger.log('Mobile Despre_Misu layout applied: ' + JSON.stringify(summary));
  return summary;
}

/**
 * One-time or manual helper: initializes rows 2-3 live status banner on `Despre_Misu`.
 */
function syncLivePresenceBanner() {
  const ss = getSpreadsheet_();
  const pres = getPresenceState_();
  const updated = syncPresenceToDespreMisu_(ss, pres);
  return { ok: updated, state: pres.state, timeStr: pres.timeStr, by: pres.by };
}

/**
 * Updates the live Config sheet for a 2-meals/day schedule:
 * sets `Ore_Alerta_Nehranit = 12` (so evening missed meals alert before 22:00 quiet hours)
 * and ensures `Mese_Recomandate_Zi = 2`.
 */
function applyTwoMealsOptimization() {
  const ss = getSpreadsheet_();
  const cfgSheet = ss.getSheetByName(SHEET_TABS.CONFIG);
  if (!cfgSheet) return { ok: false, reason: 'missing_config_sheet' };

  const data = cfgSheet.getDataRange().getValues();
  let updatedWatchdog = false;
  let hasTargetMeals = false;
  for (let r = 1; r < data.length; r++) {
    const keyLower = String(data[r][0] || '').trim().toLowerCase();
    if (keyLower === 'ore_alerta_nehranit') {
      cfgSheet.getRange(r + 1, 2).setValue(12);
      updatedWatchdog = true;
    } else if (keyLower === 'mese_recomandate_zi') {
      cfgSheet.getRange(r + 1, 2).setValue(2);
      hasTargetMeals = true;
    }
  }
  if (!hasTargetMeals) {
    cfgSheet.appendRow([
      'Mese_Recomandate_Zi',
      2,
      'Număr țintă de mese pe zi pentru Mișu (ex: 2 = dimineața și seara)'
    ]);
  }
  const summary = { ok: true, ore_alerta_nehranit: 12, mese_recomandate_zi: 2, updatedWatchdog: updatedWatchdog, addedTargetMealsRow: !hasTargetMeals };
  Logger.log('Two-meals optimization applied: ' + JSON.stringify(summary));
  return summary;
}

/**
 * Adds or updates `Link_Dashboard_Public` in the live Config sheet.
 */
function applyDashboardLinkConfig(customUrl) {
  const targetUrl = String(customUrl || DEFAULT_CONFIG.link_dashboard_public).trim();
  const ss = getSpreadsheet_();
  const cfgSheet = ss.getSheetByName(SHEET_TABS.CONFIG);
  if (!cfgSheet) return { ok: false, reason: 'missing_config_sheet' };

  const data = cfgSheet.getDataRange().getValues();
  let updated = false;
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][0] || '').trim().toLowerCase() === 'link_dashboard_public') {
      cfgSheet.getRange(r + 1, 2).setValue(targetUrl);
      updated = true;
      break;
    }
  }
  if (!updated) {
    cfgSheet.appendRow([
      'Link_Dashboard_Public',
      targetUrl,
      'Link pagină web live (Oracle Web UI) afișat în status'
    ]);
  }
  const summary = { ok: true, link_dashboard_public: targetUrl, updatedExistingRow: updated };
  Logger.log('Dashboard link configured: ' + JSON.stringify(summary));
  return summary;
}

function clearWatchdogAlerted_() {
  setProp_('WATCHDOG_LAST_FEED_ALERTED_TS', '');
}

function setProp_(key, val) {
  PropertiesService.getScriptProperties().setProperty(key, String(val));
}

// ============================================================================
// CONFIG, NORMALIZATION & FILTER HELPERS
// ============================================================================

function loadConfig_(ss) {
  const cfg = Object.assign({}, DEFAULT_CONFIG);
  const cfgSheet = ss.getSheetByName(SHEET_TABS.CONFIG);
  if (cfgSheet && cfgSheet.getLastRow() > 1) {
    const data = cfgSheet.getDataRange().getValues();
    for (let r = 1; r < data.length; r++) {
      const rawKey = String(data[r][0] || '').trim();
      if (!rawKey) continue;
      const key = rawKey.toLowerCase();
      const val = data[r][1];
      const valStr = String(val || '').trim();
      if (valStr.indexOf('[Privat') === 0 || valStr.indexOf('[Mutat') === 0) {
        continue;
      }
      if (key === 'bot_name_variants') {
        cfg[key] = valStr.split(',').map(function(s) { return s.trim(); }).filter(Boolean);
      } else if (val !== '' && val !== null && val !== undefined) {
        cfg[key] = val;
      }
    }
  }

  // Optional Script Properties overrides
  const propOverrides = {
    LINK_SHEET_PUBLIC: 'link_sheet_public',
    LINK_DASHBOARD_PUBLIC: 'link_dashboard_public',
    LINK_GHID_VECINI: 'link_ghid_vecini'
  };
  const overrideKeys = Object.keys(propOverrides);
  for (let i = 0; i < overrideKeys.length; i++) {
    const pKey = overrideKeys[i];
    const pVal = getProp_(pKey, '');
    if (pVal) {
      cfg[propOverrides[pKey]] = pVal;
    }
  }
  return cfg;
}

/**
 * Deterministically masks phone numbers / sender IDs before writing to Google Sheets
 * so no neighbor phone numbers are exposed in the public Viewer sheet.
 */
function maskUserId_(rawId) {
  const str = String(rawId || '').trim();
  if (!str) return '';
  if (str.indexOf('usr_') === 0) return str;
  const norm = normalizeId_(str) || str.toLowerCase();
  const salt = getProp_('WEBHOOK_SECRET', 'misu-privacy');
  const input = norm + '|' + salt;

  let hex = '';
  if (typeof Utilities !== 'undefined' && typeof Utilities.computeDigest === 'function') {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input);
    for (let i = 0; i < 4; i++) {
      const b = (bytes[i] + 256) % 256;
      hex += ('0' + b.toString(16)).slice(-2);
    }
  } else {
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    hex = (h >>> 0).toString(16);
    while (hex.length < 8) hex = '0' + hex;
  }
  return 'usr_' + hex;
}

/**
 * One-time cleanup helper: removes deprecated money-accounting Script Properties,
 * financial Config rows, and the Donatii_Bani tab when transitioning to private
 * Revolut Group Pocket management.
 */
function cleanupRemovedMoneySetup() {
  const ss = getSpreadsheet_();
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const props = PropertiesService.getScriptProperties();
    const propsToDelete = [
      'REVOLUT_LINK',
      'TITULAR_REVOLUT',
      'ID_AUTORIZAT_PUSCULITA',
      'NOTA_DONATIE',
      'REVOLUT_STRICT_POCKET',
      'REVOLUT_POCKET_NAME'
    ];
    const deletedProperties = [];
    for (let i = 0; i < propsToDelete.length; i++) {
      const k = propsToDelete[i];
      if (props.getProperty(k) !== null) {
        props.deleteProperty(k);
        deletedProperties.push(k);
      }
    }

    const removedConfigRows = [];
    const obsoletedKeys = {
      revolut_link: true,
      titular_revolut: true,
      id_autorizat_pusculita: true,
      nota_donatie: true,
      pastreaza_istoric_financiar: true
    };
    const cfgSheet = ss.getSheetByName(SHEET_TABS.CONFIG);
    if (cfgSheet && cfgSheet.getLastRow() > 1) {
      const data = cfgSheet.getDataRange().getValues();
      for (let r = data.length - 1; r >= 1; r--) {
        const keyLower = String(data[r][0] || '').trim().toLowerCase();
        if (obsoletedKeys[keyLower]) {
          removedConfigRows.push(String(data[r][0]));
          cfgSheet.deleteRow(r + 1);
        }
      }
    }

    let deletedDonatiiTab = false;
    const donSheet = ss.getSheetByName('Donatii_Bani');
    if (donSheet) {
      ss.deleteSheet(donSheet);
      deletedDonatiiTab = true;
    }

    let maskedLegacyIds = 0;
    const targets = [
      { tab: SHEET_TABS.HRANIRE, colIdx: 1 },
      { tab: SHEET_TABS.LIMITE_ZI, colIdx: 1 }
    ];
    for (let t = 0; t < targets.length; t++) {
      const sh = ss.getSheetByName(targets[t].tab);
      if (!sh || sh.getLastRow() < 2) continue;
      const rows = sh.getDataRange().getValues();
      let dirty = false;
      for (let r = 1; r < rows.length; r++) {
        const rawUid = String(rows[r][targets[t].colIdx] || '').trim();
        if (rawUid && rawUid.indexOf('usr_') !== 0) {
          rows[r][targets[t].colIdx] = maskUserId_(rawUid);
          maskedLegacyIds++;
          dirty = true;
        }
      }
      if (dirty) sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    }

    const summary = {
      ok: true,
      deletedProperties: deletedProperties,
      removedConfigRows: removedConfigRows,
      deletedDonatiiTab: deletedDonatiiTab,
      maskedLegacyIds: maskedLegacyIds
    };
    Logger.log('Money accounting cleanup completed: ' + JSON.stringify(summary));
    return summary;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Strips Romanian and Unicode diacritics and normalizes cedilla/comma variants.
 */
function stripDiacritics_(str) {
  return String(str || '')
    .replace(/[șş]/g, 's')
    .replace(/[ȘŞ]/g, 'S')
    .replace(/[țţ]/g, 't')
    .replace(/[ȚŢ]/g, 'T')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Checks whether text mentions any bot name variant (misu / mișu / mishu)
 * regardless of uppercase/lowercase or diacritics.
 */
function containsBotMention_(text, variants) {
  const normText = stripDiacritics_(text).toLowerCase();
  const list = Array.isArray(variants) && variants.length > 0
    ? variants
    : DEFAULT_CONFIG.bot_name_variants;

  const seen = {};
  for (let i = 0; i < list.length; i++) {
    const normVar = stripDiacritics_(String(list[i])).toLowerCase().trim();
    if (!normVar || seen[normVar]) continue;
    seen[normVar] = true;
    const escaped = normVar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp('(^|[^a-z0-9])' + escaped + '([^a-z0-9]|$)', 'i');
    if (regex.test(normText)) {
      return true;
    }
  }
  return false;
}

/**
 * Normalizes phone numbers / chat IDs (e.g. +407..., 00407..., 07..., 407...@c.us -> 407...).
 */
function normalizeId_(rawId) {
  if (!rawId) return '';
  let s = String(rawId).trim().toLowerCase();
  s = s.replace(/@(c\.us|s\.whatsapp\.net|g\.us|lid)$/i, '');
  const digitsOnly = s.replace(/[^0-9]/g, '');
  if (digitsOnly.length >= 9) {
    if (digitsOnly.indexOf('0040') === 0) return digitsOnly.slice(2);
    if (digitsOnly.length === 10 && digitsOnly.indexOf('07') === 0) return '4' + digitsOnly;
    return digitsOnly;
  }
  return s.replace(/[^a-z0-9_]/g, '');
}

function isAuthorizedAdmin_(senderId) {
  const adminList = getProp_('ADMIN_PHONES', '');
  if (!adminList) return false;
  const normSender = normalizeId_(senderId);
  if (!normSender) return false;
  const list = String(adminList).split(',');
  for (let i = 0; i < list.length; i++) {
    const normAuth = normalizeId_(list[i]);
    if (normAuth && normAuth === normSender) {
      return true;
    }
  }
  return false;
}

function hasRelevantKeywords_(text) {
  const norm = stripDiacritics_(text).toLowerCase();
  for (let i = 0; i < DOMAIN_KEYWORDS.length; i++) {
    if (norm.indexOf(DOMAIN_KEYWORDS[i]) !== -1) {
      return true;
    }
  }
  return false;
}

function stripBotAndFillers_(text, variants) {
  let norm = stripDiacritics_(String(text || '')).toLowerCase().trim();
  const list = Array.isArray(variants) && variants.length > 0 ? variants : DEFAULT_CONFIG.bot_name_variants;
  const seen = {};
  for (let i = 0; i < list.length; i++) {
    const v = stripDiacritics_(String(list[i])).toLowerCase().trim();
    if (!v || seen[v]) continue;
    seen[v] = true;
    const escaped = v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    norm = norm.replace(new RegExp('(?:^|\\s)@?' + escaped + '(?=$|[\\s,.:;!?])', 'g'), ' ');
  }
  norm = norm
    .replace(/^\/+/, '')
    .replace(/[-,.:;!?()[\]"'🐾]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return norm
    .replace(/^(?:(?:te rog|hey|hei|salut|buna)\s+)*(?:(?:spune|sune|zi|arata|da|trimite)\s+(?:mi|ne)\s+)?(?:(?:te rog)\s+)*/, '')
    .trim();
}

function isGuideRequest_(text, variants) {
  const norm = stripBotAndFillers_(text, variants);
  return /^(ghid(ul| vecini)?|tutorial(ul)?|manual(ul)?|guide|neighbor guide|link ghid)$/.test(norm);
}

function isHelpRequest_(text, variants) {
  const norm = stripBotAndFillers_(text, variants);
  return /^(ajutor|comenzi|meniu|help|menu|info|start|ce stii?( sa faci)?|ce poti( sa)? fac[ei]|ce (stie|face)( botul| el)?( sa faca)?|cum te folosesc|cum functionez[ia])$/.test(norm);
}

function isStatusShortcut_(text, variants) {
  const norm = stripBotAndFillers_(text, variants);
  return /^(status|situatia|care e situatia|ce stoc( avem)?|cat stoc( avem| mai e)?|unde e( el| acum)?|unde esti( acum)?|(?:unde e )?(?:e|mai e) plecat|s a intors)$/.test(norm) &&
    (/^(?:status|situatia|care e situatia|ce stoc|cat stoc|unde)/.test(norm) || String(text || '').indexOf('?') !== -1);
}

function buildGuideReply_(cfg, lang) {
  const guideUrl = cfg.link_ghid_vecini || DEFAULT_CONFIG.link_ghid_vecini;
  const statusUrl = getStatusPortalUrl_(cfg);
  if (lang === 'en') {
    return [
      '🐾 Hi, neighbors! We have an assistant for Mișu right here in the group!',
      'It helps us track meals (so he does not get double-fed), food stock, the Revolut piggy bank, and vet visits.',
      '',
      '📖 Quick guide with examples (how to talk to him):',
      guideUrl,
      '',
      '📱 Live status & dashboard:',
      statusUrl,
      '',
      '(In short: write "Mișu ..." in the group or Reply to one of his messages; send "Mișu help" for a quick list.)'
    ].join('\n');
  }
  return [
    '🐾 Salut, vecini! Avem un asistent pentru Mișu direct aici pe grup!',
    'Ne ajută să ținem evidența meselor (să nu îi dăm dublu), a stocului, pușculiței Revolut și vizitelor la veterinar.',
    '',
    '📖 Ghid rapid cu exemple (cum vorbim cu el):',
    guideUrl,
    '',
    '📱 Status live & dashboard:',
    statusUrl,
    '',
    '(Pe scurt: scrieți pe grup „Mișu ...” sau dați Reply la un mesaj de-al lui; pentru listă rapidă scrieți „Mișu ajutor”.)'
  ].join('\n');
}

function buildHelpReply_(cfg, lang) {
  const statusUrl = getStatusPortalUrl_(cfg);
  if (lang === 'en') {
    return [
      '🐾 Hi! I am Mișu, the community cat bot. Mention "Mișu" in the group or reply to me:',
      '• Feeding: "Mișu, I gave him pateu" (or "a pouch from stock") | Check: "Did Mișu eat?"',
      '• Stock: "Mișu, what is the stock?" | "Update stock: 6 pouches" (or send a photo)',
      '• Revolut Group Pocket: "Mișu, I want access to the Group Pocket" (include your @revtag)',
      '• Vet & Treatments: "Mișu, vet visit tomorrow" | "I gave his drops today"',
      '📱 Live status: ' + statusUrl
    ].join('\n');
  }
  return [
    '🐾 Miau! Sunt Mișu, asistentul pisoiului din bloc. Menționează-mă cu „Mișu” sau dă Reply la mesajul meu:',
    '• Hrănire: „Mișu, i-am dat pateu” (sau „un plic din stoc”) | Întrebare: „A mâncat azi?”',
    '• Stocuri: „Mișu, ce stoc avem?” | „Actualizează stocul: 6 plicuri” (merge și din poză)',
    '• Revolut Group Pocket: „Mișu, vreau acces în Group Pocket” (lasă și tag-ul @revtag)',
    '• Veterinar & Tratament: „Mișu, am programat vet mâine” | „I-am pus picăturile azi”',
    '📱 Status live: ' + statusUrl
  ].join('\n');
}

function resolveLanguage_(text, cfg) {
  const pref = stripDiacritics_(String((cfg && cfg.limba_implicita) || 'ro').trim().toLowerCase());
  if (pref === 'ro' || pref === 'romana' || pref === 'romanian') return 'ro';
  if (pref === 'en' || pref === 'english' || pref === 'engleza') return 'en';
  return detectLanguage_(text);
}

function detectLanguage_(text) {
  const norm = stripDiacritics_(text).toLowerCase();
  const enHits = (norm.match(/\b(the|and|cat|feed|fed|food|donate|vet|stock|hello|hi|please|how|much|did|any|water|treat)\b/g) || []).length;
  const roHits = (norm.match(/\b(si|pisic|pisoi|hrana|hranit|mancat|mancare|papa|papica|plic|conserva|bobite|bobitze|boabe|sominic|somnic|donat|bani|pusculita|vetrinar|veterinar|doctor|stoc|buna|salut|cat|cand|azi|apa)\b/g) || []).length;
  return enHits > roHits ? 'en' : 'ro';
}

const RO_DIACRITIC_MAP = {
  misu: 'mișu',
  pusculita: 'pușculiță',
  hranit: 'hrănit',
  hranire: 'hrănire',
  hranirea: 'hrănirea',
  mancare: 'mâncare',
  mancarea: 'mâncarea',
  mancat: 'mâncat',
  papa: 'papă',
  bobite: 'bobițe',
  bobitze: 'bobițe',
  boabitze: 'boabe',
  multumesc: 'mulțumesc',
  multumim: 'mulțumim',
  sanatos: 'sănătos',
  sanatoasa: 'sănătoasă',
  inregistrat: 'înregistrat',
  inregistrata: 'înregistrată',
  programata: 'programată',
  efectuata: 'efectuată',
  confirmata: 'confirmată',
  neconfirmata: 'neconfirmată',
  donatie: 'donație',
  donatii: 'donații',
  atentie: 'atenție',
  situatie: 'situație',
  situatia: 'situația',
  stiu: 'știu',
  stiti: 'știți',
  si: 'și',
  intotdeauna: 'întotdeauna',
  astazi: 'astăzi',
  maine: 'mâine',
  tarziu: 'târziu',
  putin: 'puțin',
  raman: 'rămân',
  ramas: 'rămas',
  ramasa: 'rămasă',
  saptamana: 'săptămâna',
  intrebare: 'întrebare',
  flamand: 'flămând',
  flamanda: 'flămândă',
  capuse: 'căpușe',
  picaturi: 'picături',
  adapost: 'adăpost',
  culcus: 'culcuș',
  intrebati: 'întrebați',
  verificati: 'verificați',
  puteti: 'puteți',
  rugam: 'rugăm',
  daca: 'dacă',
  cand: 'când',
  cati: 'câți',
  cate: 'câte',
  incat: 'încât',
  inainte: 'înainte',
  dupa: 'după',
  fara: 'fără',
  langa: 'lângă',
  inapoi: 'înapoi',
  neata: 'neața',
  dimineata: 'dimineața',
  vetrinar: 'veterinar',
  sominic: 'somnic'
};

/**
 * Restores proper Romanian diacritics on unambiguous Romanian words while
 * leaving URLs, Sheet tab names, and enum identifiers untouched.
 */
function ensureRomanianDiacritics_(text) {
  const placeholders = [];
  let safe = String(text || '').replace(
    /(https?:\/\/\S+|\b(?:Buget_Bloc|Bani_Proprii|Din_Casa|Jurnal_Hranire|Stoc_Hrana|Donatii_Bani|Vizite_Vet|Tratamente_Vet|Limite_Zi|Jurnal_Proactiv|Bobite_Kg)\b)/g,
    function(m) {
      const tok = '__RO_TOK_' + placeholders.length + '__';
      placeholders.push(m);
      return tok;
    }
  );

  safe = safe.replace(/\b(buna)\s+(ziua|seara|dimineata)\b/gi, function(_, b, t) {
    const fixedB = b[0] === b[0].toUpperCase() ? 'Bună' : 'bună';
    const fixedT = t.toLowerCase() === 'dimineata' ? (t[0] === t[0].toUpperCase() ? 'Dimineața' : 'dimineața') : t;
    return fixedB + ' ' + fixedT;
  });

  safe = safe.replace(/\b([A-Za-z]+)\b/g, function(word) {
    const lower = word.toLowerCase();
    const mapped = RO_DIACRITIC_MAP[lower];
    if (!mapped) return word;
    if (word === word.toUpperCase() && word.length > 1) return mapped.toUpperCase();
    if (word[0] === word[0].toUpperCase()) return mapped[0].toUpperCase() + mapped.slice(1);
    return mapped;
  });

  return safe.replace(/__RO_TOK_(\d+)__/g, function(_, idx) {
    return placeholders[Number(idx)] || '';
  });
}

function shouldAddGossip_(isGroup, cfg) {
  if (!isGroup) return false;
  const freq = Math.max(toNumber_(cfg.frecventa_barfa_grup_1la1, 3), 1);
  const props = PropertiesService.getScriptProperties();
  const count = toNumber_(props.getProperty('GROUP_MSG_COUNTER'), 0) + 1;
  props.setProperty('GROUP_MSG_COUNTER', String(count));
  return count % freq === 0;
}

function getAdaptiveReplyBudget_(cfg, intent, isGroup) {
  const baseMax = Math.max(toNumber_(cfg.max_sentences_per_reply, 2), 1);
  const normIntent = stripDiacritics_(String(intent || 'CHAT')).toUpperCase();

  if (normIntent === 'GHID' || normIntent === 'AJUTOR' || normIntent === 'GUIDE' || normIntent === 'HELP') {
    return { maxSentences: 20, maxProseChars: 2000 };
  }
  if (normIntent === 'STATUS') {
    return { maxSentences: Math.max(baseMax, 5), maxProseChars: 550 };
  }
  if (
    normIntent === 'DONATIE' ||
    normIntent === 'CONFIRMARE_DONATIE' ||
    normIntent === 'CERERE_POCKET' ||
    normIntent === 'ACTUALIZARE_STOC' ||
    normIntent === 'CORECTARE_HRANIRE' ||
    normIntent === 'VIZITA_VET' ||
    normIntent === 'TRATAMENT_VET' ||
    normIntent === 'CUMPARATURA'
  ) {
    return { maxSentences: Math.max(baseMax, 4), maxProseChars: 500 };
  }
  if (!isGroup) {
    return { maxSentences: baseMax + 1, maxProseChars: 420 };
  }
  return { maxSentences: baseMax, maxProseChars: 360 };
}

function enforceReplyConstraints_(text, cfg, isGroup, lang, intent) {
  let clean = String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (lang === 'ro') {
    clean = ensureRomanianDiacritics_(clean);
  }
  const budget = getAdaptiveReplyBudget_(cfg, intent, isGroup);
  const maxSentences = budget.maxSentences;

  // Protect URLs, bare domains/filenames (revolut.me/..., GHID_VECINI.md), decimals, ellipses, and abbreviations
  const placeholders = [];
  let protectedText = clean.replace(
    /(https?:\/\/\S+|\b[a-z0-9._-]+\.(?:md|ro|com|me|org|net|io|ai)(?:\/\S*)?|\b\d+\.\d+\b|\.\.\.|…|\b(?:Ap|Nr|Dr|Str|Bl|Sc|Et|Ex|Etc|Tel|Dl|Dna|Min|Buc|Kg|Ron)\.)/gi,
    function(m) {
      const token = '__MISU_TOK_' + placeholders.length + '__';
      placeholders.push(m);
      return token;
    }
  );

  // Split only at real sentence endings followed by whitespace/newline or end-of-string
  const sentences = [];
  const endRe = /[^.!?\n]+(?:[.!?]+|\n|$)/g;
  let match;
  while ((match = endRe.exec(protectedText)) !== null) {
    const part = match[0].trim();
    if (part) sentences.push(part);
  }

  if (sentences.length > maxSentences) {
    protectedText = sentences.slice(0, maxSentences).join(' ').trim();
  }

  clean = protectedText.replace(/__MISU_TOK_(\d+)__/g, function(_, idx) {
    return placeholders[Number(idx)] || '';
  });

  // Apply short group char cap without ever slicing through a URL
  if (isGroup && toBool_(cfg.context_grup_scurt, true)) {
    const proseOnlyLen = clean.replace(/https?:\/\/\S+/g, '').length;
    const maxProse = budget.maxProseChars;
    if (proseOnlyLen > maxProse) {
      const urlKeep = [];
      let noUrls = clean.replace(/https?:\/\/\S+/g, function(u) {
        const k = '__URL_' + urlKeep.length + '__';
        urlKeep.push(u);
        return k;
      });
      if (noUrls.length > maxProse + 20) {
        const limitIdx = maxProse + 17;
        const cutAt = noUrls.lastIndexOf(' ', limitIdx);
        noUrls = noUrls.slice(0, cutAt > Math.floor(maxProse * 0.6) ? cutAt : limitIdx) + '...';
      }
      clean = noUrls.replace(/__URL_(\d+)__/g, function(_, idx) {
        return urlKeep[Number(idx)] || '';
      });
    }
  }
  return clean;
}

function isQuietHours_(now, rangeStr) {
  const m = String(rangeStr || '22-08').match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
  if (!m) return false;
  const start = parseInt(m[1], 10);
  const end = parseInt(m[2], 10);
  const hour = now.getHours();
  if (start > end) {
    return hour >= start || hour < end;
  }
  return hour >= start && hour < end;
}

// ============================================================================
// PAYLOAD ADAPTERS & LOW-LEVEL UTILITIES
// ============================================================================

function extractIncomingMessage_(raw) {
  if (!raw || typeof raw !== 'object') return null;

  // 1) Generic webhook JSON format (recommended for bridges / tests)
  if (raw.text !== undefined || raw.message !== undefined || raw.imageBase64 !== undefined) {
    const botNum = normalizeId_(getProp_('BOT_PHONE_NUMBER', ''));
    const senderId = String(raw.senderId || raw.from || raw.phone || '');
    return {
      text: String(raw.text || raw.message || ''),
      imageBase64: raw.imageBase64 ? String(raw.imageBase64) : '',
      imageMimeType: String(raw.imageMimeType || 'image/jpeg'),
      senderId: senderId,
      senderName: String(raw.senderName || raw.pushName || raw.name || senderId || 'Vecin'),
      chatId: String(raw.chatId || raw.groupId || senderId),
      isGroup: Boolean(raw.isGroup || (raw.chatId && String(raw.chatId).indexOf('@g.us') !== -1)),
      isReplyToBot: Boolean(raw.isReplyToBot),
      syncReply: Boolean(raw.syncReply),
      fromMe: Boolean(raw.fromMe) || (botNum && normalizeId_(senderId) === botNum)
    };
  }

  // 2) Meta WhatsApp Cloud API format
  const entry = raw.entry && raw.entry[0];
  const change = entry && entry.changes && entry.changes[0];
  const value = change && change.value;
  const msg = value && value.messages && value.messages[0];
  if (msg) {
    const contact = value.contacts && value.contacts[0];
    return {
      text: (msg.text && msg.text.body) || '',
      senderId: String(msg.from || ''),
      senderName: (contact && contact.profile && contact.profile.name) || String(msg.from || 'Vecin'),
      chatId: String(msg.from || ''),
      isGroup: false,
      isReplyToBot: Boolean(msg.context && msg.context.id),
      fromMe: false
    };
  }

  return null;
}

function maybeSendReply_(incoming, text) {
  if (!text || !incoming || !incoming.chatId || incoming.syncReply) return false;
  return sendExternalMessage_(incoming.chatId, text);
}

/**
 * Run once in the Apps Script editor to grant & verify MailApp quota for
 * instant Revolut Group Pocket invite alert emails.
 */
function authorizeNotifications() {
  const quota = MailApp.getRemainingDailyQuota();
  const target = getAdminNotificationEmail_();
  Logger.log('Notifications ready. Remaining MailApp quota: ' + quota + ' | Target configured: ' + Boolean(target));
  return { ok: true, remainingDailyQuota: quota, targetConfigured: Boolean(target) };
}

function getAdminNotificationEmail_() {
  const custom = getProp_('ADMIN_EMAIL', '');
  if (custom) return String(custom).trim();
  try {
    const ss = getSpreadsheet_();
    if (ss && typeof ss.getOwner === 'function') {
      const owner = ss.getOwner();
      const email = owner && typeof owner.getEmail === 'function' ? String(owner.getEmail() || '').trim() : '';
      if (email) return email;
    }
  } catch (err) {
    Logger.log('getAdminNotificationEmail_ spreadsheet owner fallback: ' + err);
  }
  try {
    if (Session && typeof Session.getEffectiveUser === 'function') {
      const user = Session.getEffectiveUser();
      if (user && typeof user.getEmail === 'function') {
        return String(user.getEmail() || '').trim();
      }
    }
  } catch (err) {
    Logger.log('ADMIN_EMAIL Script Property recommended (Session user email permission not granted).');
  }
  return '';
}

function sendAdminAlertEmail_(subject, body) {
  const to = getAdminNotificationEmail_();
  if (!to || typeof MailApp === 'undefined') return false;
  try {
    MailApp.sendEmail(to, subject, body);
    return true;
  } catch (err) {
    Logger.log('sendAdminAlertEmail_ error: ' + err);
    return false;
  }
}

function handlePocketInviteRequest_(ss, cfg, incoming, lang) {
  const maskedUid = maskUserId_(incoming.senderId);
  const cache = CacheService.getScriptCache();
  const dedupeKey = 'pocket_req_' + maskedUid;

  if (!cache.get(dedupeKey)) {
    cache.put(dedupeKey, '1', 600);
    const proSheet = ss.getSheetByName(SHEET_TABS.PROACTIV);
    if (proSheet) {
      proSheet.appendRow([
        new Date(),
        'Cerere_Group_Pocket',
        incoming.senderName + ' (' + maskedUid + '): ' + String(incoming.text || '').slice(0, 140),
        incoming.chatId || 'Chat'
      ]);
    }
    const emailSubject = '🐾 [Mișu] Cerere invitație Revolut Group Pocket: ' + incoming.senderName;
    const emailBody = [
      'Un vecin a cerut invitație în Group Pocket-ul Revolut al lui Mișu:',
      '',
      'Nume WhatsApp: ' + incoming.senderName,
      'Telefon / ID: ' + (incoming.senderId || '(necunoscut)'),
      'Mesaj: ' + String(incoming.text || ''),
      '',
      'Pași rapizi în aplicația Revolut:',
      '1. Salvează numărul de mai sus în agendă (dacă nu îl ai deja).',
      '2. Deschide Revolut -> Home -> Group Pocket „Mișu” -> Members -> Add -> Invite.',
      '3. Dacă nu apare, cere-i @revtag-ul sau verifică Profile -> Privacy -> Make me discoverable.'
    ].join('\n');
    sendAdminAlertEmail_(emailSubject, emailBody);
  }

  if (lang === 'en') {
    return 'Mișu\'s piggy bank is private in a Revolut Group Pocket, and I notified the admin about your access request! Share your Revolut tag (@revtag) and phone number (here or via DM) and enable Profile → Privacy → Make me discoverable in Revolut so they can invite you.';
  }
  return 'Pușculița lui Mișu este privată, în Revolut Group Pocket, și am anunțat administratorul că vrei acces! Scrie aici sau trimite-i în privat tag-ul tău Revolut (@revtag) + numărul de telefon și activează în Revolut Profile → Privacy → Make me discoverable ca să îți poată trimite invitația.';
}

function sendExternalMessage_(chatId, text) {
  const apiUrl = getProp_('WHATSAPP_API_URL', '');
  if (!apiUrl) return false;
  const token = getProp_('WHATSAPP_TOKEN', '');
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  try {
    UrlFetchApp.fetch(apiUrl, {
      method: 'post',
      contentType: 'application/json',
      headers: headers,
      payload: JSON.stringify({ chatId: chatId, to: chatId, text: text }),
      muteHttpExceptions: true
    });
    return true;
  } catch (err) {
    Logger.log('sendExternalMessage_ error: ' + err);
    return false;
  }
}

function hasExplicitSharedStockMention_(text) {
  const s = stripDiacritics_(String(text || '').toLowerCase());
  if (/\b(de\s+acasa|din\s+casa\s+mea|de\s+la\s+mine|banii\s+mei|bani\s+proprii|brought\s+from\s+home)\b/.test(s)) {
    return false;
  }
  return /\b(stoc|stocul|rezerva|rezervei|cutia|cutie|dulap|din\s+casa(?:\s+scarii)?|la\s+scara|de\s+pe\s+scara|shared\s+stock|from\s+stock|from\s+house)\b/.test(s);
}

function normalizePaymentSource_(val) {
  const s = stripDiacritics_(String(val || '').toLowerCase());
  if (s.indexOf('propri') !== -1 || s.indexOf('personal') !== -1 || s.indexOf('buzunar') !== -1 || s.indexOf('de la mine') !== -1 || s.indexOf('de acasa') !== -1 || s.indexOf('acasa') !== -1 || s.indexOf('meu') !== -1 || s.indexOf('own') !== -1 || s.indexOf('home') !== -1) {
    return 'Bani_Proprii';
  }
  if (s.indexOf('casa') !== -1 || s.indexOf('stoc') !== -1 || s.indexOf('rezerv') !== -1 || s.indexOf('cuti') !== -1 || s.indexOf('dulap') !== -1 || s.indexOf('scara') !== -1 || s.indexOf('stock') !== -1) {
    return 'Din_Casa';
  }
  return 'Bani_Proprii';
}

function extractBowlFoodMention_(text) {
  const norm = stripDiacritics_(String(text || '')).toLowerCase();
  if (!norm || /\b(nu are|fara|gol|goala|terminat|lipseste|mancat tot)\b/.test(norm)) {
    return null;
  }
  const hasBowlContext = /\b(in castron|castronul|in bol|bolul)\b/.test(norm) ||
    /\bare\s+(?:deja\s+)?(?:pateu|plic|plicuri|bobite|bobitze|boabe|conserva|mancare|hrana|papa|papica)\b/.test(norm);
  if (!hasBowlContext) return null;
  if (/\bpateu\b/.test(norm)) return 'Pateu';
  if (/\bconserva\b/.test(norm)) return 'Conserva';
  if (/\b(bobite|bobitze|boabe)\b/.test(norm)) return 'Bobite_Kg';
  if (/\b(plic|plicuri|mancare|hrana|papa|papica)\b/.test(norm)) return 'Plicuri';
  return null;
}

function normalizeFoodType_(val) {
  const s = stripDiacritics_(String(val || '').toLowerCase());
  if (s.indexOf('bob') !== -1 || s.indexOf('boab') !== -1 || s.indexOf('kib') !== -1 || s.indexOf('uscat') !== -1) {
    return 'Bobite_Kg';
  }
  if (s.indexOf('apa') !== -1 || s.indexOf('apica') !== -1 || s.indexOf('apita') !== -1 || s.indexOf('water') !== -1) {
    return 'Apa';
  }
  if (s.indexOf('pate') !== -1) {
    return 'Pateu';
  }
  if (s.indexOf('conserv') !== -1 || s.indexOf('tinned') !== -1 || /\bcan\b/.test(s)) {
    return 'Conserva';
  }
  if (s.indexOf('plic') !== -1 || s.indexOf('pouch') !== -1 || s.indexOf('umed') !== -1) {
    return 'Plicuri';
  }
  return val ? String(val).trim() : 'Altceva';
}

function getSpreadsheet_() {
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  const id = getProp_('SHEET_ID', '');
  if (id && id !== 'ID_FISIER_MISU') {
    return SpreadsheetApp.openById(id);
  }
  throw new Error('No bound Spreadsheet found and SHEET_ID Script Property is not set.');
}

function getProp_(key, fallback) {
  const v = PropertiesService.getScriptProperties().getProperty(key);
  return v !== null && v !== undefined && v !== '' ? v : fallback;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function toBool_(v, fallback) {
  if (typeof v === 'boolean') return v;
  if (v === undefined || v === null || v === '') return fallback;
  const s = String(v).trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'da' || s === 'yes') return true;
  if (s === 'false' || s === '0' || s === 'nu' || s === 'no') return false;
  return fallback;
}

function toNumber_(v, fallback) {
  const n = Number(v);
  return isNaN(n) ? fallback : n;
}

function parseDate_(v) {
  if (v instanceof Date && !isNaN(v.getTime())) return v;
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function formatDate_(d) {
  const dt = parseDate_(d);
  if (!dt) return String(d || '');
  return Utilities.formatDate(dt, Session.getScriptTimeZone() || 'Europe/Bucharest', 'yyyy-MM-dd');
}

// ============================================================================
// CACHE & SHORT CONVERSATION MEMORY HELPERS
// ============================================================================

function getCacheValue_(key) {
  try {
    if (typeof CacheService === 'undefined') return null;
    return CacheService.getScriptCache().get(key);
  } catch (err) {
    return null;
  }
}

function putCacheValue_(key, val, ttlSeconds) {
  try {
    if (typeof CacheService === 'undefined') return;
    CacheService.getScriptCache().put(key, String(val), ttlSeconds || 600);
  } catch (err) {
    // Cache is optional optimization; ignore quota errors silently
  }
}

function getRecentChatHistory_(chatId, isGroup, cfg) {
  if (!chatId) return [];
  const raw = getCacheValue_('hist_' + normalizeId_(chatId));
  if (!raw) return [];
  try {
    const turns = JSON.parse(raw);
    if (!Array.isArray(turns)) return [];
    const maxTurns = (isGroup && toBool_(cfg.context_grup_scurt, true)) ? 2 : 3;
    const sliced = turns.slice(-maxTurns);
    const out = [];
    for (let i = 0; i < sliced.length; i++) {
      if (sliced[i].u) out.push({ role: 'user', parts: [{ text: sliced[i].u }] });
      if (sliced[i].b) out.push({ role: 'model', parts: [{ text: sliced[i].b }] });
    }
    return out;
  } catch (err) {
    return [];
  }
}

function appendChatHistory_(chatId, userText, botReply, isGroup, cfg) {
  if (!chatId || !userText || !botReply) return;
  const key = 'hist_' + normalizeId_(chatId);
  const maxTurns = (isGroup && toBool_(cfg.context_grup_scurt, true)) ? 2 : 3;
  let turns = [];
  const raw = getCacheValue_(key);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) turns = parsed;
    } catch (err) {
      turns = [];
    }
  }
  turns.push({
    u: String(userText).slice(0, 180),
    b: String(botReply).slice(0, 180)
  });
  putCacheValue_(key, JSON.stringify(turns.slice(-maxTurns)), 600);
}

// ============================================================================
// GROUP PHOTO QUOTA, COOLDOWN & ALBUM BURST DEBOUNCE
// ============================================================================

function checkGroupPhotoGate_(cfg) {
  const nowMs = new Date().getTime();
  const todayStr = formatDate_(new Date(nowMs));
  const maxDaily = toNumber_(cfg.max_poze_grup_zi, 6);
  const lastDate = getProp_('PHOTO_LAST_DATE', '');
  const countToday = lastDate === todayStr ? toNumber_(getProp_('PHOTO_COUNT_TODAY', '0'), 0) : 0;

  if (maxDaily <= 0 || countToday >= maxDaily) {
    return { allowed: false, reason: 'max_poze_grup_zi_reached' };
  }

  const cooldownMin = toNumber_(cfg.cooldown_poze_min, 10);
  const lastCommentTs = toNumber_(getProp_('PHOTO_LAST_COMMENT_TS', '0'), 0);
  if (lastCommentTs > 0 && (nowMs - lastCommentTs) < cooldownMin * 60000) {
    return { allowed: false, reason: 'photo_cooldown_active' };
  }

  // 45-second album burst debounce prevents checking 4 consecutive photos in one upload
  if (getCacheValue_('photo_burst_lock') !== null) {
    return { allowed: false, reason: 'photo_burst_debounce' };
  }
  putCacheValue_('photo_burst_lock', '1', 45);
  return { allowed: true };
}

function markGroupPhotoCommented_() {
  const nowMs = new Date().getTime();
  const todayStr = formatDate_(new Date(nowMs));
  const lastDate = getProp_('PHOTO_LAST_DATE', '');
  const countToday = lastDate === todayStr ? toNumber_(getProp_('PHOTO_COUNT_TODAY', '0'), 0) : 0;
  setProp_('PHOTO_LAST_DATE', todayStr);
  setProp_('PHOTO_COUNT_TODAY', String(countToday + 1));
  setProp_('PHOTO_LAST_COMMENT_TS', String(nowMs));
}

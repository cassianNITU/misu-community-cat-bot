const fs = require('fs');
const vm = require('vm');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');

// ============================================================================
// In-Memory Google Apps Script Mock Environment
// ============================================================================
function createGasEnv(options = {}) {
  let currentNow = new Date(options.startTime || '2026-12-08T12:00:00');
  const scriptProps = Object.assign({
    GEMINI_API_KEY: 'test-gemini-key',
    WHATSAPP_API_URL: 'https://wa-bridge.example/send',
    GROUP_CHAT_ID: '120363000000@g.us',
    BOT_PHONE_NUMBER: '40799888777',
    WEBHOOK_VERIFY_TOKEN: 'verify-123'
  }, options.props || {});

  const cacheStore = {};
  const urlCalls = [];
  const sentEmails = [];
  let sheetReadCount = 0;

  let geminiResponder = options.geminiResponder || (() => ({
    intent: 'STATUS',
    actiune_confirmata: false,
    reply: 'Miau, totul e bine!'
  }));

  class MockRange {
    constructor(sheet, r, c, numR, numC) {
      this.sheet = sheet;
      this.r = r;
      this.c = c;
      this.numR = numR;
      this.numC = numC;
    }
    getValues() {
      sheetReadCount++;
      const out = [];
      for (let i = 0; i < this.numR; i++) {
        const row = [];
        for (let j = 0; j < this.numC; j++) {
          const rr = this.sheet._rows[this.r - 1 + i] || [];
          row.push(rr[this.c - 1 + j] !== undefined ? rr[this.c - 1 + j] : '');
        }
        out.push(row);
      }
      return out;
    }
    setValues(vals) {
      for (let i = 0; i < vals.length; i++) {
        const rowIdx = this.r - 1 + i;
        while (this.sheet._rows.length <= rowIdx) this.sheet._rows.push([]);
        for (let j = 0; j < vals[i].length; j++) {
          this.sheet._rows[rowIdx][this.c - 1 + j] = vals[i][j];
        }
      }
      return this;
    }
    setValue(v) {
      return this.setValues([[v]]);
    }
    setFontWeight() { return this; }
    setBackground() { return this; }
  }

  class MockSheet {
    constructor(name, sheetId) {
      this.name = name;
      this.sheetId = sheetId || Math.floor(Math.random() * 900000) + 100000;
      this._rows = [];
    }
    getName() { return this.name; }
    getSheetId() { return this.sheetId; }
    getLastRow() { return this._rows.length; }
    getLastColumn() {
      return this._rows.reduce((m, r) => Math.max(m, r.length), 0);
    }
    appendRow(arr) {
      this._rows.push(arr.slice());
      return this;
    }
    deleteRow(rowNum1Based) {
      this._rows.splice(rowNum1Based - 1, 1);
    }
    getDataRange() {
      const lr = Math.max(1, this.getLastRow());
      const lc = Math.max(1, this.getLastColumn());
      return new MockRange(this, 1, 1, lr, lc);
    }
    getRange(r, c, numR = 1, numC = 1) {
      return new MockRange(this, r, c, numR, numC);
    }
  }

  class MockSpreadsheet {
    constructor(id) {
      this.id = id;
      this.sheets = {};
      this.viewers = [];
    }
    getId() { return this.id; }
    getOwner() { return { getEmail: () => 'trezorier@example.com' }; }
    getUrl() { return 'https://docs.google.com/spreadsheets/d/' + this.id + '/edit'; }
    getSheetByName(name) { return this.sheets[name] || null; }
    insertSheet(name) {
      const s = new MockSheet(name);
      this.sheets[name] = s;
      return s;
    }
    deleteSheet(sheet) {
      if (!sheet) return;
      const name = typeof sheet.getName === 'function' ? sheet.getName() : String(sheet);
      delete this.sheets[name];
    }
    addViewers(arr) { this.viewers.push(...arr); }
  }

  const ss = new MockSpreadsheet('MOCK_SHEET_123');
  const triggers = [];

  const RealDate = Date;
  function MockDate(...args) {
    if (args.length === 0) return new RealDate(currentNow.getTime());
    return new RealDate(...args);
  }
  MockDate.now = () => currentNow.getTime();
  MockDate.parse = RealDate.parse;
  MockDate.UTC = RealDate.UTC;
  MockDate.prototype = RealDate.prototype;

  const ctx = {
    Date: MockDate,
    console,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    encodeURIComponent,
    isNaN,
    parseInt,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      openById: () => ss
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k in scriptProps ? scriptProps[k] : null),
        setProperty: (k, v) => { scriptProps[k] = String(v); },
        deleteProperty: (k) => { delete scriptProps[k]; }
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => {
          const entry = cacheStore[k];
          if (!entry) return null;
          if (currentNow.getTime() > entry.exp) {
            delete cacheStore[k];
            return null;
          }
          return entry.val;
        },
        put: (k, v, ttl = 600) => {
          cacheStore[k] = { val: String(v), exp: currentNow.getTime() + ttl * 1000 };
        }
      })
    },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => {},
        releaseLock: () => {}
      })
    },
    Session: {
      getScriptTimeZone: () => 'Europe/Bucharest',
      getEffectiveUser: () => ({ getEmail: () => 'trezorier@example.com' })
    },
    MailApp: {
      getRemainingDailyQuota: () => 100,
      sendEmail: (to, subject, body) => {
        sentEmails.push({ to, subject, body });
      }
    },
    Utilities: {
      sleep: () => {},
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      computeDigest: (_alg, str) => Array.from(require('crypto').createHash('sha256').update(String(str)).digest()),
      formatDate: (d, tz, fmt) => {
        const dt = d instanceof RealDate ? d : new RealDate(d);
        const pad = (n) => String(n).padStart(2, '0');
        const map = {
          yyyy: dt.getFullYear(),
          MM: pad(dt.getMonth() + 1),
          dd: pad(dt.getDate()),
          HH: pad(dt.getHours()),
          mm: pad(dt.getMinutes()),
          ss: pad(dt.getSeconds())
        };
        return fmt.replace(/yyyy|MM|dd|HH|mm|ss/g, (k) => map[k]);
      }
    },
    ContentService: {
      MimeType: { JSON: 'JSON', TEXT: 'TEXT' },
      createTextOutput: (txt) => ({
        _text: txt,
        setMimeType() { return this; },
        getContent() { return this._text; }
      })
    },
    UrlFetchApp: {
      fetch: (url, opts) => {
        urlCalls.push({ url, opts });
        if (url.includes('generativelanguage.googleapis.com')) {
          const body = JSON.parse(opts.payload);
          const lastPart = body.contents[body.contents.length - 1];
          const userMsg = lastPart.parts[0].text;
          const aiObj = geminiResponder(userMsg, body);
          return {
            getResponseCode: () => 200,
            getContentText: () => JSON.stringify({
              candidates: [{ content: { parts: [{ text: JSON.stringify(aiObj) }] } }]
            })
          };
        }
        return { getResponseCode: () => 200, getContentText: () => '{"ok":true}' };
      }
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' },
      Permission: { VIEW: 'VIEW' },
      getFileById: () => ({
        _sharing: null,
        setSharing(a, p) { this._sharing = [a, p]; }
      })
    },
    ScriptApp: {
      WeekDay: { SUNDAY: 'SUNDAY' },
      getProjectTriggers: () => triggers.slice(),
      deleteTrigger: (t) => {
        const idx = triggers.indexOf(t);
        if (idx !== -1) triggers.splice(idx, 1);
      },
      newTrigger: (fn) => ({
        _fn: fn,
        timeBased() { return this; },
        onWeekDay() { return this; },
        atHour() { return this; },
        create() {
          const t = { getHandlerFunction: () => fn };
          triggers.push(t);
          return t;
        }
      })
    },
    Logger: { log: () => {} }
  };

  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT_DIR, 'Code.gs'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT_DIR, 'extras', 'auto_viewer_access.gs'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT_DIR, 'extras', 'cleanup_stale_data.gs'), 'utf8'), ctx);

  return {
    ctx,
    ss,
    scriptProps,
    urlCalls,
    sentEmails,
    triggers,
    setNow: (isoOrDate) => { currentNow = new RealDate(isoOrDate); },
    advanceMinutes: (m) => { currentNow = new RealDate(currentNow.getTime() + m * 60000); },
    advanceHours: (h) => { currentNow = new RealDate(currentNow.getTime() + h * 3600000); },
    advanceDays: (d) => { currentNow = new RealDate(currentNow.getTime() + d * 86400000); },
    setGeminiResponder: (fn) => { geminiResponder = fn; },
    geminiCallCount: () => urlCalls.filter(c => c.url.includes('generativelanguage.googleapis.com')).length,
    waPushCount: () => urlCalls.filter(c => c.url.includes('wa-bridge.example')).length,
    getSheetReadCount: () => sheetReadCount,
    post: (obj, params = {}) => {
      const res = ctx.doPost({ parameter: params, postData: { contents: JSON.stringify(obj) } });
      return JSON.parse(res.getContent());
    }
  };
}

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

// ============================================================================
// STRESS TEST SUITE
// ============================================================================
const failures = [];
function runTest(name, fn) {
  try {
    fn();
    console.log('PASS:', name);
  } catch (e) {
    console.error('FAIL:', name, '->', e.stack || e.message);
    failures.push({ name, error: e.message });
  }
}

runTest('1. setupSheets initializes 7 tabs idempotently (no Donatii_Bani)', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();
  env.ctx.setupSheets();
  const expectedTabs = ['Config', 'Jurnal_Hranire', 'Stoc_Hrana', 'Vizite_Vet', 'Tratamente_Vet', 'Limite_Zi', 'Jurnal_Proactiv'];
  for (const t of expectedTabs) {
    assert(env.ss.getSheetByName(t) !== null, 'Missing tab ' + t);
  }
  assert(env.ss.getSheetByName('Donatii_Bani') === null, 'Donatii_Bani tab must not be created');
  assert(env.ss.getSheetByName('Stoc_Hrana').getLastRow() === 3, 'Stoc_Hrana should have header + 2 rows');
  assert(env.ss.getSheetByName('Jurnal_Hranire').getRange(1, 6, 1, 1).getValues()[0][0] === 'Sursa_Hrana', 'Jurnal_Hranire col 6 header must be Sursa_Hrana');
  assert(env.ss.getSheetByName('Config').getLastRow() === 32, 'Config should have header + 31 keys, got ' + env.ss.getSheetByName('Config').getLastRow());
});

runTest('2. 0-token group noise flood (500 messages without mention -> 0 Gemini calls)', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();
  for (let i = 0; i < 500; i++) {
    const r = env.post({
      text: 'Salut vecini, cine a parcat pe locul ' + i + '? (comisura / amisulpride)',
      senderId: '40711110' + (i % 50),
      senderName: 'Vecin ' + i,
      isGroup: true,
      isReplyToBot: false
    });
    assert(r.ignored === true && r.reason === 'group_no_mention_or_reply', 'Expected ignored at i=' + i);
  }
  assert(env.geminiCallCount() === 0, 'Gemini calls must be 0, got ' + env.geminiCallCount());
});

runTest('3. Mention variants + reply-to-bot + self-loop protection', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();
  const variants = ['misu', 'Misu', 'mișu', 'Mișu', 'mishu', 'Mishu', 'MIȘU?', '@mishu,'];
  for (let i = 0; i < variants.length; i++) {
    const r = env.post({
      text: 'Ce face ' + variants[i] + ' azi?',
      senderId: '4072222000' + i,
      isGroup: true
    });
    assert(r.ok === true && !r.ignored, 'Variant should trigger bot: ' + variants[i]);
  }
  const replyRes = env.post({ text: 'A mâncat bine?', senderId: '40722220999', isGroup: true, isReplyToBot: true });
  assert(replyRes.ok === true && !replyRes.ignored, 'Reply to bot should pass');

  const before = env.geminiCallCount();
  const selfRes = env.post({ text: 'misu test', senderId: '40799888777', isGroup: true });
  assert(selfRes.ignored === true && env.geminiCallCount() === before, 'Bot own phone must be ignored');
});

runTest('4. Long off-topic filter (0 tokens) vs long on-topic', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();
  const longNoise = 'A'.repeat(300) + ' discutie despre factura la intretinere si liftul scarii B.';
  const resNoise = env.post({ text: longNoise, senderId: '40733333333', isGroup: false });
  assert(resNoise.ignored === true && resNoise.reason === 'long_offtopic', 'Long off-topic should be blocked');
  assert(env.geminiCallCount() === 0, 'Long off-topic must use 0 Gemini calls');

  const longOnTopic = 'Buna seara, am trecut pe la scara si voiam sa va spun ca ' + 'x '.repeat(130) + ' i-am cumparat hrana si plicuri pentru pisoi.';
  const resOnTopic = env.post({ text: longOnTopic, senderId: '40733333333', isGroup: false });
  assert(!resOnTopic.ignored && env.geminiCallCount() === 1, 'Long on-topic should reach Gemini');
});

runTest('5. Daily per-user limit (12/day) enforced in Limite_Zi & cached fast-path', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();
  for (let i = 1; i <= 15; i++) {
    const r = env.post({ text: 'misu status #' + i, senderId: '0744444444', senderName: 'Maria', isGroup: false });
    if (i <= 12) {
      assert(!r.ignored, 'Message ' + i + ' should be allowed');
    } else {
      assert(r.ignored === true && r.reason === 'daily_limit_exceeded', 'Message ' + i + ' should be rate-limited');
    }
  }
  assert(env.geminiCallCount() === 12, 'Exactly 12 Gemini calls allowed, got ' + env.geminiCallCount());
  env.advanceDays(1);
  const nextDay = env.post({ text: 'misu status next day', senderId: '+40744444444', isGroup: false });
  assert(!nextDay.ignored && env.geminiCallCount() === 13, 'Limit should reset next day even with +40 format');
});

runTest('6. HRANIRE: confirmed vs question + 15-min anti-duplicate + 3 payment sources', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  env.setGeminiResponder(() => ({ intent: 'HRANIRE', actiune_confirmata: false, reply: 'Încă nu a mâncat.' }));
  env.post({ text: 'A mâncat Mișu?', senderId: '0711111111', senderName: 'Ana', isGroup: false });
  assert(env.ss.getSheetByName('Jurnal_Hranire').getLastRow() === 1, 'Question must not log feeding');

  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Plicuri', cantitate: 1, sursa_plata: 'Din_Casa', reply: 'Notat!'
  }));
  env.post({ text: 'I-am dat un plic din casă', senderId: '0711111111', senderName: 'Ana', isGroup: false });
  assert(env.ss.getSheetByName('Jurnal_Hranire').getLastRow() === 2, 'Confirmed feeding logged');
  assert(env.ctx.getStockMap_(env.ss).Plicuri === 9, 'Plicuri should decrement to 9');

  env.advanceMinutes(5);
  const dupRes = env.post({ text: 'I-am dat și eu un plic', senderId: '0722222222', senderName: 'Vlad', isGroup: false });
  assert(env.ss.getSheetByName('Jurnal_Hranire').getLastRow() === 2, 'Duplicate within 15 min blocked');
  assert(env.ctx.getStockMap_(env.ss).Plicuri === 9, 'Stock unchanged on duplicate');
  assert(dupRes.reply.includes('Ana'), 'Should mention who fed Misu recently: ' + dupRes.reply);

  env.advanceMinutes(11);
  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Plicuri', cantitate: 2, sursa_plata: 'Bani_Proprii', reply: 'Mulțumim!'
  }));
  env.post({ text: 'I-am dat 2 plicuri din banii mei', senderId: '0722222222', senderName: 'Vlad', isGroup: false });
  assert(env.ss.getSheetByName('Jurnal_Hranire').getLastRow() === 3, 'Feeding after 16 min allowed');
  assert(env.ctx.getStockMap_(env.ss).Plicuri === 9, 'Bani_Proprii must not decrement shared stock');
});

runTest('7. Group Pocket access guidance & stock purchase without money ledger', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  // Asking about donations/Revolut/Pocket routes to Group Pocket access guidance with @revtag request & zero personal links
  env.setGeminiResponder(() => ({ intent: 'CERERE_POCKET', actiune_confirmata: false, reply: 'Scrie @revtag-ul tău!' }));
  const donRes = env.post({ text: 'Mișu, cum donez? Aveți Revolut?', senderId: '0755555555', senderName: 'Elena', isGroup: true });
  assert(donRes.reply.includes('@revtag') && donRes.reply.includes('Make me discoverable'), 'Must ask for @revtag & discoverable: ' + donRes.reply);
  assert(!donRes.reply.includes('revolut.me') && !donRes.reply.includes('Ion Popescu'), 'Must not leak personal Revolut links/holders: ' + donRes.reply);

  // Stock purchase updates Stoc_Hrana without tracking money
  env.setGeminiResponder(() => ({
    intent: 'CUMPARATURA', actiune_confirmata: true, tip_hrana: 'Bobite_Kg', cantitate: 2, reply: 'Am adăugat în stoc!'
  }));
  const buyRes = env.post({ text: 'Am cumpărat 2kg bobițe pentru stoc', senderId: '0755555555', senderName: 'Elena', isGroup: false });
  assert(buyRes.ok === true && env.ctx.getStockMap_(env.ss).Bobite_Kg === 4, 'Bobite_Kg should increase 2 -> 4');
});

runTest('8. VIZITA_VET & TRATAMENT_VET lifecycle', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  env.setGeminiResponder(() => ({
    intent: 'VIZITA_VET', actiune_confirmata: true, motiv_vet: 'Vaccin anual', data_vet: '2026-12-09', clinica_vet: 'VetPlus', status_vet: 'Programata', cost_estimat_ron: 120, reply: 'Programat!'
  }));
  env.post({ text: 'Programare vet mâine la VetPlus', senderId: '0700000000', senderName: 'Ion', isGroup: false });
  assert(env.ss.getSheetByName('Vizite_Vet').getLastRow() === 2, 'Vet visit row created');

  env.setGeminiResponder(() => ({
    intent: 'TRATAMENT_VET', actiune_confirmata: true, nume_tratament: 'Picaturi ochi', reply: 'Bifat!'
  }));
  env.post({ text: 'I-am pus picăturile în ochi', senderId: '0712345678', senderName: 'Ana', isGroup: false });
  env.advanceHours(24);
  env.post({ text: 'I-am pus din nou picaturile', senderId: '0722222222', senderName: 'Vlad', isGroup: false });
  assert(env.ss.getSheetByName('Tratamente_Vet').getLastRow() === 2, 'Existing active treatment updated, not duplicated');
  assert(env.ss.getSheetByName('Tratamente_Vet').getRange(2, 7).getValues()[0][0] === 'Vlad', 'Last admin should be Vlad');
});

runTest('9. Zero-AI Google Form stress (50 submissions, 0 Gemini calls) + Group sync notice', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();
  env.ctx.onFormSubmit({
    namedValues: {
      'Nume / Apartament': ['Ion Ap 12'],
      'Tip acțiune': ['Cumparatura stoc'],
      'Tip hrană / Detalii': ['Plicuri'],
      'Cantitate': ['10'],
      'Sursa hranei': ['Din_Casa'],
      'Telefon / ID': ['40700000000']
    }
  });
  for (let i = 0; i < 49; i++) {
    env.advanceMinutes(20);
    env.ctx.onFormSubmit({
      namedValues: {
        'Nume / Apartament': ['Vecin ' + i],
        'Tip acțiune': [i % 2 === 0 ? 'Hranire confirmata' : 'Tratament vet'],
        'Tip hrană / Detalii': [i % 2 === 0 ? 'Plicuri' : 'Vitamine'],
        'Cantitate': ['1'],
        'Sursa hranei': ['Din_Casa'],
        'Telefon / ID': ['0711111111']
      }
    });
  }
  assert(env.geminiCallCount() === 0, 'Zero-AI mode must make 0 Gemini calls');
  assert(env.ctx.getStockMap_(env.ss).Plicuri >= 10, 'Initial stock purchase of 10 pouches should persist across feedings');
  assert(env.ss.getSheetByName('Jurnal_Hranire').getLastRow() === 26, '25 form feedings + header');
  // 12:00 -> +49*20m (04:20 next day): 30 submissions in 12:00..21:59 push to group, 20 in quiet hours (22-08) are suppressed
  assert(env.waPushCount() === 30, 'Expected 30 active-hour group sync notices (20 suppressed in 22-08 quiet hours), got ' + env.waPushCount());
});

runTest('10. Proactive group alerts: quiet hours, min hours, daily cap, & feeding watchdog', () => {
  const env = createGasEnv({ startTime: '2026-12-08T12:00:00' });
  env.ctx.setupSheets();

  // Log one feeding at 12:00 and keep stock healthy
  env.ctx.handleConfirmedFeeding_(env.ss, env.ctx.loadConfig_(env.ss), {
    senderId: '0711111111', senderName: 'Ana', foodType: 'Plicuri', quantity: 1, paymentSource: 'Din_Casa', channel: 'Chat'
  });

  // +6h (18:00) -> nothing to announce (watchdog threshold is 12h)
  env.advanceHours(6);
  let res = env.ctx.verificaSiAnuntaPeGrup();
  assert(res.sent === false && res.reason === 'nothing_to_announce', '6h since meal should not trigger watchdog');

  // Quiet hours at 23:30
  env.setNow('2026-12-08T23:30:00');
  res = env.ctx.verificaSiAnuntaPeGrup();
  assert(res.sent === false && res.reason === 'quiet_hours', '23:30 must be quiet hours');

  // 08:05 next day (~20h since 12:00 meal) -> watchdog fires ONCE per episode!
  env.setNow('2026-12-09T08:05:00');
  res = env.ctx.verificaSiAnuntaPeGrup();
  assert(res.sent === true && res.message.includes('plecat la plimbare'), 'Watchdog should alert after >=12h: ' + res.message);

  // +2h (10:05) -> blocked by Min_Ore_Intre_Proactive=6
  env.setNow('2026-12-09T10:05:00');
  res = env.ctx.verificaSiAnuntaPeGrup();
  assert(res.sent === false && res.reason === 'min_ore_intre_proactive_not_elapsed', 'Must respect 6h gap');

  // +6h05m (14:10) with healthy stock -> watchdog does NOT spam twice for same meal!
  env.setNow('2026-12-09T14:10:00');
  res = env.ctx.verificaSiAnuntaPeGrup();
  assert(res.sent === false && res.reason === 'nothing_to_announce', 'Watchdog must fire only once per feeding episode');

  // Drop stock below threshold -> sends #2
  env.ctx.adjustStock_(env.ss, 'Plicuri', -8, 'Test');
  res = env.ctx.verificaSiAnuntaPeGrup();
  assert(res.sent === true, '14:10 should send #2 for low stock');

  // 21:00 -> blocked by Max_Proactive_Grup_Zi=2
  env.setNow('2026-12-09T21:00:00');
  res = env.ctx.verificaSiAnuntaPeGrup();
  assert(res.sent === false && res.reason === 'max_proactive_grup_zi_reached', 'Max 2/day enforced');

  // Next day 09:00 -> resets daily cap and sends
  env.setNow('2026-12-10T09:00:00');
  res = env.ctx.verificaSiAnuntaPeGrup();
  assert(res.sent === true, 'Next day should send again');
});

runTest('11. curataDateNerelevante: adversarial config & high-volume cleanup preserves Vizite_Vet', () => {
  const env = createGasEnv({ startTime: '2026-12-08T12:00:00' });
  env.ctx.setupSheets();

  const cfgSheet = env.ss.getSheetByName('Config');
  const cfgData = cfgSheet.getDataRange().getValues();
  for (let r = 1; r < cfgData.length; r++) {
    const k = String(cfgData[r][0]).toLowerCase();
    if (k === 'retentie_jurnal_zile' || k === 'sterge_neconfirmate_zile') cfgSheet.getRange(r + 1, 2).setValue(0);
    if (k === 'pastreaza_istoric_medical') cfgSheet.getRange(r + 1, 2).setValue('FALSE');
  }

  const now = new Date('2026-12-08T12:00:00').getTime();
  const hr = env.ss.getSheetByName('Jurnal_Hranire');
  for (let i = 0; i < 500; i++) {
    let ageDays = 1;
    let conf = 'TRUE';
    if (i < 250) { ageDays = 100; conf = 'TRUE'; }
    else if (i < 400) { ageDays = 10; conf = 'FALSE'; }
    hr.appendRow([new Date(now - ageDays * 86400000), 'u' + i, 'N', 'Plicuri', 1, 'Din_Casa', conf, 'Chat', '']);
  }

  const vet = env.ss.getSheetByName('Vizite_Vet');
  for (let i = 0; i < 50; i++) {
    vet.appendRow(['VET-' + i, '2025-01-01', 'Control', 'Clinica', 0, 'Efectuata', 'Ion', '']);
  }

  const stats = env.ctx.curataDateNerelevante();
  assert(stats.deletedFeeding === 400, 'Expected 400 deleted from Jurnal_Hranire, got ' + stats.deletedFeeding);
  assert(hr.getLastRow() === 101, '100 recent rows + header should remain, got ' + hr.getLastRow());
  assert(vet.getLastRow() === 51, 'ALL 50 Vizite_Vet rows MUST be preserved');

  const url = env.ctx.configurePublicViewerAccess();
  assert(url.includes('MOCK_SHEET_123'), 'configurePublicViewerAccess works');
  env.ctx.installCleanupTrigger();
  env.ctx.installCleanupTrigger();
  assert(env.triggers.length === 1, 'installCleanupTrigger must be idempotent');
  const cleanupStats = env.ctx.runStaleDataCleanup();
  assert(cleanupStats.deletedFeeding === 0, 'Second cleanup is clean');
});

runTest('12. Edge cases: malformed JSON, Meta WhatsApp Cloud API payload, doGet challenge, Bobite_Kg meals', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  const badRes = JSON.parse(env.ctx.doPost({ postData: { contents: '{broken json' } }).getContent());
  assert(badRes.ok === false, 'Bad JSON should return ok:false cleanly');

  const getRes = env.ctx.doGet({ parameter: { 'hub.mode': 'subscribe', 'hub.verify_token': 'verify-123', 'hub.challenge': 'CHALLENGE_OK' } });
  assert(getRes.getContent() === 'CHALLENGE_OK', 'doGet challenge verification failed');

  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Bobite_Kg', cantitate: 1, sursa_plata: 'Din_Casa', reply: 'Notat bobițe!'
  }));
  const metaPayload = {
    entry: [{
      changes: [{
        value: {
          contacts: [{ profile: { name: 'Ioana' } }],
          messages: [{ from: '40766666666', text: { body: 'I-am dat bobițe din stoc lui Mișu' } }]
        }
      }]
    }]
  };
  const metaRes = env.post(metaPayload);
  assert(metaRes.ok === true, 'Meta Cloud API payload should succeed');
  const stockAfter = env.ctx.getStockMap_(env.ss).Bobite_Kg;
  assert(stockAfter === 1.92, 'Bobite_Kg 1 portion should deduct 0.08 kg (2 -> 1.92), got ' + stockAfter);
});

runTest('13. Romanian slang/typos & forced RO diacritics', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  const roTerms = ['mancare', 'mâncare', 'hrana', 'hrană', 'papa', 'bobite', 'bobitze', 'bobițe', 'conserva', 'conservă', 'sominic', 'somnic', 'vet', 'vetrinar', 'veterinar', 'doctor'];
  for (const term of roTerms) {
    assert(env.ctx.hasRelevantKeywords_('Salutare vecini, text lung fara legatura aparenta ' + 'x'.repeat(250) + ' ' + term) === true, 'Keyword must pass: ' + term);
  }

  assert(env.ctx.normalizeFoodType_('conserva') === 'Conserva', 'conserva -> Conserva');
  assert(env.ctx.normalizeFoodType_('pateu') === 'Pateu', 'pateu -> Pateu');
  assert(env.ctx.normalizeFoodType_('bobitze') === 'Bobite_Kg', 'bobitze -> Bobite_Kg');
  assert(env.ctx.normalizeFoodType_('apică') === 'Apa', 'apică -> Apa');

  let capturedPrompt = '';
  env.setGeminiResponder((_, body) => {
    capturedPrompt = body.system_instruction.parts[0].text;
    return {
      intent: 'CHAT',
      actiune_confirmata: false,
      reply: 'Multumesc! Misu a mancat bobitze si doarme la sominic, iar vetrinar a zis ca e sanatos si inregistrat in Vizite_Vet.'
    };
  });
  const res = env.post({ text: 'hello vet how is misu?', senderId: '0788888888', isGroup: false });
  assert(capturedPrompt.includes('WITH proper Romanian diacritics'), 'System prompt must enforce Romanian diacritics');
  assert(res.reply.includes('Mulțumesc!') && res.reply.includes('Mișu') && res.reply.includes('mâncat') && res.reply.includes('bobițe') && res.reply.includes('sănătos') && res.reply.includes('înregistrat') && res.reply.includes('Vizite_Vet'),
    'Reply must have proper Romanian diacritics and preserve identifiers: ' + res.reply);
});

runTest('14. WEBHOOK_SECRET anti-spoofing + short CacheService conversation memory', () => {
  const env = createGasEnv({ props: { WEBHOOK_SECRET: 'super-secret-token' } });
  env.ctx.setupSheets();

  // Missing or wrong secret -> blocked at 0 tokens, 0 sheet reads!
  const readsBefore = env.getSheetReadCount();
  const spoofAttempt = env.post({ text: 'Confirm donația', senderId: '40700000000', isGroup: false });
  assert(spoofAttempt.ignored === true && spoofAttempt.reason === 'unauthorized_webhook', 'Missing secret must reject');
  assert(env.getSheetReadCount() === readsBefore, 'Unauthorized webhook must cause 0 sheet reads');
  assert(env.geminiCallCount() === 0, 'Unauthorized webhook must use 0 Gemini calls');

  // Valid secret via ?secret= and multi-turn CacheService memory
  let seenContents = [];
  env.setGeminiResponder((_, body) => {
    seenContents = body.contents;
    return { intent: 'CHAT', actiune_confirmata: false, reply: 'Am reținut, din banii tăi!' };
  });

  const turn1 = env.post({ text: 'Am cumpărat 2 plicuri pentru Mișu', senderId: '0777777777', isGroup: false }, { secret: 'super-secret-token' });
  assert(turn1.ok === true && seenContents.length === 1, 'Turn 1 should have 1 content message');

  const turn2 = env.post({ text: 'Din banii mei', senderId: '0777777777', isGroup: false, secret: 'super-secret-token' });
  assert(turn2.ok === true && seenContents.length === 3, 'Turn 2 should include prior user+model turn from CacheService (3 contents total), got ' + seenContents.length);
  assert(seenContents[0].parts[0].text.includes('Am cumpărat 2 plicuri'), 'History must include turn 1 text');

  const geminiCall = env.urlCalls.find(c => c.url.includes('generativelanguage.googleapis.com'));
  assert(geminiCall && !geminiCall.url.includes('?key=') && geminiCall.opts.headers && geminiCall.opts.headers['x-goog-api-key'] === 'test-gemini-key',
    'Gemini API key must be sent via x-goog-api-key header, not URL query string');

  // syncReply: true (used by Baileys bridge) must NOT push duplicate reply via WHATSAPP_API_URL
  const waBefore = env.waPushCount();
  const syncTurn = env.post({ text: 'Misu status', senderId: '0777777777', isGroup: false, syncReply: true, secret: 'super-secret-token' });
  assert(syncTurn.ok === true && syncTurn.reply && env.waPushCount() === waBefore,
    'syncReply: true must not trigger outbound WHATSAPP_API_URL push');
});

runTest('15. 0-token HELP shortcut (misu ajutor / comenzi / ce stii sa faci)', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  const helpQueries = [
    { text: 'Misu, ajutor!', isGroup: true },
    { text: '@mishu comenzi', isGroup: true },
    { text: 'Mișu ce știi să faci?', isGroup: true },
    { text: 'Misu sune-ne ce sti sa faci', isGroup: true },
    { text: 'Mișu spune-mi te rog ce poți face', isGroup: true },
    { text: 'meniu misu', isGroup: true },
    { text: '/help', isGroup: false }
  ];
  for (const q of helpQueries) {
    const r = env.post({ text: q.text, senderId: '0788888881', isGroup: q.isGroup });
    assert(r.ok === true && r.intent === 'HELP' && r.tokensUsed === 0, 'Help shortcut should use 0 tokens for: ' + q.text);
    assert(r.reply.includes('Revolut Group Pocket:') && r.reply.includes('@revtag') && r.reply.includes('Status live:') && r.reply.includes('https://misu.158.101.178.78.nip.io'), 'Help menu must include Group Pocket @revtag info and Dashboard link: ' + r.reply);
  }
  assert(env.geminiCallCount() === 0, 'Help shortcut must make 0 Gemini calls');

  // Medical message containing "ajutor" must still go to Gemini, not help menu
  const vetMsg = env.post({ text: 'Mișu are nevoie de ajutor la vet', senderId: '0788888881', isGroup: true });
  assert(vetMsg.intent !== 'HELP' && env.geminiCallCount() === 1, 'Real message containing ajutor must route to Gemini');

  // Free-form phrasing routed via AI intent GHID / AJUTOR must return full untruncated guide/help
  env.setGeminiResponder(() => ({ intent: 'GHID', actiune_confirmata: false, reply: '' }));
  const aiGuide = env.post({ text: 'Mișu, ai un link de prezentare pentru vecinii noi din scară?', senderId: '0788888881', isGroup: true });
  assert(aiGuide.intent === 'GHID' && aiGuide.reply.includes('GHID_VECINI.md') && aiGuide.reply.includes('Status live & dashboard:'),
    'AI GHID intent should return full guide without truncation: ' + aiGuide.reply);

  // 0-token GUIDE shortcut (Misu ghid / tutorial)
  const guideQueries = ['Misu ghid', 'Mișu, tutorial!', 'Mishu da-ne ghidul'];
  for (const gq of guideQueries) {
    const gr = env.post({ text: gq, senderId: '0788888881', isGroup: true });
    assert(gr.ok === true && gr.intent === 'GUIDE' && gr.tokensUsed === 0, 'Guide shortcut should use 0 tokens for: ' + gq);
    assert(gr.reply.includes('GHID_VECINI.md') && gr.reply.includes('Status live & dashboard:'), 'Guide reply must include tutorial & dashboard links');
  }
  assert(env.geminiCallCount() === 2, 'Guide shortcut must not call Gemini');
});

runTest('16. STATUS_PREZENTA: Despre_Misu mobile menu & live row, 0-token chat status, DM->group broadcast, & 24h away check-in', () => {
  const env = createGasEnv({ startTime: '2026-12-08T12:00:00' });
  env.ctx.setupSheets();
  const layoutRes = env.ctx.setupDespreMisuMobileLayout();
  assert(layoutRes.ok === true && layoutRes.menuItems === 6, 'Mobile Despre_Misu menu should configure 6 links');
  const despre = env.ss.getSheetByName('Despre_Misu');
  assert(String(despre.getRange(5, 2).getValues()[0][0]).startsWith('=HYPERLINK("#gid='), 'Menu row 5 must contain #gid= hyperlink');

  // Seed meal -> Despre_Misu A2:B3 shows Prezent + Mese azi 1/2
  env.ctx.handleConfirmedFeeding_(env.ss, env.ctx.loadConfig_(env.ss), {
    senderId: '0711111111', senderName: 'Ana', foodType: 'Plicuri', quantity: 1, paymentSource: 'Din_Casa', channel: 'Chat'
  });
  assert(despre.getRange(2, 2).getValues()[0][0].includes('Prezent'), 'Despre_Misu B2 must show Prezent initially');
  assert(despre.getRange(3, 2).getValues()[0][0].includes('Mese azi: 1/2'), 'Despre_Misu B3 must show Mese azi 1/2');
  assert(despre.getRange(1, 1).getValues()[0][0] === '🐾 Mișu — Pisoiul nostru comunitar', 'Despre_Misu A1 title must stay untouched');

  // Neighbor reports Mișu is away wandering in private DM -> emits groupBroadcast + updates Despre_Misu!
  env.setGeminiResponder(() => ({ intent: 'STATUS_PREZENTA', actiune_confirmata: true, prezent: false, reply: '' }));
  const awayRes = env.post({ text: 'Mișu nu e pe la scară, a plecat la plimbare prin cartier', senderId: '0722222222', senderName: 'Vlad', isGroup: false });
  assert(awayRes.ok === true && awayRes.reply.includes('plecat la plimbare'), 'Should confirm Plecat status: ' + awayRes.reply);
  assert(awayRes.groupBroadcast && awayRes.groupBroadcast.includes('Vlad') && awayRes.groupBroadcast.includes('plecat la plimbare'), 'Private DM away report must emit groupBroadcast');
  assert(despre.getRange(2, 1).getValues()[0][0] === 'Status Live' && despre.getRange(2, 2).getValues()[0][0].includes('Plecat') && despre.getRange(3, 2).getValues()[0][0].includes('Vlad'), 'Despre_Misu A2:B3 must sync Plecat live');

  // Advance 21 hours (< 24h) -> feeding watchdog AND 24h away check-in must both stay silent!
  env.setNow('2026-12-09T09:00:00');
  const alertWhileAway = env.ctx.verificaSiAnuntaPeGrup();
  assert(alertWhileAway.sent === false && alertWhileAway.reason === 'nothing_to_announce', 'Watchdog must pause while Plecat < 24h');

  // 0-token chat queries ("Mișu, unde e? E plecat?" and "Mișu status") return Plecat + Vlad at 0 Gemini calls!
  const callsBeforeQ = env.geminiCallCount();
  const qRes = env.post({ text: 'Mișu, unde e? E plecat?', senderId: '0733333333', senderName: 'Maria', isGroup: true });
  const statRes = env.post({ text: 'Mișu status', senderId: '0733333333', senderName: 'Maria', isGroup: true });
  assert(env.geminiCallCount() === callsBeforeQ, '0-token status shortcuts must consume 0 Gemini calls');
  assert(qRes.reply.includes('Plecat la plimbare') && qRes.reply.includes('Vlad'), 'Status query should report Vlad marked him away: ' + qRes.reply);
  assert(statRes.reply.includes('Plecat la plimbare') && statRes.reply.includes('Stoc:'), 'Status shortcut must include live presence + stock: ' + statRes.reply);

  // Advance past 24h (>= 12:00 next day, min_ore_intre_proactive elapsed) -> 24h check-in fires once!
  env.setNow('2026-12-09T12:10:00');
  const checkin24h = env.ctx.verificaSiAnuntaPeGrup();
  assert(checkin24h.sent === true && checkin24h.message.includes('apare plecat') && checkin24h.message.includes('Vlad'), '24h away check-in must fire: ' + checkin24h.message);
  env.setNow('2026-12-09T19:00:00');
  const noSpamCheckin = env.ctx.verificaSiAnuntaPeGrup();
  assert(noSpamCheckin.sent === false && noSpamCheckin.reason === 'nothing_to_announce', '24h away check-in must not repeat within 24h');

  // Neighbor reports Mișu returned -> restores Prezent in memory + Despre_Misu rows 2-3
  env.setGeminiResponder(() => ({ intent: 'STATUS_PREZENTA', actiune_confirmata: true, prezent: true, reply: '' }));
  const backRes = env.post({ text: 'S-a întors Mișu, e la ușă!', senderId: '0733333333', senderName: 'Maria', isGroup: true });
  assert(backRes.reply.includes('întors') && env.ctx.getPresenceState_().state === 'Prezent', 'Should restore Prezent state');
  assert(despre.getRange(2, 2).getValues()[0][0].includes('Prezent') && despre.getRange(3, 2).getValues()[0][0].includes('Maria'), 'Despre_Misu B2:B3 must flip back to Prezent');
});

runTest('17. Sentence truncation improvements: ellipses, bare links, newlines & lowStockNote survival', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  // 1) Ellipses (...), abbreviations (Nr.), and bare domains (revolut.me/abc) must NOT falsely split sentences
  const cfg = env.ctx.loadConfig_(env.ss);
  const sample = 'Miau... am verificat blocul Nr. 4! Poți dona pe revolut.me/marinastancu89 sau vezi GHID_VECINI.md. A treia propoziție.';
  const constrained = env.ctx.enforceReplyConstraints_(sample, cfg, true, 'ro');
  assert(constrained.includes('Miau...') && constrained.includes('revolut.me/marinastancu89') && constrained.includes('GHID_VECINI.md') && !constrained.includes('A treia'),
    'Constrained reply failed: ' + constrained);

  // 2) When stock is low and Gemini returns 2 sentences on HRANIRE, lowStockNote MUST survive!
  env.ctx.adjustStock_(env.ss, 'Plicuri', -6, 'Test'); // 10 -> 4 (<= prag 5)
  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Plicuri', cantitate: 1, sursa_plata: 'Din_Casa',
    reply: 'Miau, mulțumesc frumos! Am notat că am mâncat un plic.'
  }));
  const lowFeedRes = env.post({ text: 'Mișu, i-am dat un plic din casă', senderId: '0744444441', senderName: 'Ana', isGroup: true });
  assert(lowFeedRes.reply.includes('Atenție stoc mic: Plicuri: 3'), 'Low stock warning must survive 2-sentence truncation: ' + lowFeedRes.reply);
});

runTest('18. Adaptive sentence budget: CHAT stays concise (2 on group / 3 private) while STATUS/VET/CERERE_POCKET allow 4-5', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  const fourSentences = 'Prima propoziție. A doua propoziție. A treia propoziție. A patra propoziție.';

  // Group CHAT -> capped at 2 sentences
  env.setGeminiResponder(() => ({ intent: 'CHAT', actiune_confirmata: false, reply: fourSentences }));
  const chatGroup = env.post({ text: 'Mișu, ce mai zici?', senderId: '0755555551', isGroup: true });
  assert(chatGroup.reply.includes('A doua') && !chatGroup.reply.includes('A treia'), 'Group CHAT must cap at 2: ' + chatGroup.reply);

  // Private CHAT -> allows 3 sentences (base + 1)
  const chatPriv = env.post({ text: 'Mișu, ce mai zici?', senderId: '0755555551', isGroup: false });
  assert(chatPriv.reply.includes('A treia') && !chatPriv.reply.includes('A patra'), 'Private CHAT should allow 3: ' + chatPriv.reply);

  // Group STATUS -> allows up to 5 sentences
  env.setGeminiResponder(() => ({ intent: 'STATUS', actiune_confirmata: false, reply: fourSentences }));
  const statusGroup = env.post({ text: 'Mișu, dă-ne situația completă', senderId: '0755555551', isGroup: true });
  assert(statusGroup.reply.includes('A patra'), 'Group STATUS must preserve all 4 sentences: ' + statusGroup.reply);

  // Group VIZITA_VET -> allows up to 4 sentences
  env.setGeminiResponder(() => ({ intent: 'VIZITA_VET', actiune_confirmata: false, reply: fourSentences }));
  const vetGroup = env.post({ text: 'Mișu, detalii despre veterinar', senderId: '0755555551', isGroup: true });
  assert(vetGroup.reply.includes('A patra'), 'Group VIZITA_VET must preserve all 4 sentences: ' + vetGroup.reply);
});

runTest('19. Multimodal group photos: IGNORE unrelated, comment on cat + restore Prezent, burst/cooldown 0-token gate', () => {
  const env = createGasEnv({ startTime: '2026-12-09T12:00:00' });
  env.ctx.setupSheets();

  // Mark Mișu as Plecat first
  env.ctx.setPresenceState_(false, 'Vlad', 'Plecat');

  // 1) Unmentioned unrelated photo (parking/bill) -> Gemini returns IGNORE -> no reply, does NOT trigger cooldown
  env.setGeminiResponder((_, body) => {
    const lastParts = body.contents[body.contents.length - 1].parts;
    assert(lastParts.some(p => p.inlineData && p.inlineData.data === 'ZmFrZS1pbWc='), 'inlineData must be sent to Gemini');
    return { intent: 'IGNORE', pisica_detectata: false, reply: '' };
  });
  const ignoreRes = env.post({ text: '', imageBase64: 'ZmFrZS1pbWc=', imageMimeType: 'image/jpeg', senderId: '0766666661', isGroup: true });
  assert(ignoreRes.ignored === true && ignoreRes.reason === 'image_not_relevant', 'Unrelated photo must be ignored silently');
  assert(env.ctx.getPresenceState_().state === 'Plecat', 'Unrelated photo must not restore Prezent');

  // 2) Album photo 2 within 45s burst lock -> blocked at 0 tokens!
  const beforeCalls = env.geminiCallCount();
  const burstRes = env.post({ text: '', imageBase64: 'ZmFrZS1pbWc=', senderId: '0766666661', isGroup: true });
  assert(burstRes.ignored === true && burstRes.reason === 'photo_burst_debounce' && env.geminiCallCount() === beforeCalls, 'Album burst must use 0 tokens');

  // 3) Advance 60s (past burst lock), post cat photo -> replies warmly & restores Prezent!
  env.advanceMinutes(1);
  env.setGeminiResponder(() => ({ intent: 'CHAT', pisica_detectata: true, reply: 'Miau, ce somnic bun trag pe preș!' }));
  const catRes = env.post({ text: '', imageBase64: 'ZmFrZS1pbWc=', senderId: '0766666661', isGroup: true });
  assert(catRes.ok === true && catRes.reply.includes('somnic'), 'Cat photo should receive warm reply: ' + catRes.reply);
  assert(env.ctx.getPresenceState_().state === 'Prezent', 'Cat photo must restore Plecat -> Prezent');

  // 4) Another unmentioned photo 2 min later (< cooldown_poze_min=10) -> blocked at 0 tokens!
  env.advanceMinutes(2);
  const callsBeforeCooldown = env.geminiCallCount();
  const coolRes = env.post({ text: '', imageBase64: 'ZmFrZS1pbWc=', senderId: '0766666662', isGroup: true });
  assert(coolRes.ignored === true && coolRes.reason === 'photo_cooldown_active' && env.geminiCallCount() === callsBeforeCooldown, 'Photo cooldown must block at 0 tokens');

  // 5) Photo WITH explicit mention ("Mișu, uite bonul") bypasses unmentioned cooldown!
  env.setGeminiResponder(() => ({ intent: 'STATUS', pisica_detectata: false, reply: 'Mulțumesc pentru poză!' }));
  const mentionedPhoto = env.post({ text: 'Mișu, uite bonul', imageBase64: 'ZmFrZS1pbWc=', senderId: '0766666662', isGroup: true });
  assert(mentionedPhoto.ok === true && mentionedPhoto.reply.includes('Mulțumesc'), 'Mentioned photo must bypass unmentioned cooldown');
});

runTest('20. Privacy: masked User_IDs & cleanupRemovedMoneySetup removes old money rows, props, & tab', () => {
  const env = createGasEnv({
    props: {
      REVOLUT_LINK: 'https://revolut.me/old_test',
      TITULAR_REVOLUT: 'Old Holder',
      ID_AUTORIZAT_PUSCULITA: '40799111222',
      NOTA_DONATIE: 'Old note',
      REVOLUT_STRICT_POCKET: 'true',
      REVOLUT_POCKET_NAME: 'Mișu'
    }
  });
  env.ctx.setupSheets();

  // Simulate legacy sheet rows & tab left over from older versions
  const cfgSheet = env.ss.getSheetByName('Config');
  cfgSheet.appendRow(['Revolut_Link', 'https://revolut.me/old_test', 'Legacy']);
  cfgSheet.appendRow(['Titular_Revolut', 'Old Holder', 'Legacy']);
  cfgSheet.appendRow(['Pastreaza_Istoric_Financiar', 'TRUE', 'Legacy']);
  const legacyDon = env.ss.insertSheet('Donatii_Bani');
  legacyDon.appendRow(['Timestamp', 'User_ID', 'Nume', 'Tip_Miscare', 'Suma_RON']);

  env.ss.getSheetByName('Jurnal_Hranire').appendRow([
    new Date(), '+40711222333', 'Vecin 1', 'Plicuri', 1, 'Din_Casa', true, 'Group', 'Test vechi'
  ]);
  env.ss.getSheetByName('Limite_Zi').appendRow([
    '2026-12-09', '40733444555', 'Vecin 3', 2, new Date()
  ]);

  const clean = env.ctx.cleanupRemovedMoneySetup();
  assert(clean && clean.ok === true, 'cleanupRemovedMoneySetup must succeed');
  assert(clean.deletedDonatiiTab === true && env.ss.getSheetByName('Donatii_Bani') === null, 'Legacy Donatii_Bani tab must be deleted');
  assert(!('REVOLUT_LINK' in env.scriptProps) && !('TITULAR_REVOLUT' in env.scriptProps) && !('ID_AUTORIZAT_PUSCULITA' in env.scriptProps), 'Legacy money Script Properties must be deleted');

  const cfgMap = Object.fromEntries(cfgSheet.getDataRange().getValues().slice(1).map(r => [r[0], r[1]]));
  assert(!('Revolut_Link' in cfgMap) && !('Titular_Revolut' in cfgMap) && !('Pastreaza_Istoric_Financiar' in cfgMap), 'Legacy Config keys must be removed');

  // Verify pre-existing & new rows in Sheet are masked (usr_...)
  const feedRow = env.ss.getSheetByName('Jurnal_Hranire').getDataRange().getValues()[1];
  const limRow = env.ss.getSheetByName('Limite_Zi').getDataRange().getValues()[1];
  assert(/^usr_[0-9a-f]{8}$/.test(feedRow[1]), 'Pre-existing Jurnal_Hranire User_ID must be masked: ' + feedRow[1]);
  assert(/^usr_[0-9a-f]{8}$/.test(limRow[1]), 'Pre-existing Limite_Zi User_ID must be masked: ' + limRow[1]);
});

runTest('21. Revolut Group Pocket invite requests: @revtag ask, zero personal links, masked log, MailApp alert & dedupe', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  env.setGeminiResponder(() => ({
    intent: 'CERERE_POCKET',
    actiune_confirmata: true,
    reply: 'Sigur, anunț acum!'
  }));

  const res1 = env.post({
    text: 'Mișu, vreau și eu invitație în Group Pocket! RevTag @andrei99',
    senderId: '40777888999',
    senderName: 'Andrei',
    isGroup: true,
    chatId: '120363000000@g.us'
  });

  assert(res1.ok === true, 'CERERE_POCKET request must succeed');
  assert(res1.reply.includes('@revtag') && res1.reply.includes('Make me discoverable'), 'Reply must ask for @revtag + discoverable: ' + res1.reply);
  assert(!res1.reply.includes('revolut.me'), 'Reply must NOT contain any personal revolut.me link: ' + res1.reply);
  assert(env.sentEmails.length === 1, 'Expected 1 MailApp notification email, got ' + env.sentEmails.length);
  assert(env.sentEmails[0].to === 'trezorier@example.com', 'Email must target owner email');
  assert(env.sentEmails[0].body.includes('40777888999') && env.sentEmails[0].body.includes('@andrei99'), 'Private email must include contact & RevTag info');

  // Verify Sheet log keeps User_ID masked
  const proRows = env.ss.getSheetByName('Jurnal_Proactiv').getDataRange().getValues();
  assert(proRows.length === 2 && proRows[1][1] === 'Cerere_Group_Pocket', 'Must log Cerere_Group_Pocket in Jurnal_Proactiv');
  assert(!String(proRows[1][2]).includes('40777888999') && /usr_[0-9a-f]{8}/.test(proRows[1][2]), 'Public Sheet log must mask phone number');

  // Repeat request within 10 min from same user -> dedupes email & Sheet row while still replying
  const res2 = env.post({
    text: 'Mișu, ai trimis pentru pocket?',
    senderId: '40777888999',
    senderName: 'Andrei',
    isGroup: true,
    chatId: '120363000000@g.us'
  });
  assert(res2.ok === true && res2.reply.includes('@revtag') && res2.reply.includes('Make me discoverable'), 'Second request must still return @revtag + discoverable guidance');
  assert(env.sentEmails.length === 1, 'Duplicate request within 10 min must not spam admin email');
  assert(env.ss.getSheetByName('Jurnal_Proactiv').getDataRange().getValues().length === 2, 'Duplicate request must not spam Jurnal_Proactiv');
});

runTest('22. Legacy donation intent routes to Group Pocket guidance & ADMIN_PHONES enables 24h feeding corrections', () => {
  const env = createGasEnv({ startTime: '2026-12-08T12:00:00', props: { ADMIN_PHONES: '40700000000' } });
  env.ctx.setupSheets();

  // Even if Gemini emits legacy DONATIE or CONFIRMARE_DONATIE, bot responds cleanly with Group Pocket guidance
  env.setGeminiResponder(() => ({ intent: 'DONATIE', actiune_confirmata: true, suma_ron: 50, reply: 'Mulțumim!' }));
  const legRes = env.post({ text: 'Cum pot să ajut cu bani pentru Mișu?', senderId: '0755555555', senderName: 'Elena', isGroup: true });
  assert(legRes.reply.includes('@revtag') && legRes.reply.includes('Group Pocket') && !legRes.reply.includes('revolut.me'), 'Legacy DONATIE must route safely to Pocket guidance: ' + legRes.reply);

  // Admin phone can correct another neighbor feeding within 24h
  env.ctx.handleConfirmedFeeding_(env.ss, env.ctx.loadConfig_(env.ss), {
    senderId: '0711111111', senderName: 'Ana', foodType: 'Plicuri', quantity: 1, paymentSource: 'Bani_Proprii', channel: 'Chat'
  });
  env.advanceHours(5);
  env.setGeminiResponder(() => ({
    intent: 'CORECTARE_HRANIRE', actiune_confirmata: true, tip_hrana: 'Pateu', cantitate: 1, sursa_plata: 'Din_Casa', reply: 'Corectat!'
  }));
  const adminFix = env.post({ text: 'Mișu, modifică hrănirea Anei în 1 pateu din casă', senderId: '0700000000', senderName: 'Admin', isGroup: true });
  assert(adminFix.ok === true && adminFix.reply.includes('Pateu') && adminFix.reply.includes('Din_Casa'), 'Admin phone must allow 24h correction: ' + adminFix.reply);
  assert(env.ctx.getStockMap_(env.ss).Pateu === -1 || env.ss.getSheetByName('Jurnal_Hranire').getRange(2, 4).getValues()[0][0] === 'Pateu', 'Feeding row type updated to Pateu');
});

runTest('23. Pateu/Conserva separation & default brought-from-home (Bani_Proprii) when stock not mentioned', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  // 1) Even if Gemini guesses Din_Casa, "pateu" without stock mention -> Pateu + Bani_Proprii (stock untouched!)
  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'pateu', cantitate: 1, sursa_plata: 'Din_Casa', reply: 'Mulțumesc, Oana!'
  }));
  const oanaRes = env.post({ text: 'Mișu, l-am hrănit cu pateu', senderId: '0788111222', senderName: 'Oana', isGroup: true });
  assert(oanaRes.ok === true, 'Oana pateu feeding must succeed');
  const feedRows = env.ss.getSheetByName('Jurnal_Hranire').getDataRange().getValues();
  assert(feedRows[1][3] === 'Pateu', 'Tip_Hrana must be Pateu, got ' + feedRows[1][3]);
  assert(feedRows[1][5] === 'Bani_Proprii', 'Without stock mention, Sursa_Plata must default to Bani_Proprii, got ' + feedRows[1][5]);
  assert(env.ctx.getStockMap_(env.ss).Plicuri === 10 && env.ctx.getStockMap_(env.ss).Bobite_Kg === 2, 'Stock must remain 100% untouched');

  // 2) "de acasă" with Plicuri -> Bani_Proprii (stock untouched!)
  env.advanceMinutes(20);
  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Plicuri', cantitate: 1, sursa_plata: 'Din_Casa', reply: 'Notat!'
  }));
  env.post({ text: 'Mișu, i-am dat un plic de acasă', senderId: '0788111223', senderName: 'Elena', isGroup: true });
  const row2 = env.ss.getSheetByName('Jurnal_Hranire').getDataRange().getValues()[2];
  assert(row2[3] === 'Plicuri' && row2[5] === 'Bani_Proprii', 'de acasă must stay Bani_Proprii, got ' + row2[5]);
  assert(env.ctx.getStockMap_(env.ss).Plicuri === 10, 'Plicuri stock must still be 10');

  // 3) Explicit "din stoc" with Plicuri -> Din_Casa (stock decremented 10 -> 9!)
  env.advanceMinutes(20);
  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Plicuri', cantitate: 1, reply: 'Notat din stoc!'
  }));
  env.post({ text: 'Mișu, i-am dat un plic din stoc', senderId: '0788111224', senderName: 'Vlad', isGroup: true });
  const row3 = env.ss.getSheetByName('Jurnal_Hranire').getDataRange().getValues()[3];
  assert(row3[3] === 'Plicuri' && row3[5] === 'Din_Casa', 'Explicit din stoc must become Din_Casa even if AI omitted sursa_plata');
  assert(env.ctx.getStockMap_(env.ss).Plicuri === 9, 'Explicit din stoc must decrement Plicuri 10 -> 9');
});

runTest('24. Chat & photo stock updates (anyone) + live corrections for stock & recent feeding', () => {
  const env = createGasEnv();
  env.ctx.setupSheets();

  // 1) Any non-treasurer neighbor sends a stock photo with mention -> sets multiple stock rows cleanly, 0 money entries
  env.setGeminiResponder(() => ({
    intent: 'ACTUALIZARE_STOC',
    actiune_confirmata: true,
    articole_stoc: [
      { tip_hrana: 'Plicuri', cantitate: 5, mod_stoc: 'set' },
      { tip_hrana: 'Bobite_Kg', cantitate: 1.5, mod_stoc: 'set' },
      { tip_hrana: 'Pateu', cantitate: 3, mod_stoc: 'set' }
    ],
    reply: 'Am numărat din poză!'
  }));
  const photoStock = env.post({
    text: 'Mișu, actualizează stocul din poză',
    imageBase64: 'ZmFrZS1zdG9jay1pbWc=',
    senderId: '0733333333',
    senderName: 'Irina',
    isGroup: true
  });
  assert(photoStock.ok === true && photoStock.reply.includes('Plicuri: 5') && photoStock.reply.includes('Pateu: 3'), 'Photo stock update reply must list updated values: ' + photoStock.reply);
  const stock1 = env.ctx.getStockMap_(env.ss);
  assert(stock1.Plicuri === 5 && stock1.Bobite_Kg === 1.5 && stock1.Pateu === 3, 'All 3 items including Pateu must be set in Stoc_Hrana');

  // 2) Same neighbor corrects the count via reply -> overrides Plicuri 5 -> 6!
  env.setGeminiResponder(() => ({
    intent: 'ACTUALIZARE_STOC',
    actiune_confirmata: true,
    tip_hrana: 'Plicuri',
    cantitate: 6,
    mod_stoc: 'set',
    reply: 'Corectat!'
  }));
  const corrStock = env.post({
    text: 'Nu sunt 5, corectează la 6 plicuri',
    senderId: '0733333333',
    senderName: 'Irina',
    isGroup: true,
    isReplyToBot: true
  });
  assert(corrStock.ok === true && env.ctx.getStockMap_(env.ss).Plicuri === 6, 'Reply correction must update Plicuri to 6');

  // 3) Feeding Pateu from shared stock ("din stoc") decrements Pateu row (3 -> 2), then user corrects ("era conservă de acasă")!
  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Pateu', cantitate: 1, sursa_plata: 'Din_Casa', reply: 'Notat!'
  }));
  env.post({ text: 'Mișu, i-am dat 1 pateu din stoc', senderId: '0733333333', senderName: 'Irina', isGroup: true });
  assert(env.ctx.getStockMap_(env.ss).Pateu === 2, 'Tracked Pateu fed din stoc must decrement 3 -> 2');

  // Other unauthorized neighbor cannot overwrite Irina's feeding
  env.setGeminiResponder(() => ({
    intent: 'CORECTARE_HRANIRE', actiune_confirmata: true, tip_hrana: 'Conserva', sursa_plata: 'Bani_Proprii', reply: 'Ok'
  }));
  const wrongCorr = env.post({ text: 'Mișu, modifică hrănirea Irinei', senderId: '0799998888', senderName: 'AltVecin', isGroup: true });
  assert(wrongCorr.reply.includes('ultimele 2 ore'), 'Other neighbor must not edit Irina row: ' + wrongCorr.reply);

  // Irina corrects her own feeding ("scuze, era conservă adusă de acasă") -> reverts Pateu 2 -> 3 & updates row!
  const irinaCorr = env.post({ text: 'Scuze, era conservă adusă de acasă, nu din stoc', senderId: '0733333333', senderName: 'Irina', isGroup: true, isReplyToBot: true });
  assert(irinaCorr.reply.includes('Conserva') && irinaCorr.reply.includes('Bani_Proprii'), 'Correction reply must confirm Conserva + Bani_Proprii: ' + irinaCorr.reply);
  assert(env.ctx.getStockMap_(env.ss).Pateu === 3, 'Correction must revert previous Pateu stock deduction 2 -> 3');
  const lastFeedRow = env.ss.getSheetByName('Jurnal_Hranire').getDataRange().getValues()[1];
  assert(lastFeedRow[3] === 'Conserva' && lastFeedRow[5] === 'Bani_Proprii', 'Jurnal_Hranire row must be updated in place');
});

runTest('25. Full vet & treatment lifecycle: in-place visit updates, future pre-alerts, 12h schedule, anti-overdose & Finalizat', () => {
  const env = createGasEnv({ startTime: '2026-12-08T09:00:00' });
  env.ctx.setupSheets();

  // Keep feeding recent so only vet/treatment alerts trigger
  env.ctx.handleConfirmedFeeding_(env.ss, env.ctx.loadConfig_(env.ss), {
    senderId: '0711111111', senderName: 'Ana', foodType: 'Plicuri', quantity: 1, paymentSource: 'Bani_Proprii', channel: 'Chat'
  });

  // 1) Schedule vet visit -> reschedule -> complete in place (still 1 row in Vizite_Vet!)
  env.setGeminiResponder(() => ({
    intent: 'VIZITA_VET', actiune_confirmata: true, motiv_vet: 'Vaccin anual', data_vet: '2026-12-10', clinica_vet: 'VetPlus', status_vet: 'Programata', cost_estimat_ron: 100
  }));
  env.post({ text: 'Mișu, am programat vaccin anual pe 10 decembrie la VetPlus', senderId: '0700000000', senderName: 'Ion', isGroup: true });
  assert(env.ss.getSheetByName('Vizite_Vet').getLastRow() === 2, 'Should create 1 scheduled row');

  // Reschedule same visit to 2026-12-11
  env.setGeminiResponder(() => ({
    intent: 'VIZITA_VET', actiune_confirmata: true, motiv_vet: 'Vaccin anual', data_vet: '2026-12-11', status_vet: 'Programata'
  }));
  env.post({ text: 'Mișu, am mutat vaccinul pe 11 decembrie', senderId: '0700000000', senderName: 'Ion', isGroup: true });
  assert(env.ss.getSheetByName('Vizite_Vet').getLastRow() === 2, 'Reschedule must update in place, not duplicate');
  assert(env.ss.getSheetByName('Vizite_Vet').getRange(2, 2).getValues()[0][0] === '2026-12-11', 'Date updated to 2026-12-11');

  // Complete visit in place -> same single row becomes Efectuata
  env.setGeminiResponder(() => ({
    intent: 'VIZITA_VET', actiune_confirmata: true, motiv_vet: 'Vaccin anual', status_vet: 'Efectuata', cost_estimat_ron: 120
  }));
  env.post({ text: 'Mișu, am făcut vaccinul azi, a costat 120 lei', senderId: '0700000000', senderName: 'Ion', isGroup: true });
  assert(env.ss.getSheetByName('Vizite_Vet').getLastRow() === 2, 'Completing visit must reuse same row');
  assert(env.ss.getSheetByName('Vizite_Vet').getRange(2, 6).getValues()[0][0] === 'Efectuata' || env.ss.getSheetByName('Vizite_Vet').getRange(2, 7).getValues()[0][0] === 'Efectuata', 'Visit status must become Efectuata');

  // Cancel a newly scheduled visit in place
  env.setGeminiResponder(() => ({
    intent: 'VIZITA_VET', actiune_confirmata: true, motiv_vet: 'Control urechi', data_vet: '2026-12-15', status_vet: 'Programata'
  }));
  env.post({ text: 'Mișu, programare control urechi pe 15 dec', senderId: '0700000000', senderName: 'Ion', isGroup: true });
  env.setGeminiResponder(() => ({
    intent: 'VIZITA_VET', actiune_confirmata: true, motiv_vet: 'Control urechi', status_vet: 'Anulata'
  }));
  env.post({ text: 'Mișu, s-a anulat controlul de urechi', senderId: '0700000000', senderName: 'Ion', isGroup: true });
  assert(env.ss.getSheetByName('Vizite_Vet').getLastRow() === 3 && (env.ss.getSheetByName('Vizite_Vet').getRange(3, 6).getValues()[0][0] === 'Anulata' || env.ss.getSheetByName('Vizite_Vet').getRange(3, 7).getValues()[0][0] === 'Anulata'), 'Cancelled visit updated in place to Anulata');

  // 2) Schedule future treatment starting TOMORROW (2026-12-09) for 5 days, every 12h
  env.setGeminiResponder(() => ({
    intent: 'TRATAMENT_VET', actiune_confirmata: true, nume_tratament: 'Antibiotic', actiune_tratament: 'start', doza_frecventa: 'la 12h', zile_tratament: 5, data_start_tratament: '2026-12-09'
  }));
  const trStartRes = env.post({ text: 'Mișu, trebuie să ia antibiotic 5 zile de mâine, la 12h', senderId: '0711111111', senderName: 'Ana', isGroup: true });
  assert(trStartRes.reply.includes('Antibiotic') && trStartRes.reply.includes('2026-12-09'), 'Must confirm scheduled treatment: ' + trStartRes.reply);
  assert(!env.ss.getSheetByName('Tratamente_Vet').getRange(2, 6).getValues()[0][0], 'Future scheduled treatment must NOT mark dose as already given');

  // Pre-alert fires 1 day before start ("Urmează tratament")
  const preAlert = env.ctx.verificaSiAnuntaPeGrup();
  assert(preAlert.sent === true && preAlert.message.includes('Urmează tratament') && preAlert.message.includes('Antibiotic'), 'Should send pre-alert before scheduled treatment starts: ' + preAlert.message);

  // Move to start day 2026-12-09T09:00:00 -> snapshot includes treatment, Ana administers dose 1
  env.setNow('2026-12-09T09:00:00');
  let capturedSnap = null;
  env.setGeminiResponder((_, body) => {
    const sysText = body.system_instruction.parts[0].text;
    capturedSnap = JSON.parse(sysText.split('State: ').pop());
    return { intent: 'TRATAMENT_VET', actiune_confirmata: true, nume_tratament: 'Antibiotic', actiune_tratament: 'administrate' };
  });
  env.post({ text: 'Mișu, i-am dat antibioticul acum', senderId: '0711111111', senderName: 'Ana', isGroup: true });
  assert(Array.isArray(capturedSnap.tratamente_active) && capturedSnap.tratamente_active[0].includes('Antibiotic'), 'Snapshot must expose tratamente_active');

  // Anti-overdose: 3 hours later (< 10h safe window for 12h schedule), Vlad tries to dose again -> BLOCKED!
  env.advanceHours(3);
  const dupDose = env.post({ text: 'Mișu, i-am dat și eu antibioticul', senderId: '0722222222', senderName: 'Vlad', isGroup: true });
  assert(dupDose.reply.includes('supradozaj') && env.ss.getSheetByName('Tratamente_Vet').getRange(2, 7).getValues()[0][0] === 'Ana', 'Must warn anti-overdose & keep Ana as last admin: ' + dupDose.reply);

  // +10 hours later (13h total since Ana's 09:00 dose -> >= 12h): due reminder fires for evening dose!
  env.advanceHours(10); // 22:00 is quiet hours -> check 21:15 instead!
  env.setNow('2026-12-09T21:15:00');
  const due12h = env.ctx.verificaSiAnuntaPeGrup();
  assert(due12h.sent === true && due12h.message.includes('Reminder tratament azi') && due12h.message.includes('Antibiotic'), 'Evening dose reminder must fire after 12h: ' + due12h.message);

  // Complete treatment from chat -> Finalizat, stops future reminders!
  env.setGeminiResponder(() => ({
    intent: 'TRATAMENT_VET', actiune_confirmata: true, nume_tratament: 'Antibiotic', actiune_tratament: 'complete'
  }));
  const finRes = env.post({ text: 'Mișu, am terminat tratamentul cu antibiotic', senderId: '0711111111', senderName: 'Ana', isGroup: true });
  assert(finRes.reply.includes('Finalizat') && env.ss.getSheetByName('Tratamente_Vet').getRange(2, 8).getValues()[0][0] === 'Finalizat', 'Treatment must become Finalizat');
  env.setNow('2026-12-10T10:00:00');
  const afterDone = env.ctx.verificaSiAnuntaPeGrup();
  assert(afterDone.sent === false && afterDone.reason === 'nothing_to_announce', 'Completed treatment must stop reminders: ' + JSON.stringify(afterDone));
});

runTest('26. Pull-based proactive_poll over HTTPS webhook (0 tokens, no outbound UrlFetch push)', () => {
  const env = createGasEnv({ startTime: '2026-12-09T11:00:00', props: { WEBHOOK_SECRET: 'poll-sec' } });
  env.ctx.setupSheets();

  // Keep feeding recent, add an active treatment due today
  env.ctx.handleConfirmedFeeding_(env.ss, env.ctx.loadConfig_(env.ss), {
    senderId: '0711111111', senderName: 'Ana', foodType: 'Plicuri', quantity: 1, paymentSource: 'Bani_Proprii', channel: 'Chat'
  });
  env.ctx.manageVetTreatment_(env.ss, {
    treatmentName: 'Picături ochi', action: 'start', doseFreq: '1/zi', startDateStr: '2026-12-09'
  });

  // Wrong secret -> rejected
  const unauth = env.post({ source: 'proactive_poll', chatId: '120363428872022099@g.us' }, { secret: 'wrong' });
  assert(unauth.ok === false && unauth.reason === 'unauthorized_webhook', 'proactive_poll must enforce WEBHOOK_SECRET');

  // Valid pull -> returns message directly without calling UrlFetchApp.fetch (waPushCount === 0!)
  const pushBefore = env.waPushCount();
  const poll1 = env.post({ source: 'proactive_poll', chatId: '120363428872022099@g.us' }, { secret: 'poll-sec' });
  assert(poll1.ok === true && poll1.sent === true && poll1.tokensUsed === 0 && poll1.delivered === false, 'proactive_poll must return alert without external push: ' + JSON.stringify(poll1));
  assert(poll1.groupDescription && poll1.groupDescription.includes('Status:') && poll1.groupDescription.includes('Mese azi:'), 'proactive_poll must include live groupDescription');
  assert(poll1.message.includes('Reminder tratament azi') && poll1.message.includes('Picături ochi'), 'Alert message must mention treatment: ' + poll1.message);
  assert(env.waPushCount() === pushBefore, 'skipExternalPush must not trigger UrlFetchApp outbound send');

  // Subsequent poll within Min_Ore_Intre_Proactive=6 -> suppressed
  env.advanceHours(1);
  const poll2 = env.post({ source: 'proactive_poll', chatId: '120363428872022099@g.us' }, { secret: 'poll-sec' });
  assert(poll2.ok === true && poll2.sent === false && poll2.reason === 'min_ore_intre_proactive_not_elapsed', 'Subsequent poll must honor min_ore_intre_proactive');
});

runTest('27. Two-meals/day optimization: 12h evening watchdog before 22:00, Mese azi X/2, 3/2 notice & Config helper', () => {
  const env = createGasEnv({ startTime: '2026-12-09T08:30:00' });
  env.ctx.setupSheets();

  // Breakfast at 08:30 -> 12h later is 20:30 (BEFORE 22:00 quiet hours -> evening missed meal caught in time!)
  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Plicuri', cantitate: 1, sursa_plata: 'Bani_Proprii', reply: 'Mulțumesc pentru micul dejun!'
  }));
  const m1 = env.post({ text: 'Mișu, i-am dat un plic acum dimineață', senderId: '0711111111', senderName: 'Ana', isGroup: true });
  assert(m1.ok === true, 'Breakfast logged');

  env.setNow('2026-12-09T20:35:00');
  const dinnerAlert = env.ctx.verificaSiAnuntaPeGrup();
  assert(dinnerAlert.sent === true && dinnerAlert.message.includes('12 ore'), '12h watchdog must fire at 20:35 before 22:00 quiet hours: ' + dinnerAlert.message);

  // Dinner at 20:40 -> reply notes 2/2 and quick status shows Mese azi: 2/2
  env.setNow('2026-12-09T20:40:00');
  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Plicuri', cantitate: 1, sursa_plata: 'Bani_Proprii', reply: 'Miau, bună cina!'
  }));
  const m2 = env.post({ text: 'Mișu, i-am dat cina acum', senderId: '0722222222', senderName: 'Vlad', isGroup: true });
  assert(m2.reply.includes('2/2'), 'Second feeding should show 2/2 progress: ' + m2.reply);
  assert(m2.groupDescription && m2.groupDescription.includes('Mese azi: 2/2') && m2.groupDescription.includes('Prezent la scară'), 'State-changing feeding must emit updated groupDescription: ' + m2.groupDescription);

  const st = env.post({ text: 'Mișu status', senderId: '0733333333', senderName: 'Maria', isGroup: true });
  assert(st.reply.includes('Mese azi: 2/2'), 'Quick status must show Mese azi: 2/2: ' + st.reply);

  // 3rd meal same day (after 20m) -> logged, but includes 3/2 gentle over-meal notice
  env.advanceMinutes(25);
  env.setGeminiResponder(() => ({
    intent: 'HRANIRE', actiune_confirmata: true, tip_hrana: 'Pateu', cantitate: 1, sursa_plata: 'Bani_Proprii', reply: 'Bun pateul!'
  }));
  const m3 = env.post({ text: 'Mișu, i-am mai dat un pateu', senderId: '0733333333', senderName: 'Maria', isGroup: true });
  assert(m3.reply.includes('3/2'), 'Third meal on same day must include 3/2 notice: ' + m3.reply);

  // Legacy Config migration helper updates Ore_Alerta_Nehranit 14 -> 12 & preserves/sets Mese_Recomandate_Zi = 2
  const cfgSheet = env.ss.getSheetByName('Config');
  const cfgRows = cfgSheet.getDataRange().getValues();
  for (let r = cfgRows.length - 1; r >= 1; r--) {
    if (cfgRows[r][0] === 'Ore_Alerta_Nehranit') cfgSheet.getRange(r + 1, 2).setValue(14);
    if (cfgRows[r][0] === 'Mese_Recomandate_Zi') cfgSheet.deleteRow(r + 1);
  }
  const opt = env.ctx.applyTwoMealsOptimization();
  assert(opt.ok === true && opt.ore_alerta_nehranit === 12 && opt.mese_recomandate_zi === 2 && opt.addedTargetMealsRow === true, 'applyTwoMealsOptimization must update live Config');
  const updatedCfg = env.ctx.loadConfig_(env.ss);
  assert(Number(updatedCfg.ore_alerta_nehranit) === 12 && Number(updatedCfg.mese_recomandate_zi) === 2, 'Reloaded config must reflect 12h & 2/day');
});

runTest('28. Oracle Web UI: doGet?action=dashboard JSON, WEBHOOK_SECRET guard, & status URL substitution', () => {
  const env = createGasEnv({
    startTime: '2026-12-09T18:10:00',
    props: { WEBHOOK_SECRET: 'dash-sec' }
  });
  env.ctx.setupSheets();

  // Seed a feeding, vet visit, & treatment
  env.ctx.handleConfirmedFeeding_(env.ss, env.ctx.loadConfig_(env.ss), {
    senderId: '40711223344', senderName: 'Silvia', foodType: 'Pateu', quantity: 1, paymentSource: 'Bani_Proprii', channel: 'Group'
  });
  env.ctx.logVetVisit_(env.ss, {
    reason: 'Vaccin anual', dateStr: '2026-12-12', clinic: 'VetPlus', status: 'Programata', estimatedCost: 120, byName: 'Ion'
  });
  env.ctx.manageVetTreatment_(env.ss, {
    treatmentName: 'Picături ochi', action: 'start', doseFreq: '1/zi', startDateStr: '2026-12-09'
  });

  // Unauthorized doGet?action=dashboard must be rejected when WEBHOOK_SECRET is configured
  const unauthDash = JSON.parse(env.ctx.doGet({ parameter: { action: 'dashboard', secret: 'bad' } }).getContent());
  assert(unauthDash.ok === false && unauthDash.reason === 'unauthorized_webhook', 'Dashboard endpoint must enforce WEBHOOK_SECRET');

  // Authorized dashboard fetch returns masked feedings, stock, vet, treatments, & dashboard link
  const dash = JSON.parse(env.ctx.doGet({ parameter: { action: 'dashboard', secret: 'dash-sec' } }).getContent());
  assert(dash.ok === true && dash.meals.today === 1 && dash.meals.target === 2, 'Dashboard must include meals progress');
  assert(dash.stock.length >= 2 && dash.vetVisits.length === 1 && dash.treatments.length === 1, 'Dashboard must include stock, vet, and treatments');
  assert(dash.recentFeedings.length === 1 && /^usr_[0-9a-f]{8}$/.test(dash.recentFeedings[0].userId) && !dash.recentFeedings[0].userId.includes('40711223344'), 'Dashboard feedings must mask User_ID');
  assert(dash.links.dashboard === 'https://misu.158.101.178.78.nip.io', 'Dashboard link must match default Oracle HTTPS URL');

  // Quick status (0-token), AI free-form STATUS, & group description must all use Dashboard URL instead of Google Sheet URL
  const stRes = env.post({ text: 'Mișu status', senderId: '0733333333', senderName: 'Maria', isGroup: true }, { secret: 'dash-sec' });
  assert(stRes.reply.includes('https://misu.158.101.178.78.nip.io') && !stRes.reply.includes('docs.google.com'), 'Status reply must link to Oracle Web UI instead of Google Sheet: ' + stRes.reply);

  env.setGeminiResponder(() => ({ intent: 'STATUS', actiune_confirmata: false, reply: 'Mișu e prezent și are stoc suficient.' }));
  const aiStRes = env.post({ text: 'Mișu, dă-ne situația completă pe azi', senderId: '0733333333', senderName: 'Maria', isGroup: true }, { secret: 'dash-sec' });
  assert(aiStRes.reply.includes('https://misu.158.101.178.78.nip.io'), 'AI free-form STATUS reply must also attach live dashboard link: ' + aiStRes.reply);

  const pollRes = env.post({ source: 'proactive_poll', chatId: '120363428872022099@g.us' }, { secret: 'dash-sec' });
  assert(pollRes.groupDescription.includes('https://misu.158.101.178.78.nip.io') && !pollRes.groupDescription.includes('docs.google.com'), 'Group description must use Oracle Web UI link: ' + pollRes.groupDescription);

  const cfgRes = env.ctx.applyDashboardLinkConfig('https://misu.158.101.178.78.nip.io');
  assert(cfgRes.ok === true && cfgRes.link_dashboard_public === 'https://misu.158.101.178.78.nip.io', 'applyDashboardLinkConfig must succeed');
});

runTest('29. Combined presence + bowl food observation ("Are pateu in castron") logs Prezent + HRANIRE with 2h dedupe', () => {
  const env = createGasEnv({ startTime: '2026-12-11T08:35:00' });
  env.ctx.setupSheets();

  // Gemini classifies combined message as STATUS_PREZENTA -> server still logs both Prezent AND Pateu (1/2)
  env.setGeminiResponder(() => ({
    intent: 'STATUS_PREZENTA', actiune_confirmata: true, prezent: true, reply: 'L-am notat prezent!'
  }));
  const r1 = env.post({
    text: 'Mișu este la căsuță la scara. Are pateu în castron.',
    senderId: '0711111111',
    senderName: 'Vecin1',
    isGroup: true
  });
  assert(r1.reply.includes('Prezent') && r1.reply.includes('Pateu') && r1.reply.includes('1/2'), 'Combined bowl observation must log Prezent + Pateu 1/2: ' + r1.reply);
  assert(env.ctx.getTodayFeedingCount_(env.ss) === 1, 'Today feeding count must be 1');

  // 45 min later, another neighbor repeats passive bowl observation -> must NOT double-count (< 2h window)
  env.advanceMinutes(45);
  const r2 = env.post({
    text: 'Mișu e tot la căsuță, are pateu în castron.',
    senderId: '0722222222',
    senderName: 'Vecin2',
    isGroup: true
  });
  assert(env.ctx.getTodayFeedingCount_(env.ss) === 1, 'Repeated passive bowl observation within 2h must not double-count');

  // Empty bowl negative ("are castronul gol, nu are mâncare") -> must NOT log feeding
  env.advanceHours(5);
  const r3 = env.post({
    text: 'Mișu e la căsuță, are castronul gol, nu are mâncare.',
    senderId: '0733333333',
    senderName: 'Vecin3',
    isGroup: true
  });
  assert(env.ctx.getTodayFeedingCount_(env.ss) === 1, 'Empty bowl message must not log feeding');
});

if (failures.length > 0) {
  console.error('\nTOTAL FAILURES:', failures.length);
  process.exit(1);
}
console.log('\nALL 29 STRESS TEST SUITES PASSED!');

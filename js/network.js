// js/network.js — ROOM 404 online layer (Firebase Realtime Database)
// Attaches to the existing client without changing its code: it serves the
// room map through a Firebase-backed adapter and keeps every tab in sync
// with Server-Sent Events, falling back to polling, then to local storage.
(function (global) {
'use strict';

var ROOMS_KEY = 'room404_rooms_v6';
var URL_KEY = 'room404_custom_fb_url';
var MODE_KEY = 'room404_net_mode';
var DEFAULT_URL = 'https://romm404-e604a-default-rtdb.firebaseio.com';
var ROOM_TTL = 6 * 3600 * 1000;
var WRITE_DELAY = 110;

var origGet = Storage.prototype.getItem;
var origSet = Storage.prototype.setItem;
var origDel = Storage.prototype.removeItem;

var cache = {};
var ready = false;
var active = false;
var status = 'boot';
var lastError = '';
var es = null;
var pollTimer = null;
var timers = {};
var inflight = 0;
var echoGuard = '';
var ui = {};
var dockTimer = null;

/* ---------------- helpers ---------------- */
function lsGet(k, d) { try { var v = origGet.call(localStorage, k); return v == null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { origSet.call(localStorage, k, v); } catch (e) {} }
function lsDel(k) { try { origDel.call(localStorage, k); } catch (e) {} }
function fa(n) { return String(n).replace(/[0-9]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[+d]; }); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function baseUrl() {
  var saved = lsGet(URL_KEY, '');
  var u = (global.ROOM404_FB_URL || saved || DEFAULT_URL).toString().trim();
  var m = u.match(/^(https:\/\/[^\/]+)/);
  return (m ? m[1] : u).replace(/\/+$/, '');
}
function mode() { return lsGet(MODE_KEY, 'online') === 'local' ? 'local' : 'online'; }
function localRooms() { try { return JSON.parse(origGet.call(localStorage, ROOMS_KEY)) || {}; } catch (e) { return {}; } }
function mirror() { try { origSet.call(localStorage, ROOMS_KEY, JSON.stringify(cache)); } catch (e) {} }
function same(a, b) { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } }

function notify() {
  try { global.dispatchEvent(new StorageEvent('storage', { key: ROOMS_KEY })); }
  catch (e) { try { global.dispatchEvent(new Event('storage')); } catch (e2) {} }
}

function toast(msg, kind, ms) {
  var host = document.getElementById('toasts');
  if (!host) return;
  var el = document.createElement('div');
  el.className = 'toast ' + (kind || '');
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(function () {
    el.classList.add('bye');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 340);
  }, ms || 3200);
  while (host.children.length > 4) host.removeChild(host.firstChild);
}

/* ---------------- status ---------------- */
var STATUS_TEXT = {
  boot: 'در حال اتصال…',
  connecting: 'در حال اتصال…',
  online: 'آنلاین (Firebase)',
  polling: 'آنلاین (نظرسنجی)',
  retry: 'اتصال… تلاش مجدد',
  rules: 'قوانین دیتابیس بسته است',
  offline: 'آفلاین — حالت محلی',
  local: 'حالت محلی (این دستگاه)'
};
function setStatus(s, err) {
  status = s;
  lastError = err || '';
  var label = STATUS_TEXT[s] || s;
  var bad = (s === 'offline' || s === 'rules' || s === 'retry');
  var mid = (s === 'connecting' || s === 'boot' || s === 'polling');

  ['netPill', 'netPill2'].forEach(function (id) {
    var p = document.getElementById(id);
    if (!p) return;
    p.classList.toggle('off', bad);
    var tx = p.querySelector('#netTx') || p.querySelectorAll('span')[1];
    if (tx) tx.textContent = label;
  });
  if (ui.dot) {
    ui.dot.style.background = bad ? '#ff5470' : (mid ? '#ffd166' : (s === 'local' ? '#a78bfa' : '#43e08a'));
    ui.dot.style.boxShadow = '0 0 9px ' + (bad ? '#ff5470' : (mid ? '#ffd166' : (s === 'local' ? '#a78bfa' : '#43e08a')));
    ui.dot.style.animation = mid ? 'n4pulse 1s infinite' : 'none';
  }
  if (ui.pillTx) ui.pillTx.textContent = label;
  if (ui.live) ui.live.textContent = label;
}

/* ---------------- writes ---------------- */
function queuePut(code, room) {
  if (!active) return;
  if (timers[code]) clearTimeout(timers[code]);
  timers[code] = setTimeout(function () {
    delete timers[code];
    doPut(code, room);
  }, WRITE_DELAY);
}
function queueDelete(code) {
  if (!active) return;
  if (timers[code]) clearTimeout(timers[code]);
  timers[code] = setTimeout(function () {
    delete timers[code];
    doDelete(code);
  }, WRITE_DELAY);
}
function doPut(code, room) {
  if (!active) return;
  inflight++;
  fetch(baseUrl() + '/rooms/' + encodeURIComponent(code) + '.json', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(room),
    cache: 'no-store'
  }).then(function (r) {
    inflight--;
    if (r.status === 401 || r.status === 403) { setStatus('rules', 'HTTP ' + r.status); }
    else if (!r.ok) { setStatus('retry', 'HTTP ' + r.status); }
    else if (status !== 'online' && status !== 'polling') { setStatus(es ? 'online' : 'polling'); }
  }).catch(function () {
    inflight--;
    setStatus('offline', 'network');
  });
}
function doDelete(code) {
  if (!active) return;
  fetch(baseUrl() + '/rooms/' + encodeURIComponent(code) + '.json', { method: 'DELETE', cache: 'no-store' })
    .catch(function () {});
}
function flush() {
  Object.keys(timers).forEach(function (code) {
    clearTimeout(timers[code]);
    delete timers[code];
    if (cache[code]) doPut(code, cache[code]); else doDelete(code);
  });
}

function acceptWrite(json) {
  var next;
  try { next = JSON.parse(json) || {}; } catch (e) { return; }
  var prev = cache;
  cache = next;
  mirror();
  Object.keys(next).forEach(function (code) {
    if (!prev[code] || !same(prev[code], next[code])) queuePut(code, next[code]);
  });
  Object.keys(prev).forEach(function (code) {
    if (!next[code]) queueDelete(code);
  });
}

/* ---------------- storage adapter ---------------- */
Storage.prototype.getItem = function (k) {
  if (this === localStorage && k === ROOMS_KEY && active && ready) return JSON.stringify(cache);
  return origGet.apply(this, arguments);
};
Storage.prototype.setItem = function (k, v) {
  if (this === localStorage && k === ROOMS_KEY && active && ready) { acceptWrite(v); return; }
  return origSet.apply(this, arguments);
};
Storage.prototype.removeItem = function (k) {
  if (this === localStorage && k === ROOMS_KEY && active && ready) { acceptWrite('{}'); return; }
  return origDel.apply(this, arguments);
};

/* ---------------- live sync ---------------- */
function closeStream() {
  if (es) { try { es.close(); } catch (e) {} es = null; }
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}
function applyRemote(map) {
  if (!map || typeof map !== 'object') map = {};
  if (same(map, cache)) return;
  cache = map;
  echoGuard = JSON.stringify(map);
  mirror();
  notify();
}
function startPolling() {
  if (pollTimer) return;
  setStatus('polling');
  pollTimer = setInterval(function () {
    if (!active) return;
    fetch(baseUrl() + '/rooms.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j !== null) applyRemote(j || {}); })
      .catch(function () {});
  }, 2500);
}
function openStream() {
  closeStream();
  if (typeof EventSource === 'undefined') { startPolling(); return; }
  var fails = 0;
  try { es = new EventSource(baseUrl() + '/rooms.json'); }
  catch (e) { startPolling(); return; }

  function patchIn(path, data) {
    if (!path || path === '/') { applyRemote(data || {}); return; }
    var parts = path.split('/').filter(Boolean);
    var next = JSON.parse(JSON.stringify(cache));
    var cur = next;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    var last = parts[parts.length - 1];
    if (data === null) delete cur[last]; else cur[last] = data;
    applyRemote(next);
  }

  es.addEventListener('put', function (e) {
    try { var p = JSON.parse(e.data); fails = 0; setStatus('online'); patchIn(p.path, p.data); } catch (x) {}
  });
  es.addEventListener('patch', function (e) {
    try {
      var p = JSON.parse(e.data);
      if (p && p.data && typeof p.data === 'object') {
        Object.keys(p.data).forEach(function (k) {
          patchIn((p.path === '/' ? '' : p.path) + '/' + k, p.data[k]);
        });
      }
      setStatus('online');
    } catch (x) {}
  });
  es.addEventListener('cancel', function () { setStatus('rules', 'cancel'); });
  es.onerror = function () {
    fails++;
    if (fails >= 2) { setStatus('retry'); startPolling(); }
  };
}

function pruneOld(map) {
  var now = Date.now();
  Object.keys(map || {}).forEach(function (code) {
    var r = map[code];
    if (r && r.createdAt && now - r.createdAt > ROOM_TTL) {
      delete map[code];
      doDelete(code);
    }
  });
  return map;
}

function connect() {
  closeStream();
  ready = false;
  active = false;
  if (mode() === 'local') { setStatus('local'); cache = localRooms(); return; }
  setStatus('connecting');
  fetch(baseUrl() + '/rooms.json', { cache: 'no-store' })
    .then(function (r) {
      if (r.status === 401 || r.status === 403) { setStatus('rules', 'HTTP ' + r.status); return null; }
      if (!r.ok) { setStatus('offline', 'HTTP ' + r.status); return null; }
      return r.json();
    })
    .then(function (server) {
      if (server === null) { cache = localRooms(); return; }
      server = server || {};
      var mine = localRooms();
      Object.keys(mine).forEach(function (code) {
        var local = mine[code];
        if (!local) return;
        var remote = server[code];
        if (!remote || (local.createdAt || 0) > (remote.createdAt || 0)) {
          server[code] = local;
          queuePut(code, local);
        }
      });
      cache = pruneOld(server);
      mirror();
      ready = true;
      active = true;
      setStatus('online');
      notify();
      openStream();
    })
    .catch(function () {
      cache = localRooms();
      setStatus('offline', 'network');
    });
}

function setMode(m) {
  lsSet(MODE_KEY, m === 'local' ? 'local' : 'online');
  flush();
  closeStream();
  ready = false;
  active = false;
  if (m === 'local') { cache = localRooms(); setStatus('local'); notify(); }
  else connect();
  renderPanel();
}

/* ---------------- diagnostics ---------------- */
function runTest(cb) {
  var out = [];
  var u = baseUrl();
  var okUrl = /^https:\/\/[a-z0-9\-\.]+\.(firebaseio\.com|firebasedatabase\.app)$/i.test(u);
  out.push({ ok: okUrl, t: 'آدرس دیتابیس', d: u });
  var t0 = performance.now();
  fetch(u + '/.json?shallow=true', { cache: 'no-store' })
    .then(function (r) {
      var lat = Math.round(performance.now() - t0);
      if (r.status === 401 || r.status === 403) {
        out.push({ ok: false, t: 'خواندن (خطای ' + fa(r.status) + ')', d: 'قوانین بسته است؛ از تب «قوانین» کپی کن و در Console → Rules منتشر کن.' });
      } else if (r.ok) {
        out.push({ ok: true, t: 'خواندن دیتابیس (' + fa(lat) + ' میلی‌ثانیه)', d: 'اتصال برقرار است.' });
      } else {
        out.push({ ok: false, t: 'خواندن (HTTP ' + fa(r.status) + ')', d: 'آدرس را دقیق از تب Realtime Database کپی کن؛ دیتابیس اروپا دامنه‌ی firebasedatabase.app دارد.' });
      }
      var id = 'diag' + Date.now();
      return fetch(u + '/_diag/' + id + '.json', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: String(Date.now())
      }).then(function (w) {
        if (w.status === 401 || w.status === 403) {
          out.push({ ok: false, t: 'نوشتن (خطای ' + fa(w.status) + ')', d: 'دسترسی نوشتن بسته است؛ همان قوانین را اعمال کن.' });
        } else if (w.ok) {
          out.push({ ok: true, t: 'نوشتن در دیتابیس', d: 'ساخت اتاق و ورود کار می‌کند.' });
          fetch(u + '/_diag/' + id + '.json', { method: 'DELETE' }).catch(function () {});
        } else {
          out.push({ ok: false, t: 'نوشتن (HTTP ' + fa(w.status) + ')', d: 'آدرس یا قوانین را بررسی کن.' });
        }
      }).catch(function () {
        out.push({ ok: false, t: 'نوشتن ناموفق', d: 'شبکه در دسترس نیست.' });
      });
    })
    .catch(function () {
      out.push({ ok: false, t: 'عدم دسترسی به سرور', d: 'اینترنت یا فیلترشکن را بررسی کن؛ ممکن است آدرس هم اشتباه باشد.' });
    })
    .then(function () {
      out.push({
        ok: typeof EventSource !== 'undefined',
        t: 'جریان زنده (SSE)',
        d: 'اگر قطع شود، خودکار به نظرسنجی هر ۲.۵ ثانیه سوییچ می‌کند.'
      });
      cb(out);
    });
}

/* ---------------- interface ---------------- */
var CSS = '' +
'.n4-dock{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:46;display:flex;gap:8px;align-items:center;direction:rtl;font-family:Vazirmatn,Tahoma,Arial,sans-serif}' +
'.n4-hide{display:none!important}' +
'.n4-pill{display:inline-flex;align-items:center;gap:7px;padding:7px 13px;border-radius:99px;font-size:12.5px;font-weight:700;color:#eaf0ff;background:rgba(18,26,48,.55);border:1px solid rgba(150,180,245,.44);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 6px 22px rgba(0,0,0,.4)}' +
'.n4-dot{width:8px;height:8px;border-radius:50%;background:#43e08a;box-shadow:0 0 9px #43e08a;flex:none}' +
'@keyframes n4pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.35)}}' +
'.n4-gear{width:42px;height:42px;border-radius:13px;font-size:19px;display:flex;align-items:center;justify-content:center;color:#eaf0ff;background:rgba(18,26,48,.55);border:1.5px solid rgba(150,180,245,.44);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);cursor:pointer;transition:.15s;box-shadow:0 6px 22px rgba(0,0,0,.4)}' +
'.n4-gear:hover{border-color:#ffb347;box-shadow:0 0 18px #ffb34733}' +
'.n4-gear:active{transform:scale(.9)}' +
'.n4-scrim{position:fixed;inset:0;z-index:80;background:#020409cc;backdrop-filter:blur(7px);display:none;align-items:center;justify-content:center;padding:16px;font-family:Vazirmatn,Tahoma,Arial,sans-serif;direction:rtl;text-align:right}' +
'.n4-scrim.n4-on{display:flex}' +
'@keyframes n4rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}' +
'.n4-panel{width:min(520px,94vw);max-height:min(86vh,760px);overflow-y:auto;background:linear-gradient(165deg,rgba(20,32,66,.97),rgba(10,17,36,.97));border:1px solid rgba(150,180,245,.44);border-radius:20px;padding:20px;color:#eaf0ff;animation:n4rise .3s cubic-bezier(.2,.9,.3,1.2) both;box-shadow:0 30px 80px #000c;line-height:1.8;font-size:15px}' +
'.n4-panel::-webkit-scrollbar{width:9px}' +
'.n4-panel::-webkit-scrollbar-track{background:#0a1226;border-radius:9px}' +
'.n4-panel::-webkit-scrollbar-thumb{background:linear-gradient(180deg,#ff8a3d,#ff2d78);border-radius:9px;border:2px solid #0a1226}' +
'.n4-panel{scrollbar-width:thin;scrollbar-color:#ff8a3d #0a1226}' +
'.n4-h{font-size:18px;color:#ffd166;font-weight:800;margin-bottom:12px}' +
'.n4-x{float:left;width:34px;height:34px;border-radius:10px;background:rgba(18,26,48,.6);border:1px solid rgba(130,160,225,.26);color:#eaf0ff;font-size:15px;cursor:pointer}' +
'.n4-x:hover{border-color:#ff5470;color:#ff5470}' +
'.n4-tabs{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}' +
'.n4-tab{padding:7px 13px;border-radius:10px;font-size:13px;font-weight:700;border:1px solid rgba(130,160,225,.26);color:#9db0d8;background:rgba(18,26,48,.46);cursor:pointer;font-family:inherit}' +
'.n4-tab.n4-on{color:#241303;background:linear-gradient(120deg,#ff8a3d,#ffd166);border-color:#ffd166}' +
'.n4-tp{display:none}.n4-tp.n4-on{display:block}' +
'.n4-in{width:100%;padding:11px 14px;border-radius:12px;border:1.5px solid rgba(130,160,225,.26);background:rgba(9,15,32,.72);color:#eaf0ff;font-size:14px;outline:none;direction:ltr;text-align:left;font-family:Consolas,monospace}' +
'.n4-in:focus{border-color:#ffb347;box-shadow:0 0 0 3px #ffb34722}' +
'.n4-row{display:flex;gap:10px;align-items:center;margin-top:10px}' +
'.n4-btn{flex:1;padding:11px 16px;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;border:1.5px solid rgba(150,180,245,.44);background:rgba(24,34,62,.62);color:#eaf0ff;transition:.14s}' +
'.n4-btn:active{transform:scale(.97)}' +
'.n4-btn.n4-p{background:linear-gradient(120deg,#ff8a3d,#ffb347 55%,#ffd166);color:#241303;border-color:#ffd16688}' +
'.n4-btn.n4-c{background:linear-gradient(120deg,#0e7490,#0891b2);border-color:#2fd6ff66;color:#eafcff}' +
'.n4-btn.n4-v{background:linear-gradient(120deg,#6d28d9,#a78bfa);border-color:#a78bfa66;color:#f6f2ff}' +
'.n4-dg{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-bottom:1px dashed #22335a;font-size:13px}' +
'.n4-dg:last-child{border:none}' +
'.n4-dg b{display:block;font-size:13px}' +
'.n4-dg span{color:#9db0d8;font-size:12px;line-height:1.9}' +
'.n4-ok b{color:#43e08a}.n4-no b{color:#ff5470}.n4-run b{color:#2fd6ff}' +
'.n4-code{background:#060b17;border:1px solid rgba(130,160,225,.26);border-radius:11px;padding:12px;font-family:Consolas,monospace;font-size:12px;direction:ltr;text-align:left;color:#9fe8ff;white-space:pre;overflow-x:auto}' +
'.n4-code::-webkit-scrollbar{height:8px}' +
'.n4-code::-webkit-scrollbar-track{background:#0a1226}' +
'.n4-code::-webkit-scrollbar-thumb{background:#ff8a3d;border-radius:8px}' +
'.n4-hint{color:#9db0d8;font-size:13px}' +
'.n4-live{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:99px;font-size:12.5px;font-weight:700;background:rgba(18,26,48,.5);border:1px solid rgba(150,180,245,.44);margin-bottom:10px}' +
'.n4-step{display:flex;gap:9px;padding:7px 0;font-size:13.5px;align-items:flex-start}' +
'.n4-step i{font-style:normal;flex:none;width:22px;height:22px;border-radius:7px;background:linear-gradient(120deg,#ff8a3d,#ffd166);color:#241303;font-weight:900;font-size:12px;display:flex;align-items:center;justify-content:center}';

function injectStyle() {
  var s = document.createElement('style');
  s.id = 'n4style';
  s.textContent = CSS;
  document.head.appendChild(s);
}

var RULES = '{\n  "rules": {\n    ".read": true,\n    ".write": true\n  }\n}';

function buildUI() {
  var dock = document.createElement('div');
  dock.className = 'n4-dock';
  dock.innerHTML =
    '<span class="n4-pill"><span class="n4-dot" id="n4dot"></span><span id="n4tx">در حال اتصال…</span></span>' +
    '<button class="n4-gear" id="n4gear" title="تنظیمات سرور">⚙️</button>';
  document.body.appendChild(dock);

  var scrim = document.createElement('div');
  scrim.className = 'n4-scrim';
  scrim.id = 'n4scrim';
  scrim.innerHTML =
    '<div class="n4-panel">' +
      '<button class="n4-x" id="n4close">✕</button>' +
      '<div class="n4-h">🌐 سرور چندنفره</div>' +
      '<div class="n4-live"><span class="n4-dot" id="n4dot2"></span><span id="n4live">—</span></div>' +
      '<div class="n4-tabs">' +
        '<button class="n4-tab n4-on" data-tp="n4t1">اتصال</button>' +
        '<button class="n4-tab" data-tp="n4t2">قوانین</button>' +
        '<button class="n4-tab" data-tp="n4t3">راهنما</button>' +
      '</div>' +
      '<div class="n4-tp n4-on" id="n4t1">' +
        '<div class="n4-hint">آدرس Realtime Database را از کنسول فایربیس کپی کن:</div>' +
        '<div style="height:8px"></div>' +
        '<input class="n4-in" id="n4url" placeholder="https://PROJECT-default-rtdb.firebaseio.com">' +
        '<div class="n4-row"><button class="n4-btn n4-c" id="n4save">💾 ذخیره و اتصال</button><button class="n4-btn n4-p" id="n4test">🧪 تست اتصال</button></div>' +
        '<div style="height:12px"></div><div id="n4res"></div>' +
        '<div style="height:12px"></div>' +
        '<button class="n4-btn n4-v" id="n4mode" style="width:100%">📴 رفتن به حالت محلی</button>' +
      '</div>' +
      '<div class="n4-tp" id="n4t2">' +
      '</div>' +
      '<div class="n4-tp" id="n4t3"><div class="n4-hint">آدرس دیتابیس Firebase را وارد و ذخیره کن، بعد «تست اتصال» را بزن.</div></div>' +
    '</div>';
  document.body.appendChild(scrim);
  ui = { dock: dock, scrim: scrim };
  var pre = document.createElement('pre');
  pre.className = 'n4-code';
  pre.textContent = Array.isArray(RULES) ? RULES.join('\n') : typeof RULES === 'string' ? RULES : JSON.stringify(RULES, null, 2);
  scrim.querySelector('#n4t2').appendChild(pre);

  var $ = function (id) { return document.getElementById(id); };
  var tabs = scrim.querySelectorAll('.n4-tab'), pages = scrim.querySelectorAll('.n4-tp');
  function show(id) {
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('n4-on', tabs[i].getAttribute('data-tp') === id);
    for (var j = 0; j < pages.length; j++) pages[j].style.display = pages[j].id === id ? 'block' : 'none';
  }
  for (var i = 0; i < tabs.length; i++) tabs[i].onclick = function () { show(this.getAttribute('data-tp')); };
  show('n4t1');
  $('n4gear').onclick = function () { scrim.style.display = 'flex'; $('n4url').value = baseUrl(); renderPanel(); };
  $('n4close').onclick = function () { scrim.style.display = 'none'; };
  $('n4save').onclick = function () {
    lsSet(URL_KEY, $('n4url').value.trim());
    setMode('online');
  };
  $('n4mode').onclick = function () { setMode(mode() === 'local' ? 'online' : 'local'); };
  $('n4test').onclick = function () {
    runTest(function (res) { $('n4res').textContent = JSON.stringify(res, null, 2); });
  };
  scrim.style.display = 'none';
  renderPanel();
}

function renderPanel() {
  var live = document.getElementById('n4live');
  if (live) live.textContent = status + (lastError ? ' — ' + lastError : '');
  var btn = document.getElementById('n4mode');
  if (btn) btn.textContent = mode() === 'local' ? '🌐 رفتن به حالت آنلاین' : '📴 رفتن به حالت محلی';
}

/* ---------------- public API ---------------- */
global.IslandNetwork = { connect: connect, setMode: setMode, mode: mode, runTest: runTest };

function start() { buildUI(); setMode(mode()); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();

})(window);

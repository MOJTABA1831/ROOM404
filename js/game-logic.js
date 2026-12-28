// js/game-logic.js — ROOM 404 game rules (modular build, file 4)
// Depends on: window.ISLAND_MAP_DATA  (data/island-map-v2.js)
// Design rules honored here:
//   - No round timer. The round ends only by solving the temple or admin action.
//   - Clues are hidden: nothing auto-triggers. Discovery happens only via inspect.
//   - Inspect cooldown, sabotage cooldown, scan cooldown, wrong-code lockout are configurable.
//   - Player count is configurable; roles are assigned by assignRoles().
(function (global) {
'use strict';

/* ---------------- map + config ---------------- */
function getMapData() {
  if (!global.ISLAND_MAP_DATA) {
    throw new Error('ISLAND_MAP_DATA is not loaded. Load data/island-map-v2.js first.');
  }
  return global.ISLAND_MAP_DATA;
}

var DEFAULT_RULES = {
  roundTimer: false,
  inspectCooldownMs: 3000,
  autoTrigger: false,
  revealMarkersOnlyAfterInspect: true,
  repairCost: 20,
  startCoins: 10,
  maxPlayers: { min: 2, max: 12, default: 8 },
  thiefSabotageCooldownMs: 45000,
  traceScanCooldownMs: 60000,
  wrongCodeCooldownMs: 5000,
  clueCooldownMs: 20000,
  randomizePositions: false
};
var DEFAULT_REWARDS = { poem: 6, item: 6, horn: 4, gate: 10 };

function rules() {
  var meta = getMapData().meta || {};
  var src = meta.rules || {};
  var out = {};
  for (var k in DEFAULT_RULES) {
    if (Object.prototype.hasOwnProperty.call(DEFAULT_RULES, k)) {
      out[k] = (src[k] !== undefined) ? src[k] : DEFAULT_RULES[k];
    }
  }
  out.maxPlayers = {};
  var mp = DEFAULT_RULES.maxPlayers;
  for (var m in mp) out.maxPlayers[m] = mp[m];
  var sm = (src.maxPlayers || {});
  for (var n in sm) out.maxPlayers[n] = sm[n];
  return out;
}
function rewards() {
  var meta = getMapData().meta || {};
  var out = {};
  for (var k in DEFAULT_REWARDS) out[k] = DEFAULT_REWARDS[k];
  var src = meta.rewards || {};
  for (var j in src) out[j] = src[j];
  return out;
}
function getInspectCooldownMs() { return rules().inspectCooldownMs; }

/* ---------------- code normalization (Persian/Arabic digits -> latin) ---------------- */
function normalizeCode(str) {
  return String(str || '')
    .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
    .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
    .replace(/[^0-9a-zA-Z]/g, '')
    .toLowerCase();
}

/* ---------------- object placement (faithful to the authored map) ---------------- */
var homes = null;
function homePositions() {
  if (!homes) {
    homes = {};
    getMapData().objects.forEach(function (o) { homes[o.id] = { x: o.x, y: o.y }; });
  }
  return homes;
}
function applyObjectPositions(roomState) {
  var home = homePositions();
  var saved = (roomState && roomState.objectPositions) || {};
  getMapData().objects.forEach(function (o) {
    var p = saved[o.id] || home[o.id];
    o.x = p.x;
    o.y = p.y;
  });
}
function buildObjectPositions() {
  // Exact map requirement: objects stay at their authored homes every round.
  return homePositions();
}

/* ---------------- poem sets ---------------- */
function pickRandomPoemSet() {
  var sets = getMapData().poemSets || [];
  if (!sets.length) return null;
  return sets[Math.floor(Math.random() * sets.length)];
}
function getActivePoemSet(roomState) {
  var sets = getMapData().poemSets || [];
  if (!sets.length) return null;
  var id = roomState && roomState.activePoemSetId;
  for (var i = 0; i < sets.length; i++) if (sets[i].setId === id) return sets[i];
  return sets[0];
}

/* ---------------- session setup (no timer) ---------------- */
function initSession(roomState, nowTs) {
  var data = getMapData();
  var R = rules();
  var chosen = pickRandomPoemSet();
  var z1 = data.zones[0];

  roomState.activePoemSetId = chosen ? chosen.setId : (data.poemSets[0] ? data.poemSets[0].setId : '');
  roomState.activePoemSetTitle = chosen ? chosen.title : '';
  roomState.unlockedZoneIndex = data.zones.length - 1; // whole labyrinth open from the start
  roomState.collectedItems = {};
  roomState.discoveredPoems = {};
  roomState.activatedSignals = [];
  roomState.damagedObjects = {};
  roomState.jammedGates = {};
  roomState.thiefTraces = [];
  roomState.lastSabotageAt = 0;
  roomState.lastTraceScanAt = 0;
  roomState.lastWrongCodeAt = 0;
  roomState.lastStartTs = nowTs || Date.now();
  roomState.objectPositions = buildObjectPositions();
  roomState.endsAt = null; // no round timer
  applyObjectPositions(roomState);

  if (Array.isArray(roomState.players)) {
    roomState.players.forEach(function (p, idx) {
      p.zoneIndex = 0;
      p.x = z1.spawnPoint.x + ((idx % 4) - 1.5) * 28;
      p.y = z1.spawnPoint.y + Math.floor(idx / 4) * 24;
      p.dir = 1;
      p.out = false;
      if (typeof p.coins !== 'number') p.coins = R.startCoins;
    });
  }
  return roomState;
}

/* ---------------- roles ---------------- */
function assignRoles(players, thiefEnabled) {
  var humans = (players || []).filter(function (p) { return !p.bot; });
  var idx = humans.map(function (_, i) { return i; });
  for (var i = idx.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = idx[i]; idx[i] = idx[j]; idx[j] = t;
  }
  humans.forEach(function (p) { p.role = 'جستجوگر'; });
  if (humans.length >= 2) humans[idx[0]].role = 'دارنده‌ی کد';
  if (thiefEnabled && humans.length >= 3) humans[idx[1]].role = 'دزد';
  return players;
}
function teamOf(player) {
  return (player && player.role === 'دزد') ? 'thief' : 'search';
}

/* ---------------- discovery (inspect only, hidden clues) ---------------- */
function findNearbyObject(roomState, pos) {
  var data = getMapData();
  var best = null, bestDist = Infinity;
  for (var i = 0; i < data.objects.length; i++) {
    var obj = data.objects[i];
    if (obj.mechanics.indexOf('pickup') >= 0 && roomState.collectedItems && roomState.collectedItems[obj.id]) continue;
    var d = Math.hypot(pos.x - obj.x, pos.y - obj.y);
    var r = obj.radius || 48;
    if (d <= r && d < bestDist) { bestDist = d; best = obj; }
  }
  return best;
}

function executeObjectInteraction(roomState, playerName, pos, nowTs) {
  var ts = nowTs || Date.now();
  var RW = rewards();
  var me = null;
  var players = roomState.players || [];
  for (var i = 0; i < players.length; i++) if (players[i].name === playerName) { me = players[i]; break; }
  if (!me || me.out) return { ok: false, toast: 'بازیکن حذف‌شده نمی‌تواند تعامل کند.' };

  var near = findNearbyObject(roomState, pos);
  if (!near) {
    if (me.role === 'دارنده‌ی کد') return scanThiefTraces(roomState, playerName, ts);
    return { ok: false, toast: 'اینجا چیزی برای بررسی نیست؛ نزدیک یک شیء برو و دوباره بررسی بزن.' };
  }

  var results = { ok: true, mutated: false, object: near, toast: '', modalType: null, poemInfo: null, hornSignal: null, gateInfo: null };
  var isDamaged = !!(roomState.damagedObjects && roomState.damagedObjects[near.id]);

  // 1) relic pickup
  if (near.mechanics.indexOf('pickup') >= 0) {
    roomState.collectedItems = roomState.collectedItems || {};
    if (!roomState.collectedItems[near.id]) {
      roomState.collectedItems[near.id] = {
        by: playerName, at: ts,
        title: near.pickupConfig ? near.pickupConfig.title : near.name,
        icon: near.pickupConfig ? near.pickupConfig.icon : '🎒',
        description: near.pickupConfig ? near.pickupConfig.description : ''
      };
      me.coins = (me.coins || 0) + RW.item;
      results.mutated = true;
      results.toast = '🎒 «' + roomState.collectedItems[near.id].title + '» برداشته شد (+' + RW.item + ' سکه)!';
    }
  }

  // 2) horn / bell
  if (near.mechanics.indexOf('horn') >= 0 && near.hornConfig) {
    var cfg = near.hornConfig;
    if (isDamaged) {
      results.toast = '⚠️ مکانیزم صوتی دستکاری شده و صدا خفه است! اول تعمیرش کنید.';
      results.modalType = 'damaged_object';
      return results;
    }
    roomState.activatedSignals = roomState.activatedSignals || [];
    var lastSame = null;
    for (var s = roomState.activatedSignals.length - 1; s >= 0; s--) {
      if (roomState.activatedSignals[s].signalId === cfg.signalId) { lastSame = roomState.activatedSignals[s]; break; }
    }
    if (lastSame && (ts - lastSame.at) < (cfg.cooldownMs || 4000)) {
      results.toast = '⏳ پژواک زنگ هنوز در طنین است؛ کمی صبر کن.';
      return results;
    }
    var firstTime = !roomState.activatedSignals.some(function (x) { return x.signalId === cfg.signalId; });
    roomState.activatedSignals.push({ signalId: cfg.signalId, by: playerName, at: ts });
    if (roomState.activatedSignals.length > 40) roomState.activatedSignals.shift();
    if (firstTime) me.coins = (me.coins || 0) + RW.horn;
    results.mutated = true;
    results.hornSignal = {
      signalId: cfg.signalId, x: near.x, y: near.y,
      toneHz: cfg.toneHz || 440, durationMs: cfg.durationMs || 600,
      pulseColor: cfg.pulseColor || '#2fd6ff'
    };
    results.toast = (cfg.message || '📯 سیگنال ارسال شد!') + (firstTime ? ' (+' + RW.horn + ' سکه)' : '');
  }

  // 3) poem
  if (near.mechanics.indexOf('poem') >= 0 && near.poemId) {
    var set = getActivePoemSet(roomState);
    var entry = (set && set.poems) ? set.poems[near.poemId] : null;
    if (entry) {
      if (!isDamaged) {
        roomState.discoveredPoems = roomState.discoveredPoems || {};
        if (!roomState.discoveredPoems[near.poemId]) {
          roomState.discoveredPoems[near.poemId] = { by: playerName, at: ts };
          me.coins = (me.coins || 0) + RW.poem;
          results.mutated = true;
          if (!results.toast) results.toast = '📜 بیت جدید کشف شد و در کوله ذخیره شد (+' + RW.poem + ' سکه)!';
        }
      }
      results.modalType = 'poem';
      results.poemInfo = {
        objectId: near.id, objectName: near.name, poemId: near.poemId,
        verse: isDamaged ? entry.garbledVerse : entry.verse,
        damaged: isDamaged
      };
    }
  } else if (near.mechanics.indexOf('trigger') >= 0 && near.mechanics.indexOf('horn') < 0 && near.mechanics.indexOf('gate') < 0) {
    if (!results.toast) results.toast = near.onTrigger ? near.onTrigger.logText : ('بررسی ' + near.name + ' انجام شد.');
  }

  // 4) final gate (temple)
  if (near.mechanics.indexOf('gate') >= 0) {
    results.modalType = 'gate';
    results.gateInfo = {
      objectId: near.id, objectName: near.name,
      jammed: !!(roomState.jammedGates && roomState.jammedGates.final)
    };
  }
  return results;
}

/* ---------------- final gate ---------------- */
function attemptUnlockGate(roomState, playerName, enteredCode, nowTs) {
  var ts = nowTs || Date.now();
  var data = getMapData();
  var R = rules();
  var RW = rewards();
  var me = null;
  var players = roomState.players || [];
  for (var i = 0; i < players.length; i++) if (players[i].name === playerName) { me = players[i]; break; }
  if (!me || me.out) return { ok: false, toast: 'اجازه نداری.' };
  if (roomState.jammedGates && roomState.jammedGates.final) {
    return { ok: false, toast: '⚠️ قفل معبد گیر کرده؛ اول تعمیرش کنید.' };
  }
  var wrongDiff = ts - (roomState.lastWrongCodeAt || 0);
  if (wrongDiff < R.wrongCodeCooldownMs) {
    var wait = Math.ceil((R.wrongCodeCooldownMs - wrongDiff) / 1000);
    return { ok: false, toast: '⏳ قفل امنیتی فعال است؛ ' + wait + ' ثانیه صبر کن.' };
  }
  var finalZone = data.zones[data.zones.length - 1];
  var cond = finalZone.unlockCondition || {};
  var set = getActivePoemSet(roomState);
  var expected = (set && set.gateCodes) ? set.gateCodes[finalZone.id] : '';

  var collected = roomState.collectedItems || {};
  var reqItems = cond.requiredItemIds || [];
  for (var a = 0; a < reqItems.length; a++) {
    if (!collected[reqItems[a]]) {
      var io = null;
      for (var b = 0; b < data.objects.length; b++) if (data.objects[b].id === reqItems[a]) { io = data.objects[b]; break; }
      var title = (io && io.pickupConfig) ? io.pickupConfig.title : reqItems[a];
      return { ok: false, toast: '🔒 هنوز «' + title + '» را برنداشته‌اید!' };
    }
  }
  var found = roomState.discoveredPoems || {};
  var reqPoems = cond.requiredPoemIds || [];
  for (var c = 0; c < reqPoems.length; c++) {
    if (!found[reqPoems[c]]) return { ok: false, toast: '🔒 هنوز همه‌ی بیت‌ها پیدا نشده؛ بیشتر بگرد!' };
  }
  if (normalizeCode(enteredCode) !== normalizeCode(expected)) {
    roomState.lastWrongCodeAt = ts;
    return { ok: false, wrongCode: true, toast: '❌ رمز اشتباه است! (۵ ثانیه قفل امنیتی)' };
  }
  me.coins = (me.coins || 0) + RW.gate;
  roomState.status = 'over';
  roomState.winner = 'جستجو';
  roomState.winnerName = playerName;
  roomState.winReason = 'هر بیت و یادگار جمع شد و معبد ROOM 404 با رمز «' + expected + '» گشوده شد.';
  return { ok: true, victory: true, toast: '🏆 رمز درست بود! تیم جستجو پیروز شد!' };
}

/* ---------------- thief / repair / scan ---------------- */
function thiefSabotage(roomState, playerName, targetType, targetId, nowTs) {
  var ts = nowTs || Date.now();
  var data = getMapData();
  var R = rules();
  var me = null;
  var players = roomState.players || [];
  for (var i = 0; i < players.length; i++) if (players[i].name === playerName) { me = players[i]; break; }
  if (!me || me.out || me.role !== 'دزد') return { ok: false, toast: 'دسترسی غیرمجاز.' };
  var diff = ts - (roomState.lastSabotageAt || 0);
  if (diff < R.thiefSabotageCooldownMs) {
    var wait = Math.ceil((R.thiefSabotageCooldownMs - diff) / 1000);
    return { ok: false, toast: '⏳ ' + wait + ' ثانیه تا خرابکاری بعدی.' };
  }
  roomState.lastSabotageAt = ts;
  roomState.thiefTraces = roomState.thiefTraces || [];

  if (targetType === 'object') {
    var obj = null;
    for (var j = 0; j < data.objects.length; j++) if (data.objects[j].id === targetId) { obj = data.objects[j]; break; }
    if (!obj || !obj.sabotageable) return { ok: false, toast: 'این شیء قابل دستکاری نیست.' };
    roomState.damagedObjects = roomState.damagedObjects || {};
    if (roomState.damagedObjects[targetId]) return { ok: false, toast: 'این شیء همین حالا هم مخدوش است.' };
    roomState.damagedObjects[targetId] = { at: ts };
    roomState.thiefTraces.push({ x: obj.x, y: obj.y, kind: 'مخدوش کردن ' + obj.name, at: ts });
    if (roomState.thiefTraces.length > 16) roomState.thiefTraces.shift();
    return { ok: true, toast: '🤫 یواشکی مخدوش کردی! هیچ اعلانی برای بقیه نرفت.' };
  }
  if (targetType === 'gate') {
    roomState.jammedGates = roomState.jammedGates || {};
    if (roomState.jammedGates.final) return { ok: false, toast: 'قفل معبد همین حالا هم گیر کرده.' };
    roomState.jammedGates.final = true;
    roomState.thiefTraces.push({ x: me.x || 0, y: me.y || 0, kind: 'قفل کردن معبد', at: ts });
    if (roomState.thiefTraces.length > 16) roomState.thiefTraces.shift();
    return { ok: true, toast: '🤫 قفل معبد را مختل کردی!' };
  }
  return { ok: false, toast: 'عملیات نامعتبر.' };
}

function repairTarget(roomState, playerName, targetType, targetId) {
  var data = getMapData();
  var R = rules();
  var me = null;
  var players = roomState.players || [];
  for (var i = 0; i < players.length; i++) if (players[i].name === playerName) { me = players[i]; break; }
  if (!me || me.out) return { ok: false, toast: 'اجازه نداری.' };
  if ((me.coins || 0) < R.repairCost) {
    return { ok: false, toast: 'سکه کافی نداری! تعمیر ' + R.repairCost + ' سکه می‌خواهد.' };
  }
  if (targetType === 'object' && roomState.damagedObjects && roomState.damagedObjects[targetId]) {
    me.coins -= R.repairCost;
    delete roomState.damagedObjects[targetId];
    var obj = null;
    for (var j = 0; j < data.objects.length; j++) if (data.objects[j].id === targetId) { obj = data.objects[j]; break; }
    return { ok: true, toast: '✅ «' + (obj ? obj.name : 'شیء') + '» بازسازی شد!' };
  }
  if (targetType === 'gate' && roomState.jammedGates && roomState.jammedGates.final) {
    me.coins -= R.repairCost;
    delete roomState.jammedGates.final;
    return { ok: true, toast: '✅ قفل معبد تعمیر شد.' };
  }
  return { ok: false, toast: 'مورد آسیب‌دیده‌ای نیست.' };
}

function scanThiefTraces(roomState, playerName, nowTs) {
  var ts = nowTs || Date.now();
  var R = rules();
  var me = null;
  var players = roomState.players || [];
  for (var i = 0; i < players.length; i++) if (players[i].name === playerName) { me = players[i]; break; }
  if (!me || me.out || me.role !== 'دارنده‌ی کد') return { ok: false, toast: 'چیزی برای اسکن نیست.' };
  var diff = ts - (roomState.lastTraceScanAt || 0);
  if (diff < R.traceScanCooldownMs) {
    var wait = Math.ceil((R.traceScanCooldownMs - diff) / 1000);
    return { ok: false, toast: '⏳ حسگر در حال شارژ؛ ' + wait + ' ثانیه.' };
  }
  roomState.lastTraceScanAt = ts;
  var traces = (roomState.thiefTraces || []).slice(-6);
  return {
    ok: true, mutated: true, traces: traces,
    toast: traces.length
      ? ('🐾 ' + traces.length + ' ردپای دزد ثبت شد؛ شعاع دیدت بزرگ شد.')
      : '🔍 هنوز ردپایی ثبت نشده.'
  };
}

/* ---------------- helpers for HUD / hints ---------------- */
function getCooldownStatus(roomState, role, nowTs) {
  var ts = nowTs || Date.now();
  var R = rules();
  if (role === 'دزد') {
    var rem = Math.max(0, R.thiefSabotageCooldownMs - (ts - (roomState.lastSabotageAt || 0)));
    return { remainingMs: rem, totalMs: R.thiefSabotageCooldownMs, ready: rem === 0 };
  }
  if (role === 'دارنده‌ی کد') {
    var rem2 = Math.max(0, R.traceScanCooldownMs - (ts - (roomState.lastTraceScanAt || 0)));
    return { remainingMs: rem2, totalMs: R.traceScanCooldownMs, ready: rem2 === 0 };
  }
  return { remainingMs: 0, totalMs: 1, ready: true };
}

function zoneById(id) {
  var zs = getMapData().zones || [];
  for (var i = 0; i < zs.length; i++) if (zs[i].id === id) return zs[i];
  return null;
}

function getObjectiveHint(roomState) {
  var data = getMapData();
  var items = roomState.collectedItems || {};
  var poems = roomState.discoveredPoems || {};
  var i;
  for (i = 0; i < data.objects.length; i++) {
    var o = data.objects[i];
    if (o.pickupConfig && !items[o.id]) {
      var z = zoneById(o.zoneId);
      return '🧭 دنبال «' + o.pickupConfig.title + '» بگرد — جایی در ' + (z ? z.shortName : 'هزارتو') + '.';
    }
  }
  for (i = 0; i < data.objects.length; i++) {
    var p = data.objects[i];
    var damaged = roomState.damagedObjects && roomState.damagedObjects[p.id];
    if (p.poemId && !poems[p.poemId] && !damaged) {
      var zz = zoneById(p.zoneId);
      return '🧭 یک بیت در ' + (zz ? zz.shortName : 'هزارتو') + ' پنهان است؛ اشیاء را بررسی کن.';
    }
  }
  return '⛩️ همه‌چیز کامل است! به معبد شمال‌شرق برو و رمز نهایی را وارد کن.';
}

function countProgress(roomState) {
  var data = getMapData();
  var poemsTotal = 0, relicsTotal = 0, seen = {};
  data.objects.forEach(function (o) {
    if (o.poemId && !seen[o.poemId]) { seen[o.poemId] = true; poemsTotal++; }
    if (o.pickupConfig) relicsTotal++;
  });
  return {
    poems: Object.keys(roomState.discoveredPoems || {}).length,
    poemsTotal: poemsTotal,
    relics: Object.keys(roomState.collectedItems || {}).length,
    relicsTotal: relicsTotal
  };
}

/* ---------------- audio (horn tone) ---------------- */
function playHornTone(hz, ms) {
  try {
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    var ctx = new AC();
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz || 440, ctx.currentTime);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (ms || 600) / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ms || 600) / 1000 + 0.05);
  } catch (e) {}
}

/* ---------------- public API ---------------- */
global.IslandGameLogic = {
  getMapData: getMapData,
  rules: rules,
  rewards: rewards,
  getInspectCooldownMs: getInspectCooldownMs,
  normalizeCode: normalizeCode,
  homePositions: homePositions,
  applyObjectPositions: applyObjectPositions,
  buildObjectPositions: buildObjectPositions,
  pickRandomPoemSet: pickRandomPoemSet,
  getActivePoemSet: getActivePoemSet,
  initSession: initSession,
  assignRoles: assignRoles,
  teamOf: teamOf,
  findNearbyObject: findNearbyObject,
  executeObjectInteraction: executeObjectInteraction,
  attemptUnlockGate: attemptUnlockGate,
  thiefSabotage: thiefSabotage,
  repairTarget: repairTarget,
  scanThiefTraces: scanThiefTraces,
  getCooldownStatus: getCooldownStatus,
  zoneById: zoneById,
  getObjectiveHint: getObjectiveHint,
  countProgress: countProgress,
  playHornTone: playHornTone
};

})(window);

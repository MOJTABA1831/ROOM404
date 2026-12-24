// js/game-logic.js — منطق کامل بازی هزارتوی ۵ بخشی، اقتصاد سکه، کوله‌داون‌ها و نقش‌ها (ROOM 404 v4)
(function (global) {
  'use strict';

  const TRACE_SCAN_COOLDOWN_MS = 60 * 1000;
  const THIEF_SABOTAGE_COOLDOWN_MS = 45 * 1000;
  const WRONG_CODE_COOLDOWN_MS = 5 * 1000;
  const REPAIR_COST = 20;

  const REWARDS = {
    POEM_DISCOVERED: 6,
    ITEM_PICKED: 6,
    HORN_SOUNDED: 4,
    GATE_UNLOCKED: 10
  };

  function getMapData() {
    if (!global.ISLAND_MAP_DATA) {
      throw new Error('ISLAND_MAP_DATA بارگذاری نشده است. ابتدا data/island-map-v2.js را لود کنید.');
    }
    return global.ISLAND_MAP_DATA;
  }

  function normalizeCode(str) {
    return String(str || '')
      .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0))
      .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\s‌‍‎‏،,\.\-\!\؟\?؛:«»"'\(\)]+/g, '')
      .toLowerCase();
  }

  // ===== جای تصادفی سرنخ‌ها در هر دست =====
  // هر سرنخ تا این فاصله از جای اصلی‌اش جابه‌جا می‌شود تا متن بیت‌ها («دالان شرقی» و...) درست بماند.
  // اگر عدد را مثلاً 2000 کنی، سرنخ‌ها هر جای نقشه می‌توانند بیفتند.
  const ROAM = 170;
  const MIN_GAP = 130;                 // حداقل فاصله‌ی سرنخ‌ها از هم
  const FIXED_IDS = ['obj_grand_temple']; // معبد نهایی ثابت است

  let homes = null;
  function homePositions() {
    if (!homes) {
      homes = {};
      getMapData().objects.forEach(o => { homes[o.id] = { x: o.x, y: o.y }; });
    }
    return homes;
  }

  // همه‌ی نقطه‌هایی که از محل شروع می‌شود تا آن‌ها پیاده رفت
  let spots = null;
  function walkableSpots() {
    if (spots) return spots;
    const C = global.ISLAND_COLLISION;
    if (!C) return [];
    const bin = atob(C.data);
    const blocked = i => (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
    const sp = getMapData().zones[0].spawnPoint;
    const start = Math.floor(sp.y / C.cell) * C.w + Math.floor(sp.x / C.cell);
    const seen = new Uint8Array(C.w * C.h);
    const queue = [start];
    seen[start] = 1;
    spots = [];
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head], x = i % C.w, y = (i - x) / C.w;
      const near = [x > 0 ? i - 1 : -1, x < C.w - 1 ? i + 1 : -1, y > 0 ? i - C.w : -1, y < C.h - 1 ? i + C.w : -1];
      // فقط جاهایی که چسبیده به دیوار نیستند
      if (near.every(n => n >= 0 && !blocked(n))) spots.push({ x: x * C.cell + 1, y: y * C.cell + 1 });
      near.forEach(n => { if (n >= 0 && !seen[n] && !blocked(n)) { seen[n] = 1; queue.push(n); } });
    }
    return spots;
  }

  function randomObjectPositions() {
    const home = homePositions();
    const all = walkableSpots();
    const taken = FIXED_IDS.map(id => home[id]);
    const result = {};
    getMapData().objects.forEach(o => {
      if (FIXED_IDS.includes(o.id)) return;
      const h = home[o.id];
      const inRange = all.filter(p => Math.hypot(p.x - h.x, p.y - h.y) <= ROAM);
      const apart = inRange.filter(p => taken.every(t => Math.hypot(p.x - t.x, p.y - t.y) >= MIN_GAP));
      const pool = apart.length ? apart : inRange;
      const pick = pool.length ? pool[Math.floor(Math.random() * pool.length)] : h;
      result[o.id] = { x: pick.x, y: pick.y };
      taken.push(pick);
    });
    return result;
  }

  // جای سرنخ‌های همین اتاق را روی نقشه اعمال می‌کند (برای همه‌ی بازیکن‌ها یکسان)
  function applyObjectPositions(roomState) {
    const home = homePositions();
    const saved = (roomState && roomState.objectPositions) || {};
    getMapData().objects.forEach(o => {
      const p = saved[o.id] || home[o.id];
      o.x = p.x;
      o.y = p.y;
    });
  }

  function pickRandomPoemSet() {
    const data = getMapData();
    const sets = data.poemSets || [];
    if (!sets.length) return null;
    const chosen = sets[Math.floor(Math.random() * sets.length)];
    return {
      setId: chosen.setId,
      title: chosen.title
    };
  }

  function getActivePoemSet(roomState) {
    const data = getMapData();
    const sets = data.poemSets || [];
    if (!sets.length) return null;
    const targetId = roomState && roomState.activePoemSetId;
    return sets.find(s => s.setId === targetId) || sets[0];
  }

  function initIslandSessionState(roomState, nowTs) {
    const data = getMapData();
    const chosen = pickRandomPoemSet();
    const z1 = data.zones[0];
    roomState.activePoemSetId = chosen ? chosen.setId : 'set_tide';
    roomState.activePoemSetTitle = chosen ? chosen.title : '';
    roomState.unlockedZoneIndex = Math.max(0, getMapData().zones.length - 1); // کل هزارتو از ابتدا باز است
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
    roomState.objectPositions = randomObjectPositions();
    applyObjectPositions(roomState);

    if (Array.isArray(roomState.players)) {
      roomState.players.forEach((p, idx) => {
        p.zoneIndex = 0;
        p.room = 0;
        p.x = z1.spawnPoint.x + ((idx % 4) - 1.5) * 28;
        p.y = z1.spawnPoint.y + Math.floor(idx / 4) * 24;
        p.dir = 1;
      });
    }
    return roomState;
  }

  function getCooldownStatus(roomState, playerRole, nowTs) {
    const ts = nowTs || Date.now();
    if (!roomState) return { remainingMs: 0, totalMs: 1, ready: true };
    if (playerRole === 'دزد') {
      const diff = ts - (roomState.lastSabotageAt || 0);
      const rem = Math.max(0, THIEF_SABOTAGE_COOLDOWN_MS - diff);
      return { remainingMs: rem, totalMs: THIEF_SABOTAGE_COOLDOWN_MS, ready: rem === 0 };
    }
    if (playerRole === 'دارنده‌ی کد') {
      const diff = ts - (roomState.lastTraceScanAt || 0);
      const rem = Math.max(0, TRACE_SCAN_COOLDOWN_MS - diff);
      return { remainingMs: rem, totalMs: TRACE_SCAN_COOLDOWN_MS, ready: rem === 0 };
    }
    return { remainingMs: 0, totalMs: 1, ready: true };
  }

  function findNearbyObject(roomState, playerPos) {
    const data = getMapData();
    let best = null;
    let bestDist = Infinity;

    for (const obj of data.objects) {
      if (obj.mechanics.includes('pickup') && roomState.collectedItems && roomState.collectedItems[obj.id]) {
        continue;
      }
      const d = Math.hypot(playerPos.x - obj.x, playerPos.y - obj.y);
      const r = obj.radius || 48;
      if (d <= r && d < bestDist) {
        bestDist = d;
        best = obj;
      }
    }
    return best;
  }

  function checkAutoTriggers(roomState, playerPos, prevObjectId) {
    // بدون نمایش خودکار: همه‌چیز فقط با جستجو (دکمه‌ی بررسی) پیدا می‌شود
    return null;
    const near = findNearbyObject(roomState, playerPos);
    if (!near || near.id === prevObjectId) return null;
    if (!near.mechanics.includes('trigger')) return null;

    const isDamaged = Boolean(roomState.damagedObjects && roomState.damagedObjects[near.id]);
    const poemSet = getActivePoemSet(roomState);
    let poemText = null;

    if (near.poemId && poemSet && poemSet.poems[near.poemId]) {
      const pObj = poemSet.poems[near.poemId];
      poemText = isDamaged ? pObj.garbledVerse : pObj.verse;
    }

    return {
      object: near,
      damaged: isDamaged,
      poemId: near.poemId || null,
      poemText,
      logText: near.onTrigger ? near.onTrigger.logText : ''
    };
  }

  function executeObjectInteraction(roomState, playerName, playerPos, nowTs) {
    const ts = nowTs || Date.now();
    const me = (roomState.players || []).find(p => p.name === playerName);
    if (!me || me.out) {
      return { ok: false, toast: 'بازیکن حذف‌شده نمی‌تواند با محیط تعامل کند.' };
    }

    const near = findNearbyObject(roomState, playerPos);
    if (!near) {
      if (me.role === 'دارنده‌ی کد') {
        return scanThiefTraces(roomState, playerName, ts);
      }
      return {
        ok: false,
        toast: 'نزدیک یکی از اشیاء هزارتو (نیمکت، ستون، زنگ، چاه یا پلکان) برو و دکمه بررسی را بزن.'
      };
    }

    const results = {
      ok: true,
      mutated: false,
      object: near,
      toast: '',
      modalType: null,
      poemInfo: null,
      hornSignal: null,
      gateInfo: null
    };

    if (near.mechanics.includes('pickup')) {
      roomState.collectedItems = roomState.collectedItems || {};
      if (!roomState.collectedItems[near.id]) {
        roomState.collectedItems[near.id] = {
          by: playerName,
          at: ts,
          title: near.pickupConfig ? near.pickupConfig.title : near.name,
          icon: near.pickupConfig ? near.pickupConfig.icon : '🎒',
          description: near.pickupConfig ? near.pickupConfig.description : ''
        };
        me.coins = (me.coins || 0) + REWARDS.ITEM_PICKED;
        results.mutated = true;
        results.toast = `🎒 آیتم «${roomState.collectedItems[near.id].title}» برداشته شد (+${REWARDS.ITEM_PICKED} سکه)!`;
      }
    }

    if (near.mechanics.includes('horn') && near.hornConfig) {
      const cfg = near.hornConfig;
      const isDamaged = Boolean(roomState.damagedObjects && roomState.damagedObjects[near.id]);
      if (isDamaged) {
        results.toast = '⚠️ مکانیزم صوتی این نقطه دستکاری شده و صدا خفه است! ابتدا باید تعمیر شود.';
        results.modalType = 'damaged_object';
        return results;
      }
      roomState.activatedSignals = roomState.activatedSignals || [];
      const lastSame = [...roomState.activatedSignals].reverse().find(s => s.signalId === cfg.signalId);
      if (lastSame && (ts - lastSame.at) < (cfg.cooldownMs || 4000)) {
        const wait = Math.ceil(((cfg.cooldownMs || 4000) - (ts - lastSame.at)) / 1000);
        results.toast = `⏳ پژواک زنگ هنوز در حال طنین است؛ ${wait} ثانیه صبر کن.`;
        return results;
      }
      const firstTimeHorn = !roomState.activatedSignals.some(s => s.signalId === cfg.signalId);
      roomState.activatedSignals.push({ signalId: cfg.signalId, by: playerName, at: ts });
      if (roomState.activatedSignals.length > 40) roomState.activatedSignals.shift();
      if (firstTimeHorn) {
        me.coins = (me.coins || 0) + REWARDS.HORN_SOUNDED;
      }
      results.mutated = true;
      results.hornSignal = {
        signalId: cfg.signalId,
        x: near.x,
        y: near.y,
        toneHz: cfg.toneHz || 440,
        durationMs: cfg.durationMs || 600,
        pulseColor: cfg.pulseColor || '#00e5ff'
      };
      results.toast = (cfg.message || '📯 سیگنال صوتی ارسال شد!') + (firstTimeHorn ? ` (+${REWARDS.HORN_SOUNDED} سکه)` : '');
    }

    if (near.mechanics.includes('poem') && near.poemId) {
      const poemSet = getActivePoemSet(roomState);
      const isDamaged = Boolean(roomState.damagedObjects && roomState.damagedObjects[near.id]);
      const pEntry = poemSet && poemSet.poems ? poemSet.poems[near.poemId] : null;
      if (pEntry) {
        if (!isDamaged) {
          roomState.discoveredPoems = roomState.discoveredPoems || {};
          if (!roomState.discoveredPoems[near.poemId]) {
            roomState.discoveredPoems[near.poemId] = { by: playerName, at: ts };
            me.coins = (me.coins || 0) + REWARDS.POEM_DISCOVERED;
            results.mutated = true;
            if (!results.toast) {
              results.toast = `📜 بیت جدید پیدا شد و در کوله ذخیره شد (+${REWARDS.POEM_DISCOVERED} سکه)!`;
            }
          }
        }
        results.modalType = 'poem';
        results.poemInfo = {
          objectId: near.id,
          objectName: near.name,
          poemId: near.poemId,
          verse: isDamaged ? pEntry.garbledVerse : pEntry.verse,
          damaged: isDamaged
        };
      }
    } else if (near.mechanics.includes('trigger') && !near.mechanics.includes('horn') && !near.mechanics.includes('gate')) {
      results.toast = near.onTrigger ? near.onTrigger.logText : `بررسی ${near.name} انجام شد.`;
    }

    if (near.mechanics.includes('gate')) {
      const targetIdx = near.targetZoneIndex;
      const isFinalCore = targetIdx >= getMapData().zones.length;
      const alreadyOpen = !isFinalCore && targetIdx <= (roomState.unlockedZoneIndex || 0);
      results.modalType = 'gate';
      results.gateInfo = {
        objectId: near.id,
        objectName: near.name,
        targetZoneIndex: targetIdx,
        isFinalCore,
        alreadyOpen,
        jammed: Boolean(roomState.jammedGates && roomState.jammedGates[targetIdx])
      };
    }

    return results;
  }

  function attemptUnlockGate(roomState, playerName, targetZoneIndex, enteredCode, nowTs) {
    const ts = nowTs || Date.now();
    const data = getMapData();
    const me = (roomState.players || []).find(p => p.name === playerName);
    if (!me || me.out) return { ok: false, toast: 'بازیکن حذف‌شده اجازه باز کردن دروازه را ندارد.' };

    if (roomState.jammedGates && roomState.jammedGates[targetZoneIndex]) {
      return { ok: false, toast: '⚠️ قفل این گذرگاه دستکاری شده و گیر کرده است! ابتدا باید تعمیر شود.' };
    }

    const wrongDiff = ts - (roomState.lastWrongCodeAt || 0);
    if (wrongDiff < WRONG_CODE_COOLDOWN_MS) {
      const wait = Math.ceil((WRONG_CODE_COOLDOWN_MS - wrongDiff) / 1000);
      return { ok: false, toast: `⏳ قفل امنیتی موقتاً فعال است؛ ${wait} ثانیه دیگر رمز را امتحان کنید.` };
    }

    const sourceZoneIdx = Math.max(0, targetZoneIndex - 1);
    const zoneDef = data.zones[sourceZoneIdx];
    const cond = zoneDef.unlockCondition || {};
    const poemSet = getActivePoemSet(roomState);
    const expectedCode = poemSet && poemSet.gateCodes ? poemSet.gateCodes[zoneDef.id] : '';

    const collected = roomState.collectedItems || {};
    for (const reqItem of (cond.requiredItemIds || [])) {
      if (!collected[reqItem]) {
        const itemObj = data.objects.find(o => o.id === reqItem);
        const title = itemObj && itemObj.pickupConfig ? itemObj.pickupConfig.title : reqItem;
        return { ok: false, toast: `🔒 هنوز آیتم «${title}» را از هزارتو برنداشته‌اید!` };
      }
    }

    const found = roomState.discoveredPoems || {};
    for (const pid of (cond.requiredPoemIds || [])) {
      if (!found[pid]) return { ok: false, toast: '🔒 هنوز همه‌ی بیت‌های هزارتو را پیدا نکرده‌اید؛ بیشتر جستجو کنید!' };
    }

    if (Array.isArray(cond.requiredSignalSequence) && cond.requiredSignalSequence.length) {
      const recentIds = (roomState.activatedSignals || []).map(s => s.signalId);
      let cursor = -1;
      for (const sigId of cond.requiredSignalSequence) {
        const foundAt = recentIds.indexOf(sigId, cursor + 1);
        if (foundAt === -1) {
          return { ok: false, toast: '📯 ترتیب نواختن زنگ‌های این بخش هنوز کامل یا صحیح اجرا نشده است!' };
        }
        cursor = foundAt;
      }
    }

    if (cond.requiredSignalId) {
      const hasSig = (roomState.activatedSignals || []).some(s => s.signalId === cond.requiredSignalId);
      if (!hasSig) {
        return { ok: false, toast: '📯 ابتدا باید زنگ یا سیگنال صوتی این بخش را به صدا درآورید!' };
      }
    }

    if (normalizeCode(enteredCode) !== normalizeCode(expectedCode)) {
      roomState.lastWrongCodeAt = ts;
      return { ok: false, wrongCode: true, toast: '❌ رمز واردشده اشتباه است! (۵ ثانیه قفل امنیتی)' };
    }

    me.coins = (me.coins || 0) + REWARDS.GATE_UNLOCKED;

    if (targetZoneIndex >= data.zones.length) {
      roomState.status = 'over';
      roomState.winner = 'جستجو';
      roomState.winReason = 'تمام ۵ بخش هزارتو فتح شد، یادگارها جمع‌آوری شدند و قفل معبد ROOM 404 گشوده شد!';
      return {
        ok: true,
        victory: true,
        toast: '🏆 تبریک! رمز نهایی معبد گنبدی درست بود و تیم جستجو پیروز شد!'
      };
    }

    roomState.unlockedZoneIndex = Math.max(roomState.unlockedZoneIndex || 0, targetZoneIndex);
    const nextZone = data.zones[targetZoneIndex];
    return {
      ok: true,
      victory: false,
      unlockedZoneIndex: roomState.unlockedZoneIndex,
      toast: `🔓 مسیر باز شد (+${REWARDS.GATE_UNLOCKED} سکه)! اکنون وارد «${nextZone.name}» شدید.`
    };
  }

  function thiefSabotageObject(roomState, playerName, targetType, targetId, zoneIndex, nowTs) {
    const ts = nowTs || Date.now();
    const data = getMapData();
    const me = (roomState.players || []).find(p => p.name === playerName);
    if (!me || me.out || me.role !== 'دزد') {
      return { ok: false, toast: 'دسترسی غیرمجاز.' };
    }

    const diff = ts - (roomState.lastSabotageAt || 0);
    if (diff < THIEF_SABOTAGE_COOLDOWN_MS) {
      const wait = Math.ceil((THIEF_SABOTAGE_COOLDOWN_MS - diff) / 1000);
      return { ok: false, toast: `⏳ باید ${wait} ثانیه صبر کنی تا دوباره بتوانی یواشکی دستکاری کنی.` };
    }

    const zDef = data.zones[zoneIndex] || data.zones[0];
    roomState.lastSabotageAt = ts;
    roomState.thiefTraces = roomState.thiefTraces || [];

    if (targetType === 'object') {
      const obj = data.objects.find(o => o.id === targetId);
      if (!obj || !obj.sabotageable) {
        return { ok: false, toast: 'این شیء قابل دستکاری نیست.' };
      }
      roomState.damagedObjects = roomState.damagedObjects || {};
      roomState.damagedObjects[targetId] = { at: ts, zoneId: zDef.id };
      roomState.thiefTraces.push({
        zoneId: zDef.id,
        zoneName: zDef.shortName,
        x: obj.x,
        y: obj.y,
        kind: `مخدوش کردن ${obj.name}`,
        at: ts
      });
      return { ok: true, toast: '🤫 شیء را یواشکی مخدوش کردی! هیچ اعلانی برای بقیه نرفت.' };
    }

    if (targetType === 'gate') {
      roomState.jammedGates = roomState.jammedGates || {};
      roomState.jammedGates[zoneIndex + 1] = true;
      roomState.thiefTraces.push({
        zoneId: zDef.id,
        zoneName: zDef.shortName,
        x: Math.round(me.x || zDef.spawnPoint.x),
        y: Math.round(me.y || zDef.spawnPoint.y),
        kind: `قفل کردن گذرگاه ${zDef.shortName}`,
        at: ts
      });
      return { ok: true, toast: '🤫 قفل گذرگاه این بخش را یواشکی مختل کردی! ابتدا باید تعمیر شود.' };
    }

    return { ok: false, toast: 'عملیات نامعتبر.' };
  }

  function repairIslandTarget(roomState, playerName, targetType, targetId, zoneIndex) {
    const data = getMapData();
    const me = (roomState.players || []).find(p => p.name === playerName);
    if (!me || me.out) return { ok: false, toast: 'بازیکن حذف‌شده نمی‌تواند تعمیر کند.' };
    if ((me.coins || 0) < REPAIR_COST) {
      return { ok: false, toast: `سکه کافی نداری! برای تعمیر به ${REPAIR_COST} سکه نیاز است (با کشف شعر و آیتم سکه بگیر).` };
    }

    if (targetType === 'object' && roomState.damagedObjects && roomState.damagedObjects[targetId]) {
      me.coins -= REPAIR_COST;
      delete roomState.damagedObjects[targetId];
      const obj = data.objects.find(o => o.id === targetId);
      return { ok: true, toast: `✅ «${obj ? obj.name : 'شیء'}» با موفقیت بازسازی شد!` };
    }
    if (targetType === 'gate' && roomState.jammedGates && roomState.jammedGates[zoneIndex]) {
      me.coins -= REPAIR_COST;
      delete roomState.jammedGates[zoneIndex];
      return { ok: true, toast: '✅ قفل گذرگاه تعمیر شد! حالا می‌توانید رمز را وارد کنید.' };
    }
    return { ok: false, toast: 'در این نقطه مورد آسیب‌دیده‌ای برای تعمیر وجود ندارد.' };
  }

  function scanThiefTraces(roomState, playerName, nowTs) {
    const ts = nowTs || Date.now();
    const me = (roomState.players || []).find(p => p.name === playerName);
    if (!me || me.out || me.role !== 'دارنده‌ی کد') {
      return { ok: false, toast: 'چیزی برای اسکن در این نقطه نیست.' };
    }

    const diff = ts - (roomState.lastTraceScanAt || 0);
    if (diff < TRACE_SCAN_COOLDOWN_MS) {
      const wait = Math.ceil((TRACE_SCAN_COOLDOWN_MS - diff) / 1000);
      return { ok: false, toast: `⏳ حسگر ردپای هزارتو در حال شارژ است؛ ${wait} ثانیه دیگر دوباره بررسی را بزن.` };
    }

    roomState.lastTraceScanAt = ts;
    const traces = (roomState.thiefTraces || []).slice(-6);
    if (!traces.length) {
      return {
        ok: true,
        mutated: true,
        traces: [],
        toast: '🔍 اسکن هزارتو انجام شد: هنوز هیچ ردپایی از خرابکاری دزد ثبت نشده است.'
      };
    }
    return {
      ok: true,
      mutated: true,
      traces,
      toast: `🐾 اسکن هزارتو انجام شد! ${traces.length} ردپای مخفی دزد ثبت شده؛ حسگر چند ثانیه شعاع دیدت را بزرگ‌تر می‌کند.`
    };
  }

  function playHornTone(toneHz, durationMs) {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(toneHz || 440, ctx.currentTime);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (durationMs || 600) / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (durationMs || 600) / 1000 + 0.05);
    } catch (e) {}
  }

  global.IslandGameLogic = {
    REPAIR_COST,
    REWARDS,
    TRACE_SCAN_COOLDOWN_MS,
    THIEF_SABOTAGE_COOLDOWN_MS,
    WRONG_CODE_COOLDOWN_MS,
    getMapData,
    applyObjectPositions,
    getActivePoemSet,
    getCooldownStatus,
    initIslandSessionState,
    findNearbyObject,
    checkAutoTriggers,
    executeObjectInteraction,
    attemptUnlockGate,
    thiefSabotageObject,
    repairIslandTarget,
    scanThiefTraces,
    playHornTone
  };
})(window);

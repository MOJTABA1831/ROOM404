// js/network.js — لایه‌ی ارتباط آنلاین لحظه‌ای (SSE + Fallback)، همگام‌سازی و عملیات اتمیک (ROOM 404 v4)
(function (global) {
  'use strict';

  const DEFAULT_FB_URL = 'https://romm404-e604a-default-rtdb.firebaseio.com';
  const FB_URL_STORAGE_KEY = 'room404_custom_fb_url';
  const LOCAL_DB_KEY = 'room404_island_5z_v2_db';
  const ROOM_MAX_AGE_MS = 6 * 3600 * 1000;

  let clockSkewMs = 0;

  function getServerUrl() {
    if (global.ROOM404_FB_URL) return String(global.ROOM404_FB_URL).replace(/\/+$/, '');
    try {
      const saved = localStorage.getItem(FB_URL_STORAGE_KEY);
      if (saved && saved.startsWith('http')) return saved.replace(/\/+$/, '');
    } catch (e) {}
    return DEFAULT_FB_URL;
  }

  function setCustomServerUrl(url) {
    try {
      if (!url) localStorage.removeItem(FB_URL_STORAGE_KEY);
      else localStorage.setItem(FB_URL_STORAGE_KEY, String(url).trim().replace(/\/+$/, ''));
    } catch (e) {}
  }

  function now() {
    return Date.now() + clockSkewMs;
  }

  async function syncClock() {
    const fbUrl = getServerUrl();
    if (!fbUrl) return;
    try {
      const t0 = Date.now();
      const res = await fetch(`${fbUrl}/_clock.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: '{".sv":"timestamp"}',
        cache: 'no-store'
      });
      if (!res.ok) return;
      const ts = await res.json();
      const t1 = Date.now();
      if (typeof ts === 'number') {
        clockSkewMs = ts + (t1 - t0) / 2 - t1;
      }
    } catch (e) {}
  }

  function toArray(val) {
    if (!val) return [];
    return Array.isArray(val) ? val : Object.values(val);
  }

  function normalizeRoom(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const r = { ...raw };

    r.players = toArray(r.players).filter(Boolean).map((p, idx) => ({
      ...p,
      coins: typeof p.coins === 'number' ? p.coins : 0,
      zoneIndex: typeof p.zoneIndex === 'number' ? p.zoneIndex : (typeof p.room === 'number' ? p.room : 0),
      room: typeof p.room === 'number' ? p.room : (typeof p.zoneIndex === 'number' ? p.zoneIndex : 0),
      x: typeof p.x === 'number' ? p.x : (248 + ((idx % 4) - 1.5) * 28),
      y: typeof p.y === 'number' ? p.y : (1290 + Math.floor(idx / 4) * 24),
      dir: typeof p.dir === 'number' ? p.dir : 1
    }));

    r.log = toArray(r.log).filter(Boolean);
    r.chatMessages = toArray(r.chatMessages).filter(Boolean);
    r.activatedSignals = toArray(r.activatedSignals).filter(Boolean);
    r.thiefTraces = toArray(r.thiefTraces).filter(Boolean);

    if (typeof r.unlockedZoneIndex !== 'number') {
      r.unlockedZoneIndex = typeof r.unlockedRoom === 'number' ? r.unlockedRoom : 4;
    }
    if (!r.collectedItems || typeof r.collectedItems !== 'object') r.collectedItems = {};
    if (!r.discoveredPoems || typeof r.discoveredPoems !== 'object') r.discoveredPoems = {};
    if (!r.damagedObjects || typeof r.damagedObjects !== 'object') r.damagedObjects = {};
    if (!r.jammedGates || typeof r.jammedGates !== 'object') r.jammedGates = {};
    if (typeof r.lastSabotageAt !== 'number') r.lastSabotageAt = 0;
    if (typeof r.lastTraceScanAt !== 'number') r.lastTraceScanAt = 0;
    if (typeof r.lastWrongCodeAt !== 'number') r.lastWrongCodeAt = 0;
    if (global.IslandGameLogic) global.IslandGameLogic.applyObjectPositions(r);

    return r;
  }

  function appendLog(room, msg) {
    if (!room || !msg) return;
    room.log = toArray(room.log);
    room.log.unshift(msg);
    if (room.log.length > 70) room.log.pop();
  }

  async function getRoom(code) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return { data: null, etag: null };

    const fbUrl = getServerUrl();
    if (fbUrl) {
      const res = await fetch(`${fbUrl}/rooms/${encodeURIComponent(cleanCode)}.json`, {
        headers: { 'X-Firebase-ETag': 'true' },
        cache: 'no-store'
      });
      if (!res.ok) throw new Error('NETWORK_GET_FAILED');
      const json = await res.json();
      return { data: normalizeRoom(json), etag: res.headers.get('ETag') };
    }

    let all = {};
    try { all = JSON.parse(localStorage.getItem(LOCAL_DB_KEY)) || {}; } catch (e) {}
    return { data: normalizeRoom(all[cleanCode] || null), etag: null };
  }

  async function putRoom(code, data, etag) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const fbUrl = getServerUrl();
    if (fbUrl) {
      if (data === null) {
        const res = await fetch(`${fbUrl}/rooms/${encodeURIComponent(cleanCode)}.json`, {
          method: 'DELETE',
          headers: etag ? { 'if-match': etag } : {}
        });
        return res.ok;
      }
      const headers = { 'Content-Type': 'application/json' };
      if (etag) headers['if-match'] = etag;
      const res = await fetch(`${fbUrl}/rooms/${encodeURIComponent(cleanCode)}.json`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(data)
      });
      return res.ok;
    }

    let all = {};
    try { all = JSON.parse(localStorage.getItem(LOCAL_DB_KEY)) || {}; } catch (e) {}
    if (data === null) delete all[cleanCode];
    else all[cleanCode] = data;
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(all));
    return true;
  }

  // گوش دادن زنده به تغییرات اتاق در Firebase (Server-Sent Events)
  function subscribeRoom(code, onUpdate, onError) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const fbUrl = getServerUrl();
    if (!cleanCode || !fbUrl || typeof EventSource === 'undefined') return null;

    let currentSnapshot = null;
    const url = `${fbUrl}/rooms/${encodeURIComponent(cleanCode)}.json`;
    let es;
    try {
      es = new EventSource(url);
    } catch (e) {
      return null;
    }

    function applyPatch(path, data) {
      if (!path || path === '/') {
        currentSnapshot = data;
        return;
      }
      if (!currentSnapshot || typeof currentSnapshot !== 'object') currentSnapshot = {};
      const parts = path.split('/').filter(Boolean);
      let cursor = currentSnapshot;
      for (let i = 0; i < parts.length - 1; i++) {
        const k = parts[i];
        if (!cursor[k] || typeof cursor[k] !== 'object') cursor[k] = {};
        cursor = cursor[k];
      }
      const lastKey = parts[parts.length - 1];
      if (data === null) delete cursor[lastKey];
      else cursor[lastKey] = data;
    }

    es.addEventListener('put', e => {
      try {
        const parsed = JSON.parse(e.data);
        applyPatch(parsed.path, parsed.data);
        if (typeof onUpdate === 'function') {
          onUpdate(normalizeRoom(currentSnapshot));
        }
      } catch (err) {}
    });

    es.addEventListener('patch', e => {
      try {
        const parsed = JSON.parse(e.data);
        if (parsed && parsed.data && typeof parsed.data === 'object') {
          for (const [k, v] of Object.entries(parsed.data)) {
            const fullPath = (parsed.path === '/' ? '' : parsed.path) + '/' + k;
            applyPatch(fullPath, v);
          }
          if (typeof onUpdate === 'function') {
            onUpdate(normalizeRoom(currentSnapshot));
          }
        }
      } catch (err) {}
    });

    es.onerror = () => {
      if (typeof onError === 'function') onError();
    };

    return () => {
      try { es.close(); } catch (e) {}
    };
  }

  async function mutateRoom(code, mutatorFn, maxRetries) {
    const retries = maxRetries || 6;
    for (let attempt = 0; attempt < retries; attempt++) {
      let got;
      try {
        got = await getRoom(code);
      } catch (e) {
        return { ok: false, net: true };
      }
      const draft = got.data ? JSON.parse(JSON.stringify(got.data)) : null;
      const result = mutatorFn(draft);
      if (result === undefined) {
        return { ok: false, aborted: true };
      }
      const nextPayload = result === 'DELETE' ? null : result;
      let saved = false;
      try {
        saved = await putRoom(code, nextPayload, got.etag);
      } catch (e) {
        return { ok: false, net: true };
      }
      if (saved) {
        return { ok: true, data: nextPayload ? normalizeRoom(nextPayload) : null };
      }
    }
    return { ok: false, conflict: true };
  }

  async function syncPlayerPosition(code, playerName, pos) {
    if (!code || !playerName || !pos) return { ok: false };
    return mutateRoom(code, r => {
      if (!r || r.status !== 'playing') return undefined;
      const p = r.players.find(x => x.name === playerName);
      if (!p || p.out) return undefined;
      const zIdx = Math.min(typeof pos.zoneIndex === 'number' ? pos.zoneIndex : 0, r.unlockedZoneIndex || 0);
      p.zoneIndex = zIdx;
      p.room = zIdx;
      p.x = Math.round(pos.x);
      p.y = Math.round(pos.y);
      p.dir = pos.dir || 1;
      p.lastSeen = now();
      return r;
    }, 3);
  }

  async function commitObjectInteraction(code, playerName, pos) {
    const logic = global.IslandGameLogic;
    if (!logic) return { ok: false, toast: 'ماژول منطق بازی بارگذاری نشده است.' };

    let outcome = null;
    const res = await mutateRoom(code, r => {
      if (!r || r.status !== 'playing') {
        outcome = { ok: false, toast: 'بازی در وضعیت فعال نیست.' };
        return undefined;
      }
      outcome = logic.executeObjectInteraction(r, playerName, pos, now());
      if (!outcome || !outcome.ok) return undefined;

      if (outcome.mutated) {
        if (outcome.hornSignal) {
          appendLog(r, `📯 ${playerName} زنگ «${outcome.object.name}» را به صدا درآورد.`);
        } else if (outcome.object && outcome.object.mechanics.includes('pickup')) {
          appendLog(r, `🎒 ${playerName} آیتم «${outcome.object.name}» را برداشت.`);
        } else if (outcome.poemInfo && !outcome.poemInfo.damaged) {
          appendLog(r, `📜 بیت جدیدی از «${outcome.object.name}» کشف شد.`);
        }
        return r;
      }
      return undefined;
    });

    if (res && res.net) return { ok: false, toast: 'ارتباط با سرور برقرار نشد.' };
    return {
      ...(outcome || { ok: false }),
      room: res && res.data ? res.data : null
    };
  }

  async function commitGateUnlock(code, playerName, targetZoneIndex, enteredCode) {
    const logic = global.IslandGameLogic;
    if (!logic) return { ok: false, toast: 'ماژول منطق بازی بارگذاری نشده است.' };

    let outcome = null;
    const res = await mutateRoom(code, r => {
      if (!r || r.status !== 'playing') {
        outcome = { ok: false, toast: 'بازی در جریان نیست.' };
        return undefined;
      }
      outcome = logic.attemptUnlockGate(r, playerName, targetZoneIndex, enteredCode, now());
      if (!outcome) return undefined;
      if (outcome.wrongCode) return r;
      if (!outcome.ok) return undefined;

      const data = logic.getMapData();
      if (outcome.victory) {
        appendLog(r, `🏆 ${playerName} قفل نهایی معبد گنبدی ۴۰۴ را باز کرد!`);
      } else {
        const zName = data.zones[targetZoneIndex] ? data.zones[targetZoneIndex].name : `بخش ${targetZoneIndex + 1}`;
        appendLog(r, `🔓 ${playerName} مسیر «${zName}» را باز کرد!`);
      }
      return r;
    });

    if (res && res.net) return { ok: false, toast: 'ارتباط با سرور برقرار نشد.' };
    return {
      ...(outcome || { ok: false }),
      room: res && res.data ? res.data : null
    };
  }

  async function commitThiefSabotage(code, playerName, targetType, targetId, zoneIndex) {
    const logic = global.IslandGameLogic;
    if (!logic) return { ok: false, toast: 'ماژول منطق بازی بارگذاری نشده است.' };

    let outcome = null;
    const res = await mutateRoom(code, r => {
      if (!r || r.status !== 'playing') {
        outcome = { ok: false, toast: 'بازی در جریان نیست.' };
        return undefined;
      }
      outcome = logic.thiefSabotageObject(r, playerName, targetType, targetId, zoneIndex, now());
      if (!outcome || !outcome.ok) return undefined;
      return r;
    });

    if (res && res.net) return { ok: false, toast: 'ارتباط با سرور برقرار نشد.' };
    return {
      ...(outcome || { ok: false }),
      room: res && res.data ? res.data : null
    };
  }

  async function commitTraceScan(code, playerName) {
    const logic = global.IslandGameLogic;
    if (!logic) return { ok: false, toast: 'ماژول منطق بازی بارگذاری نشده است.' };

    let outcome = null;
    const res = await mutateRoom(code, r => {
      if (!r || r.status !== 'playing') {
        outcome = { ok: false, toast: 'بازی در جریان نیست.' };
        return undefined;
      }
      outcome = logic.scanThiefTraces(r, playerName, now());
      if (!outcome || !outcome.ok) return undefined;
      return r;
    });

    if (res && res.net) return { ok: false, toast: 'ارتباط با سرور برقرار نشد.' };
    return {
      ...(outcome || { ok: false }),
      room: res && res.data ? res.data : null
    };
  }

  async function commitRepair(code, playerName, targetType, targetId, zoneIndex) {
    const logic = global.IslandGameLogic;
    if (!logic) return { ok: false, toast: 'ماژول منطق بازی بارگذاری نشده است.' };

    let outcome = null;
    const res = await mutateRoom(code, r => {
      if (!r || r.status !== 'playing') {
        outcome = { ok: false, toast: 'بازی در جریان نیست.' };
        return undefined;
      }
      outcome = logic.repairIslandTarget(r, playerName, targetType, targetId, zoneIndex);
      if (!outcome || !outcome.ok) return undefined;
      appendLog(r, `🔧 ${playerName} یک بخش آسیب‌دیده را تعمیر کرد.`);
      return r;
    });

    if (res && res.net) return { ok: false, toast: 'ارتباط با سرور برقرار نشد.' };
    return {
      ...(outcome || { ok: false }),
      room: res && res.data ? res.data : null
    };
  }

  global.IslandNetwork = {
    ROOM_MAX_AGE_MS,
    getServerUrl,
    setCustomServerUrl,
    now,
    syncClock,
    normalizeRoom,
    appendLog,
    getRoom,
    putRoom,
    subscribeRoom,
    mutateRoom,
    syncPlayerPosition,
    commitObjectInteraction,
    commitGateUnlock,
    commitThiefSabotage,
    commitTraceScan,
    commitRepair
  };
})(window);

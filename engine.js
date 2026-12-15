// js/engine.js — موتور حرکت (شوک آنالوگ + کیبورد)، برخورد با آب/موانع و رندر جزیره ۵ بخشی (ROOM 404 v4)
(function (global) {
  'use strict';

  const WORLD_W = 840;
  const WORLD_H = 1490;

  const localPos = {
    zoneIndex: 0,
    x: 420,
    y: 1360,
    vx: 0,
    vy: 0,
    dir: 1,
    moving: false,
    dirty: false,
    lastAutoObjId: null
  };

  // حالت افقی: نقشه ۹۰ درجه می‌چرخد (بخش ۱ سمت چپ، بخش ۵ سمت راست) و دوربین دنبال بازیکن می‌رود
  let landscapeView = false;
  let camX = null, camY = null;
  const LANDSCAPE_ZOOM = 1.9;
  const BILLBOARD_SCALE = 1.3;
  function setLandscape(v) { landscapeView = !!v; camX = camY = null; }

  const keysHeld = {
    up: false,
    down: false,
    left: false,
    right: false
  };

  const analogStick = {
    x: 0,
    y: 0
  };

  // ماسک برخورد دریا/خشکی (data/collision-mask.js): هر بیت = یک سلول؛ ۱ یعنی آب و غیرقابل‌عبور
  let maskGrid = null;
  function loadMask() {
    const c = global.ISLAND_COLLISION;
    if (!c || !c.data) return null;
    const bin = atob(c.data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { cell: c.cell, w: c.w, h: c.h, bytes };
  }

  const remoteSmooth = {};
  const activePulses = [];
  let cachedMapImg = null;
  let cachedMapSrc = '';

  function setAnalogInput(nx, ny) {
    analogStick.x = Math.max(-1, Math.min(1, Number(nx) || 0));
    analogStick.y = Math.max(-1, Math.min(1, Number(ny) || 0));
  }

  function isBlockedPosition(x, y) {
    if (x < 20 || y < 20 || x > WORLD_W - 20 || y > WORLD_H - 20) return true;
    if (maskGrid === null) maskGrid = loadMask() || false;
    if (!maskGrid) return false;
    const gx = Math.floor(x / maskGrid.cell);
    const gy = Math.floor(y / maskGrid.cell);
    if (gx < 0 || gy < 0 || gx >= maskGrid.w || gy >= maskGrid.h) return true;
    const idx = gy * maskGrid.w + gx;
    return ((maskGrid.bytes[idx >> 3] >> (7 - (idx & 7))) & 1) === 1;
  }

  function getMapImage(imgSrc) {
    if (!imgSrc) return null;
    if (cachedMapImg && cachedMapSrc === imgSrc) return cachedMapImg;
    cachedMapSrc = imgSrc;
    const img = new Image();
    img.src = imgSrc;
    cachedMapImg = img;
    return img;
  }

  function triggerVisualPulse(x, y, color, durationMs) {
    activePulses.push({
      x,
      y,
      color: color || '#00e5ff',
      start: performance.now(),
      duration: durationMs || 900
    });
  }

  function syncFromRoomState(roomState, playerName) {
    const logic = global.IslandGameLogic;
    if (!logic || !roomState) return;
    const data = logic.getMapData();
    const me = (roomState.players || []).find(p => p.name === playerName);
    const unlocked = typeof roomState.unlockedZoneIndex === 'number' ? roomState.unlockedZoneIndex : 0;
    const zIdx = me ? Math.min(typeof me.zoneIndex === 'number' ? me.zoneIndex : (me.room || 0), unlocked) : 0;
    const zone = data.zones[zIdx] || data.zones[0];

    localPos.zoneIndex = zIdx;
    localPos.x = me && typeof me.x === 'number' ? me.x : zone.spawnPoint.x;
    localPos.y = me && typeof me.y === 'number' ? me.y : zone.spawnPoint.y;
    localPos.vx = 0;
    localPos.vy = 0;
    localPos.dir = me && typeof me.dir === 'number' ? me.dir : 1;
    localPos.moving = false;
    localPos.lastAutoObjId = null;
  }

  function jumpOrBoost() {
    localPos.vy = -6.5;
    localPos.dirty = true;
    triggerVisualPulse(localPos.x, localPos.y, '#b388ff', 480);
  }

  function stepMovement(roomState, myPlayerObj, onAutoTrigger) {
    const logic = global.IslandGameLogic;
    if (!logic || !roomState || roomState.status !== 'playing') return;
    if (!myPlayerObj || myPlayerObj.out) return;

    const data = logic.getMapData();
    const unlocked = typeof roomState.unlockedZoneIndex === 'number' ? roomState.unlockedZoneIndex : 0;
    if (localPos.zoneIndex > unlocked) {
      localPos.zoneIndex = unlocked;
    }
    const zone = data.zones[localPos.zoneIndex] || data.zones[0];
    const speed = 3.8;

    let dx = analogStick.x;
    let dy = analogStick.y;

    if (Math.hypot(dx, dy) < 0.05) {
      dx = 0;
      dy = 0;
      if (keysHeld.left) dx -= 1;
      if (keysHeld.right) dx += 1;
      if (keysHeld.up) dy -= 1;
      if (keysHeld.down) dy += 1;
      if (dx !== 0 && dy !== 0) {
        const inv = 1 / Math.SQRT2;
        dx *= inv;
        dy *= inv;
      }
    }

    if (Math.abs(dx) > 0.08) {
      localPos.dir = dx > 0 ? 1 : -1;
    }

    if (localPos.vy < 0) {
      dy += localPos.vy * 0.45;
      localPos.vy += 0.55;
      if (localPos.vy > 0) localPos.vy = 0;
    }

    // ورودی در فضای صفحه‌ی افقی است؛ تبدیل به جهت دنیا (راست صفحه = شمال، پایین صفحه = شرق)
    if (landscapeView) {
      const sx = dx, sy = dy;
      dx = sy;
      dy = -sx;
    }

    localPos.vx = dx * speed;

    if (Math.abs(localPos.vx) > 0.05 || Math.abs(dy * speed) > 0.05) {
      const minX = 24, maxX = WORLD_W - 24, minY = 24, maxY = WORLD_H - 24;

      const candX = Math.max(minX, Math.min(maxX, localPos.x + localPos.vx));
      const candY = Math.max(minY, Math.min(maxY, localPos.y + dy * speed));

      if (!isBlockedPosition(candX, localPos.y)) {
        localPos.x = candX;
      }
      if (!isBlockedPosition(localPos.x, candY)) {
        localPos.y = candY;
      }
      localPos.moving = true;
      localPos.dirty = true;
    } else {
      localPos.moving = false;
    }

    const nearNow = logic.findNearbyObject(roomState, localPos);
    if (!nearNow) {
      localPos.lastAutoObjId = null;
    } else if (typeof onAutoTrigger === 'function') {
      const trig = logic.checkAutoTriggers(roomState, localPos, localPos.lastAutoObjId);
      if (trig && trig.poemText) {
        localPos.lastAutoObjId = trig.object.id;
        onAutoTrigger(trig);
      }
    }
  }

  function renderIslandCanvas(canvas, options) {
    const logic = global.IslandGameLogic;
    if (!canvas || !logic) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const data = logic.getMapData();
    const roomState = (options && options.roomState) || {};
    const myName = (options && options.myName) || '';
    const myRole = (options && options.myRole) || '';
    const revealedTraces = (options && options.revealedTraces) || null;
    const playerColorFn = (options && options.getPlayerColor) || (() => '#00e5ff');
    const t = performance.now() / 1000;

    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    if (landscapeView) {
      const w = Math.max(2, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(2, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    } else if (canvas.width !== WORLD_W || canvas.height !== WORLD_H) {
      canvas.width = WORLD_W; canvas.height = WORLD_H;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (landscapeView) {
      const cw = canvas.width, ch = canvas.height;
      const sc = (ch / WORLD_W) * LANDSCAPE_ZOOM;
      if (camX === null) { camX = localPos.x; camY = localPos.y; }
      camX += (localPos.x - camX) * 0.18;
      camY += (localPos.y - camY) * 0.18;
      let ox = cw / 2 + sc * camY;
      let oy = ch / 2 - sc * camX;
      const oxLo = cw, oxHi = sc * WORLD_H;
      ox = oxHi < oxLo ? (oxLo + oxHi) / 2 : Math.min(oxHi, Math.max(oxLo, ox));
      const oyLo = ch - sc * WORLD_W, oyHi = 0;
      oy = oyLo > oyHi ? (oyLo + oyHi) / 2 : Math.min(oyHi, Math.max(oyLo, oy));
      ctx.setTransform(0, sc, -sc, 0, ox, oy);
    }
    // برچسب‌ها و آواتارها را در حالت افقی صاف نگه می‌دارد (خنثی کردن چرخش ۹۰ درجه حول نقطه‌ی لنگر)
    const bb = (ax, ay, k = BILLBOARD_SCALE) => {
      if (!landscapeView) return;
      ctx.translate(ax, ay);
      ctx.rotate(-Math.PI / 2);
      ctx.scale(k, k);
      ctx.translate(-ax, -ay);
    };

    const img = getMapImage(data.meta && data.meta.mapImage);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, 0, 0, WORLD_W, WORLD_H);
    } else {
      ctx.fillStyle = '#0c1824';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    ctx.fillStyle = 'rgba(6, 10, 18, 0.14)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    const unlockedIdx = typeof roomState.unlockedZoneIndex === 'number' ? roomState.unlockedZoneIndex : 0;

    // هیچ علامتی برای معماها رسم نمی‌شود؛ بازیکن باید با جستجو (دکمه‌ی بررسی) آن‌ها را پیدا کند.

    // ردپای دزد فقط برای «دارنده‌ی کد» و فقط وقتی نزدیکش می‌رسد کم‌کم ظاهر می‌شود (دایره‌ی دید نامرئی است)
    if (myRole === 'دارنده‌ی کد') {
      const boosted = ((options && options.scanBoostUntil) || 0) > performance.now();
      const R = boosted ? 260 : 110;
      const curZone = data.zones[localPos.zoneIndex];
      const traces = Array.isArray(roomState.thiefTraces) ? roomState.thiefTraces.slice(-12) : [];
      for (const tr of traces) {
        const d = Math.hypot(tr.x - localPos.x, tr.y - localPos.y);
        if (d >= R) continue;
        const alpha = Math.min(1, (R - d) / (R * 0.45));
        ctx.save();
        ctx.globalAlpha = alpha;
        bb(tr.x, tr.y);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 26 + Math.sin(t * 6) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '18px Tahoma';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffd166';
        ctx.fillText('🐾', tr.x, tr.y + 1);
        ctx.fillStyle = 'rgba(28, 22, 8, 0.9)';
        ctx.beginPath();
        ctx.roundRect(tr.x - 40, tr.y - 52, 80, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 11px Tahoma';
        ctx.fillText('ردپای دزد', tr.x, tr.y - 42);
        ctx.restore();
      }
    }

    const perfNow = performance.now();
    for (let i = activePulses.length - 1; i >= 0; i--) {
      const p = activePulses[i];
      const prog = (perfNow - p.start) / p.duration;
      if (prog >= 1) {
        activePulses.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = Math.max(0, 1 - prog);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14 + prog * 95, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const players = Array.isArray(roomState.players) ? roomState.players : [];
    for (const pl of players) {
      if (pl.out) continue;
      const isMe = pl.name === myName;
      let px, py;
      if (isMe) {
        px = localPos.x;
        py = localPos.y;
      } else {
        const targetX = typeof pl.x === 'number' ? pl.x : 420;
        const targetY = typeof pl.y === 'number' ? pl.y : 1360;
        if (!remoteSmooth[pl.name]) {
          remoteSmooth[pl.name] = { x: targetX, y: targetY };
        } else {
          remoteSmooth[pl.name].x += (targetX - remoteSmooth[pl.name].x) * 0.22;
          remoteSmooth[pl.name].y += (targetY - remoteSmooth[pl.name].y) * 0.22;
        }
        px = remoteSmooth[pl.name].x;
        py = remoteSmooth[pl.name].y;
      }

      const pDir = isMe ? localPos.dir : (pl.dir || 1);
      const col = playerColorFn(pl.name);
      const bob = (isMe && localPos.moving) ? Math.sin(t * 14) * 3 : 0;

      ctx.save();
      bb(px, py);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.beginPath();
      ctx.ellipse(px, py + 13, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py - 4 + bob, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isMe ? '#ffffff' : '#090c14';
      ctx.lineWidth = isMe ? 2.5 : 1.5;
      ctx.stroke();

      ctx.fillStyle = '#090c14';
      ctx.beginPath();
      ctx.arc(px + (pDir > 0 ? 4 : -4), py - 5 + bob, 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = isMe ? 'bold 12px Tahoma' : '11px Tahoma';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
      const labelW = ctx.measureText(pl.name).width + 14;
      ctx.beginPath();
      ctx.roundRect(px - labelW / 2, py - 35 + bob, labelW, 18, 9);
      ctx.fill();
      ctx.strokeStyle = isMe ? '#4cd97b' : col;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(pl.name, px, py - 22 + bob);
      ctx.restore();
    }
  }

  global.IslandEngine = {
    WORLD_W,
    WORLD_H,
    localPos,
    keysHeld,
    analogStick,
    setAnalogInput,
    setLandscape,
    syncFromRoomState,
    jumpOrBoost,
    stepMovement,
    triggerVisualPulse,
    renderIslandCanvas
  };
})(window);

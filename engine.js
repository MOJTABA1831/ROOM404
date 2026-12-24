// js/engine.js — موتور سه‌بعدی ROOM 404 روی مدل «Medieval Labyrinth» (Three.js)
// حرکت (جوی‌استیک + کیبورد) روی صفحه‌ی ۲بعدی (x,y) انجام می‌شود تا شبکه و منطق بازی دست‌نخورده بمانند؛
// این فایل فقط مختصات دنیا را به صحنه‌ی سه‌بعدی (دوربین دنبال‌کننده، کاراکترها، موج‌ها) تبدیل می‌کند.
(function (global) {
  'use strict';

  const C = global.ISLAND_COLLISION || null;
  const CELL = C ? C.cell : 3;
  const GW = C ? C.w : 343;
  const GH = C ? C.h : 502;
  const S = C ? C.S : 21.03;               // واحد دنیا به ازای هر واحد مدل سه‌بعدی
  const X0 = C ? C.x0 : 0;
  const Z0 = C ? C.z0 : 0;
  const WORLD_W = GW * CELL;
  const WORLD_H = GH * CELL;
  const toX3 = x => X0 + x / S;
  const toZ3 = y => Z0 + y / S;

  const SPEED = 185;                       // واحد دنیا بر ثانیه
  const BOOST_MULT = 1.7;

  const localPos = {
    zoneIndex: 0,
    x: 248,
    y: 1290,
    vx: 0,
    vy: 0,
    dir: 1,
    moving: false,
    dirty: false,
    lastAutoObjId: null
  };

  let landscapeView = false;
  function setLandscape(v) { landscapeView = !!v; }

  const keysHeld = { up: false, down: false, left: false, right: false };
  const analogStick = { x: 0, y: 0 };

  function setAnalogInput(nx, ny) {
    analogStick.x = Math.max(-1, Math.min(1, Number(nx) || 0));
    analogStick.y = Math.max(-1, Math.min(1, Number(ny) || 0));
  }

  // ---------- ماسک برخورد و ارتفاع کف (ساخته‌شده از روی خود مدل) ----------
  function decode64(s) {
    const bin = atob(s);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  let maskBytes = null;
  let hBytes = null;
  function ensureData() {
    if (maskBytes !== null) return;
    if (!C || !C.data) { maskBytes = false; hBytes = false; return; }
    maskBytes = decode64(C.data);
    hBytes = C.hdata ? decode64(C.hdata) : false;
  }
  function isBlockedCell(gx, gy) {
    if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return true;
    const i = gy * GW + gx;
    return ((maskBytes[i >> 3] >> (7 - (i & 7))) & 1) === 1;
  }
  function isBlockedPosition(x, y) {
    ensureData();
    if (!maskBytes) return x < 20 || y < 20 || x > WORLD_W - 20 || y > WORLD_H - 20;
    return isBlockedCell(Math.floor(x / CELL), Math.floor(y / CELL));
  }
  function cellH(gx, gy) {
    gx = Math.max(0, Math.min(GW - 1, gx));
    gy = Math.max(0, Math.min(GH - 1, gy));
    return C.hmin + hBytes[gy * GW + gx] * C.hstep;
  }
  // ارتفاع کف (واحد مدل) با درون‌یابی دوخطی
  function groundHeight(x, y) {
    ensureData();
    if (!hBytes) return -3.24;
    const fx = x / CELL - 0.5, fy = y / CELL - 0.5;
    const gx = Math.floor(fx), gy = Math.floor(fy);
    const tx = fx - gx, ty = fy - gy;
    const a = cellH(gx, gy), b = cellH(gx + 1, gy), c = cellH(gx, gy + 1), d = cellH(gx + 1, gy + 1);
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  }
  // اگر نقطه داخل دیوار بود، نزدیک‌ترین نقطه‌ی آزاد را پیدا می‌کند
  function nearestFree(x, y) {
    if (!isBlockedPosition(x, y)) return { x, y };
    for (let r = CELL; r < 400; r += CELL) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const nx = x + Math.cos(ang) * r, ny = y + Math.sin(ang) * r;
        if (!isBlockedPosition(nx, ny)) return { x: nx, y: ny };
      }
    }
    return { x, y };
  }

  const remoteSmooth = {};
  const activePulses = [];
  let hopStart = 0;
  let boostUntil = 0;
  let lastStepAt = 0;
  let camZoom = 1;
  let camTarget = null;
  const vel = { x: 0, y: 0 };      // سرعت نرم‌شده‌ی بازیکن محلی
  let lastRenderAt = 0;
  // ضریب نرم‌کردن مستقل از فریم‌ریت (k = مقدار مناسب برای ۶۰ فریم)
  const smooth = (k, dt) => 1 - Math.pow(1 - k, dt * 60);
  let faceYaw = 0; // جهت نگاه بازیکن محلی (رادیان)

  // نمای دوربین: chase = پشت‌سر کاراکتر، first = اول‌شخص، top = از بالا
  const CAM_MODES = ['chase', 'first', 'top'];
  const CAM_LABELS = { chase: 'نمای پشت‌سر', first: 'نمای اول‌شخص', top: 'نمای از بالا' };
  let camMode = 'chase';
  try { const m = localStorage.getItem('room404_cam'); if (CAM_MODES.indexOf(m) >= 0) camMode = m; } catch (e) {}
  let camYaw = 0;       // جهت دوربین؛ جلو = (sin، -cos) روی صفحه‌ی دنیا
  const CHASE_DIST = 6.2;   // فاصله‌ی دوربین پشت‌سر (بزرگ‌تر = عقب‌تر)
  const CHASE_HEIGHT = 4.9; // ارتفاع دوربین (بزرگ‌تر = بالاتر)
  const CHASE_MIN = 2.6;    // نزدیک‌ترین فاصله کنار دیوار
  let camDist = CHASE_DIST;
  const rotateKeys = { left: false, right: false };
  // ابزارهای ادمین (فقط سمت خود بازیکن)
  const admin = { noclip: false, speed: 1, labels: false, roles: false, wide: false };
  function zoomMax() { return admin.wide ? 4 : 1.7; }
  function setCameraMode(m) {
    if (CAM_MODES.indexOf(m) < 0) return camMode;
    camMode = m;
    if (m === 'top') camYaw = 0;
    try { localStorage.setItem('room404_cam', m); } catch (e) {}
    return camMode;
  }
  function cycleCameraMode() { return setCameraMode(CAM_MODES[(CAM_MODES.indexOf(camMode) + 1) % CAM_MODES.length]); }
  function rotateCamera(d) { if (camMode !== 'top') camYaw += d; }
  function setAdmin(o) { Object.assign(admin, o || {}); if (!admin.wide && camZoom > 1.7) camZoom = 1.7; }
  function teleport(x, y) {
    const f = admin.noclip ? { x, y } : nearestFree(x, y);
    localPos.x = f.x; localPos.y = f.y; localPos.dirty = true; camTarget = null; vel.x = 0; vel.y = 0;
  }

  function triggerVisualPulse(x, y, color, durationMs) {
    activePulses.push({
      x, y,
      color: color || '#00e5ff',
      start: performance.now(),
      duration: durationMs || 900,
      mesh: null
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
    let x = me && typeof me.x === 'number' ? me.x : zone.spawnPoint.x;
    let y = me && typeof me.y === 'number' ? me.y : zone.spawnPoint.y;
    // مختصات ذخیره‌شده از نقشه‌ی قدیمی (جزیره) ممکن است داخل دیوار یا بیرون نقشه بیفتد
    if (isBlockedPosition(x, y)) { x = zone.spawnPoint.x; y = zone.spawnPoint.y; }
    const f = nearestFree(x, y);
    localPos.x = f.x;
    localPos.y = f.y;
    localPos.vx = 0;
    localPos.vy = 0;
    localPos.dir = me && typeof me.dir === 'number' ? me.dir : 1;
    localPos.moving = false;
    localPos.lastAutoObjId = null;
    lastStepAt = 0;
    vel.x = 0; vel.y = 0;
    camTarget = null;
  }

  function jumpOrBoost() {
    hopStart = performance.now();
    boostUntil = hopStart + 420;
    localPos.dirty = true;
    triggerVisualPulse(localPos.x, localPos.y, '#b388ff', 480);
  }

  function stepMovement(roomState, myPlayerObj, onAutoTrigger) {
    const logic = global.IslandGameLogic;
    if (!logic || !roomState || roomState.status !== 'playing') return;
    if (!myPlayerObj || myPlayerObj.out) return;

    const nowMs = performance.now();
    const dt = lastStepAt ? Math.min(0.05, Math.max(0.001, (nowMs - lastStepAt) / 1000)) : 1 / 60;
    lastStepAt = nowMs;

    const unlocked = typeof roomState.unlockedZoneIndex === 'number' ? roomState.unlockedZoneIndex : 0;
    if (localPos.zoneIndex > unlocked) localPos.zoneIndex = unlocked;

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

    // چرخش دوربین با کلیدهای Q/E یا دکمه‌های صفحه (در نمای از بالا دوربین ثابت و رو به شمال است)
    if (camMode === 'top') camYaw = 0;
    else {
      const rk = (rotateKeys.right ? 1 : 0) - (rotateKeys.left ? 1 : 0);
      if (rk) camYaw += rk * 1.9 * dt;
    }
    // جوی‌استیک نسبت به جهت دوربین است: بالا = جلو، راست = سمت راست دوربین
    let wx = dx, wy = dy;
    if (camMode !== 'top') {
      const c = Math.cos(camYaw), sn = Math.sin(camYaw);
      wx = dx * c - dy * sn;
      wy = dx * sn + dy * c;
    }
    if (Math.abs(wx) > 0.08) localPos.dir = wx > 0 ? 1 : -1;

    const mult = (nowMs < boostUntil ? BOOST_MULT : 1) * (admin.speed || 1);
    // شتاب و ترمز نرم
    const ease = 1 - Math.exp(-dt / 0.09);
    vel.x += (wx - vel.x) * ease;
    vel.y += (wy - vel.y) * ease;
    const stepX = vel.x * SPEED * mult * dt;
    const stepY = vel.y * SPEED * mult * dt;
    localPos.vx = stepX;
    localPos.vy = stepY;

    if (Math.abs(stepX) > 0.01 || Math.abs(stepY) > 0.01) {
      const candX = Math.max(12, Math.min(WORLD_W - 12, localPos.x + stepX));
      const candY = Math.max(12, Math.min(WORLD_H - 12, localPos.y + stepY));
      if (admin.noclip) { localPos.x = candX; localPos.y = candY; }
      else {
        if (!isBlockedPosition(candX, localPos.y)) localPos.x = candX;
        if (!isBlockedPosition(localPos.x, candY)) localPos.y = candY;
      }
      if (wx || wy) faceYaw = Math.atan2(wx, wy);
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

  // ---------- صحنه‌ی سه‌بعدی ----------
  let R = null; // null = هنوز ساخته نشده، false = ناموفق
  const avatars = {};

  function makeChestTexture(T) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 128, 64);
    g.font = 'bold 54px Tahoma, Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = '#ffffff'; g.shadowBlur = 8;
    g.fillStyle = '#ffffff';
    g.fillText('404', 64, 34);
    return new T.CanvasTexture(cv);
  }

  // کاراکتر بلوکی (همان حال‌وهوای ROOM 404): موی ژولیده، پیراهن تیره با نوشته‌ی ۴۰۴ به رنگ مخصوص هر بازیکن
  function buildAvatar(accent) {
    const T = global.THREE;
    const root = new T.Group();
    const body = new T.Group();
    root.add(body);
    const lamb = c => new T.MeshLambertMaterial({ color: c });
    const xray = new T.MeshBasicMaterial({
      color: accent, transparent: true, opacity: 0.38,
      depthFunc: T.GreaterDepth, depthWrite: false
    });
    const mats = [xray];
    const add = (parent, w, h, d, mat, x, y, z, noX) => {
      const geo = new T.BoxGeometry(w, h, d);
      const m = new T.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      if (!noX) {
        const g = new T.Mesh(geo, xray);
        g.position.set(x, y, z);
        g.renderOrder = 20;
        parent.add(g);
      }
      return m;
    };
    const SKIN = lamb(0xd8b9a8), HAIR = lamb(0x0d0d12), SHIRT = lamb(0x3a3a50), PANTS = lamb(0x24243a), PANTS2 = lamb(0x2c2c44);
    const EYE = new T.MeshBasicMaterial({ color: 0xf2f2f8 });
    mats.push(SKIN, HAIR, SHIRT, PANTS, PANTS2, EYE);

    const legL = new T.Group(); legL.position.set(-0.17, 0.58, 0); body.add(legL);
    const legR = new T.Group(); legR.position.set(0.17, 0.58, 0); body.add(legR);
    add(legL, 0.3, 0.58, 0.32, PANTS, 0, -0.29, 0);
    add(legR, 0.3, 0.58, 0.32, PANTS2, 0, -0.29, 0);
    add(body, 0.76, 0.56, 0.42, SHIRT, 0, 0.86, 0);
    const armL = new T.Group(); armL.position.set(-0.48, 1.1, 0); body.add(armL);
    const armR = new T.Group(); armR.position.set(0.48, 1.1, 0); body.add(armR);
    add(armL, 0.2, 0.5, 0.24, SHIRT, 0, -0.22, 0);
    add(armR, 0.2, 0.5, 0.24, SHIRT, 0, -0.22, 0);
    add(armL, 0.2, 0.14, 0.24, SKIN, 0, -0.52, 0, true);
    add(armR, 0.2, 0.14, 0.24, SKIN, 0, -0.52, 0, true);
    add(body, 0.5, 0.46, 0.46, SKIN, 0, 1.38, 0);
    add(body, 0.58, 0.2, 0.54, HAIR, 0, 1.6, -0.02, true);
    add(body, 0.58, 0.42, 0.14, HAIR, 0, 1.42, -0.22, true);
    add(body, 0.1, 0.08, 0.04, EYE, -0.11, 1.42, 0.235, true);
    add(body, 0.1, 0.08, 0.04, EYE, 0.11, 1.42, 0.235, true);

    // نوشته‌ی ۴۰۴ روی سینه
    const chestMat = new T.MeshBasicMaterial({ map: makeChestTexture(T), transparent: true, color: accent, depthWrite: false });
    const chest = new T.Mesh(new T.PlaneGeometry(0.58, 0.29), chestMat);
    chest.position.set(0, 0.88, 0.215);
    body.add(chest);
    mats.push(chestMat);

    // حلقه‌ی رنگی و سایه زیر پا
    const ringMat = new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false });
    const ring = new T.Mesh(new T.RingGeometry(0.62, 0.8, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    root.add(ring);
    const shMat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
    const sh = new T.Mesh(new T.CircleGeometry(0.58, 24), shMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.05;
    root.add(sh);
    mats.push(ringMat, shMat);

    return { root, body, legL, legR, armL, armR, yaw: 0, targetYaw: undefined, phase: Math.random() * 6, lastX: null, lastY: null, movingUntil: 0, y: null, mats, colorKey: '' };
  }

  function disposeAvatar(av) {
    av.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    av.mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
  }

  function b64Typed(s, Ctor) {
    const u8 = decode64(s);
    return new Ctor(u8.buffer, 0, u8.byteLength / Ctor.BYTES_PER_ELEMENT);
  }

  function buildLabyrinth(T, scene, cut) {
    const M = global.LAB_MESH;
    if (!M) return false;
    const mat = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x000000, shininess: 0 }); // نور هر پیکسل (مشعل‌ها روی دیوارهای بزرگ درست دیده شوند)
    // برش سقف‌ها و برج‌های بلند اطراف بازیکن تا دوربین هیچ‌وقت پشت آن‌ها گیر نکند
    mat.onBeforeCompile = shader => {
      shader.uniforms.uPlayer = cut.uPlayer;
      shader.uniforms.uCut = cut.uCut;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform vec3 uPlayer;\nuniform vec2 uCut;')
        .replace('void main() {', 'void main() {\n  if (vWP.y > uPlayer.y + uCut.x && distance(vWP.xz, uPlayer.xz) < uCut.y) discard;');
    };
    const group = new T.Group();
    for (const p of M.parts) {
      const q = b64Typed(p.pos, Uint16Array);
      const pos = new Float32Array(p.n * 3);
      for (let i = 0; i < pos.length; i++) pos[i] = M.min[i % 3] + (q[i] / 65535) * M.range[i % 3];
      const n8 = b64Typed(p.nor, Int8Array);
      const nor = new Float32Array(p.n * 3);
      for (let i = 0; i < nor.length; i++) nor[i] = n8[i] / 127;
      const col = decode64(p.col);
      const idx = b64Typed(p.idx, Uint16Array);
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
      geo.setAttribute('color', new T.BufferAttribute(col, 3, true));
      geo.setIndex(new T.BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const mesh = new T.Mesh(geo, mat);
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    scene.add(group);
    return true;
  }

  function initGL(canvas) {
    const T = global.THREE;
    if (!T) return false;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      return false;
    }
    // ===== حالت شبانه =====
    const BG = 0x060b17;
    renderer.setClearColor(BG, 1);
    const scene = new T.Scene();
    scene.fog = new T.Fog(BG, 16, 52);
    const camera = new T.PerspectiveCamera(42, 2, 0.15, 400);

    scene.add(new T.HemisphereLight(0x5f78ad, 0x1b2236, 0.85));   // نور آسمان شب
    const moon = new T.DirectionalLight(0xa9c1ff, 0.5);          // نور ماه
    moon.position.set(-8, 14, -6);
    scene.add(moon);
    const torch = new T.PointLight(0xffb066, 1.5, 12, 1.5);     // فانوس دست کاراکتر
    scene.add(torch);

    // ستاره‌ها و ماه (همیشه دور از دوربین)
    const starPos = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.random() * 0.95 + 0.02, r = 250;
      starPos[i * 3] = Math.cos(u) * Math.sqrt(1 - v * v) * r;
      starPos[i * 3 + 1] = v * r;
      starPos[i * 3 + 2] = Math.sin(u) * Math.sqrt(1 - v * v) * r;
    }
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.BufferAttribute(starPos, 3));
    const stars = new T.Points(sg, new T.PointsMaterial({ color: 0xdfe8ff, size: 1.8, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9, depthWrite: false }));
    stars.frustumCulled = false;
    scene.add(stars);
    const moonMesh = new T.Mesh(new T.SphereGeometry(11, 20, 14), new T.MeshBasicMaterial({ color: 0xeaf0ff, fog: false }));
    moonMesh.frustumCulled = false;
    scene.add(moonMesh);

    // مشعل‌های ایستاده کنار دیوارها (نورشان روی سنگ‌ها هم از قبل پخته شده)
    const flames = [];
    const lampList = (global.LAB_MESH && global.LAB_MESH.lamps) || [];
    const poleMat = new T.MeshLambertMaterial({ color: 0x2a2420 });
    const bowlMat = new T.MeshLambertMaterial({ color: 0x3a3028 });
    const flameMat = new T.MeshBasicMaterial({ color: 0xffa84a });
    const coreMat = new T.MeshBasicMaterial({ color: 0xfff0b0 });
    for (const L of lampList) {
      const g = new T.Group();
      g.position.set(L[0], L[1], L[2]);
      const pole = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 1.7, 6), poleMat); pole.position.y = 0.85; g.add(pole);
      const bowl = new T.Mesh(new T.CylinderGeometry(0.28, 0.14, 0.22, 8), bowlMat); bowl.position.y = 1.8; g.add(bowl);
      const fl = new T.Mesh(new T.ConeGeometry(0.2, 0.55, 7), flameMat); fl.position.y = 2.15; g.add(fl);
      const core = new T.Mesh(new T.ConeGeometry(0.1, 0.3, 6), coreMat); core.position.y = 2.07; g.add(core);
      scene.add(g);
      flames.push({ fl, core, ph: Math.random() * 6, pos: new T.Vector3(L[0], L[1] + 2.2, L[2]) });
    }
    // فقط ۳ نورِ نزدیک‌ترین مشعل‌ها به بازیکن واقعاً نور می‌اندازند (برای سرعت روی گوشی)
    const pool = [0, 1, 2].map(() => { const l = new T.PointLight(0xff9a45, 1.6, 12, 1.5); scene.add(l); return l; });

    const cut = { uPlayer: { value: new T.Vector3(0, -3, 0) }, uCut: { value: new T.Vector2(4.6, 9.0) } };
    const ok = buildLabyrinth(T, scene, cut);

    // بوم دوم برای نام بازیکن‌ها و ردپاها (روی صحنه‌ی سه‌بعدی)
    const overlay = document.createElement('canvas');
    overlay.id = 'labelCanvas';
    overlay.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:6;';
    canvas.parentElement.insertBefore(overlay, canvas.nextSibling);

    global.addEventListener('wheel', e => {
      const sg = document.getElementById('screenGame');
      if (!sg || !sg.classList.contains('active')) return;
      camZoom = Math.max(0.65, Math.min(zoomMax(), camZoom * (e.deltaY > 0 ? 1.08 : 0.92)));
    }, { passive: true });

    return { T, renderer, scene, camera, torch, stars, moonMesh, flames, pool, cut, overlay, octx: overlay.getContext('2d'), w: 0, h: 0, dpr: 0, meshOk: ok, v: new T.Vector3() };
  }

  function sizeTo(cw, ch, dpr) {
    R.renderer.setPixelRatio(dpr);
    R.renderer.setSize(cw, ch, false);
    R.camera.aspect = cw / ch;
    R.camera.updateProjectionMatrix();
    R.overlay.width = Math.round(cw * dpr);
    R.overlay.height = Math.round(ch * dpr);
    R.w = cw; R.h = ch; R.dpr = dpr;
  }

  function project(x, y, lift) {
    const v = R.v;
    v.set(toX3(x), groundHeight(x, y) + lift, toZ3(y));
    v.project(R.camera);
    if (v.z > 1) return null;
    return { x: (v.x * 0.5 + 0.5) * R.w, y: (-v.y * 0.5 + 0.5) * R.h };
  }

  function drawFallback(canvas) {
    let ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (e) {}
    if (!ctx) return;
    canvas.width = Math.max(2, canvas.clientWidth);
    canvas.height = Math.max(2, canvas.clientHeight);
    ctx.fillStyle = '#0b1320';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 16px Tahoma';
    ctx.textAlign = 'center';
    ctx.fillText('بارگذاری موتور سه‌بعدی (Three.js) ناموفق بود؛ اینترنت یا مرورگر را بررسی کنید.', canvas.width / 2, canvas.height / 2);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function renderIslandCanvas(canvas, options) {
    const logic = global.IslandGameLogic;
    if (!canvas || !logic) return;
    if (R === null) R = initGL(canvas);
    if (!R || !R.meshOk) { drawFallback(canvas); return; }
    const T = R.T;

    const roomState = (options && options.roomState) || {};
    const myName = (options && options.myName) || '';
    const myRole = (options && options.myRole) || '';
    const playerColorFn = (options && options.getPlayerColor) || (() => '#00e5ff');
    const t = performance.now() / 1000;
    const perfNow = performance.now();
    const fdt = lastRenderAt ? Math.min(0.1, (perfNow - lastRenderAt) / 1000) : 1 / 60;
    lastRenderAt = perfNow;

    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (cw < 2 || ch < 2) return;
    if (R.w !== cw || R.h !== ch || R.dpr !== dpr) sizeTo(cw, ch, dpr);

    // ---- بازیکن‌ها ----
    const players = Array.isArray(roomState.players) ? roomState.players : [];
    const seen = {};
    const labels = [];
    for (const pl of players) {
      if (pl.out) continue;
      const isMe = pl.name === myName;
      if (pl.ghost && !isMe) continue;
      seen[pl.name] = true;
      let px, py;
      if (isMe) {
        px = localPos.x; py = localPos.y;
      } else {
        const tx = typeof pl.x === 'number' ? pl.x : localPos.x;
        const ty = typeof pl.y === 'number' ? pl.y : localPos.y;
        let rs = remoteSmooth[pl.name];
        if (!rs) rs = remoteSmooth[pl.name] = { x: tx, y: ty, fx: tx, fy: ty, tx, ty, at: perfNow, dur: 700 };
        else if (tx !== rs.tx || ty !== rs.ty) {
          rs.dur = Math.max(250, Math.min(1500, perfNow - rs.at));
          rs.fx = rs.x; rs.fy = rs.y; rs.tx = tx; rs.ty = ty; rs.at = perfNow;
          if (Math.hypot(tx - rs.x, ty - rs.y) > 500) { rs.fx = tx; rs.fy = ty; } // جابه‌جایی ناگهانی
        }
        const k = Math.min(1, (perfNow - rs.at) / rs.dur);
        rs.x = rs.fx + (rs.tx - rs.fx) * k;
        rs.y = rs.fy + (rs.ty - rs.fy) * k;
        px = rs.x; py = rs.y;
      }
      const col = playerColorFn(pl.name);
      let av = avatars[pl.name];
      if (av && av.colorKey !== col) { R.scene.remove(av.root); disposeAvatar(av); av = null; }
      if (!av) {
        av = buildAvatar(new T.Color(col));
        av.colorKey = col;
        avatars[pl.name] = av;
        R.scene.add(av.root);
      }
      av.root.visible = !(isMe && camMode === 'first');

      // جهت حرکت و انیمیشن راه رفتن
      if (av.lastX === null) { av.lastX = px; av.lastY = py; }
      const mdx = px - av.lastX, mdy = py - av.lastY;
      const moved = Math.hypot(mdx, mdy);
      if (moved > 0.25) {
        av.targetYaw = Math.atan2(mdx, mdy);
        av.movingUntil = perfNow + 140;
      }
      av.lastX = px; av.lastY = py;
      if (isMe && localPos.moving) av.targetYaw = faceYaw;
      if (av.targetYaw !== undefined) {
        let d = av.targetYaw - av.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        av.yaw += d * smooth(0.22, fdt);
      }
      const moving = isMe ? localPos.moving : perfNow < av.movingUntil;
      // گام‌ها متناسب با مسافت طی‌شده، و شروع و توقف نرم
      if (moved < 60) av.phase += moved * 0.065;
      av.amp = (av.amp || 0) + ((moving ? 1 : 0) - (av.amp || 0)) * smooth(0.16, fdt);
      const sw = Math.sin(av.phase) * 0.7 * av.amp;
      av.legL.rotation.x = sw; av.legR.rotation.x = -sw;
      av.armL.rotation.x = -sw * 0.8; av.armR.rotation.x = sw * 0.8;
      av.body.rotation.y = av.yaw;
      av.body.position.y = (1 - Math.cos(av.phase * 2)) * 0.025 * av.amp;

      const gy = groundHeight(px, py);
      av.y = av.y === null ? gy : av.y + (gy - av.y) * smooth(0.3, fdt);
      let hop = 0;
      if (isMe && hopStart) {
        const p = (perfNow - hopStart) / 550;
        if (p >= 0 && p < 1) hop = Math.sin(p * Math.PI) * 1.1;
      }
      av.root.position.set(toX3(px), av.y + hop, toZ3(py));
      if (!(isMe && camMode === 'first')) labels.push({ name: pl.name + (admin.roles && pl.role ? ' · ' + pl.role : '') + (pl.ghost ? ' 👻' : ''), isMe, col, px, py, lift: (av.y - gy) + 1.95 + hop });
    }
    for (const name of Object.keys(avatars)) {
      if (!seen[name]) avatars[name].root.visible = false;
    }

    // ---- دوربین دنبال‌کننده ----
    const me = avatars[myName];
    const tx = toX3(localPos.x), tz = toZ3(localPos.y);
    const ty = me && me.y !== null ? me.y : groundHeight(localPos.x, localPos.y);
    if (!camTarget) camTarget = new T.Vector3(tx, ty, tz);
    camTarget.x += (tx - camTarget.x) * smooth(0.16, fdt);
    camTarget.y += (ty - camTarget.y) * smooth(0.1, fdt);
    camTarget.z += (tz - camTarget.z) * smooth(0.16, fdt);
    const fx = Math.sin(camYaw), fz = -Math.cos(camYaw); // جلوی دوربین روی صفحه‌ی افقی
    const wantFov = camMode === 'top' ? 42 : (camMode === 'first' ? 72 : 62);
    if (R.camera.fov !== wantFov) { R.camera.fov = wantFov; R.camera.updateProjectionMatrix(); }
    if (camMode === 'top') {
      const H = 12.5 * camZoom, B = 3.0 * camZoom;
      R.camera.position.set(camTarget.x, camTarget.y + H, camTarget.z + B);
      R.camera.lookAt(camTarget.x, camTarget.y + 0.6, camTarget.z);
    } else if (camMode === 'chase') {
      // پشت‌سر کاراکتر؛ اگر دیوار پشت او باشد دوربین جلو می‌آید تا داخل دیوار نرود
      const dMax = CHASE_DIST * Math.min(camZoom, 1.7);
      let d = dMax;
      if (!admin.noclip) {
        while (d > CHASE_MIN) {
          // چند نقطه روی خط بین بازیکن و دوربین باید همه آزاد باشند (دیوار نازک هم جلوی دید را نگیرد)
          let free = true;
          for (let k = 1; k <= 10; k++) {
            const tt = (k / 10) * d * S;
            if (isBlockedPosition(localPos.x - fx * tt, localPos.y - fz * tt)) { free = false; break; }
          }
          if (free) break;
          d -= 0.15;
        }
        d = Math.max(CHASE_MIN, d);
      }
      camDist += (d - camDist) * smooth(d < camDist ? 0.16 : 0.05, fdt);
      R.camera.position.set(camTarget.x - fx * camDist, camTarget.y + CHASE_HEIGHT + Math.max(0, dMax - camDist) * 0.45, camTarget.z - fz * camDist);
      // هرچه دیوار دوربین را جلوتر بیاورد، دوربین بالاتر می‌رود و بیشتر به خود بازیکن نگاه می‌کند
      const ahead = 1.8 * Math.min(1, camDist / dMax);
      R.camera.lookAt(camTarget.x + fx * ahead, camTarget.y + 0.8, camTarget.z + fz * ahead);
    } else {
      R.camera.position.set(camTarget.x + fx * 0.12, camTarget.y + 1.55, camTarget.z + fz * 0.12);
      R.camera.lookAt(camTarget.x + fx * 4, camTarget.y + 1.45, camTarget.z + fz * 4);
    }
    const fogK = camMode === 'top' ? Math.max(1, camZoom) : 1;
    R.scene.fog.near = 16 * fogK; R.scene.fog.far = 52 * fogK * (admin.wide ? 3 : 1);
    R.cut.uPlayer.value.set(tx, ty, tz);
    R.torch.position.set(tx, ty + 2.6, tz);
    R.stars.position.copy(R.camera.position);
    R.moonMesh.position.set(R.camera.position.x - 120, R.camera.position.y + 130, R.camera.position.z - 170);
    // سوسوی شعله‌ها و انتخاب نزدیک‌ترین مشعل‌ها برای نورپردازی زنده
    const tm = perfNow / 1000;
    const order = [];
    for (let i = 0; i < R.flames.length; i++) {
      const f = R.flames[i];
      const k = 1 + 0.14 * Math.sin(tm * 9 + f.ph) + 0.07 * Math.sin(tm * 17 + f.ph * 2);
      f.fl.scale.set(1, k, 1);
      f.core.scale.set(1, k * 1.05, 1);
      const ddx = f.pos.x - tx, ddz = f.pos.z - tz;
      order.push([ddx * ddx + ddz * ddz, i]);
    }
    order.sort((a, b) => a[0] - b[0]);
    for (let n = 0; n < R.pool.length; n++) {
      const L = R.pool[n];
      if (order[n]) { L.visible = true; L.position.copy(R.flames[order[n][1]].pos); L.intensity = 1.5 + 0.2 * Math.sin(tm * 11 + n); }
      else L.visible = false;
    }

    // ---- موج‌ها (بوق، بررسی، پرش) روی زمین ----
    for (let i = activePulses.length - 1; i >= 0; i--) {
      const p = activePulses[i];
      const prog = (perfNow - p.start) / p.duration;
      if (prog >= 1) {
        if (p.mesh) { R.scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); }
        activePulses.splice(i, 1);
        continue;
      }
      if (!p.mesh) {
        p.mesh = new T.Mesh(
          new T.RingGeometry(0.88, 1, 56),
          new T.MeshBasicMaterial({ color: new T.Color(p.color), transparent: true, side: T.DoubleSide, depthTest: false, depthWrite: false })
        );
        p.mesh.rotation.x = -Math.PI / 2;
        p.mesh.renderOrder = 15;
        p.mesh.position.set(toX3(p.x), groundHeight(p.x, p.y) + 0.12, toZ3(p.y));
        R.scene.add(p.mesh);
      }
      const r = (14 + prog * 95) / S * 1.6;
      p.mesh.scale.set(r, r, r);
      p.mesh.material.opacity = Math.max(0, 1 - prog);
    }

    R.renderer.render(R.scene, R.camera);

    // ---- لایه‌ی دوم: ردپای دزد و نام بازیکن‌ها ----
    const ctx = R.octx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, R.overlay.width, R.overlay.height);
    ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);

    if (myRole === 'دارنده‌ی کد') {
      const boosted = ((options && options.scanBoostUntil) || 0) > perfNow;
      const RR = boosted ? 260 : 110;
      const traces = Array.isArray(roomState.thiefTraces) ? roomState.thiefTraces.slice(-12) : [];
      for (const tr of traces) {
        const d = Math.hypot(tr.x - localPos.x, tr.y - localPos.y);
        if (d >= RR) continue;
        const s = project(tr.x, tr.y, 0.4);
        if (!s) continue;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (RR - d) / (RR * 0.45));
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(s.x, s.y, 24 + Math.sin(t * 6) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '18px Tahoma';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffd166';
        ctx.fillText('🐾', s.x, s.y + 1);
        ctx.fillStyle = 'rgba(28, 22, 8, 0.9)';
        roundRect(ctx, s.x - 40, s.y - 52, 80, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 11px Tahoma';
        ctx.fillText('ردپای دزد', s.x, s.y - 42);
        ctx.restore();
      }
    }

    if (admin.labels) {
      const dataObjs = logic.getMapData().objects;
      for (const o of dataObjs) {
        const sp = project(o.x, o.y, 1.4);
        if (!sp) continue;
        const dmg = roomState.damagedObjects && roomState.damagedObjects[o.id];
        const colr = dmg ? '#ff5470' : (o.mechanics.indexOf('pickup') >= 0 ? '#ffd166' : (o.mechanics.indexOf('horn') >= 0 ? '#38bdf8' : '#4cd97b'));
        const txt = o.name + (o.poemId ? ' [' + o.poemId.replace('poem_', 'بیت ') + ']' : '') + (dmg ? ' ⚠️' : '');
        ctx.save();
        ctx.font = '11px Tahoma'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(txt).width + 12;
        ctx.fillStyle = 'rgba(8,12,22,0.82)';
        roundRect(ctx, sp.x - w / 2, sp.y - 9, w, 17, 8); ctx.fill();
        ctx.strokeStyle = colr; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = colr; ctx.fillText(txt, sp.x, sp.y);
        ctx.beginPath(); ctx.arc(sp.x, sp.y + 14, 3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    for (const lb of labels) {
      const s = project(lb.px, lb.py, lb.lift);
      if (!s) continue;
      ctx.save();
      ctx.font = lb.isMe ? 'bold 12px Tahoma' : '11px Tahoma';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const w = ctx.measureText(lb.name).width + 14;
      ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
      roundRect(ctx, s.x - w / 2, s.y - 11, w, 18, 9);
      ctx.fill();
      ctx.strokeStyle = lb.isMe ? '#4cd97b' : lb.col;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(lb.name, s.x, s.y - 2);
      ctx.restore();
    }
  }

  function setZoom(z) { camZoom = Math.max(0.65, Math.min(zoomMax(), Number(z) || 1)); }

  global.IslandEngine = {
    WORLD_W,
    WORLD_H,
    localPos,
    keysHeld,
    analogStick,
    setAnalogInput,
    setLandscape,
    setZoom,
    setCameraMode,
    cycleCameraMode,
    getCameraMode: () => camMode,
    cameraLabel: m => CAM_LABELS[m || camMode],
    rotateCamera,
    rotateKeys,
    setAdmin,
    getAdmin: () => admin,
    teleport,
    syncFromRoomState,
    jumpOrBoost,
    stepMovement,
    triggerVisualPulse,
    renderIslandCanvas,
    isBlockedPosition,
    groundHeight,
    drawCharacter: function () {}
  };
})(window);

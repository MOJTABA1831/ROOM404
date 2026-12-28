// js/engine.js — ROOM 404 3D engine (modular build, file 5)
// Loads models/molokol.glb verbatim (geometry, materials and textures untouched).
// Collision + floor heights are rasterized from the loaded model at runtime,
// so no separate collision-mask file is required.
// Depends on: THREE (r128) + GLTFLoader, loaded here with CDN fallbacks.
// Optional: window.ISLAND_MAP_DATA for world size, spawn and object snapping.
(function (global) {
'use strict';

/* ---------------- constants ---------------- */
var MAP = global.ISLAND_MAP_DATA || null;
var WORLD_W = (MAP && MAP.meta && MAP.meta.worldSize && MAP.meta.worldSize.width) || 1029;
var WORLD_H = (MAP && MAP.meta && MAP.meta.worldSize && MAP.meta.worldSize.height) || 1506;
var MODEL_URL = (MAP && MAP.meta && MAP.meta.model) || 'models/molokol.glb';
var CHAR_SCALE = (MAP && MAP.meta && MAP.meta.view && MAP.meta.view.characterScale) || 0.6;
var CELL = 6;
var GW = Math.ceil(WORLD_W / CELL);
var GH = Math.ceil(WORLD_H / CELL);
var BOOST_MULT = 1.7;

var THREE_URLS = [
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',
  'https://unpkg.com/three@0.128.0/build/three.min.js'
];
var GLTF_URLS = [
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js',
  'https://unpkg.com/three@0.128.0/examples/js/loaders/GLTFLoader.js'
];
var DRACO_URLS = [
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/DRACOLoader.js',
  'https://unpkg.com/three@0.128.0/examples/js/loaders/DRACOLoader.js'
];
var DRACO_PATH = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/';

/* ---------------- helpers ---------------- */
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function hyp(x, y) { return Math.sqrt(x * x + y * y); }
function smooth(k, dt) { return 1 - Math.pow(1 - k, dt * 60); }

/* ---------------- world state ---------------- */
var T = null;
var model = null;
var bbox = null;
var ox = 0, oz = 0, sx = 1, sz = 1, UNIT = 1;
var blocked = null, floorArr = null, defFloor = 0;
var ready = false;
var loadError = '';
var safePositions = {};
var spawn = { x: 248, y: 1290 };

function toModelX(x) { return ox + x * sx; }
function toModelZ(y) { return oz + y * sz; }

/* ---------------- local player + input ---------------- */
var localPos = { zoneIndex: 0, x: 248, y: 1290, vx: 0, vy: 0, dir: 1, moving: false, dirty: false };
var keysHeld = { up: false, down: false, left: false, right: false };
var analogStick = { x: 0, y: 0 };
var rotateKeys = { left: false, right: false };
var vel = { x: 0, y: 0 };
var faceYaw = 0, stepPhase = 0, lastStepAt = 0;
var hopStart = 0, boostUntil = 0, lastJumpAt = 0;
var landscapeView = false;

function setAnalogInput(nx, ny) {
  analogStick.x = clamp(Number(nx) || 0, -1, 1);
  analogStick.y = clamp(Number(ny) || 0, -1, 1);
}
function setLandscape(v) { landscapeView = !!v; }

/* ---------------- camera ---------------- */
var CAM_MODES = ['first', 'chase', 'top'];
var CAM_LABELS = { first: 'نمای اول‌شخص', chase: 'نمای پشت‌سر', top: 'نمای از بالا' };
var camMode = 'first';
try {
  var savedCam = localStorage.getItem('room404_cam');
  if (CAM_MODES.indexOf(savedCam) >= 0) camMode = savedCam;
} catch (e) {}
var camYaw = 0, camPitch = 0, camZoom = 1, camDist = 4.2, camY = null, camTarget = null;
var admin = { noclip: false, speed: 1, labels: false, roles: false, wide: false };
var flashlightOn = true;

function zoomMax() { return admin.wide ? 4 : 2.2; }
function setCameraMode(m) {
  if (CAM_MODES.indexOf(m) < 0) return camMode;
  camMode = m;
  if (m === 'top') { camYaw = 0; camPitch = 0; }
  try { localStorage.setItem('room404_cam', m); } catch (e) {}
  return camMode;
}
function cycleCameraMode() { return setCameraMode(CAM_MODES[(CAM_MODES.indexOf(camMode) + 1) % CAM_MODES.length]); }
function rotateCamera(d) { if (camMode !== 'top') camYaw += d; }
function look(dx, dy) {
  if (camMode !== 'top') camYaw += (Number(dx) || 0) * 0.005;
  if (camMode === 'first') camPitch = clamp(camPitch - (Number(dy) || 0) * 0.004, -1.15, 1.15);
}
function setZoom(z) { camZoom = clamp(Number(z) || 1, 0.5, zoomMax()); }
function zoomBy(f) { setZoom(camZoom * (Number(f) || 1)); }
function setAdmin(o) {
  if (!o) return;
  for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) admin[k] = o[k];
  if (!admin.wide && camZoom > 2.2) camZoom = 2.2;
}
function setFlashlight(on) { flashlightOn = !!on; return flashlightOn; }
function isFlashlightOn() { return flashlightOn; }

/* ---------------- script loading ---------------- */
function loadChain(urls, test, done) {
  var i = 0;
  (function next() {
    if (test()) { done(true); return; }
    if (i >= urls.length) { done(false); return; }
    var s = document.createElement('script');
    s.src = urls[i++];
    s.async = true;
    var finished = false;
    var to = setTimeout(function () {
      if (finished) return;
      finished = true;
      if (s.parentNode) s.parentNode.removeChild(s);
      next();
    }, 8000);
    s.onload = function () {
      if (finished) return;
      finished = true; clearTimeout(to); next();
    };
    s.onerror = function () {
      if (finished) return;
      finished = true; clearTimeout(to);
      if (s.parentNode) s.parentNode.removeChild(s);
      next();
    };
    document.head.appendChild(s);
  })();
}

/* ---------------- collision rasterization ---------------- */
function edge(ax, az, bx, bz, px, pz) { return (bx - ax) * (pz - az) - (bz - az) * (px - ax); }
function distSeg(px, pz, ax, az, bx, bz) {
  var dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  var t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0;
  return hyp(px - (ax + dx * t), pz - (az + dz * t));
}

function buildCollision() {
  model.updateMatrixWorld(true);
  bbox = new T.Box3().setFromObject(model);
  if (!isFinite(bbox.min.x) || !isFinite(bbox.max.x)) return false;
  var mw = bbox.max.x - bbox.min.x;
  var mh = bbox.max.z - bbox.min.z;
  if (!(mw > 1e-5) || !(mh > 1e-5)) return false;

  ox = bbox.min.x; oz = bbox.min.z;
  sx = mw / WORLD_W; sz = mh / WORLD_H;
  UNIT = Math.max(mw / 49, mh / 72);

  var N = GW * GH;
  var fl = new Float32Array(N), wmin = new Float32Array(N), wmax = new Float32Array(N);
  var hf = new Uint8Array(N), hw = new Uint8Array(N);
  for (var i = 0; i < N; i++) { fl[i] = Infinity; wmin[i] = Infinity; wmax[i] = -Infinity; }

  var a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  var ab = new T.Vector3(), ac = new T.Vector3(), nn = new T.Vector3();
  var tol = CELL * 0.55;

  model.traverse(function (o) {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    var geo = o.geometry;
    var pos = geo.attributes.position;
    var idx = geo.index;
    var mw2 = o.matrixWorld;
    var count = idx ? idx.count : pos.count;

    for (var t = 0; t + 2 < count; t += 3) {
      var i0 = idx ? idx.getX(t) : t;
      var i1 = idx ? idx.getX(t + 1) : t + 1;
      var i2 = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(mw2);
      b.fromBufferAttribute(pos, i1).applyMatrix4(mw2);
      c.fromBufferAttribute(pos, i2).applyMatrix4(mw2);

      ab.subVectors(b, a); ac.subVectors(c, a);
      nn.crossVectors(ab, ac);
      var len = nn.length();
      if (len < 1e-12) continue;
      nn.divideScalar(len);

      var ax = (a.x - ox) / sx, az = (a.z - oz) / sz;
      var bx = (b.x - ox) / sx, bz = (b.z - oz) / sz;
      var cx = (c.x - ox) / sx, cz = (c.z - oz) / sz;

      var g0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) / CELL) - 1);
      var g1 = Math.min(GW - 1, Math.floor(Math.max(ax, bx, cx) / CELL) + 1);
      var h0 = Math.max(0, Math.floor(Math.min(az, bz, cz) / CELL) - 1);
      var h1 = Math.min(GH - 1, Math.floor(Math.max(az, bz, cz) / CELL) + 1);
      if (g1 < g0 || h1 < h0) continue;

      var det = edge(ax, az, bx, bz, cx, cz);
      if (Math.abs(det) < 1e-9) continue;

      var flat = Math.abs(nn.y) >= 0.62;
      var tmin = Math.min(a.y, b.y, c.y);
      var tmax = Math.max(a.y, b.y, c.y);

      for (var gy = h0; gy <= h1; gy++) {
        for (var gx = g0; gx <= g1; gx++) {
          var px = (gx + 0.5) * CELL, pz = (gy + 0.5) * CELL;
          var k = gy * GW + gx;
          var w0 = edge(bx, bz, cx, cz, px, pz) / det;
          var w1 = edge(cx, cz, ax, az, px, pz) / det;
          var w2 = 1 - w0 - w1;
          var inside = (w0 >= 0 && w1 >= 0 && w2 >= 0);

          if (flat) {
            if (!inside) continue;
            var y = w0 * a.y + w1 * b.y + w2 * c.y;
            if (y < fl[k]) fl[k] = y;
            hf[k] = 1;
          } else {
            var near = inside;
            if (!near) {
              var d = Math.min(
                distSeg(px, pz, ax, az, bx, bz),
                distSeg(px, pz, bx, bz, cx, cz),
                distSeg(px, pz, cx, cz, ax, az)
              );
              near = d < tol;
            }
            if (!near) continue;
            hw[k] = 1;
            if (tmin < wmin[k]) wmin[k] = tmin;
            if (tmax > wmax[k]) wmax[k] = tmax;
          }
        }
      }
    }
  });

  // fill small rasterization holes
  for (var pass = 0; pass < 3; pass++) {
    var add = [];
    for (var y2 = 1; y2 < GH - 1; y2++) {
      for (var x2 = 1; x2 < GW - 1; x2++) {
        var k2 = y2 * GW + x2;
        if (hf[k2]) continue;
        var nb = [k2 - 1, k2 + 1, k2 - GW, k2 + GW];
        var sum = 0, n = 0;
        for (var q = 0; q < 4; q++) if (hf[nb[q]]) { sum += fl[nb[q]]; n++; }
        if (n >= 3) add.push([k2, sum / n]);
      }
    }
    if (!add.length) break;
    for (var z = 0; z < add.length; z++) { fl[add[z][0]] = add[z][1]; hf[add[z][0]] = 1; }
  }

  var total = 0, cnt = 0;
  for (var m = 0; m < N; m++) if (hf[m]) { total += fl[m]; cnt++; }
  if (!cnt) return false;
  defFloor = total / cnt;

  blocked = new Uint8Array(N);
  floorArr = new Float32Array(N);
  var wallH = UNIT * 0.42;
  for (var j = 0; j < N; j++) {
    if (!hf[j]) { blocked[j] = 1; floorArr[j] = defFloor; continue; }
    floorArr[j] = fl[j];
    blocked[j] = (hw[j] && (wmax[j] - fl[j]) > wallH) ? 1 : 0;
  }
  // drop isolated single free cells (rasterization specks)
  for (var y3 = 1; y3 < GH - 1; y3++) {
    for (var x3 = 1; x3 < GW - 1; x3++) {
      var k3 = y3 * GW + x3;
      if (blocked[k3]) continue;
      var free = (!blocked[k3 - 1]) + (!blocked[k3 + 1]) + (!blocked[k3 - GW]) + (!blocked[k3 + GW]);
      if (free <= 1) blocked[k3] = 1;
    }
  }
  return true;
}

function isBlockedPosition(x, y) {
  if (!ready) return true;
  var gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
  if (gx < 0 || gy < 0 || gx >= GW || gy >= GH) return true;
  return blocked[gy * GW + gx] === 1;
}
function bodyRadius() { return UNIT * 0.26 / sx; }
function freeAt(x, y, r) {
  r = r || bodyRadius();
  return !isBlockedPosition(x, y) &&
         !isBlockedPosition(x - r, y) && !isBlockedPosition(x + r, y) &&
         !isBlockedPosition(x, y - r) && !isBlockedPosition(x, y + r);
}
function nearestFree(x, y) {
  x = clamp(x, 8, WORLD_W - 8);
  y = clamp(y, 8, WORLD_H - 8);
  if (freeAt(x, y)) return { x: x, y: y };
  for (var rad = CELL; rad < 700; rad += CELL) {
    for (var a = 0; a < 20; a++) {
      var an = a / 20 * Math.PI * 2;
      var nx = clamp(x + Math.cos(an) * rad, 8, WORLD_W - 8);
      var ny = clamp(y + Math.sin(an) * rad, 8, WORLD_H - 8);
      if (freeAt(nx, ny)) return { x: nx, y: ny };
    }
  }
  for (var gy = 1; gy < GH - 1; gy++) {
    for (var gx = 1; gx < GW - 1; gx++) {
      if (!blocked[gy * GW + gx]) return { x: (gx + 0.5) * CELL, y: (gy + 0.5) * CELL };
    }
  }
  return { x: WORLD_W / 2, y: WORLD_H / 2 };
}
function groundHeight(x, y) {
  if (!ready) return 0;
  var fx = clamp(x / CELL - 0.5, 0, GW - 1.001);
  var fy = clamp(y / CELL - 0.5, 0, GH - 1.001);
  var gx = Math.floor(fx), gy = Math.floor(fy);
  var tx = fx - gx, ty = fy - gy;
  var gx1 = Math.min(gx + 1, GW - 1), gy1 = Math.min(gy + 1, GH - 1);
  var a = floorArr[gy * GW + gx], b = floorArr[gy * GW + gx1];
  var c = floorArr[gy1 * GW + gx], d = floorArr[gy1 * GW + gx1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}
function zoneAt(x, y) {
  var zones = (MAP && MAP.zones) || [];
  var best = zones[0] || null, bestArea = Infinity;
  for (var i = 0; i < zones.length; i++) {
    var b = zones[i].bounds;
    if (!b) continue;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      var area = b.w * b.h;
      if (area < bestArea) { bestArea = area; best = zones[i]; }
    }
  }
  return best;
}

/* ---------------- loading pipeline ---------------- */
function load(opts) {
  opts = opts || {};
  var prog = opts.onProgress || function () {};
  var done = opts.onDone || function () {};
  ready = false;
  loadError = '';
  prog(0.05, 'در حال بارگذاری موتور سه‌بعدی…');

  loadChain(THREE_URLS, function () { return !!global.THREE; }, function (okThree) {
    if (!okThree) {
      loadError = 'three';
      done(false, 'موتور سه‌بعدی بارگذاری نشد. اتصال اینترنت را بررسی کن.');
      return;
    }
    T = global.THREE;
    prog(0.18, 'در حال آماده‌سازی بارگذار مدل…');

    loadChain(DRACO_URLS, function () { return !!T.DRACOLoader; }, function () {
      loadChain(GLTF_URLS, function () { return !!T.GLTFLoader; }, function (okGltf) {
        if (!okGltf) {
          loadError = 'gltf';
          done(false, 'بارگذار GLTFLoader بارگذاری نشد. اتصال اینترنت را بررسی کن.');
          return;
        }
        prog(0.24, 'در حال بارگذاری نقشهٔ molokol.glb…');

        var loader = new T.GLTFLoader();
        try {
          if (T.DRACOLoader) {
            var dr = new T.DRACOLoader();
            dr.setDecoderPath(DRACO_PATH);
            loader.setDRACOLoader(dr);
          }
        } catch (e) {}

        loader.load(MODEL_URL, function (gltf) {
          model = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!model) {
            loadError = 'empty';
            done(false, 'فایل مدل خالی است.');
            return;
          }
          prog(0.86, 'در حال ساخت برخورد و کف هزارتو…');
          setTimeout(function () {
            var built = false;
            try { built = buildCollision(); } catch (e) { built = false; }
            if (!built) {
              loadError = 'collision';
              done(false, 'مدل قابل پردازش نیست یا هندسه‌ای ندارد.');
              return;
            }
            var z1 = (MAP && MAP.zones && MAP.zones[0]) || null;
            var sp = z1 && z1.spawnPoint ? z1.spawnPoint : { x: 248, y: 1290 };
            spawn = nearestFree(sp.x, sp.y);
            localPos.x = spawn.x; localPos.y = spawn.y;

            safePositions = {};
            var objs = (MAP && MAP.objects) || [];
            for (var i = 0; i < objs.length; i++) {
              var o = objs[i];
              var f = nearestFree(o.x, o.y);
              safePositions[o.id] = { x: f.x, y: f.y };
              o.x = f.x; o.y = f.y;
            }
            ready = true;
            prog(1, 'مشعل‌ها روشن شدند.');
            done(true, '');
          }, 40);
        }, function (ev) {
          if (ev && ev.total) prog(0.24 + (ev.loaded / ev.total) * 0.6, 'در حال بارگذاری نقشه…');
          else if (ev && ev.loaded) prog(Math.min(0.82, 0.24 + ev.loaded / 8000000), 'در حال بارگذاری نقشه…');
        }, function () {
          loadError = 'model';
          done(false, 'فایل نقشه پیدا نشد. مطمئن شو models/molokol.glb در ریپو آپلود شده است.');
        });
      });
    });
  });
}
function loadAsync(onProgress) {
  return new Promise(function (resolve, reject) {
    load({ onProgress: onProgress, onDone: function (ok, msg) { ok ? resolve() : reject(new Error(msg)); } });
  });
}

/* ---------------- avatars ---------------- */
var avatars = {};
var chestTex = null;
function makeChestTexture() {
  var cv = document.createElement('canvas');
  cv.width = 128; cv.height = 64;
  var g = cv.getContext('2d');
  g.clearRect(0, 0, 128, 64);
  g.font = 'bold 54px Tahoma, Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = '#ffffff';
  g.shadowBlur = 8;
  g.fillStyle = '#ffffff';
  g.fillText('404', 64, 34);
  var tex = new T.CanvasTexture(cv);
  return tex;
}
function buildAvatar(accent) {
  var root = new T.Group(), body = new T.Group();
  root.add(body);
  var lam = function (c) { return new T.MeshLambertMaterial({ color: c }); };
  var xray = new T.MeshBasicMaterial({
    color: accent, transparent: true, opacity: 0.34,
    depthFunc: T.GreaterDepth, depthWrite: false
  });
  var mats = [xray];
  function add(parent, w, h, d, mat, x, y, z, noXray) {
    var geo = new T.BoxGeometry(w, h, d);
    var m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    if (!noXray) {
      var g = new T.Mesh(geo, xray);
      g.position.set(x, y, z);
      g.renderOrder = 20;
      parent.add(g);
    }
    return m;
  }
  var SKIN = lam(0xd8b9a8), HAIR = lam(0x101018), SHIRT = lam(0x39394f);
  var P1 = lam(0x232338), P2 = lam(0x2b2b42);
  var EYE = new T.MeshBasicMaterial({ color: 0xf2f2f8 });
  mats.push(SKIN, HAIR, SHIRT, P1, P2, EYE);

  var legL = new T.Group(); legL.position.set(-0.17, 0.58, 0); body.add(legL);
  var legR = new T.Group(); legR.position.set(0.17, 0.58, 0); body.add(legR);
  add(legL, 0.3, 0.58, 0.32, P1, 0, -0.29, 0);
  add(legR, 0.3, 0.58, 0.32, P2, 0, -0.29, 0);
  add(body, 0.76, 0.56, 0.42, SHIRT, 0, 0.86, 0);

  var armL = new T.Group(); armL.position.set(-0.48, 1.1, 0); body.add(armL);
  var armR = new T.Group(); armR.position.set(0.48, 1.1, 0); body.add(armR);
  add(armL, 0.2, 0.5, 0.24, SHIRT, 0, -0.22, 0);
  add(armR, 0.2, 0.5, 0.24, SHIRT, 0, -0.22, 0);
  add(armL, 0.2, 0.14, 0.24, SKIN, 0, -0.52, 0, true);
  add(armR, 0.2, 0.14, 0.24, SKIN, 0, -0.52, 0, true);

  add(body, 0.5, 0.46, 0.46, SKIN, 0, 1.38, 0);
  add(body, 0.58, 0.2, 0.54, HAIR, 0, 1.6, -0.02, true);
  add(body, 0.58, 0.42, 0.14, HAIR, 0, 1.42, -0.22, true);
  add(body, 0.1, 0.08, 0.04, EYE, -0.11, 1.42, 0.235, true);
  add(body, 0.1, 0.08, 0.04, EYE, 0.11, 1.42, 0.235, true);

  if (!chestTex) chestTex = makeChestTexture();
  var chestMat = new T.MeshBasicMaterial({ map: chestTex, transparent: true, color: accent, depthWrite: false });
  mats.push(chestMat);
  var front = new T.Mesh(new T.PlaneGeometry(0.58, 0.29), chestMat);
  front.position.set(0, 0.88, 0.216); body.add(front);
  var back = new T.Mesh(new T.PlaneGeometry(0.58, 0.29), chestMat);
  back.position.set(0, 0.88, -0.216); back.rotation.y = Math.PI; body.add(back);

  var ringMat = new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.75, side: T.DoubleSide, depthWrite: false });
  mats.push(ringMat);
  var ring = new T.Mesh(new T.RingGeometry(0.62, 0.8, 32), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; root.add(ring);

  var shMat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false });
  mats.push(shMat);
  var sh = new T.Mesh(new T.CircleGeometry(0.58, 24), shMat);
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.05; root.add(sh);

  root.scale.setScalar(CHAR_SCALE * UNIT);
  return {
    root: root, body: body, legL: legL, legR: legR, armL: armL, armR: armR,
    yaw: 0, targetYaw: null, phase: Math.random() * 6, amp: 0,
    lastX: null, lastY: null, movingUntil: 0, y: null, mats: mats, colorKey: ''
  };
}
function disposeAvatar(av) {
  av.root.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
  av.mats.forEach(function (m) { if (m.map && m.map !== chestTex) m.map.dispose(); m.dispose(); });
}

/* ---------------- renderer ---------------- */
var R = null;
var pulses = [];
var remote = {};
var bubbles = {};
var lastRenderAt = 0;

function initGL(canvas) {
  if (!T || !model) return false;
  var renderer;
  try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true }); }
  catch (e) { loadError = e.message; return false; }
  renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5));
  var scene = new T.Scene();
  scene.background = new T.Color(0x2a1c3f);
  scene.fog = new T.Fog(0x2a1c3f, UNIT * 10, UNIT * 55);
  scene.add(new T.HemisphereLight(0xffd9e8, 0x4a3f70, 0.85));
  var sun = new T.DirectionalLight(0xffb37a, 0.9);
  sun.position.set(-1, 1.2, -0.6);
  scene.add(sun);
  var torch = new T.PointLight(0xffd9a0, 0.9, UNIT * 9);
  scene.add(torch);
  scene.add(model);
  R = { renderer: renderer, scene: scene, torch: torch, canvas: canvas, w: 0, h: 0,
        camera: new T.PerspectiveCamera(68, 1, UNIT * 0.05, UNIT * 200) };
  return true;
}

/* ---------------- movement ---------------- */
function update(dt) {
  if (rotateKeys.left) rotateCamera(-2 * dt);
  if (rotateKeys.right) rotateCamera(2 * dt);
  var ix = clamp(analogStick.x + (keysHeld.right ? 1 : 0) - (keysHeld.left ? 1 : 0), -1, 1);
  var iy = clamp(analogStick.y + (keysHeld.down ? 1 : 0) - (keysHeld.up ? 1 : 0), -1, 1);
  var len = Math.max(1, hyp(ix, iy));
  var speed = UNIT * 2.6 / sx * (Date.now() < boostUntil ? BOOST_MULT : 1);
  var c = Math.cos(camYaw), s = Math.sin(camYaw);
  var mx = (ix * c - iy * s) / len, my = (ix * s + iy * c) / len;
  vel.x = lerp(vel.x, mx * speed, smooth(0.25, dt));
  vel.y = lerp(vel.y, my * speed, smooth(0.25, dt));
  var nx = localPos.x + vel.x * dt, ny = localPos.y + vel.y * dt;
  var ox0 = localPos.x, oy0 = localPos.y;
  if (freeAt(nx, localPos.y)) localPos.x = nx;
  if (freeAt(localPos.x, ny)) localPos.y = ny;
  localPos.vx = vel.x; localPos.vy = vel.y;
  localPos.moving = hyp(localPos.x - ox0, localPos.y - oy0) > 0.05;
  if (localPos.moving) { localPos.dirty = true; faceYaw = Math.atan2(vel.x, vel.y); stepPhase += dt * 10; }
  var z = zoneAt(localPos.x, localPos.y);
  if (z) localPos.zoneIndex = z.index;
}

function jump() {
  var now = Date.now();
  if (now - lastJumpAt > 600) { lastJumpAt = hopStart = now; }
}
function boost(ms) { boostUntil = Date.now() + (ms || 3000); }

/* ---------------- remote players ---------------- */
function setPlayers(list) {
  remote = {};
  (list || []).forEach(function (p) { remote[p.id] = p; });
}
function syncAvatars() {
  Object.keys(avatars).forEach(function (id) {
    if (!remote[id]) { R.scene.remove(avatars[id].root); disposeAvatar(avatars[id]); delete avatars[id]; }
  });
  Object.keys(remote).forEach(function (id) {
    var p = remote[id], a = avatars[id];
    if (!a) { a = avatars[id] = buildAvatar(p.color || 0x2fd6ff); R.scene.add(a.root); }
    a.root.position.set(toModelX(p.x), groundHeight(p.x, p.y), toModelZ(p.y));
    var walk = p.moving ? Math.sin(Date.now() / 100) * 0.6 : 0;
    a.legL.rotation.x = walk; a.legR.rotation.x = -walk;
    if (p.moving) a.root.rotation.y = Math.atan2(p.vx || 0, p.vy || 0);
  });
}

/* ---------------- frame ---------------- */
function render(now) {
  if (!R) return false;
  now = now || performance.now();
  var dt = Math.min(0.05, (now - (lastRenderAt || now)) / 1000);
  lastRenderAt = now;
  update(dt);
  syncAvatars();
  var w = R.canvas.clientWidth, h = R.canvas.clientHeight;
  if (w && h && (w !== R.w || h !== R.h)) {
    R.w = w; R.h = h;
    R.renderer.setSize(w, h, false);
    R.camera.aspect = w / h;
    R.camera.updateProjectionMatrix();
  }
  var x = toModelX(localPos.x), z = toModelZ(localPos.y);
  var hop = (Date.now() - hopStart) / 500;
  var y = groundHeight(localPos.x, localPos.y) + (hop < 1 ? Math.sin(hop * Math.PI) * UNIT * 0.4 : 0);
  var fx = Math.sin(camYaw), fz = -Math.cos(camYaw), cam = R.camera;
  if (camMode === 'first') {
    cam.position.set(x, y + UNIT * 0.75, z);
    cam.lookAt(x + fx * Math.cos(camPitch), y + UNIT * 0.75 + Math.sin(camPitch), z + fz * Math.cos(camPitch));
  } else if (camMode === 'top') {
    cam.position.set(x, y + UNIT * 14 * camZoom, z + UNIT * 0.01);
    cam.lookAt(x, y, z);
  } else {
    cam.position.set(x - fx * UNIT * 3 * camZoom, y + UNIT * 2.4 * camZoom, z - fz * UNIT * 3 * camZoom);
    cam.lookAt(x, y + UNIT * 0.5, z);
  }
  R.torch.position.set(x, y + UNIT, z);
  R.torch.visible = flashlightOn;
  R.renderer.render(R.scene, cam);
  return true;
}

/* ---------------- public API ---------------- */
global.IslandEngine = {
  load: load, loadAsync: loadAsync, initGL: initGL, render: render,
  localPos: localPos, keys: keysHeld, rotateKeys: rotateKeys,
  setAnalogInput: setAnalogInput, setLandscape: setLandscape, jump: jump, boost: boost,
  setCameraMode: setCameraMode, cycleCameraMode: cycleCameraMode, rotateCamera: rotateCamera,
  look: look, setZoom: setZoom, zoomBy: zoomBy, setAdmin: setAdmin,
  setFlashlight: setFlashlight, isFlashlightOn: isFlashlightOn, setPlayers: setPlayers,
  isBlockedPosition: isBlockedPosition, nearestFree: nearestFree, groundHeight: groundHeight, zoneAt: zoneAt,
  isReady: function () { return ready; }, getError: function () { return loadError; }
};

})(window);

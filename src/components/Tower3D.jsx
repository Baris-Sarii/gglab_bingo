import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { AV_BGS, AV_BADGES, FRAME_POLYS, validAvatar } from "./avatarData";
import { accSvgDoc } from "./accessories";

// Aksesuar resimleri (SVG -> resim) bir kez yuklenir
const accImgs = new Map();
function accImage(i) {
  if (!accImgs.has(i)) {
    const img = new Image();
    const ready = new Promise((res) => { img.onload = () => res(img); img.onerror = () => res(null); });
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(accSvgDoc(i, 256));
    accImgs.set(i, ready);
  }
  return accImgs.get(i);
}

// 3D "kagit bebek" kule: 2D avatarlar karton figur gibi katlarda durur, hep kameraya doner.
// Telefonda parmakla cevrilir; sahne modunda kendiliginden doner.

const FLOOR_H = 2.3;      // katlar arasi yukseklik
const R = 4.3;            // kat yaricapi
const CORE = 1.1;         // orta sutun
const EMOJI = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
const DISPLAY = "'Oswald','Bebas Neue',Impact,sans-serif";

export function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch { return false; }
}

// ---- Avatar dokusu (2D avatarin aynisi, kanvasa cizilir) ----
function shapePath(ctx, f, x, y, s) {
  ctx.beginPath();
  if (f === 1) ctx.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
  else if (FRAME_POLYS[f]) FRAME_POLYS[f].forEach(([px, py], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, x + px * s, y + py * s));
  else if (f === 4) ctx.roundRect(x, y, s, s, [s * 0.5, s * 0.08, s * 0.5, s * 0.08]);
  else ctx.roundRect(x, y, s, s, s * 0.3);
  ctx.closePath();
}
const texCache = new Map();
function avatarTexture(a, name) {
  const ok = validAvatar(a);
  const key = ok ? JSON.stringify([a.e, a.c, a.h, a.f || 0, a.r || 0]) : `n:${(name || "?").charAt(0)}`;
  if (texCache.has(key)) return texCache.get(key);
  const W = 192, H = 240, s = 150, x = (W - s) / 2, y = 64;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  const f = ok ? a.f || 0 : 0;
  const bg = ok ? AV_BGS[a.c] : "#24366e";
  let fill = bg;
  if (Array.isArray(bg)) { fill = ctx.createLinearGradient(x, y, x + s, y + s); fill.addColorStop(0, bg[0]); fill.addColorStop(1, bg[1]); }
  // karton kenari: beyaz dis cizgi
  ctx.save(); ctx.translate(0, 0);
  shapePath(ctx, f, x - 7, y - 7, s + 14); ctx.fillStyle = "#f5f1e6"; ctx.fill();
  shapePath(ctx, f, x, y, s); ctx.fillStyle = fill; ctx.fill();
  ctx.clip();
  const g = ctx.createRadialGradient(x + s * 0.35, y + s * 0.3, 2, x + s * 0.35, y + s * 0.3, s * 0.6);
  g.addColorStop(0, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g; ctx.fillRect(x, y, s, s);
  ctx.restore();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (ok) { ctx.font = `${s * 0.56}px ${EMOJI}`; ctx.fillText(a.e, W / 2, y + s * 0.53); }
  else { ctx.font = `700 ${s * 0.55}px ${DISPLAY}`; ctx.fillStyle = "#fff"; ctx.fillText((name || "?").trim().charAt(0).toLocaleUpperCase("tr"), W / 2, y + s * 0.54); }
  const tex = new THREE.CanvasTexture(cv);
  const badge = () => {
    if (!(ok && a.r)) return;
    const bx = x + s * 0.92, by = y + s * 0.92, br = s * 0.2;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fillStyle = "#0b1430"; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.stroke();
    ctx.font = `${br * 1.15}px ${EMOJI}`; ctx.fillText(AV_BADGES[a.r], bx, by + 2);
  };
  // aksesuar 2D avatardakiyle ayni vektor; yuklenince dokuya islenir, rozet en ustte kalir
  if (ok && a.h) {
    accImage(a.h).then((img) => {
      if (img) ctx.drawImage(img, x, y - s * 0.06, s, s * 1.06);
      badge();
      tex.needsUpdate = true;
    });
  } else badge();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

function textSprite(text, { size = 0.5, color = "#fff", bg = null, bold = true } = {}) {
  const cv = document.createElement("canvas");
  const ctx = cv.getContext("2d");
  const fs = 64;
  ctx.font = `${bold ? 700 : 400} ${fs}px ${DISPLAY}`;
  const w = Math.ceil(ctx.measureText(text).width) + 40;
  cv.width = w; cv.height = fs + 28;
  ctx.font = `${bold ? 700 : 400} ${fs}px ${DISPLAY}`;
  if (bg) { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(0, 0, w, cv.height, 18); ctx.fill(); }
  ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(text, w / 2, cv.height / 2 + 3);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(size * (w / cv.height), size, 1);
  return sp;
}

// Bir kattaki kisileri halkalara yerlestir (ic halka dolunca dis halka)
function slots(count) {
  const rings = [2.7, 3.65, 1.85];
  const gap = count > 60 ? 0.62 : 0.85;
  const out = [];
  let left = count;
  for (const r of rings) {
    if (left <= 0) break;
    const cap = Math.floor((2 * Math.PI * r) / gap);
    const n = Math.min(cap, left);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + r; // halkalar kaydirmali
      out.push([Math.cos(ang) * r, Math.sin(ang) * r]);
    }
    left -= n;
  }
  while (out.length < count) { // asiri kalabalik: rastgele ama sabit yerler
    const i = out.length; const ang = i * 2.399; const r = 1.6 + ((i * 7) % 23) / 10;
    out.push([Math.cos(ang) * r, Math.sin(ang) * r]);
  }
  return out;
}

export default function Tower3D({ byFloor, floors, meUid, auto = false, onFail }) {
  const host = useRef(null);
  const api = useRef(null);
  const [tip, setTip] = useState(null);

  // ---- Sahne bir kez kurulur ----
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch { onFail?.(); return undefined; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0a1230, 26, 46);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    const towerTop = floors * FLOOR_H;
    // Ana gorunum: kulenin ortasina bakan, hafif yukaridan bir aci. "Ortala" hep buraya dondurur.
    const HOME_ELEV = 0.22; // radyan (~13 derece yukaridan)
    const home = { tgt: new THREE.Vector3(0, (towerTop + 2.6) / 2, 0), dist: 20 };
    const target = home.tgt.clone();
    camera.position.set(0, home.tgt.y + Math.sin(HOME_ELEV) * 20, Math.cos(HOME_ELEV) * 20);

    let focus = null;   // kamera gecisi (ortala / beni bul)
    let resumeT = 0;    // kendiliginden ortalama zamanlayicisi
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(target);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 7; controls.maxDistance = 30;
    controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.62;
    controls.autoRotate = true;
    controls.autoRotateSpeed = auto ? 0.9 : 0.5;

    scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x1a1030, 1.6));
    const sun = new THREE.DirectionalLight(0xffe0c0, 1.6); sun.position.set(6, 14, 8); scene.add(sun);
    const rim = new THREE.PointLight(0xf47c20, 30, 30); rim.position.set(0, towerTop + 3, 0); scene.add(rim);

    // ---- Kule: katlar, orta sutun, direkler, cati ----
    const disposables = [];
    const mat = (c, extra = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0.1, ...extra }); disposables.push(m); return m; };
    const geo = (g) => { disposables.push(g); return g; };
    const tower = new THREE.Group(); scene.add(tower);
    for (let n = 0; n <= floors; n++) {
      const top = n === floors;
      const y = n * FLOOR_H;
      const slab = new THREE.Mesh(geo(new THREE.CylinderGeometry(R, R * (n === 0 ? 1.05 : 0.98), 0.28, 48)),
        mat(n === 0 ? 0x1b2b5c : top ? 0x3a2a63 : 0x22346e));
      slab.position.y = y - 0.14; tower.add(slab);
      const edge = new THREE.Mesh(geo(new THREE.TorusGeometry(R, 0.05, 8, 64)),
        mat(top ? 0xffc94d : 0xf47c20, { emissive: top ? 0xffc94d : 0xf47c20, emissiveIntensity: top ? 1.2 : 0.6 }));
      edge.rotation.x = Math.PI / 2; edge.position.y = y; tower.add(edge);
      if (n < floors) {
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + 0.26;
          const p = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.07, 0.07, FLOOR_H, 8)), mat(0x4d7cff, { emissive: 0x4d7cff, emissiveIntensity: 0.25, transparent: true, opacity: 0.55 }));
          p.position.set(Math.cos(ang) * (R - 0.15), y + FLOOR_H / 2, Math.sin(ang) * (R - 0.15)); tower.add(p);
        }
      }
    }
    const core = new THREE.Mesh(geo(new THREE.CylinderGeometry(CORE, CORE * 1.1, towerTop + 0.4, 24)), mat(0x10214d, { emissive: 0x24366e, emissiveIntensity: 0.35 }));
    core.position.y = towerTop / 2; tower.add(core);
    const roof = new THREE.Mesh(geo(new THREE.ConeGeometry(R * 0.55, 2.2, 6)), mat(0xf47c20, { emissive: 0xf47c20, emissiveIntensity: 0.25 }));
    roof.position.y = towerTop + 1.25; tower.add(roof);
    const crown = textSprite("👑", { size: 1.6, bold: false }); crown.position.y = towerTop + 3.2; tower.add(crown);
    const ground = new THREE.Mesh(geo(new THREE.CircleGeometry(R * 2.6, 48)), mat(0x0c1638, { transparent: true, opacity: 0.9 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.3; scene.add(ground);

    // Kat etiketleri: hep ekranin solunda dursun diye her karede kameraya gore yerlestirilir
    const labels = [];
    for (let n = 0; n <= floors; n++) {
      const sp = textSprite(n === 0 ? "BAŞLANGIÇ" : n === floors ? `${n}. KAT 👑` : `${n}. KAT`, { size: 0.55, bg: "rgba(10,18,48,.72)", color: n === floors ? "#ffc94d" : "#ffffff" });
      sp.userData.y = n * FLOOR_H + 0.55; sp.renderOrder = 5; scene.add(sp); labels.push(sp);
    }

    // ---- Oyuncular ----
    const people = new Map(); // uid -> { sprite, shadow, target, phase, me, key }
    const shadowGeo = geo(new THREE.CircleGeometry(0.32, 20));
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }); disposables.push(shadowMat);
    const meRing = new THREE.Mesh(geo(new THREE.RingGeometry(0.42, 0.58, 32)), new THREE.MeshBasicMaterial({ color: 0xf47c20, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    meRing.rotation.x = -Math.PI / 2; meRing.visible = false; scene.add(meRing);
    let meLabel = null;

    function update(byFloorNow, meId) {
      const seen = new Set();
      byFloorNow.forEach((list, n) => {
        const pos = slots(list.length);
        list.forEach((p, i) => {
          seen.add(p.uid);
          const key = JSON.stringify(p.avatar || null) + p.name;
          let o = people.get(p.uid);
          if (!o) {
            const sm = new THREE.SpriteMaterial({ map: avatarTexture(p.avatar, p.name), transparent: true, alphaTest: 0.05 });
            const sprite = new THREE.Sprite(sm);
            sprite.center.set(0.5, 0.02);
            const shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.rotation.x = -Math.PI / 2;
            scene.add(sprite); scene.add(shadow);
            o = { sprite, shadow, phase: Math.random() * 6.28, target: new THREE.Vector3() };
            sprite.position.set(pos[i][0], n * FLOOR_H, pos[i][1]);
            people.set(p.uid, o);
          } else if (o.key !== key) {
            o.sprite.material.map = avatarTexture(p.avatar, p.name); o.sprite.material.needsUpdate = true;
          }
          o.key = key; o.p = p; o.me = p.uid === meId;
          const sc = o.me ? 1.25 : list.length > 40 ? 0.78 : 0.95;
          o.sprite.scale.set(sc * 0.8, sc, 1);
          o.target.set(pos[i][0], n * FLOOR_H, pos[i][1]);
          o.sprite.userData.uid = p.uid;
        });
      });
      for (const [uid, o] of people) {
        if (!seen.has(uid)) { scene.remove(o.sprite); scene.remove(o.shadow); o.sprite.material.dispose(); people.delete(uid); }
      }
      const me = people.get(meId);
      meRing.visible = !!me;
      if (meLabel) { scene.remove(meLabel); meLabel.material.map.dispose(); meLabel.material.dispose(); meLabel = null; }
      if (me) { meLabel = textSprite("SEN", { size: 0.42, color: "#0b1430", bg: "#f47c20" }); meLabel.renderOrder = 6; scene.add(meLabel); }
    }

    // ---- Dokun / ustune gel: ad, ekip, sira ----
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let down = null;
    const pick = (ev) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects([...people.values()].map((o) => o.sprite))[0];
      const o = hit && people.get(hit.object.userData.uid);
      setTip(o ? { x: ev.clientX - r.left, y: ev.clientY - r.top, p: o.p } : null);
      return !!o;
    };
    const onMove = (ev) => { if (ev.pointerType === "mouse" && !ev.buttons) renderer.domElement.style.cursor = pick(ev) ? "pointer" : "grab"; };
    let lastTap = 0;
    const onDown = (ev) => { down = [ev.clientX, ev.clientY]; controls.autoRotate = false; focus = null; clearTimeout(resumeT); };
    const onUp = (ev) => {
      const tap = down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) < 6;
      down = null;
      if (tap) {
        const now = performance.now();
        if (now - lastTap < 320) { lastTap = 0; setTip(null); goHome(); return; } // cift dokunma / cift tik: ortala
        lastTap = now;
        pick(ev);
      }
      scheduleHome(auto ? 5000 : 12000);
    };
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("pointerleave", () => setTip(null));

    // ---- Boyut ----
    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      // butun kule ve soldaki kat etiketleri sigsin: dar ekranda kamera geri cekilir
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const fit = Math.max((towerTop + 5) / 2 / tan, (R + 2.6) / (tan * camera.aspect)) * 1.02;
      controls.maxDistance = Math.max(30, fit * 1.4);
      controls.minDistance = Math.min(7, fit * 0.5);
      home.dist = fit;
      goHome(true); // boyut degisince (telefon dondu, tam ekran) kule yeniden tam sigar
    };
    const ro = new ResizeObserver(resize); ro.observe(el); resize();

    // ---- Ortala: kamerayi ana gorunume dondur (bakilan yon korunur, uzaklik/yukseklik/merkez sifirlanir) ----
    function homePos() {
      const off = camera.position.clone().sub(controls.target);
      const az = Math.atan2(off.x, off.z);
      return new THREE.Vector3(
        Math.sin(az) * Math.cos(HOME_ELEV) * home.dist,
        home.tgt.y + Math.sin(HOME_ELEV) * home.dist,
        Math.cos(az) * Math.cos(HOME_ELEV) * home.dist,
      );
    }
    // fareyle/parmakla birakilan cevirme-yakinlasma ataletini sifirla (yoksa gecisten sonra kamera kaymaya devam eder)
    function stopInertia() { controls.enableDamping = false; controls.update(); controls.enableDamping = true; }
    // Kamera gecisi gercek zamana bagli: kare hizi dusuk cihazda da ~0.9 sn icinde tam yerine oturur
    function startFocus(pos, tgt, rotateAfter) {
      focus = { fromPos: camera.position.clone(), fromTgt: controls.target.clone(), pos: pos.clone(), tgt: tgt.clone(), t0: performance.now(), rotateAfter };
    }
    function goHome(instant = false) {
      clearTimeout(resumeT);
      stopInertia();
      const pos = homePos();
      if (instant) { controls.target.copy(home.tgt); camera.position.copy(pos); focus = null; }
      else startFocus(pos, home.tgt, true);
      if (instant) controls.autoRotate = true;
    }
    function scheduleHome(ms) {
      clearTimeout(resumeT);
      resumeT = setTimeout(() => goHome(), ms);
    }

    // ---- "Beni bul": kamerayi oyuncunun onune dondur ----
    const findMe = (uid) => {
      const o = people.get(uid);
      if (!o) return;
      controls.autoRotate = false;
      stopInertia();
      const dir = new THREE.Vector3(o.target.x, 0, o.target.z).normalize();
      if (!dir.lengthSq()) dir.set(0, 0, 1);
      startFocus(new THREE.Vector3(dir.x * 11, o.target.y + 3.2, dir.z * 11), new THREE.Vector3(0, o.target.y + 0.6, 0), false);
      scheduleHome(auto ? 8000 : 15000); // bir sure sonra kendiliginden butun kuleye geri doner
    };

    // ---- Dongu ----
    const clock = new THREE.Clock();
    const right = new THREE.Vector3();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
      if (focus) {
        const p = Math.min(1, (performance.now() - focus.t0) / 900);
        const e = 1 - Math.pow(1 - p, 3); // yumusak yavaslayarak varis
        camera.position.lerpVectors(focus.fromPos, focus.pos, e);
        controls.target.lerpVectors(focus.fromTgt, focus.tgt, e);
        if (p >= 1) { const ra = focus.rotateAfter; focus = null; stopInertia(); if (ra) controls.autoRotate = true; }
      }
      controls.update();
      for (const o of people.values()) {
        const sp = o.sprite.position;
        sp.x += (o.target.x - sp.x) * 0.06; sp.z += (o.target.z - sp.z) * 0.06;
        const climbing = Math.abs(o.target.y - sp.y) > 0.05;
        sp.y += (o.target.y - sp.y) * (climbing ? 0.035 : 0.2);
        const bob = climbing ? Math.abs(Math.sin(t * 9)) * 0.3 : Math.abs(Math.sin(t * 2.2 + o.phase)) * 0.06;
        o.sprite.position.y = sp.y; o.sprite.center.y = 0.02 - bob / o.sprite.scale.y;
        o.sprite.material.rotation = Math.sin(t * 1.6 + o.phase) * 0.045; // kartonun hafif sallanmasi
        o.shadow.position.set(sp.x, Math.round(o.target.y / FLOOR_H) * FLOOR_H + 0.02, sp.z);
        if (o.me) {
          meRing.position.set(sp.x, o.shadow.position.y + 0.01, sp.z);
          meRing.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
          if (meLabel) meLabel.position.set(sp.x, sp.y + o.sprite.scale.y + 0.35 + bob, sp.z);
        }
      }
      camera.matrixWorld.extractBasis(right, new THREE.Vector3(), new THREE.Vector3());
      const lx = controls.target.x - right.x * (R + 1.6), lz = controls.target.z - right.z * (R + 1.6);
      for (const l of labels) l.position.set(lx, l.userData.y, lz);
      renderer.render(scene, camera);
    };
    loop();

    api.current = { update, findMe, goHome, controls };
    if (import.meta.env.DEV) el.__t3 = { camera, controls, home }; // yerel testler icin
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
      clearTimeout(resumeT);
      for (const o of people.values()) o.sprite.material.dispose();
      labels.forEach((l) => { l.material.map.dispose(); l.material.dispose(); });
      crown.material.map.dispose(); crown.material.dispose();
      meRing.geometry.dispose(); meRing.material.dispose();
      if (meLabel) { meLabel.material.map.dispose(); meLabel.material.dispose(); }
      disposables.forEach((d) => d.dispose());
      renderer.dispose(); renderer.domElement.remove();
      api.current = null;
    };
  }, [floors]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { api.current?.update(byFloor, meUid); }, [byFloor, meUid]);
  useEffect(() => { if (api.current) api.current.controls.autoRotateSpeed = auto ? 0.9 : 0.5; }, [auto]);

  return (
    <div className="tower3d" ref={host}>
      <div className="t3-btns">
        <button type="button" onClick={() => api.current?.goHome()} title="Bütün kuleyi ortala (ya da kuleye çift dokun)">⟲ Ortala</button>
        {meUid && <button type="button" onClick={() => api.current?.findMe(meUid)}>📍 Beni bul</button>}
      </div>
      <span className="t3-hint" aria-hidden="true">Çevir · yakınlaş · avatara dokun · çift dokun: ortala</span>
      {tip && (
        <div className="fl-tip t3-tip" style={{ left: tip.x, top: tip.y }}>
          <b>{tip.p.name}</b>{tip.p.team && <small>{tip.p.team}</small>}<small>{tip.p.rank}. sırada · {tip.p.lines ? `${tip.p.lines}. kat` : "Başlangıç"}</small>
        </div>
      )}
    </div>
  );
}

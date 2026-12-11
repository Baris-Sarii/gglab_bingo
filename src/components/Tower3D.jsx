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

const FLOOR_H = 2.3;      // bir tam tur = bir kat yukseklik
const CR0 = 3.6;          // dagin taban yaricapi
const CR1 = 0.9;          // dagin tepe yaricapi
const W = 2.4;            // yolun genisligi
const R = CR0 + W;        // en dis yaricap (kamera ve etiketler icin)
const LANES = [-0.7, 0, 0.7];
const coneR = (y, top) => CR0 + (CR1 - CR0) * Math.min(1, y / top);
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

// Spiral yol: kat n = yolun n. turu. Kisiler turun icinde 3 seritte, sirayla dizilir; en ust kat zirve platosu.
function placeOn(n, i, count, floors) {
  const top = floors * FLOOR_H;
  if (n >= floors) {
    const p = slotsTop(count)[i];
    return [p[0], top + 0.02, p[1]];
  }
  const lanes = LANES.length, lane = i % lanes, k = Math.floor(i / lanes);
  const per = Math.max(1, Math.ceil(count / lanes));
  const t = n + 0.07 + 0.86 * ((k + lane / lanes) / per);
  const y = t * FLOOR_H, ang = t * Math.PI * 2;
  const r = coneR(y, top) + W / 2 + LANES[lane];
  return [Math.cos(ang) * r, y + 0.02, Math.sin(ang) * r];
}

// Zirve platosunda halkalar
function slotsTop(count) {
  const rings = [1.1, 2.0, 2.8];
  const gap = 0.8;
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

export default function Tower3D({ byFloor, floors, meUid, auto = false, night = false, onFail }) {
  const host = useRef(null);
  const initialNight = useRef(night);
  const api = useRef(null);
  const [tip, setTip] = useState(null);
  const tipRef = useRef(null);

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
    scene.fog = new THREE.Fog(0xd3e4ff, 26, 46);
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

    const hemi = new THREE.HemisphereLight(0xffffff, 0xa9bdf0, 1.7); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0d6, 2.1); sun.position.set(6, 14, 8); scene.add(sun);

    // ---- Dag + sarmal yol: her kat bir tur, en ustte zirve platosu ----
    const disposables = [];
    const mat = (c, extra = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0.1, ...extra }); disposables.push(m); return m; };
    const geo = (g) => { disposables.push(g); return g; };
    const tower = new THREE.Group(); scene.add(tower);
    const mountainMat = mat(0x6f86d8, { emissive: 0x2b3f8f, emissiveIntensity: 0.25, roughness: 0.9 });
    const mountain = new THREE.Mesh(geo(new THREE.CylinderGeometry(CR1, CR0, towerTop, 56, 1)), mountainMat);
    mountain.position.y = towerTop / 2; tower.add(mountain);
    // sarmal yol (ust yuzey, alt yuzey, dis duvar)
    const N = floors * 72;
    const pos = [], idx = [];
    const ring = (t) => { const y = t * FLOOR_H, a = t * Math.PI * 2, r0 = coneR(y, towerTop), r1 = r0 + W; return { y, c: Math.cos(a), sn: Math.sin(a), r0, r1 }; };
    for (let i = 0; i <= N; i++) {
      const q = ring(i / 72);
      pos.push(q.r0 * q.c, q.y, q.r0 * q.sn, q.r1 * q.c, q.y, q.r1 * q.sn, q.r0 * q.c, q.y - 0.22, q.r0 * q.sn, q.r1 * q.c, q.y - 0.22, q.r1 * q.sn);
    }
    for (let i = 0; i < N; i++) {
      const o = i * 4, n = (i + 1) * 4;
      idx.push(o, n, o + 1, o + 1, n, n + 1);              // ust
      idx.push(o + 2, o + 3, n + 2, o + 3, n + 3, n + 2);  // alt
      idx.push(o + 1, n + 1, o + 3, o + 3, n + 1, n + 3);  // dis duvar
    }
    const rg = geo(new THREE.BufferGeometry());
    rg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals();
    const roadMat = mat(0xf5f7ff, { side: THREE.DoubleSide, roughness: 0.85 });
    const road = new THREE.Mesh(rg, roadMat); tower.add(road);
    // yolun iki kenarinda parlayan seritler
    const edgeMat = mat(0xf47c20, { emissive: 0xf47c20, emissiveIntensity: 0.7 });
    for (const side of [0, 1]) {
      const pts = [];
      for (let i = 0; i <= N; i++) { const q = ring(i / 72); const r = side ? q.r1 : q.r0 + 0.05; pts.push(new THREE.Vector3(r * q.c, q.y + 0.03, r * q.sn)); }
      tower.add(new THREE.Mesh(geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, 0.045, 6, false)), edgeMat));
    }
    // kat gecis cizgileri (her turun basinda yolu enine kesen parlak serit)
    const barMats = [];
    for (let n = 0; n <= floors; n++) {
      const y = n * FLOOR_H, r0 = n === floors ? 0.2 : coneR(y, towerTop);
      const bm = mat(n === floors ? 0xffc94d : 0x3d5bb8, { emissive: n === floors ? 0xffc94d : 0x3d5bb8, emissiveIntensity: 0.35, transparent: true, opacity: 0.9 });
      if (n < floors) barMats.push(bm);
      const bar = new THREE.Mesh(geo(new THREE.BoxGeometry(n === floors ? 2 * (r0 + W) : W, 0.05, 0.12)), bm);
      if (n < floors) bar.position.set(r0 + W / 2, y + 0.04, 0); else bar.position.set(0, y + 0.06, 0);
      tower.add(bar);
    }
    // zirve platosu
    const plateauMat = mat(0xfff0d2);
    const plateau = new THREE.Mesh(geo(new THREE.CylinderGeometry(coneR(towerTop, towerTop) + W, coneR(towerTop, towerTop) + W + 0.1, 0.3, 48)), plateauMat);
    plateau.position.y = towerTop - 0.15; tower.add(plateau);
    const crownEdge = new THREE.Mesh(geo(new THREE.TorusGeometry(coneR(towerTop, towerTop) + W, 0.06, 8, 64)), mat(0xffc94d, { emissive: 0xffc94d, emissiveIntensity: 1.2 }));
    crownEdge.rotation.x = Math.PI / 2; crownEdge.position.y = towerTop; tower.add(crownEdge);
    const pole = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8)), mat(0xdddddd));
    pole.position.y = towerTop + 1.3; tower.add(pole);
    const flag = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.3, 0.8)), mat(0xf47c20, { emissive: 0xf47c20, emissiveIntensity: 0.4, side: THREE.DoubleSide }));
    flag.position.set(0.65, towerTop + 2.2, 0); tower.add(flag);
    const crown = textSprite("👑", { size: 1.4, bold: false }); crown.position.y = towerTop + 3.6; tower.add(crown);
    // Zemin: gokyuzunden net ayrilan yuvarlak bir ada (ust yuzey, yan duvar, parlayan kenar halkasi); sisten etkilenmez
    const RG = R * 3.3;
    const groundMat = mat(0x8fd49a, { roughness: 1, metalness: 0, fog: false });
    const ground = new THREE.Mesh(geo(new THREE.CircleGeometry(RG, 72)), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.3; scene.add(ground);
    // Cim: zemine serpistirilmis kucuk yaprak demetleri (yalnizca gunduz gorunur)
    const BLADES = 2600;
    const grass = new THREE.InstancedMesh(geo(new THREE.ConeGeometry(0.07, 0.55, 3)), mat(0xffffff, { roughness: 1, metalness: 0, fog: false }), BLADES);
    { const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
      const greens = [0x5fae6b, 0x6fbd78, 0x4f9a5e, 0x82c98a, 0x58a566];
      for (let i = 0; i < BLADES; i++) {
        const a = Math.random() * Math.PI * 2, r = R + 0.5 + Math.sqrt(Math.random()) * (RG - R - 1.0);
        const h = 0.6 + Math.random() * 1.1;
        p.set(Math.cos(a) * r, -0.3 + 0.27 * h, Math.sin(a) * r);
        e.set((Math.random() - 0.5) * 0.35, Math.random() * 6.28, (Math.random() - 0.5) * 0.35); q.setFromEuler(e);
        sc.set(0.8 + Math.random() * 0.8, h, 0.8 + Math.random() * 0.8);
        m4.compose(p, q, sc); grass.setMatrixAt(i, m4);
        grass.setColorAt(i, col.setHex(greens[i % greens.length]));
      }
      grass.instanceMatrix.needsUpdate = true; if (grass.instanceColor) grass.instanceColor.needsUpdate = true; }
    scene.add(grass);
    const rimMat = mat(0x4f9a6b, { roughness: 0.9, fog: false });
    const rimWall = new THREE.Mesh(geo(new THREE.CylinderGeometry(RG, RG * 0.93, 1.4, 72, 1, true)), rimMat);
    rimWall.position.y = -1.0; scene.add(rimWall);
    const rimGlowMat = mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6, fog: false });
    const rimGlow = new THREE.Mesh(geo(new THREE.TorusGeometry(RG, 0.09, 8, 96)), rimGlowMat);
    rimGlow.rotation.x = Math.PI / 2; rimGlow.position.y = -0.3; scene.add(rimGlow);

    // Gece: yildizlar (yildiz kubbesi) ve tema degistirici
    const starPos = [];
    for (let i = 0; i < 700; i++) {
      const u = Math.random(), v = Math.random();
      const th = u * Math.PI * 2, ph = Math.acos(0.12 + v * 0.88); // yalnizca ufkun ustu
      const rr = 90;
      starPos.push(rr * Math.sin(ph) * Math.cos(th), rr * Math.cos(ph) + 2, rr * Math.sin(ph) * Math.sin(th));
    }
    const starGeo = geo(new THREE.BufferGeometry());
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
    disposables.push(starMat);
    const sky = new THREE.Group(); sky.visible = false; scene.add(sky);
    const stars = new THREE.Points(starGeo, starMat); sky.add(stars);
    // Ay: gokyuzunde, dunya uzayinda duran gercek bir nesne (kamera donunce yer degistirir); yumusak hale + hilal
    const moonCv = document.createElement('canvas'); moonCv.width = moonCv.height = 256;
    { const g = moonCv.getContext('2d');
      const halo = g.createRadialGradient(128, 128, 20, 128, 128, 126);
      halo.addColorStop(0, 'rgba(200,215,255,.45)'); halo.addColorStop(0.5, 'rgba(170,190,255,.12)'); halo.addColorStop(1, 'rgba(170,190,255,0)');
      g.fillStyle = halo; g.fillRect(0, 0, 256, 256);
      // hilal ayri tuvalde kesilir; halo kesilmez (aksi halde ay'in yaninda koyu bir daire gorunur)
      const cr = document.createElement('canvas'); cr.width = cr.height = 256; const h = cr.getContext('2d');
      h.fillStyle = '#eef3ff'; h.beginPath(); h.arc(128, 128, 46, 0, Math.PI * 2); h.fill();
      h.globalCompositeOperation = 'destination-out'; h.beginPath(); h.arc(150, 118, 42, 0, Math.PI * 2); h.fill();
      g.drawImage(cr, 0, 0);
      g.fillStyle = 'rgba(150,165,215,.35)'; g.beginPath(); g.arc(104, 138, 6, 0, Math.PI * 2); g.arc(116, 112, 4, 0, Math.PI * 2); g.fill(); }
    const moonTex = new THREE.CanvasTexture(moonCv); moonTex.colorSpace = THREE.SRGBColorSpace;
    const moonMat = new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false });
    const moon = new THREE.Sprite(moonMat); moon.scale.set(22, 22, 1); moon.position.set(-30, 14, -58); sky.add(moon);
    let isNight = false;
    const SKY = {
      day:   { fog: 0xd3e4ff, hemiSky: 0xffffff, hemiGround: 0xa9bdf0, hemi: 1.2, sun: 0xfff0d6, sunI: 1.5, mountain: 0x6f86d8, mEm: 0x2b3f8f, mEmI: 0.25, road: 0xf5f7ff, rEm: 0xffffff, rEmI: 0.28, plateau: 0xfff0d2, ground: 0x8fd49a, gEm: 0x000000, rim: 0x4f9a6b, rimGlow: 0xffffff, rimGlowI: 0.5, bar: 0x3d5bb8, cloud: 0xffffff, cloudO: 0.85, shadow: 0x1d2d66, shadowO: 0.28 },
      night: { fog: 0x0a1330, hemiSky: 0x7f93e0, hemiGround: 0x141b46, hemi: 0.95, sun: 0xa9bcff, sunI: 0.7, mountain: 0x2a3a82, mEm: 0x16215a, mEmI: 0.35, road: 0x2b3a7c, rEm: 0x000000, rEmI: 0, plateau: 0x3a3470, ground: 0x2a6f95, gEm: 0x1a4d70, rim: 0x1e5372, rimGlow: 0x6fe0ff, rimGlowI: 1.3, bar: 0x9ab5ff, cloud: 0x7f8fd0, cloudO: 0.22, shadow: 0x000000, shadowO: 0.4 },
    };
    const applyTheme = (night) => {
      isNight = night;
      const t = night ? SKY.night : SKY.day;
      scene.fog.color.setHex(t.fog);
      hemi.color.setHex(t.hemiSky); hemi.groundColor.setHex(t.hemiGround); hemi.intensity = t.hemi;
      sun.color.setHex(t.sun); sun.intensity = t.sunI;
      mountainMat.color.setHex(t.mountain); mountainMat.emissive.setHex(t.mEm); mountainMat.emissiveIntensity = t.mEmI;
      roadMat.color.setHex(t.road); roadMat.emissive.setHex(t.rEm); roadMat.emissiveIntensity = t.rEmI; plateauMat.color.setHex(t.plateau); groundMat.color.setHex(t.ground); groundMat.emissive.setHex(t.gEm); rimMat.color.setHex(t.rim); rimGlowMat.color.setHex(t.rimGlow); rimGlowMat.emissive.setHex(t.rimGlow); rimGlowMat.emissiveIntensity = t.rimGlowI;
      barMats.forEach((m) => { m.color.setHex(t.bar); m.emissive.setHex(t.bar); });
      cloudMat.color.setHex(t.cloud); cloudMat.opacity = t.cloudO;
      shadowMat.color.setHex(t.shadow); shadowMat.opacity = t.shadowO;
      sky.visible = night; grass.visible = !night;
      renderer.setClearColor(0x000000, 0);
    };

    // Yumusak bulutlar: kuleyi yavasca cevreler
    const cloudCv = document.createElement('canvas'); cloudCv.width = 256; cloudCv.height = 128;
    { const g = cloudCv.getContext('2d');
      for (const [x, y, r] of [[70, 80, 44], [115, 62, 54], [165, 70, 50], [205, 84, 38], [135, 88, 46]]) {
        const gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      } }
    const cloudTex = new THREE.CanvasTexture(cloudCv); cloudTex.colorSpace = THREE.SRGBColorSpace;
    const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
    const clouds = new THREE.Group(); scene.add(clouds);
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(cloudMat);
      const a = (i / 8) * Math.PI * 2 + (i % 3) * 0.4, rr = 13 + (i * 7) % 9;
      sp.position.set(Math.cos(a) * rr, 2 + ((i * 5) % 7) * 1.7 + towerTop * 0.15, Math.sin(a) * rr);
      const k = 6 + (i % 4) * 1.6; sp.scale.set(k * 2, k, 1); sp.renderOrder = -1;
      clouds.add(sp);
    }

    // Kat etiketleri: hep ekranin solunda dursun diye her karede kameraya gore yerlestirilir
    const labels = [];
    for (let n = 0; n <= floors; n++) {
      const sp = textSprite(n === 0 ? "BAŞLANGIÇ" : n === floors ? `${n}. KAT 👑` : `${n}. KAT`, { size: 0.55, bg: "rgba(10,18,48,.72)", color: n === floors ? "#ffc94d" : "#ffffff" });
      sp.userData.y = n * FLOOR_H + 0.55; sp.renderOrder = 5; scene.add(sp); labels.push(sp);
    }

    // ---- Oyuncular ----
    const people = new Map(); // uid -> { sprite, shadow, target, phase, me, key }
    const shadowGeo = geo(new THREE.CircleGeometry(0.32, 20));
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1d2d66, transparent: true, opacity: 0.28, depthWrite: false }); disposables.push(shadowMat);
    const meRing = new THREE.Mesh(geo(new THREE.RingGeometry(0.42, 0.58, 32)), new THREE.MeshBasicMaterial({ color: 0xf47c20, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    meRing.rotation.x = -Math.PI / 2; meRing.visible = false; scene.add(meRing);
    let meLabel = null;

    function update(byFloorNow, meId) {
      const seen = new Set();
      byFloorNow.forEach((list, n) => {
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
            { const q = placeOn(n, i, list.length, floors); sprite.position.set(q[0], q[1], q[2]); }
            people.set(p.uid, o);
          } else if (o.key !== key) {
            o.sprite.material.map = avatarTexture(p.avatar, p.name); o.sprite.material.needsUpdate = true;
          }
          o.key = key; o.p = p; o.me = p.uid === meId;
          const sc = o.me ? 1.25 : list.length > 40 ? 0.78 : 0.95;
          o.sprite.scale.set(sc * 0.8, sc, 1);
          { const q = placeOn(n, i, list.length, floors); o.target.set(q[0], q[1], q[2]); }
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
    const solids = [mountain, road, plateau];
    const proj = new THREE.Vector3();
    let tipUid = null, tipTimer = 0;
    let tipHover = false;
    const showTip = (uid, ev, hover = false) => {
      const o = uid && people.get(uid);
      if (hover) { // fare ustune gelince: kule donmeye devam eder, yalnizca hover kutusu degisir
        if (!o) { if (tipHover) { tipHover = false; tipUid = null; setTip(null); } return false; }
        if (!tipHover && tipUid) return true; // dokunmayla acilan kutu korunur
        tipHover = true; tipUid = uid;
        const r = renderer.domElement.getBoundingClientRect();
        setTip({ x: ev.clientX - r.left, y: ev.clientY - r.top, p: o.p });
        return true;
      }
      clearTimeout(tipTimer);
      tipHover = false;
      tipUid = uid;
      if (!o) { tipUid = null; setTip(null); return false; }
      const r = renderer.domElement.getBoundingClientRect();
      setTip({ x: ev ? ev.clientX - r.left : 0, y: ev ? ev.clientY - r.top : 0, p: o.p });
      controls.autoRotate = false;          // bilgi kutusu acikken kule durur, kutu avatarin ustunde kalir
      tipTimer = setTimeout(() => { tipUid = null; setTip(null); controls.autoRotate = true; }, 6000);
      return true;
    };
    // En yakin avatari bul: parmak payi var (kucuk avatara tam isabet gerekmez); dagin arkasindakiler secilmez
    const pick = (ev, hover = false) => {
      const r = renderer.domElement.getBoundingClientRect();
      const px = ev.clientX - r.left, py = ev.clientY - r.top;
      let best = null, bestD = Infinity;
      for (const o of people.values()) {
        proj.copy(o.sprite.position); proj.y += o.sprite.scale.y * 0.5; proj.project(camera);
        if (proj.z > 1 || Math.abs(proj.x) > 1 || Math.abs(proj.y) > 1) continue;
        const sx = (proj.x + 1) / 2 * r.width, sy = (1 - proj.y) / 2 * r.height;
        const d = Math.hypot(sx - px, sy - py);
        // avatarin ekrandaki boyu kadar + parmak payi
        const half = Math.max(22, (o.sprite.scale.y * r.height) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(o.sprite.position)) * 0.6);
        if (d > half || d >= bestD) continue;
        // dagin / yolun arkasinda mi?
        const dir = o.sprite.position.clone().sub(camera.position); const dist = dir.length(); dir.normalize();
        ray.set(camera.position, dir);
        const hit = ray.intersectObjects(solids, false)[0];
        if (hit && hit.distance < dist - 0.5) continue;
        best = o; bestD = d;
      }
      return showTip(best?.sprite.userData.uid || null, ev, hover);
    };
    const onMove = (ev) => { if (ev.pointerType === "mouse" && !ev.buttons) renderer.domElement.style.cursor = pick(ev, true) ? "pointer" : "grab"; };
    let lastTap = 0;
    const onDown = (ev) => { down = [ev.clientX, ev.clientY]; controls.autoRotate = false; focus = null; clearTimeout(resumeT); };
    const onUp = (ev) => {
      const tap = down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) < 6;
      down = null;
      if (tap) {
        const now = performance.now();
        if (now - lastTap < 320) { lastTap = 0; clearTimeout(tipTimer); tipUid = null; setTip(null); goHome(); return; } // cift dokunma / cift tik: ortala
        lastTap = now;
        pick(ev);
      }
      scheduleHome(auto ? 5000 : 12000);
    };
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { clearTimeout(tipTimer); tipUid = null; setTip(null); } });

    // ---- Boyut ----
    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      // butun kule ve soldaki kat etiketleri sigsin: dar ekranda kamera geri cekilir
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const fit = Math.max((towerTop + 5) / 2 / tan, (R + 2.6) / (tan * camera.aspect)) * 1.1;
      controls.maxDistance = Math.max(30, fit * 1.4);
      controls.minDistance = Math.min(7, fit * 0.5);
      home.dist = fit;
      // sis kamera uzakligina gore ayarlanir: dar/uzun ekranda kamera geri cekilince kule sisin icinde kararmasin
      scene.fog.near = Math.max(26, fit + R + 6); scene.fog.far = scene.fog.near + 26;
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
      clouds.rotation.y += dt * 0.025;
      if (isNight) { starMat.opacity = 0.75 + Math.sin(t * 1.3) * 0.2; sky.rotation.y += dt * 0.004; }
      for (const o of people.values()) {
        const sp = o.sprite.position;
        sp.x += (o.target.x - sp.x) * 0.06; sp.z += (o.target.z - sp.z) * 0.06;
        const climbing = Math.abs(o.target.y - sp.y) > 0.4;
        sp.y += (o.target.y - sp.y) * (climbing ? 0.035 : 0.2);
        const bob = climbing ? Math.abs(Math.sin(t * 9)) * 0.3 : Math.abs(Math.sin(t * 2.2 + o.phase)) * 0.06;
        o.sprite.position.y = sp.y; o.sprite.center.y = 0.02 - bob / o.sprite.scale.y;
        o.sprite.material.rotation = Math.sin(t * 1.6 + o.phase) * 0.045; // kartonun hafif sallanmasi
        o.shadow.position.set(sp.x, o.target.y + 0.02, sp.z);
        if (o.me) {
          meRing.position.set(sp.x, o.shadow.position.y + 0.01, sp.z);
          meRing.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
          if (meLabel) meLabel.position.set(sp.x, sp.y + o.sprite.scale.y + 0.35 + bob, sp.z);
        }
      }
      if (tipUid && tipRef.current) {
        const o = people.get(tipUid);
        if (o) {
          proj.copy(o.sprite.position); proj.y += o.sprite.scale.y; proj.project(camera);
          const w = el.clientWidth, h = el.clientHeight;
          tipRef.current.style.left = ((proj.x + 1) / 2 * w) + "px"; tipRef.current.style.top = ((1 - proj.y) / 2 * h) + "px";
        }
      }
      camera.matrixWorld.extractBasis(right, new THREE.Vector3(), new THREE.Vector3());
      const lx = controls.target.x - right.x * (R + 1.6), lz = controls.target.z - right.z * (R + 1.6);
      for (const l of labels) l.position.set(lx, l.userData.y, lz);
      renderer.render(scene, camera);
    };
    loop();

    applyTheme(initialNight.current);
    api.current = { update, findMe, goHome, controls, setNight: applyTheme };
    if (import.meta.env.DEV) el.__t3 = { camera, controls, home, people }; // yerel testler icin
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
      clearTimeout(resumeT); clearTimeout(tipTimer);
      cloudTex.dispose(); cloudMat.dispose(); moonTex.dispose(); moonMat.dispose();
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
  useEffect(() => { initialNight.current = night; api.current?.setNight(night); }, [night]);

  return (
    <div className={`tower3d ${night ? "night" : ""}`} ref={host}>
      <div className="t3-btns">
        <button type="button" onClick={() => api.current?.goHome()} title="Bütün kuleyi ortala (ya da kuleye çift dokun)">⟲ Ortala</button>
        {meUid && <button type="button" onClick={() => api.current?.findMe(meUid)}>📍 Beni bul</button>}
      </div>
      <span className="t3-hint" aria-hidden="true">Çevir · yakınlaş · avatara dokun · çift dokun: ortala</span>
      {tip && (
        <div className="fl-tip t3-tip" ref={tipRef} style={{ left: tip.x, top: tip.y }}>
          <b>{tip.p.name}</b>{tip.p.team && <small>{tip.p.team}</small>}<small>{tip.p.rank}. sırada · {tip.p.lines ? `${tip.p.lines}. kat` : "Başlangıç"}</small>
        </div>
      )}
    </div>
  );
}

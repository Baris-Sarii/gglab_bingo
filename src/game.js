import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Bytes, collection, query, orderBy,
} from "firebase/firestore";
import {
  signInWithEmailAndPassword, reauthenticateWithCredential, updatePassword, EmailAuthProvider,
  signInWithPopup, signInWithRedirect, getRedirectResult,
} from "firebase/auth";
import { ref as sref, uploadBytesResumable, deleteObject, getDownloadURL } from "firebase/storage";
import { DEFAULT_SETTINGS } from "./settings";
import { isProfane, hasLinkOrContact, BAD_WORD_MSG, BAD_LINK_MSG } from "./moderation";
import { auth, db, storage, googleProvider, isOwnerUser, isPanelUser, normUsername, ADMIN_USERNAME, PANEL_EMAIL, VIDEO_UPLOAD, VIDEO_MAX_MB } from "./firebase";
import { cleanUrl, cleanInstagram, towerProgress } from "./logic";
import { kindOf } from "./tasks";

export class GameError extends Error {
  constructor(msg) { super(msg); this.friendly = msg; }
}

export const cleanName = (v) => String(v || "").replace(/\s+/g, " ").trim().slice(0, 80);
export const cleanTeam = (v) => String(v || "").replace(/\s+/g, " ").trim().slice(0, 60);
export const cleanPart = (v) => cleanName(v).slice(0, 40); // ad ya da soyad
export const cleanNick = (v) => cleanName(v).slice(0, 24);  // kulede gorunen takma ad

// Uygunsuz ifade ya da baglanti/iletisim bilgisi varsa hata verir
export function assertClean(label, text, { links = true } = {}) {
  if (isProfane(text)) throw new GameError(`${label}: ${BAD_WORD_MSG}`);
  if (links && hasLinkOrContact(text)) throw new GameError(`${label}: ${BAD_LINK_MSG}`);
}

// Oyuncu profili tam mi? (ad, soyad, takma ad, ekip zorunlu; kurallarla ayni sinirlar)
export function profileMissing(p) {
  const miss = [];
  if (!cleanPart(p?.firstName)) miss.push("ad");
  if (!cleanPart(p?.lastName)) miss.push("soyad");
  if (cleanNick(p?.nick).length < 2) miss.push("takma ad");
  if (!cleanTeam(p?.team)) miss.push("ekip");
  return miss;
}
export const profileComplete = (p) => !!p && !p.staffOnly && profileMissing(p).length === 0;

// Giris yapan oyuncunun profili yoksa olusturur. Ilk giriste (avatar/ad/ekip/KVKK formu doldurulmadan) null doner.
// Katilim formundan gelen kimlik bilgilerini temizler; eksik varsa hata verir
function personFrom(extra) {
  const p = { firstName: cleanPart(extra?.firstName), lastName: cleanPart(extra?.lastName), nick: cleanNick(extra?.nick), team: cleanTeam(extra?.team) };
  const miss = profileMissing(p);
  if (miss.length) throw new GameError(`Lütfen doldur: ${miss.join(", ")}.`);
  assertClean("Ad", p.firstName); assertClean("Soyad", p.lastName); assertClean("Takma ad", p.nick); assertClean("Ekip", p.team);
  return { ...p, name: cleanName(`${p.firstName} ${p.lastName}`) };
}

// Profil: yoksa olusturur (KVKK onayi ile), eksikse tamamlar. extra yoksa yalnizca okur.
export async function ensureUser(user, extra = null) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists() && (!extra || profileComplete(snap.data()))) return snap.data();
  if (!extra) return null; // once katilim formu (KVKK onayi dahil)
  const p = personFrom(extra);
  // Ekip listesi varsa listedeki yazimla eslestir; ekip doluysa hata (oyuncu baska ekip secer)
  p.team = await checkTeam(p.team, user.uid);
  if (!p.team) throw new GameError("Lütfen ekibini yaz ya da seç.");
  if (snap.exists()) {
    await updateDoc(ref, { name: p.name, firstName: p.firstName, lastName: p.lastName, nick: p.nick, team: p.team });
  } else {
    await setDoc(ref, {
      ...p,
      email: user.email || "",
      photoURL: (user.photoURL || "").slice(0, 500),
      instagram: "",
      createdAt: serverTimestamp(),
      consentAt: serverTimestamp(),
    });
  }
  // Bingo Kulesi kaydi: kulede takma ad gorunur
  try { await saveTowerProfile(user.uid, { name: p.nick, team: p.team, avatar: extra.avatar }); } catch { /* sonra tamamlanir */ }
  return (await getDoc(ref)).data();
}

// Profil duzenleme (ad, soyad, takma ad, ekip, avatar). Hepsi zorunlu.
export async function updateProfile(uid, current, extra) {
  const p = personFrom(extra);
  if (p.team.toLocaleLowerCase("tr") !== String(current?.team || "").toLocaleLowerCase("tr")) p.team = await checkTeam(p.team, uid);
  await updateDoc(doc(db, "users", uid), { name: p.name, firstName: p.firstName, lastName: p.lastName, nick: p.nick, team: p.team });
  await saveTowerProfile(uid, { name: p.nick, team: p.team, avatar: extra.avatar });
  return { ...current, ...p };
}

// Google penceresi acilamazsa (engellendi / desteklenmiyor) sayfa yonlendirmesiyle devam edilir.
const POPUP_FAIL = ["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/web-storage-unsupported"];
// Test icin (emulator): yonlendirmeyi zorla
export const authPrefs = { forceRedirect: false };

const loginErr = (e) => {
  if (e.code === "auth/network-request-failed") return new GameError("Bağlantı hatası. İnternetini kontrol edip tekrar dene.");
  if (e.code === "auth/operation-not-allowed") return new GameError("Google girişi kapalı. (Yöneticiler: Firebase'de Google sağlayıcısını açın.)");
  return new GameError(`Giriş yapılamadı (${e.code || e.message}).`);
};

// Google ile giris (oyuncular ve Google hesapli gorevliler). Pencere acilamazsa yonlendirme.
export async function googleLogin() {
  if (authPrefs.forceRedirect) return signInWithRedirect(auth, googleProvider);
  try { return await signInWithPopup(auth, googleProvider); }
  catch (e) {
    if (POPUP_FAIL.includes(e.code)) return signInWithRedirect(auth, googleProvider);
    throw e;
  }
}

// Yonlendirmeden donuste hata varsa bildir. { error } | null
export async function finishRedirect() {
  try {
    await getRedirectResult(auth);
    return null;
  } catch (e) {
    return { error: (e.code ? loginErr(e) : e).friendly || e.message };
  }
}

// Kullanicinin rolu: "owner" (ana yonetici), "admin", "reviewer" (gorevli) ya da null (oyuncu)
export async function getRole(user) {
  if (isPanelUser(user)) return "admin";
  if (!user || user.isAnonymous || !user.email || !user.emailVerified) return null;
  if (isOwnerUser(user)) return "owner";
  try {
    const s = await getDoc(doc(db, "staff", user.email.toLowerCase()));
    const r = s.exists() ? s.data().role : null;
    return r === "admin" || r === "reviewer" ? r : null;
  } catch { return null; }
}

export async function saveInstagram(uid, raw) {
  const instagram = cleanInstagram(raw);
  if (!instagram) throw new GameError("Instagram kullanıcı adını yaz.");
  assertClean("Instagram adı", instagram, { links: false });
  await updateDoc(doc(db, "users", uid), { instagram });
  return instagram;
}

// Fotografin SHA-256 parmak izi (ilk 32 hane). Ayni dosya baska gonderide de varsa gorevli uyarilir.
async function photoHash(bytes) {
  try {
    const d = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(d)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch { return ""; }
}

export const videoPath = (uid, sq) => `users/${uid}/videos/${sq}`;

// "Yaptim": gorevi onaya gonderir. Kanit yalnizca gorev istiyorsa:
//   photo/shot -> photo (compressPhoto sonucu) zorunlu
//   video      -> video dosyasi (VIDEO_UPLOAD acikken) ya da baglanti / yerinde kontrol
//   none       -> kanit yok, gorevli yerinde kontrol eder
// onProgress(0..1): video yukleme ilerlemesi
export async function submitTask({ uid, square, photo, video, videoThumbBytes, videoUrl, note, storyShared, open, onProgress }) {
  if (!open) throw new GameError("Oyun şu an kapalı.");
  const kind = kindOf(square);
  const url = cleanUrl(videoUrl);
  assertClean("Not", note, { links: false });
  if (url === null) throw new GameError("Video bağlantısı http(s):// ile başlamalı.");
  if (square.story && !storyShared) throw new GameError("Bu SARI görevde story paylaşımını onaylaman gerekiyor.");

  const claim = {
    status: "pending",
    createdAt: serverTimestamp(),
    media: "none",
    thumb: false,
    note: String(note || "").trim().slice(0, 280),
    storyShared: !!storyShared,
  };
  let thumbBytes = null;

  if (kind === "photo" || kind === "shot") {
    if (!photo) throw new GameError("Bu görev fotoğraf istiyor, önce bir fotoğraf ekle.");
    claim.media = "photo";
    thumbBytes = photo.thumb;
    const h = await photoHash(photo.full);
    if (h) claim.hash = h;
  } else if (kind === "video") {
    if (video) {
      if (!VIDEO_UPLOAD) throw new GameError("Video yükleme kapalı, bağlantı ekle.");
      if (video.size > VIDEO_MAX_MB * 1024 * 1024) throw new GameError(`Video en fazla ${VIDEO_MAX_MB} MB olabilir. Daha kısa bir video çek.`);
      const type = /^video\//.test(video.type) ? video.type : "video/mp4";
      try {
        await new Promise((resolve, reject) => {
          const task = uploadBytesResumable(sref(storage, videoPath(uid, square.id)), video, { contentType: type });
          task.on("state_changed", (s) => onProgress?.(s.bytesTransferred / (s.totalBytes || 1)), reject, resolve);
        });
      } catch (e) {
        if (e.code === "storage/unauthorized") throw new GameError("Video yüklenemedi: görev zaten gönderilmiş ya da dosya video değil.");
        throw new GameError("Video yüklenemedi, bağlantını kontrol edip tekrar dene.");
      }
      claim.media = "video";
      claim.videoPath = videoPath(uid, square.id);
      claim.videoType = type;
      thumbBytes = videoThumbBytes || null;
    } else if (url) {
      claim.media = "link";
    } else if (VIDEO_UPLOAD) {
      throw new GameError("Bu görev video istiyor, önce videoyu ekle.");
    }
    if (url) claim.videoUrl = url;
  }

  const base = doc(db, "users", uid);
  const batch = writeBatch(db);
  if (thumbBytes) claim.thumb = true;
  batch.set(doc(base, "claims", square.id), claim);
  if (claim.media === "photo") batch.set(doc(base, "proofs", square.id), { img: Bytes.fromUint8Array(photo.full), type: photo.type });
  if (thumbBytes) batch.set(doc(base, "thumbs", square.id), { img: Bytes.fromUint8Array(thumbBytes), type: "image/jpeg" });
  try {
    await batch.commit();
  } catch (e) {
    if (claim.videoPath) deleteObject(sref(storage, claim.videoPath)).catch(() => {});
    if (e.code === "permission-denied") throw new GameError("Gönderilemedi: görev zaten gönderilmiş ya da oyun kapalı olabilir.");
    throw new GameError("Gönderilemedi, bağlantını kontrol edip tekrar dene.");
  }
}

// Onaylanmamis gorevi geri al (yeniden gondermek icin)
export async function withdrawTask(uid, squareId, claim) {
  const base = doc(db, "users", uid);
  const batch = writeBatch(db);
  batch.delete(doc(base, "claims", squareId));
  batch.delete(doc(base, "proofs", squareId));
  batch.delete(doc(base, "thumbs", squareId));
  await batch.commit();
  if (claim?.videoPath) await deleteObject(sref(storage, claim.videoPath)).catch(() => {});
}

// Gorevli / oyuncu icin video oynatma adresi
export const videoUrlOf = (path) => getDownloadURL(sref(storage, path));

export async function loadProof(uid, squareId) {
  const s = await getDoc(doc(db, "users", uid, "proofs", squareId));
  return s.exists() ? s.data() : null;
}
export async function loadThumb(uid, squareId) {
  const s = await getDoc(doc(db, "users", uid, "thumbs", squareId));
  return s.exists() ? s.data() : null;
}

// ---- Ortak yonetim hesabi (kullanici adi + sifre) ----
// Ortak hesapta herkes ayni kimlikle girer; onaylarda kimin onayladigi gorunsun diye bu cihazda ad tutulur.
const PANEL_NAME = "ggj-panel-name";
export const panelName = () => { try { return localStorage.getItem(PANEL_NAME) || ""; } catch { return ""; } };
export const setPanelName = (v) => { try { localStorage.setItem(PANEL_NAME, cleanName(v)); } catch { /* yok */ } };

const panelErr = (e) => {
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email", "auth/invalid-login-credentials"].includes(e.code)) {
    return new GameError("Kullanıcı adı veya şifre hatalı.");
  }
  if (e.code === "auth/too-many-requests") return new GameError("Çok fazla hatalı deneme. Birkaç dakika bekleyip tekrar dene.");
  if (e.code === "auth/user-disabled") return new GameError("Yönetim hesabı kapatılmış (Firebase konsolu).");
  if (e.code === "auth/operation-not-allowed") return new GameError("Firebase'de E-posta/Şifre girişi kapalı. (Authentication → Sign-in method)");
  if (e.code === "auth/network-request-failed") return new GameError("Bağlantı hatası. İnternetini kontrol edip tekrar dene.");
  if (e.code === "auth/weak-password") return new GameError("Yeni şifre çok kısa (en az 8 karakter).");
  if (e.code === "auth/requires-recent-login") return new GameError("Güvenlik için çıkış yapıp yeniden gir, sonra tekrar dene.");
  return new GameError(`Giriş yapılamadı (${e.code || e.message}).`);
};

export async function adminLogin(username, password, name) {
  if (normUsername(username) !== ADMIN_USERNAME || !password) throw new GameError("Kullanıcı adı veya şifre hatalı.");
  if (name) setPanelName(name);
  try { return await signInWithEmailAndPassword(auth, PANEL_EMAIL, password); }
  catch (e) { throw panelErr(e); }
}

// Ortak yonetim sifresini degistir (mevcut sifre istenir). Diger cihazlardaki oturumlar zamanla duser.
export async function changePanelPassword(current, next) {
  const me = auth.currentUser;
  if (!isPanelUser(me)) throw new GameError("Yalnızca yönetim hesabıyla girilmişken değiştirilebilir.");
  if (String(next).length < 8) throw new GameError("Yeni şifre en az 8 karakter olmalı.");
  try {
    await reauthenticateWithCredential(me, EmailAuthProvider.credential(PANEL_EMAIL, current));
  } catch (e) {
    throw ["auth/invalid-credential", "auth/wrong-password", "auth/invalid-login-credentials"].includes(e.code)
      ? new GameError("Mevcut şifre hatalı.") : panelErr(e);
  }
  try { await updatePassword(me, next); } catch (e) { throw panelErr(e); }
}

// Gorevli: gorevi onayla / reddet / beklemeye al. Onaylayanin kimligi kayda yazilir.
export async function reviewTask(uid, squareId, status, reviewNote = "") {
  const me = auth.currentUser;
  await updateDoc(doc(db, "users", uid, "claims", squareId), {
    status,
    reviewNote: String(reviewNote).slice(0, 200),
    reviewedAt: serverTimestamp(),
    reviewedBy: me.uid,
    reviewerName: String(panelName() || me.displayName || me.email || "Görevli").slice(0, 80),
  });
  await syncTower(uid);
}

// Gorevli, kanit istemeyen gorevi oyuncu "Yaptim" demeden yerinde gorup onaylar (kurallar yalnizca kind none'a izin verir)
export async function staffMarkDone(uid, square, { storySeen = false, note = "" } = {}) {
  const me = auth.currentUser;
  await setDoc(doc(db, "users", uid, "claims", square.id), {
    status: "approved", createdAt: serverTimestamp(), media: "none", byStaff: true,
    storyShared: !!square.story && !!storySeen,
    reviewedAt: serverTimestamp(), reviewedBy: me.uid,
    reviewerName: String(panelName() || me.displayName || me.email || "Görevli").slice(0, 80),
    reviewNote: String(note).slice(0, 200),
  });
  await syncTower(uid);
}
// Yonetici: kaydi tamamen kaldir (gorevlinin yerinde onayini geri almak icin)
export async function removeClaim(uid, sq) {
  await deleteDoc(doc(db, "users", uid, "claims", sq));
  await syncTower(uid);
}

// ---- Etkinlik sonrasi temizlik (KVKK) ----
// Fotograf, kucuk resim ve videolari siler; gorev kayitlari (durum, saat) ve sonuclar kalir.
// claims: [{uid, sq, videoPath?}] — yonetim panelindeki liste. onProgress(yapilan, toplam)
export async function purgeMedia(claims, onProgress = () => {}) {
  const list = claims.filter((c) => c.media && c.media !== "none" && c.media !== "link" || c.videoPath);
  let done = 0, failed = 0;
  for (let i = 0; i < list.length; i += 150) {
    const part = list.slice(i, i + 150);
    const batch = writeBatch(db);
    for (const c of part) {
      batch.delete(doc(db, "users", c.uid, "proofs", c.sq));
      batch.delete(doc(db, "users", c.uid, "thumbs", c.sq));
    }
    await batch.commit();
    await Promise.all(part.filter((c) => c.videoPath).map((c) => deleteObject(sref(storage, c.videoPath)).catch((e) => {
      if (e.code !== "storage/object-not-found") failed++;
    })));
    done += part.length;
    onProgress(done, list.length);
  }
  return { done, failed };
}

// ---- Odul teslimi ----
// 4 haneli odul kodu: oyuncu kimliginden turetilir; karisan harfler (I, O, 0, 1) yok
const CODE_ABC = "ABCDEFGHJKLMNPRSTUVYZ23456789";
export function prizeCode(uid) {
  let h = 2166136261;
  for (const ch of String(uid || "")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  let out = "";
  for (let i = 0; i < 4; i++) { out += CODE_ABC[h % CODE_ABC.length]; h = Math.floor(h / CODE_ABC.length); }
  return out;
}
export const normCode = (v) => String(v || "").trim().replace(/[ıi]/g, "I").toUpperCase();
export async function givePrize(uid) {
  const me = auth.currentUser;
  await setDoc(doc(db, "prizes", uid), {
    givenAt: serverTimestamp(), by: me.uid,
    byName: String(panelName() || me.displayName || me.email || "Görevli").slice(0, 80),
  });
}
export const revokePrize = (uid) => deleteDoc(doc(db, "prizes", uid));

// ---- Bingo Kulesi ----
const msOfClaim = (c) => c?.createdAt?.toMillis?.() || 0;
let sqCache = { at: 0, list: [] };
async function squaresList() {
  if (Date.now() - sqCache.at < 60_000 && sqCache.list.length) return sqCache.list;
  const s = await getDocs(query(collection(db, "squares"), orderBy("order")));
  sqCache = { at: Date.now(), list: s.docs.map((d) => ({ id: d.id, ...d.data() })) };
  return sqCache.list;
}

// Gorevli: oyuncunun onayli bingo sayisini yeniden hesaplayip kule kaydina yazar (onay/ret/kaldirma sonrasi).
// Hata olursa onay islemi bozulmasin diye yutulur; "Kuleyi yeniden hesapla" ile duzeltilebilir.
export async function syncTower(uid) {
  try {
    const [squares, claimSnap, userSnap, setSnap] = await Promise.all([
      squaresList(), getDocs(collection(db, "users", uid, "claims")),
      getDoc(doc(db, "users", uid)), getDoc(doc(db, "config", "settings")),
    ]);
    const claims = Object.fromEntries(claimSnap.docs.map((d) => [d.id, d.data()]));
    const p = towerProgress(squares, claims, msOfClaim, { columns: setSnap.data()?.columns ?? DEFAULT_SETTINGS.columns });
    const u = userSnap.data() || {};
    await setDoc(doc(db, "board", uid), {
      name: cleanName(u.nick || u.name || "Oyuncu").padEnd(2, "."), team: cleanTeam(u.team), // kulede takma ad
      lines: p.lines, lineTimes: p.lineTimes, approved: p.approved, updatedAt: serverTimestamp(),
    }, { merge: true });
    return p;
  } catch (e) {
    console.warn("Kule guncellenemedi", uid, e);
    return null;
  }
}

// ---- Ekipler ----
// Giriste ekip dolu cikarsa App bu mesaji bir kez gosterir
let teamNotice = "";
export const takeTeamNotice = () => { const m = teamNotice; teamNotice = ""; return m; };
const tkey = (t) => String(t || "").toLocaleLowerCase("tr");
// Ekipteki kisi sayilari (kule kayitlarindan)
export async function teamCounts() {
  const s = await getDocs(collection(db, "board"));
  const m = {};
  s.forEach((d) => { const k = tkey(d.data().team); if (k) m[k] = (m[k] || 0) + 1; });
  return m;
}
// Ekip adini dogrula: liste varsa listedeki yazimi dondurur; dolu ise hata verir
export async function checkTeam(team, uid) {
  const t = cleanTeam(team);
  if (!t) return "";
  const s = (await getDoc(doc(db, "config", "settings"))).data() || {};
  const list = s.teams || [];
  if (!list.length) return t;
  const canon = list.find((x) => tkey(x) === tkey(t));
  if (!canon) throw new GameError(`"${t}" ekip listesinde yok. Ekibini listeden seç.`);
  const max = s.teamMax || 5;
  const counts = await teamCounts();
  let n = counts[tkey(canon)] || 0;
  if (uid) {
    const mine = await getDoc(doc(db, "board", uid));
    if (mine.exists() && tkey(mine.data().team) === tkey(canon)) n -= 1;
  }
  if (n >= max) throw new GameError(`${canon} ekibi dolu (${max}/${max}). Kartın ekipsiz açıldı; kartındaki avatarına dokunup başka bir ekip seçebilirsin.`);
  return canon;
}
// Oyuncu ekibini degistirir (kart + kule)
export async function changeTeam(uid, team) {
  const t = await checkTeam(team, uid);
  if (!t) throw new GameError("Ekip boş bırakılamaz.");
  await updateDoc(doc(db, "users", uid), { team: t });
  await setDoc(doc(db, "board", uid), { team: t }, { merge: true });
  return t;
}

// Oyuncu: kendi kule kaydi (ad, ekip, avatar)
export async function saveTowerProfile(uid, { name, team, avatar }) {
  const data = { name: cleanName(name), team: cleanTeam(team) };
  if (avatar) {
    data.avatar = { e: String(avatar.e).slice(0, 16), c: avatar.c | 0, h: avatar.h | 0, f: avatar.f | 0, r: avatar.r | 0 };
  }
  // mergeFields: avatar haritasi eskisiyle birlestirilmez, tamamen degistirilir (eski alanlar kalmasin)
  await setDoc(doc(db, "board", uid), data, { mergeFields: Object.keys(data) });
}

// Gorevli: oyuncuyu engelle (gorev gonderemez, kuleden gizlenir) ya da engeli kaldir
export async function setBlocked(uid, on, note = "") {
  const me = auth.currentUser;
  const batch = writeBatch(db);
  if (on) {
    batch.set(doc(db, "blocked", uid), {
      at: serverTimestamp(), by: me.uid,
      byName: String(panelName() || me.displayName || me.email || "Görevli").slice(0, 80),
      note: String(note || "").trim().slice(0, 120),
    });
  } else {
    batch.delete(doc(db, "blocked", uid));
  }
  if ((await getDoc(doc(db, "board", uid))).exists()) batch.update(doc(db, "board", uid), { hidden: !!on });
  await batch.commit();
}

// Duyuru (yalnizca yoneticiler): tum acik cihazlarda pencere olarak gorunur
export async function postAnnouncement(text) {
  const me = auth.currentUser;
  const t = String(text || "").trim().slice(0, 300);
  if (!t) throw new GameError("Duyuru metnini yaz.");
  await setDoc(doc(db, "config", "announce"), {
    text: t, active: true, at: serverTimestamp(),
    byName: String(panelName() || me.displayName || me.email || "Yönetim").slice(0, 80),
  });
}
export async function clearAnnouncement() {
  const me = auth.currentUser;
  await setDoc(doc(db, "config", "announce"), {
    text: "", active: false, at: serverTimestamp(),
    byName: String(panelName() || me.displayName || me.email || "Yönetim").slice(0, 80),
  });
}

// Rol atama (yalnizca yoneticiler)
export async function setStaff(email, role, name = "") {
  const me = auth.currentUser;
  const id = String(email).trim().toLowerCase();
  if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(id)) throw new GameError("Geçerli bir e-posta yaz.");
  await setDoc(doc(db, "staff", id), {
    role, name: cleanName(name), addedBy: me.uid,
    addedByName: String(me.displayName || me.email || "").slice(0, 80), addedAt: serverTimestamp(),
  });
}
export async function removeStaff(email) {
  await deleteDoc(doc(db, "staff", email));
}

// Emulator testleri: Google'i pencere yerine yonlendirmeyle ac (gomulu tarayicilar pencere acamaz)
if (import.meta.env.VITE_USE_EMULATOR === "true" && typeof window !== "undefined") {
  window.__test = { ...(window.__test || {}), forceRedirect: (v = true) => { authPrefs.forceRedirect = !!v; try { sessionStorage.setItem("ggj-force-redirect", v ? "1" : ""); } catch { /* yok */ } } };
  try { authPrefs.forceRedirect = sessionStorage.getItem("ggj-force-redirect") === "1"; } catch { /* yok */ }
}

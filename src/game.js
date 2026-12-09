import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp, Bytes, collection, query, orderBy,
} from "firebase/firestore";
import {
  signInWithEmailAndPassword, reauthenticateWithCredential, updatePassword, EmailAuthProvider,
  linkWithPopup, linkWithRedirect, signInWithPopup, signInWithRedirect, getRedirectResult, signInAnonymously, updateProfile,
} from "firebase/auth";
import { ref as sref, uploadBytesResumable, deleteObject, getDownloadURL } from "firebase/storage";
import { auth, db, storage, googleProvider, isOwnerUser, isPanelUser, normUsername, ADMIN_USERNAME, PANEL_EMAIL, VIDEO_UPLOAD, VIDEO_MAX_MB } from "./firebase";
import { cleanUrl, cleanInstagram, towerProgress } from "./logic";
import { kindOf } from "./tasks";

export class GameError extends Error {
  constructor(msg) { super(msg); this.friendly = msg; }
}

export const cleanName = (v) => String(v || "").replace(/\s+/g, " ").trim().slice(0, 80);
export const cleanTeam = (v) => String(v || "").replace(/\s+/g, " ").trim().slice(0, 60);

// QR ile hizli giris: sifre yok, kart bu cihazda (Firebase anonim oturum) saklanir.
let pending = null;
export async function quickStart(name, team, avatar = null) {
  pending = { name: cleanName(name), team: cleanTeam(team), avatar };
  const cred = await signInAnonymously(auth);
  try { await updateProfile(cred.user, { displayName: pending.name }); } catch { /* onemsiz */ }
  return cred.user;
}

// Giris yapan kullanicinin profili yoksa olusturur. Anonim ve adi bilinmiyorsa null doner (ad formu gosterilir).
export async function ensureUser(user, extra = pending) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return snap.data();
  const name = cleanName(extra?.name || user.displayName || (user.email || "").split("@")[0]);
  if (name.length < 2) return null;
  await setDoc(ref, {
    name,
    team: cleanTeam(extra?.team),
    email: user.isAnonymous ? "" : (user.email || ""),
    photoURL: (user.photoURL || "").slice(0, 500),
    instagram: "",
    createdAt: serverTimestamp(),
  });
  // Bingo Kulesi kaydi (avatar tanitimda secildiyse onunla)
  try { await saveTowerProfile(user.uid, { name, team: extra?.team, avatar: extra?.avatar }); } catch { /* sonra tamamlanir */ }
  pending = null;
  return (await getDoc(ref)).data();
}

// Google penceresi acilamazsa (engellendi / desteklenmiyor) sayfa yonlendirmesiyle devam edilir.
const POPUP_FAIL = ["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/web-storage-unsupported"];
// Test icin (emulator): yonlendirmeyi zorla
export const authPrefs = { forceRedirect: false };

const linkErr = (e) => {
  if (e.code === "auth/credential-already-in-use" || e.code === "auth/email-already-in-use" || e.code === "auth/account-exists-with-different-credential") {
    return new GameError("Bu Google hesabı zaten başka bir karta bağlı (daha önce onunla giriş yapılmış). Farklı bir Google hesabı seç.");
  }
  if (e.code === "auth/provider-already-linked") return new GameError("Kartın zaten bir Google hesabına bağlı.");
  if (e.code === "auth/network-request-failed") return new GameError("Bağlantı hatası. İnternetini kontrol edip tekrar dene.");
  if (e.code === "auth/operation-not-allowed") return new GameError("Google girişi kapalı. (Yöneticiler: Firebase'de Google sağlayıcısını açın.)");
  return new GameError(`Bağlanamadı (${e.code || e.message}).`);
};

async function saveLinkedEmail(u) {
  const email = u.email || u.providerData.find((p) => p.providerId === "google.com")?.email || "";
  await u.getIdToken(true); // e-posta iceren yeni token: kural e-postayi token ile karsilastirir
  await updateDoc(doc(db, "users", u.uid), { email });
  return email;
}

// Bu cihazdaki karti Google hesabina bagla: baska telefondan "Google ile kartima don" deyince ayni kart acilir.
// Kart (uid) degismez; yalnizca giris yontemi eklenir.
export async function linkGoogle(user, profile) {
  if (authPrefs.forceRedirect) { await linkWithRedirect(user, googleProvider); return profile; }
  try {
    const cred = await linkWithPopup(user, googleProvider);
    return { ...profile, email: await saveLinkedEmail(cred.user) };
  } catch (e) {
    if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request" || e.code === "auth/user-cancelled") return profile;
    if (POPUP_FAIL.includes(e.code)) { await linkWithRedirect(user, googleProvider); return profile; } // sayfa yonlenir
    throw linkErr(e);
  }
}

// Google ile giris (yonetim / karta donus). Pencere acilamazsa yonlendirme.
export async function googleLogin() {
  if (authPrefs.forceRedirect) return signInWithRedirect(auth, googleProvider);
  try { return await signInWithPopup(auth, googleProvider); }
  catch (e) {
    if (POPUP_FAIL.includes(e.code)) return signInWithRedirect(auth, googleProvider);
    throw e;
  }
}

// Yonlendirmeden donuste sonucu isle. { linked: email } | { error } | null
export async function finishRedirect() {
  try {
    const res = await getRedirectResult(auth);
    if (res?.operationType === "link") return { linked: await saveLinkedEmail(res.user) };
    return null;
  } catch (e) {
    return { error: (e.code ? linkErr(e) : e).friendly || e.message };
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
  await updateDoc(doc(db, "users", uid), { instagram });
  return instagram;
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
    const p = towerProgress(squares, claims, msOfClaim, { columns: !!setSnap.data()?.columns });
    const u = userSnap.data() || {};
    await setDoc(doc(db, "board", uid), {
      name: cleanName(u.name || "Oyuncu").padEnd(2, "."), team: cleanTeam(u.team),
      lines: p.lines, lineTimes: p.lineTimes, approved: p.approved, updatedAt: serverTimestamp(),
    }, { merge: true });
    return p;
  } catch (e) {
    console.warn("Kule guncellenemedi", uid, e);
    return null;
  }
}

// Oyuncu: kendi kule kaydi (ad, ekip, avatar)
export async function saveTowerProfile(uid, { name, team, avatar }) {
  const data = { name: cleanName(name), team: cleanTeam(team) };
  if (avatar) data.avatar = { e: String(avatar.e).slice(0, 16), c: avatar.c | 0, h: avatar.h | 0 };
  await setDoc(doc(db, "board", uid), data, { merge: true });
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

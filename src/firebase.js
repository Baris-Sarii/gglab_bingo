import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, connectAuthEmulator, signInWithCredential, signOut } from "firebase/auth";
import { initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator } from "firebase/firestore";
import { getStorage, connectStorageEmulator } from "firebase/storage";

const cfg = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
export const configured = !!(cfg.apiKey && cfg.projectId);

const app = initializeApp(configured ? cfg : { apiKey: "missing", projectId: "missing", appId: "missing" });
export const auth = getAuth(app);
// Tarayici onbellegi: sayfa yeniden acilinca kart/gorevler bastan okunmaz, yalnizca degisenler gelir
// (70 oyuncuda gunluk okuma kotasini korur). Desteklenmeyen tarayicida bellek onbellegine duser.
export const db = (() => {
  try { return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch { return getFirestore(app); } // zaten baslatilmis (sayfa ici yeniden yukleme) ya da desteklenmiyor
})();
export const storage = getStorage(app);
// Video gorevlerinde videonun kendisi yuklensin mi? (Storage = Blaze plan). Kapaliysa baglanti / yerinde kontrol.
export const VIDEO_UPLOAD = import.meta.env.VITE_VIDEO_UPLOAD !== "false" && !!cfg.storageBucket;
export const VIDEO_MAX_MB = 50;
export const VIDEO_MAX_SEC = 30; // 70 oyuncu x 6 video: kisa tutulsun (Storage alani)
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// Ana yoneticiler (.env VITE_ADMIN_EMAILS). Diger gorevli/yonetici rolleri panelden atanir (staff koleksiyonu).
// Arayuz yalnizca sekmeleri gosterir; gercek yetki Firestore kurallarinda.
export const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS || "")
  .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
export const isOwnerUser = (u) => !!u && !u.isAnonymous && u.emailVerified && ADMIN_EMAILS.includes((u.email || "").toLowerCase());

// Ortak yonetim hesabi: 🔒 Yonetim'den kullanici adi + sifre. Kullanici adi Firebase'de bir e-postaya cevrilir
// (scripts/build-rules.mjs ile ayni). Sifre kodda degil, Firebase Authentication'da saklanir.
export const PANEL_DOMAIN = "panel.gglabakdeniz.com";
export const normUsername = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9._-]/g, "");
export const ADMIN_USERNAME = normUsername(import.meta.env.VITE_ADMIN_USERNAME || "gglabakdeniz");
export const PANEL_EMAIL = `${ADMIN_USERNAME}@${PANEL_DOMAIN}`;
export const isPanelUser = (u) => !!u && !u.isAnonymous && (u.email || "").toLowerCase() === PANEL_EMAIL
  && u.providerData.some((p) => p.providerId === "password");

// Yerel test ortami (vite --mode emulator). Uretim derlemesinde calismaz.
if (import.meta.env.VITE_USE_EMULATOR === "true") {
  // Vite uzerinden ayni adresten (bkz. vite.config.js); boylece Google yonlendirmesi de test edilebilir
  connectAuthEmulator(auth, window.location.origin, { disableWarnings: true });
  try { connectFirestoreEmulator(db, "127.0.0.1", 8080); } catch { /* zaten bagli */ }
  try { connectStorageEmulator(storage, "127.0.0.1", 9199); } catch { /* zaten bagli */ }
  // Tarayici testlerinde popup yerine sahte Google hesabiyla giris
  window.__test = {
    signIn: (email, name) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({
      sub: email, email, email_verified: true, name, display_name: name,
    }))),
    signOut: () => signOut(auth),
  };
}

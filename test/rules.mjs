// Guvenlik kurali testleri (Firestore + Storage emulatoru): npm run test:rules
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { ref as sref, uploadBytes, getBytes, deleteObject } from "firebase/storage";
import { doc, writeBatch, serverTimestamp, setDoc, getDoc, updateDoc, deleteDoc, Bytes, collectionGroup, getDocs, collection } from "firebase/firestore";

// Testler kendi emulatorunu ayri portlarda acar (firebase.test.json: 8180 / 9299): npm run test:rules
// Gelistirme emulatorune (8080) karsi calistirilirsa oradaki kart/oyuncu verisi silinirdi; bu engellenir.
const FS = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8180").split(":");
const ST = (process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9299").split(":");
if (FS[1] === "8080" && !process.env.ALLOW_WIPE) {
  console.error("Testler gelistirme emulatorunun (8080) verisini silerdi; durduruldu. 'npm run test:rules' kullanin.");
  process.exit(1);
}
const env = await initializeTestEnvironment({
  projectId: "demo-ggj-bingo",
  firestore: { rules: readFileSync("firestore.rules", "utf8"), host: FS[0], port: +FS[1] },
  storage: { rules: readFileSync("storage.rules", "utf8"), host: ST[0], port: +ST[1] },
});
await env.clearFirestore();
await env.clearStorage();
await env.withSecurityRulesDisabled(async (c) => {
  await setDoc(doc(c.firestore(), "squares", "g01"), { title: "a", text: "a", story: false, kind: "photo", order: 0 });
  await setDoc(doc(c.firestore(), "squares", "g02"), { title: "b", text: "b", story: true, kind: "photo", order: 1 });
  await setDoc(doc(c.firestore(), "squares", "g03"), { title: "c", text: "c", story: false, kind: "video", order: 2 });
  await setDoc(doc(c.firestore(), "squares", "g04"), { title: "d", text: "d", story: false, kind: "none", order: 3 });
  await setDoc(doc(c.firestore(), "squares", "g05"), { title: "e", text: "e", story: false, kind: "shot", order: 4 });
  await setDoc(doc(c.firestore(), "squares", "g06"), { title: "f", text: "f", story: true, kind: "none", order: 5 });
  await setDoc(doc(c.firestore(), "squares", "g07"), { title: "g", text: "g", story: false, order: 6 }); // tur yok -> fotograf
});

let n = 0;
const ok = async (name, p) => { await assertSucceeds(p); n++; console.log("  ✓", name); };
const no = async (name, p) => { await assertFails(p); n++; console.log("  ✓ (engellendi)", name); };

// Oyuncular ve gorevliler Google ile girer
const gTok = (uid, email = uid + "@x.com") => ({ email, email_verified: true, firebase: { sign_in_provider: "google.com" } });
const mk = (uid, email) => env.authenticatedContext(uid, gTok(uid, email)).firestore();
// Eski QR girisi: anonim oturum (artik oyuncu olarak yazamaz)
const anonCtx = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: "anonymous" } }).firestore();
const alice = mk("alice"), bob = mk("bob"), adm = mk("adm", "Admin@Example.com");
const anon = env.unauthenticatedContext().firestore();
const img = (size) => Bytes.fromUint8Array(new Uint8Array(size));
// Zorunlu kimlik alanlari: ad, soyad, takma ad, ekip
const P = { firstName: "Ad", lastName: "Soyad", nick: "Nick", team: "Ekip" };
const user = (db, uid, extra = {}) => setDoc(doc(db, "users", uid), { ...P, name: uid + " soyad", email: uid + "@x.com", photoURL: "", instagram: "", createdAt: serverTimestamp(), consentAt: serverTimestamp(), ...extra });
const submit = (db, uid, sq, { claim = {}, full = 1000, thumb = 500, skipProof = false, skipThumb = false } = {}) => {
  const b = writeBatch(db);
  b.set(doc(db, "users", uid, "claims", sq), { status: "pending", createdAt: serverTimestamp(), media: "photo", thumb: !skipThumb, videoUrl: "", note: "", storyShared: false, ...claim });
  if (!skipProof) b.set(doc(db, "users", uid, "proofs", sq), { img: img(full), type: "image/jpeg" });
  if (!skipThumb) b.set(doc(db, "users", uid, "thumbs", sq), { img: img(thumb), type: "image/jpeg" });
  return b.commit();
};
const withdraw = (db, uid, sq) => {
  const b = writeBatch(db);
  ["claims", "proofs", "thumbs"].forEach((k) => b.delete(doc(db, "users", uid, k, sq)));
  return b.commit();
};

console.log("Profil");
await ok("kendi profilini olusturur", user(alice, "alice"));
await ok("bob profili", user(bob, "bob"));
await no("baskasi adina profil", user(alice, "mallory"));
await no("sahte e-posta ile profil", setDoc(doc(mk("eve"), "users", "eve"), { name: "e", email: "admin@example.com", createdAt: serverTimestamp() }));
const qr = mk("qr1");
await ok("Google ile profil (ad + ekip + KVKK onayi)", setDoc(doc(qr, "users", "qr1"), { ...P, name: "Deniz Kaya", team: "Pixel", email: "qr1@x.com", photoURL: "", instagram: "", createdAt: serverTimestamp(), consentAt: serverTimestamp() }));
await no("KVKK onayi olmadan profil", setDoc(doc(mk("qr4"), "users", "qr4"), { ...P, name: "Ece Su", email: "qr4@x.com", photoURL: "", instagram: "", createdAt: serverTimestamp() }));
await no("Google'siz (anonim) profil acilamaz", setDoc(doc(anonCtx("an1"), "users", "an1"), { ...P, name: "Anon Oyuncu", email: "", photoURL: "", instagram: "", createdAt: serverTimestamp(), consentAt: serverTimestamp() }));
await no("Google'siz (anonim) gorev yukleyemez", submit(anonCtx("an1"), "an1", "g01"));
await no("Google'siz (anonim) kuleye kayit acamaz", setDoc(doc(anonCtx("an1"), "board", "an1"), { name: "Anon Oyuncu", team: "" }));
await no("e-postasi dogrulanmamis Google hesabi yazamaz", setDoc(doc(env.authenticatedContext("uv1", { email: "uv1@x.com", email_verified: false, firebase: { sign_in_provider: "google.com" } }).firestore(), "users", "uv1"), { ...P, name: "Uv Bir", email: "uv1@x.com", photoURL: "", instagram: "", createdAt: serverTimestamp(), consentAt: serverTimestamp() }));
await no("e-posta uyduramaz", setDoc(doc(mk("qr2"), "users", "qr2"), { ...P, name: "X Y", email: "admin@example.com", createdAt: serverTimestamp(), consentAt: serverTimestamp() }));
await no("tek harfli ad", setDoc(doc(mk("qr3"), "users", "qr3"), { ...P, name: "X", email: "qr3@x.com", createdAt: serverTimestamp(), consentAt: serverTimestamp() }));
const base = (uid, extra) => ({ ...P, name: "Ece Su", email: uid + "@x.com", photoURL: "", instagram: "", createdAt: serverTimestamp(), consentAt: serverTimestamp(), ...extra });
await no("soyadsiz profil", setDoc(doc(mk("pf1"), "users", "pf1"), base("pf1", { lastName: "" })));
await no("adsiz profil", setDoc(doc(mk("pf1"), "users", "pf1"), base("pf1", { firstName: "" })));
await no("takma adsiz profil", setDoc(doc(mk("pf1"), "users", "pf1"), base("pf1", { nick: "" })));
await no("tek harfli takma ad", setDoc(doc(mk("pf1"), "users", "pf1"), base("pf1", { nick: "Q" })));
await no("ekipsiz profil", setDoc(doc(mk("pf1"), "users", "pf1"), base("pf1", { team: "" })));
await no("kimlik alanlari hic yok (eski bicim)", setDoc(doc(mk("pf1"), "users", "pf1"), { name: "Ece Su", team: "X", email: "pf1@x.com", photoURL: "", instagram: "", createdAt: serverTimestamp(), consentAt: serverTimestamp() }));
await no("cok uzun takma ad", setDoc(doc(mk("pf1"), "users", "pf1"), base("pf1", { nick: "x".repeat(25) })));
await ok("ad + soyad + takma ad + ekip ile profil", setDoc(doc(mk("pf1"), "users", "pf1"), base("pf1")));
await no("takma ad sonradan silinemez", updateDoc(doc(mk("pf1"), "users", "pf1"), { nick: "" }));
await no("ekip sonradan bosaltilamaz", updateDoc(doc(mk("pf1"), "users", "pf1"), { team: "" }));
await ok("takma ad ve ekip degistirme", updateDoc(doc(mk("pf1"), "users", "pf1"), { nick: "Yeni Nick", team: "Diger" }));
await ok("oyuncu gorev yukler", submit(qr, "qr1", "g01"));
await no("oyuncu baskasinin fotografini okuyamaz", getDoc(doc(qr, "users", "alice", "proofs", "g01")));
await no("oyuncu rol listesini okuyamaz", getDocs(collection(qr, "staff")));
await ok("ekip adini degistirme", updateDoc(doc(qr, "users", "qr1"), { team: "Pixel Pirates" }));
await ok("instagram guncelleme", updateDoc(doc(alice, "users", "alice"), { instagram: "alice.gg" }));
await ok("adini duzeltme", updateDoc(doc(alice, "users", "alice"), { name: "Alice Kaya" }));
await no("ad bos birakilamaz", updateDoc(doc(alice, "users", "alice"), { name: "" }));
await no("e-posta uydurma", updateDoc(doc(alice, "users", "alice"), { email: "admin@example.com" }));
await no("baskasinin profilini okuma", getDoc(doc(bob, "users", "alice")));
await no("oyuncu kullanici listesi", getDocs(collection(alice, "users")));

console.log("Gorev yukleme");
// Eski bicim (kimlik alanlari eksik) profil: tamamlamadan gorev gonderemez
await env.withSecurityRulesDisabled(async (c) => {
  await setDoc(doc(c.firestore(), "users", "old1"), { name: "Eski Oyuncu", team: "", email: "old1@x.com", photoURL: "", instagram: "", createdAt: new Date(), consentAt: new Date() });
});
const old1 = mk("old1");
await no("profili eksik oyuncu gorev gonderemez", submit(old1, "old1", "g01"));
await no("eksik profil yarim tamamlanamaz (yalniz takma ad)", updateDoc(doc(old1, "users", "old1"), { nick: "Eski" }));
await ok("eksik profil tamamlanir", updateDoc(doc(old1, "users", "old1"), { firstName: "Eski", lastName: "Oyuncu", nick: "Eski", team: "Pixel" }));
await ok("tamamlaninca gorev gonderir", submit(old1, "old1", "g01"));
await ok("fotografli gorev", submit(alice, "alice", "g01"));
await no("ayni gorevi tekrar", submit(alice, "alice", "g01"));
await no("fotograf isteyen gorev fotografsiz", submit(alice, "alice", "g05", { skipProof: true }));
await no("fotograf isteyen gorev kanitsiz ('none' diyerek)", submit(alice, "alice", "g05", { skipProof: true, skipThumb: true, claim: { media: "none" } }));
await no("kucuk resimsiz fotograf", submit(alice, "alice", "g05", { skipThumb: true }));
await no("cok buyuk fotograf", submit(alice, "alice", "g05", { full: 950000 }));
await no("cok buyuk kucuk resim", submit(alice, "alice", "g05", { thumb: 50000 }));
await no("kendini onaylama", submit(alice, "alice", "g05", { claim: { status: "approved" } }));
await no("olmayan gorev", submit(alice, "alice", "zz99"));
await no("fazladan alan", submit(alice, "alice", "g05", { claim: { score: 999 } }));
await no("turu belirtilmemis gorev fotograf ister", submit(alice, "alice", "g07", { skipProof: true, skipThumb: true, claim: { media: "none" } }));
await no("SARI gorev story onaysiz", submit(alice, "alice", "g02"));
await no("SARI gorev Instagram adi olmadan (story onayli olsa da)", submit(bob, "bob", "g02", { claim: { storyShared: true } }));
await ok("SARI gorev story onayli", submit(alice, "alice", "g02", { claim: { storyShared: true } }));
await no("baskasi adina yukleme", submit(alice, "bob", "g01"));
await no("fotografi sonradan degistirme", setDoc(doc(alice, "users", "alice", "proofs", "g01"), { img: img(10), type: "image/jpeg" }));
await no("claim'i kendisi guncelleme", updateDoc(doc(alice, "users", "alice", "claims", "g01"), { status: "approved" }));
await no("baskasinin fotografini okuma", getDoc(doc(bob, "users", "alice", "proofs", "g01")));
await ok("kendi fotografini okuma", getDoc(doc(alice, "users", "alice", "proofs", "g01")));
await no("yalnizca fotografi silme (claim kalirken)", deleteDoc(doc(alice, "users", "alice", "proofs", "g01")));

console.log("Kanit turleri");
const noFile = (db, uid, sq, claim = {}) => submit(db, uid, sq, { skipProof: true, skipThumb: true, claim: { media: "none", ...claim } });
await ok("kanit istemeyen gorev: sadece 'Yaptim'", noFile(bob, "bob", "g04"));
await no("kanit istemeyen goreve fotograf eklenemez", submit(alice, "alice", "g04"));
await no("SARI kanitsiz gorev story onaysiz", noFile(alice, "alice", "g06"));
await ok("SARI kanitsiz gorev story onayli", noFile(alice, "alice", "g06", { storyShared: true }));
await no("video gorevi, video yolu baskasinin klasoru", noFile(alice, "alice", "g03", { media: "video", videoPath: "users/bob/videos/g03", videoType: "video/mp4" }));
await no("video gorevi, video olmayan tur", noFile(alice, "alice", "g03", { media: "video", videoPath: "users/alice/videos/g03", videoType: "image/png" }));
await no("video gorevi, bos baglanti", noFile(alice, "alice", "g03", { media: "link", videoUrl: "" }));
await ok("video gorevi, baglanti ile (yukleme kapaliyken)", noFile(alice, "alice", "g03", { media: "link", videoUrl: "https://youtu.be/x" }));
await ok("baglantili video gorevi geri alinir", withdraw(alice, "alice", "g03"));

console.log("Video yukleme (Storage)");
const st = (uid, email) => env.authenticatedContext(uid, gTok(uid, email)).storage();
const vid = new Uint8Array(2048);
const qrSt = st("qr1");
await ok("oyuncu kendi klasorune video yukler", uploadBytes(sref(qrSt, "users/qr1/videos/g03"), vid, { contentType: "video/mp4" }));
await no("baskasinin klasorune video", uploadBytes(sref(qrSt, "users/bob/videos/g03"), vid, { contentType: "video/mp4" }));
await no("Google'siz (anonim) video yukleyemez", uploadBytes(sref(env.authenticatedContext("an1", { firebase: { sign_in_provider: "anonymous" } }).storage(), "users/an1/videos/g03"), vid, { contentType: "video/mp4" }));
await no("video olmayan dosya", uploadBytes(sref(qrSt, "users/qr1/videos/g05"), vid, { contentType: "image/jpeg" }));
await no("olmayan goreve video", uploadBytes(sref(qrSt, "users/qr1/videos/zz99"), vid, { contentType: "video/mp4" }));
await no("baska klasore dosya", uploadBytes(sref(qrSt, "baska/dosya"), vid, { contentType: "video/mp4" }));
await ok("videolu gorev kaydi (kucuk resimle)", submit(qr, "qr1", "g03", { skipProof: true, claim: { media: "video", videoPath: "users/qr1/videos/g03", videoType: "video/mp4" } }));
await no("gonderildikten sonra video degistirilemez", uploadBytes(sref(qrSt, "users/qr1/videos/g03"), vid, { contentType: "video/mp4" }));
await no("gonderildikten sonra video silinemez", deleteObject(sref(qrSt, "users/qr1/videos/g03")));
await ok("oyuncu kendi videosunu izler", getBytes(sref(qrSt, "users/qr1/videos/g03")));
await no("baska oyuncu videoyu izleyemez", getBytes(sref(st("bob", "bob@x.com"), "users/qr1/videos/g03")));
await ok("ana yonetici videoyu izler", getBytes(sref(st("adm", "admin@example.com"), "users/qr1/videos/g03")));

console.log("Roller");
const rev = mk("rev", "gorevli@x.com"), sub = mk("sub", "yonetici2@x.com");
await no("rolsuz kisi fotograf okuyamaz", getDoc(doc(rev, "users", "alice", "proofs", "g01")));
await no("rolsuz kisi kendine rol veremez", setDoc(doc(rev, "staff", "gorevli@x.com"), { role: "admin", addedBy: "rev", addedAt: serverTimestamp() }));
const staffDoc = (by, role) => ({ role, name: "", addedBy: by, addedByName: "", addedAt: serverTimestamp() });
await ok("ana yonetici gorevli atar", setDoc(doc(adm, "staff", "gorevli@x.com"), staffDoc("adm", "reviewer")));
await ok("ana yonetici yonetici atar", setDoc(doc(adm, "staff", "yonetici2@x.com"), staffDoc("adm", "admin")));
await no("buyuk harfli e-posta kimligi", setDoc(doc(adm, "staff", "Biri@x.com"), staffDoc("adm", "reviewer")));
await no("gecersiz rol", setDoc(doc(adm, "staff", "biri@x.com"), staffDoc("adm", "superuser")));
await no("baskasi adina atama", setDoc(doc(adm, "staff", "biri@x.com"), staffDoc("rev", "reviewer")));
await ok("gorevli kendi rolunu okur", getDoc(doc(rev, "staff", "gorevli@x.com")));
await ok("gorevli tum gorevleri listeler", getDocs(collectionGroup(rev, "claims")));
await ok("gorevli fotograf okur", getDoc(doc(rev, "users", "qr1", "proofs", "g01")));
await ok("gorevli videoyu izler", getBytes(sref(st("rev", "gorevli@x.com"), "users/qr1/videos/g03")));
await ok("gorevli onaylar (kendi kimligiyle)", updateDoc(doc(rev, "users", "qr1", "claims", "g01"), { status: "approved", reviewNote: "", reviewedAt: serverTimestamp(), reviewedBy: "rev", reviewerName: "Görevli" }));
await no("gorevli baskasi adina onaylayamaz", updateDoc(doc(rev, "users", "qr1", "claims", "g01"), { status: "rejected", reviewedAt: serverTimestamp(), reviewedBy: "adm" }));
await no("gorevli rol veremez", setDoc(doc(rev, "staff", "biri@x.com"), staffDoc("rev", "reviewer")));
await no("gorevli ayar degistiremez", setDoc(doc(rev, "config", "settings"), { eventName: "x", gameOpen: false }));
await no("gorevli gorev ekleyemez", setDoc(doc(rev, "squares", "x"), { title: "x" }));
await no("gorevli gorev silemez", deleteDoc(doc(rev, "users", "qr1", "claims", "g01")));
await ok("atanan yonetici gorevli ekler", setDoc(doc(sub, "staff", "biri@x.com"), staffDoc("sub", "reviewer")));
await ok("atanan yonetici ayar kaydeder", setDoc(doc(sub, "config", "settings"), { eventName: "GGJ", gameOpen: true }));
await no("yonetici kendi rolunu silemez", deleteDoc(doc(sub, "staff", "yonetici2@x.com")));
await ok("rol kaldirma", deleteDoc(doc(sub, "staff", "biri@x.com")));
await ok("gorevlinin rolu kaldirilir", deleteDoc(doc(adm, "staff", "gorevli@x.com")));
await no("rolu kalkan gorevli videoyu izleyemez", getBytes(sref(st("rev", "gorevli@x.com"), "users/qr1/videos/g03")));
await no("rolu kalkan gorevli artik onaylayamaz", updateDoc(doc(rev, "users", "qr1", "claims", "g01"), { status: "pending", reviewedAt: serverTimestamp(), reviewedBy: "rev" }));
const unverified = env.authenticatedContext("fake", { email: "admin@example.com", email_verified: false }).firestore();
await no("dogrulanmamis e-posta yonetici sayilmaz", getDocs(collectionGroup(unverified, "claims")));

console.log("Yonetici");
await ok("tum claimleri listeleme", getDocs(collectionGroup(adm, "claims")));
await no("oyuncu tum claimleri listeleyemez", getDocs(collectionGroup(alice, "claims")));
await ok("kullanici listesi", getDocs(collection(adm, "users")));
await ok("fotograf okuma", getDoc(doc(adm, "users", "alice", "proofs", "g01")));
await ok("onaylama", updateDoc(doc(adm, "users", "alice", "claims", "g01"), { status: "approved", reviewNote: "", reviewedAt: serverTimestamp(), reviewedBy: "adm", reviewerName: "Admin" }));
await no("onaylayan bilgisi olmadan onay", updateDoc(doc(adm, "users", "alice", "claims", "g02"), { status: "approved", reviewedAt: serverTimestamp() }));
await no("gecersiz durum", updateDoc(doc(adm, "users", "alice", "claims", "g02"), { status: "winner", reviewedAt: serverTimestamp(), reviewedBy: "adm" }));
await no("yonetici kanit zamanini degistiremez", updateDoc(doc(adm, "users", "alice", "claims", "g02"), { createdAt: serverTimestamp(), reviewedAt: serverTimestamp(), reviewedBy: "adm" }));
await ok("reddetme", updateDoc(doc(adm, "users", "alice", "claims", "g02"), { status: "rejected", reviewNote: "story yok", reviewedAt: serverTimestamp(), reviewedBy: "adm", reviewerName: "Admin" }));
await no("oyuncu ayar degistiremez", setDoc(doc(alice, "config", "settings"), { eventName: "x", gameOpen: true }));
await ok("ayar kaydetme", setDoc(doc(adm, "config", "settings"), { eventName: "GGJ", eventInfo: "", igTag: "@akdenizgamejam", gameOpen: true, openAt: 0, closeAt: 0, columns: false, winnersCount: 10 }));
await no("oyuncu gorev ekleyemez", setDoc(doc(alice, "squares", "hack"), { title: "x" }));
await ok("herkes ayarlari okur", getDoc(doc(anon, "config", "settings")));
await no("girissiz gorev okuma", getDoc(doc(anon, "squares", "g01")));

console.log("Ortak yonetim hesabi (kullanici adi + sifre)");
const PANEL = "gglabakdeniz@panel.gglabakdeniz.com";
const pw = (uid, email) => env.authenticatedContext(uid, { email, email_verified: false, firebase: { sign_in_provider: "password" } });
const panel = pw("panel", PANEL).firestore();
await ok("sifreyle giren yonetim hesabi tum gorevleri gorur", getDocs(collectionGroup(panel, "claims")));
await ok("yonetim hesabi onaylar", updateDoc(doc(panel, "users", "alice", "claims", "g02"), { status: "rejected", reviewNote: "tekrar", reviewedAt: serverTimestamp(), reviewedBy: "panel", reviewerName: "Ayşe (GG Lab)" }));
await ok("yonetim hesabi ayar kaydeder", setDoc(doc(panel, "config", "settings"), { eventName: "GGJ", eventInfo: "", igTag: "@akdenizgamejam", gameOpen: true, openAt: 0, closeAt: 0, columns: false, winnersCount: 10 }));
await ok("yonetim hesabi gorev ekler", setDoc(doc(panel, "squares", "zz"), { title: "x", order: 99 }));
await ok("yonetim hesabi gorev siler", deleteDoc(doc(panel, "squares", "zz")));
await ok("yonetim hesabi videoyu izler", getBytes(sref(pw("panel", PANEL).storage(), "users/qr1/videos/g03")));
await no("baska kullanici adiyla sifreli hesap yonetici sayilmaz", getDocs(collectionGroup(pw("x", "baskasi@panel.gglabakdeniz.com").firestore(), "claims")));
await no("ayni e-posta Google'dan (sifresiz) gelirse yonetici sayilmaz", getDocs(collectionGroup(env.authenticatedContext("g", { email: PANEL, email_verified: false, firebase: { sign_in_provider: "google.com" } }).firestore(), "claims")));
await no("ayni e-posta anonim/ozel tokenla yonetici sayilmaz", getDocs(collectionGroup(env.authenticatedContext("c", { email: PANEL }).firestore(), "claims")));
await no("sifreli rastgele hesap videoyu izleyemez", getBytes(sref(pw("y", "biri@gmail.com").storage(), "users/qr1/videos/g03")));
await no("yonetim hesabi baskasi adina onay yazamaz", updateDoc(doc(panel, "users", "alice", "claims", "g02"), { status: "approved", reviewedAt: serverTimestamp(), reviewedBy: "adm" }));

console.log("Gorevli yerinde onayi (kanitsiz gorev)");
const mark = (ctx, uid, sq, extra = {}) => setDoc(doc(ctx, "users", uid, "claims", sq), {
  status: "approved", createdAt: serverTimestamp(), media: "none", byStaff: true,
  reviewedAt: serverTimestamp(), reviewedBy: ctx === panel ? "panel" : "adm", reviewerName: "Ayşe", reviewNote: "", ...extra });
await ok("gorevli kanitsiz gorevi oyuncu gondermeden onaylar", mark(panel, "dave", "g04"));
await no("fotograf isteyen gorevi oyuncu yuklemeden onaylayamaz", mark(panel, "dave", "g01"));
await no("video isteyen gorevi oyuncu yuklemeden onaylayamaz", mark(panel, "dave", "g03"));
await no("SARI kanitsiz gorevde story gorulmeden onaylanamaz", mark(panel, "dave", "g06"));
await ok("SARI kanitsiz gorev story gorulunce onaylanir", mark(panel, "dave", "g06", { storyShared: true }));
await no("baskasi adina yerinde onay", mark(panel, "erin", "g04", { reviewedBy: "adm" }));
await no("yerinde onay 'bekliyor' olarak yazilamaz", mark(panel, "erin", "g04", { status: "pending" }));
await no("oyuncu kendine yerinde onay yazamaz", setDoc(doc(mk("erin"), "users", "erin", "claims", "g04"), { status: "approved", createdAt: serverTimestamp(), media: "none", byStaff: true, reviewedAt: serverTimestamp(), reviewedBy: "erin" }));
await no("var olan kaydin uzerine yerinde onay yazilamaz", mark(panel, "dave", "g04"));
await ok("yonetici yerinde onayi kaldirir", deleteDoc(doc(panel, "users", "dave", "claims", "g04")));

console.log("Bingo Kulesi");
const av = { e: "🦊", c: 3, h: 1 };
await ok("oyuncu kule kaydini acar (ad, ekip, avatar)", setDoc(doc(alice, "board", "alice"), { name: "Alice", team: "Pixel", avatar: av }));
await ok("herkes kuleyi okur", getDocs(collection(bob, "board")));
await no("girissiz kule okunamaz", getDocs(collection(anon, "board")));
await ok("oyuncu avatarini degistirir", updateDoc(doc(alice, "board", "alice"), { avatar: { e: "🐼", c: 0, h: 0 } }));
await no("oyuncu kendine bingo yazamaz", updateDoc(doc(alice, "board", "alice"), { lines: 5, approved: 25, lineTimes: [1], updatedAt: serverTimestamp() }));
await no("oyuncu kaydi bingo ile acamaz", setDoc(doc(bob, "board", "bob"), { name: "Bob", lines: 3 }));
await no("baskasinin kule kaydi", setDoc(doc(bob, "board", "alice"), { name: "Hack" }));
await no("bozuk avatar", updateDoc(doc(alice, "board", "alice"), { avatar: { e: "x".repeat(40), c: 99, h: 0 } }));
const av2 = { e: "🦈", c: 20, h: 15, f: 3, r: 7 };
await ok("yeni avatar (gecisli renk, cerceve, rozet) kaydedilir", updateDoc(doc(alice, "board", "alice"), { avatar: av2 }));
await ok("eski avatar (e, c, h) hala gecerli", updateDoc(doc(alice, "board", "alice"), { avatar: { e: "🦊", c: 3, h: 2 } }));
await no("avatar cerceve aralik disi", updateDoc(doc(alice, "board", "alice"), { avatar: { ...av2, f: 6 } }));
await no("avatar rozet aralik disi", updateDoc(doc(alice, "board", "alice"), { avatar: { ...av2, r: 12 } }));
await no("avatar renk aralik disi", updateDoc(doc(alice, "board", "alice"), { avatar: { ...av2, c: 26 } }));
await no("avatar fazladan alan", updateDoc(doc(alice, "board", "alice"), { avatar: { ...av2, x: 1 } }));
await no("avatar karakter eksik", updateDoc(doc(alice, "board", "alice"), { avatar: { c: 1, h: 1 } }));
await ok("gorevli bingo sayisini yazar", updateDoc(doc(panel, "board", "alice"), { lines: 2, lineTimes: [1000, 2000], approved: 10, updatedAt: serverTimestamp() }));
await no("gorevli avatari degistiremez", updateDoc(doc(panel, "board", "alice"), { avatar: { e: "💩", c: 0, h: 0 } }));
await no("gecersiz bingo sayisi", updateDoc(doc(panel, "board", "alice"), { lines: 6, lineTimes: [], approved: 10, updatedAt: serverTimestamp() }));
await ok("gorevli kaydi olmayan oyuncu icin kule kaydi acar", setDoc(doc(panel, "board", "bob"), { name: "Bob", team: "", lines: 0, lineTimes: [], approved: 1, updatedAt: serverTimestamp() }));
await no("oyuncu baskasini silemez", deleteDoc(doc(alice, "board", "bob")));

console.log("Odul teslimi");
const prize = (db) => ({ givenAt: serverTimestamp(), by: db === panel ? "panel" : "adm", byName: "Ayse" });
await ok("gorevli bingo yapan oyuncuya odul verir", setDoc(doc(panel, "prizes", "alice"), prize(panel)));
await ok("oyuncu odul listesini okur", getDocs(collection(alice, "prizes")));
await no("bingosu olmayana odul verilemez", setDoc(doc(panel, "prizes", "bob"), prize(panel)));
await no("kule kaydi olmayana odul verilemez", setDoc(doc(panel, "prizes", "nobody"), prize(panel)));
await no("oyuncu kendine odul yazamaz", setDoc(doc(alice, "prizes", "alice"), { givenAt: serverTimestamp(), by: "alice" }));
await no("baskasi adina odul kaydi", setDoc(doc(adm, "prizes", "alice"), { givenAt: serverTimestamp(), by: "panel" }));
await no("oyuncu odulu silemez", deleteDoc(doc(alice, "prizes", "alice")));
await ok("gorevli odulu geri alir", deleteDoc(doc(panel, "prizes", "alice")));
await no("girissiz odul listesi okunamaz", getDocs(collection(anon, "prizes")));

console.log("Ekip listesi, odul sayisi, KVKK onayi");
await ok("ayarlara ekip listesi ve odul sayisi", setDoc(doc(panel, "config", "settings"), { eventName: "GGJ", gameOpen: true, openAt: 0, closeAt: 0, prizeCount: 10, teams: ["Pixel", "Bug Hunters"], teamMax: 5 }));
await no("gecersiz odul sayisi", setDoc(doc(panel, "config", "settings"), { eventName: "GGJ", gameOpen: true, prizeCount: -1 }));
await no("gecersiz ekip siniri", setDoc(doc(panel, "config", "settings"), { eventName: "GGJ", gameOpen: true, teamMax: 0 }));
await no("ekip listesi liste olmali", setDoc(doc(panel, "config", "settings"), { eventName: "GGJ", gameOpen: true, teams: "Pixel" }));
await setDoc(doc(panel, "config", "settings"), { eventName: "GGJ", gameOpen: true, openAt: 0, closeAt: 0 });
const kv = mk("kvkk1");
await ok("onay zamaniyla profil", setDoc(doc(kv, "users", "kvkk1"), { ...P, name: "Kvkk Bir", email: "kvkk1@x.com", photoURL: "", instagram: "", createdAt: serverTimestamp(), consentAt: serverTimestamp() }));
const kv2 = mk("kvkk2");
await no("onay zamani sahte olamaz", setDoc(doc(kv2, "users", "kvkk2"), { ...P, name: "Kvkk Iki", email: "kvkk2@x.com", photoURL: "", instagram: "", createdAt: serverTimestamp(), consentAt: new Date(0) }));

console.log("Geri alma");
await no("onaylanmis gorevi geri alma", withdraw(alice, "alice", "g01"));
await ok("reddedilen gorevi geri alma", withdraw(alice, "alice", "g02"));
await ok("yeniden yukleme", submit(alice, "alice", "g02", { claim: { storyShared: true } }));
await ok("videolu gorevi geri alma", withdraw(qr, "qr1", "g03"));
await ok("geri alininca video silinir", deleteObject(sref(st("qr1"), "users/qr1/videos/g03")));

console.log("Moderasyon: engelleme, parmak izi, duyuru");
await setDoc(doc(adm, "staff", "gorevli@x.com"), staffDoc("adm", "reviewer")); // onceki testlerde kaldirilmisti
const blk = (by) => ({ at: serverTimestamp(), by, byName: "Görevli", note: "uygunsuz" });
await ok("oyuncu parmak izi (hash) ile gonderir", submit(bob, "bob", "g05", { claim: { hash: "ab12cd34ef56ab12cd34ef56ab12cd34" } }));
await no("cok uzun hash", submit(alice, "alice", "g05", { claim: { hash: "x".repeat(41) } }));
await no("oyuncu baskasini engelleyemez", setDoc(doc(alice, "blocked", "bob"), blk("alice")));
await no("oyuncu kendini engelleyip acamaz", setDoc(doc(alice, "blocked", "alice"), blk("alice")));
await no("engeli oyuncu silemez", deleteDoc(doc(alice, "blocked", "bob")));
await ok("gorevli engeller", setDoc(doc(rev, "blocked", "dave"), blk("rev")));
await no("engel kaydinda sahte gorevli kimligi", setDoc(doc(rev, "blocked", "erin"), blk("baska")));
await ok("engelli oyuncu kendi engel kaydini okur", getDoc(doc(mk("dave"), "blocked", "dave")));
await no("baskasinin engel kaydini okuma", getDoc(doc(alice, "blocked", "dave")));
await ok("gorevli engel listesini okur", getDocs(collection(rev, "blocked")));
await ok("dave profil", user(mk("dave"), "dave"));
await no("engelli oyuncu gorev gonderemez", submit(mk("dave"), "dave", "g01"));
await ok("gorevli engelli oyuncuyu kuleden gizler", (async () => { await setDoc(doc(mk("dave"), "board", "dave"), { name: "Dave", team: "Pixel" }); await updateDoc(doc(rev, "board", "dave"), { hidden: true }); })());
await no("oyuncu gizliligi kaldiramaz", updateDoc(doc(mk("dave"), "board", "dave"), { hidden: false }));
await no("gorevli gizlemeyle baska alan yazamaz", updateDoc(doc(rev, "board", "dave"), { hidden: true, lines: 5 }));
await ok("gorevli engeli kaldirir", deleteDoc(doc(rev, "blocked", "dave")));
await ok("engel kalkinca gorev gonderir", submit(mk("dave"), "dave", "g01"));
const ann = (extra = {}) => ({ text: "Odul masasi 17.00'de", active: true, at: serverTimestamp(), byName: "Yönetim", ...extra });
await ok("yonetici duyuru yazar", setDoc(doc(adm, "config", "announce"), ann()));
await ok("giris yapan herkes duyuruyu okur", getDoc(doc(alice, "config", "announce")));
await no("girissiz duyuru okunamaz", getDoc(doc(anon, "config", "announce")));
await no("oyuncu duyuru yazamaz", setDoc(doc(alice, "config", "announce"), ann()));
await no("gorevli (yonetici degil) duyuru yazamaz", setDoc(doc(rev, "config", "announce"), ann()));
await no("cok uzun duyuru", setDoc(doc(adm, "config", "announce"), ann({ text: "x".repeat(301) })));
await no("duyuruda fazladan alan", setDoc(doc(adm, "config", "announce"), ann({ link: "x" })));
await no("duyuru zamani sahte olamaz", setDoc(doc(adm, "config", "announce"), ann({ at: new Date(0) })));
await ok("yonetici duyuruyu kaldirir", setDoc(doc(adm, "config", "announce"), ann({ text: "", active: false })));

console.log("Oyun kapali");
await setDoc(doc(adm, "config", "settings"), { eventName: "GGJ", gameOpen: false, openAt: 0, closeAt: 0 });
await no("kapaliyken yukleme", submit(bob, "bob", "g01"));
await no("kapaliyken geri alma", withdraw(alice, "alice", "g02"));
await setDoc(doc(adm, "config", "settings"), { eventName: "GGJ", gameOpen: true, openAt: 0, closeAt: Date.now() - 1000 });
await no("sure dolunca yukleme", submit(bob, "bob", "g01"));
await setDoc(doc(adm, "config", "settings"), { eventName: "GGJ", gameOpen: true, openAt: 0, closeAt: 0 });
await ok("acilinca yukleme", submit(bob, "bob", "g01"));

await env.cleanup();
console.log(`\n${n} guvenlik testi gecti.`);

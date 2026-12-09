// Yerel test: Auth emulatorunde ortak yonetim hesabini (kullanici adi + sifre) olusturur.
// Sifre: .env.emulator.local > EMULATOR_PANEL_PASSWORD, yoksa .env.emulator'daki test sifresi.
// Hesap varsa sifresi bu degere esitlenir (yerelde sifre dosyadan gelir).
import { readFileSync, existsSync } from "node:fs";

// .env.emulator.local (git disi) varsa ondaki degerler once gelir: kendi yerel sifrenizi oraya yazin.
const env = (existsSync(".env.emulator.local") ? readFileSync(".env.emulator.local", "utf8") + "\n" : "") + readFileSync(".env.emulator", "utf8");
const get = (k) => (env.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1] || "").trim();
const username = get("VITE_ADMIN_USERNAME").toLowerCase().replace(/[^a-z0-9._-]/g, "") || "gglabakdeniz";
const email = `${username}@panel.gglabakdeniz.com`;
const password = get("EMULATOR_PANEL_PASSWORD");
const base = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
try {
  const r = await fetch(`${base}/accounts:signUp?key=${get("VITE_FIREBASE_API_KEY") || "demo-key"}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password, displayName: "GG Lab Yönetim", returnSecureToken: false }),
  });
  const j = await r.json();
  if (r.ok) console.log(`Emulator yonetim hesabi olusturuldu: ${username} (sifre: .env.emulator > EMULATOR_PANEL_PASSWORD)`);
  else if (j.error?.message === "EMAIL_EXISTS") {
    const pbase = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${get("VITE_FIREBASE_PROJECT_ID") || "demo-ggj-bingo"}`;
    const h = { "content-type": "application/json", authorization: "Bearer owner" };
    const look = await (await fetch(`${pbase}/accounts:lookup`, { method: "POST", headers: h, body: JSON.stringify({ email: [email] }) })).json();
    const localId = look.users?.[0]?.localId;
    const u = localId && await fetch(`${pbase}/accounts:update`, { method: "POST", headers: h, body: JSON.stringify({ localId, password }) });
    console.log(u?.ok ? `Emulator yonetim hesabi: ${username} (sifre dosyadan guncellendi)` : "Emulator sifresi guncellenemedi.");
  }
  else console.log("Emulator hesabi olusturulamadi:", j.error?.message);
} catch {
  console.log("Auth emulatoru calismiyor; once `npm run emulators`. (Yonetim hesabi olusturulmadi.)");
}

// Kart ve ayarlar: emulator bos acilirsa Akdeniz GGJ kartinin 25 gorevi ve varsayilan ayarlar yazilir.
// Var olan belgelere dokunulmaz (panelden yaptiginiz degisiklikler korunur).
const { DEFAULT_TASKS } = await import("../src/tasks.js");
const SETTINGS = {
  eventName: "Akdeniz GGJ BINGO", eventInfo: "Global Game Jam · Akdeniz Üniversitesi", igTag: "@akdenizgamejam",
  gameOpen: true, openAt: 0, closeAt: 0, columns: false, winnersCount: 10,
};
const project = get("VITE_FIREBASE_PROJECT_ID") || "demo-ggj-bingo";
const fsBase = `http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents`;
const val = (v) => typeof v === "boolean" ? { booleanValue: v }
  : Number.isInteger(v) ? { integerValue: String(v) }
  : typeof v === "number" ? { doubleValue: v } : { stringValue: String(v) };
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
async function createIfMissing(path, data) {
  const r = await fetch(`${fsBase}/${path}?currentDocument.exists=false`, {
    method: "PATCH", headers: { "content-type": "application/json", authorization: "Bearer owner" },
    body: JSON.stringify({ fields: fields(data) }),
  });
  return r.ok;
}
try {
  let made = 0;
  for (const { id, ...t } of DEFAULT_TASKS) if (await createIfMissing(`squares/${id}`, t)) made++;
  const s = await createIfMissing("config/settings", SETTINGS);
  console.log(made || s ? `Emulator karti hazir: ${made} gorev${s ? " + ayarlar" : ""} yazildi.` : "Emulator karti zaten var.");
} catch {
  console.log("Firestore emulatoru calismiyor; kart yuklenmedi.");
}

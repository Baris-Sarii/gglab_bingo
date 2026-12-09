// firestore/storage.rules.template -> firestore.rules + storage.rules
// Yerlestirilenler: ortak yonetim hesabinin kullanici adi (VITE_ADMIN_USERNAME) ve istege bagli Google
// yonetici e-postalari (VITE_ADMIN_EMAILS). Sifre hicbir dosyaya yazilmaz; Firebase Authentication'da durur.
// Kullanim: node scripts/build-rules.mjs [eposta1,eposta2|-] [kullaniciadi]   (arguman yoksa .env)
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const env = existsSync(".env") ? readFileSync(".env", "utf8") : "";
const fromEnv = (k) => (env.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1] || "").trim();

let rawEmails = process.argv[2] ?? (process.env.ADMIN_EMAILS || fromEnv("VITE_ADMIN_EMAILS"));
if (rawEmails === "-") rawEmails = "";
const rawUser = process.argv[3] ?? (process.env.ADMIN_USERNAME || fromEnv("VITE_ADMIN_USERNAME"));

// src/firebase.js ile ayni donusum
export const PANEL_DOMAIN = "panel.gglabakdeniz.com";
const username = String(rawUser || "").toLowerCase().replace(/[^a-z0-9._-]/g, "");
if (username.length < 3) {
  console.error("Yonetim kullanici adi yok. .env icine VITE_ADMIN_USERNAME=gglabakdeniz gibi yazin.");
  process.exit(1);
}
const panelEmail = `${username}@${PANEL_DOMAIN}`;

const emails = rawEmails.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
for (const e of emails) {
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e)) { console.error("Gecersiz e-posta:", e); process.exit(1); }
}
const list = "[" + emails.map((e) => `'${e}'`).join(", ") + "]";
for (const name of ["firestore", "storage"]) {
  const out = readFileSync(`${name}.rules.template`, "utf8")
    .replaceAll("__ADMIN_EMAILS__", list)
    .replaceAll("__PANEL_EMAIL__", panelEmail);
  writeFileSync(`${name}.rules`, out);
}
console.log(`firestore.rules ve storage.rules yazildi. Yonetim hesabi: ${panelEmail}` + (emails.length ? ` · Google yoneticiler: ${emails.join(", ")}` : ""));

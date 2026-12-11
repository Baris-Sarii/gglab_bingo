// YALNIZCA EMULATOR: 70 sahte oyuncu (2-5 kisilik ekipler), rastgele avatar ve onayli gorevlerle kuleyi doldurur.
// Kullanim: node scripts/simulate-70.mjs        (ekle / yenile)
//           node scripts/simulate-70.mjs --sil  (sahte oyunculari kaldir)
import { DEFAULT_TASKS } from "../src/tasks.js";
import { AV_FACES as FACES } from "../src/components/avatarData.js";
import { towerProgress, bingoLines } from "../src/logic.js";

const PROJECT = "demo-ggj-bingo";
const BASE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const H = { "content-type": "application/json", authorization: "Bearer owner" };
const N = 70;
const FIRST = ["Ayşe", "Mehmet", "Zeynep", "Can", "Elif", "Emre", "Deniz", "Burak", "Selin", "Mert", "Ece", "Kaan", "Defne", "Arda", "İrem", "Onur", "Melis", "Yusuf", "Nazlı", "Ege", "Buse", "Tolga", "Damla", "Barış", "Ceren"];
const LAST = ["Yılmaz", "Kaya", "Demir", "Şahin", "Çelik", "Arslan", "Doğan", "Kılıç", "Aydın", "Öztürk", "Koç", "Kurt", "Aksoy", "Polat", "Erdem"];
const TEAMS = ["Pixel Pirates", "Bug Hunters", "Null Pointers", "Kahve Motoru", "Render Ninjas", "Akdeniz Devs", "Lag Lords", "Sprite Club", "Byte Me", "Game Over", "Shader Sisters", "Antalya Arcade", "Low Poly", "Jam Hamsters", "Ctrl Z", "Frame Drop", "Boss Fight", "Respawn"];

let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const val = (v) => {
  if (v === null) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  if (typeof v === "boolean") return { booleanValue: v };
  if (Number.isInteger(v)) return { integerValue: String(v) };
  if (typeof v === "number") return { doubleValue: v };
  if (typeof v === "object") return { mapValue: { fields: fields(v) } };
  return { stringValue: String(v) };
};
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
const name = (p) => `projects/${PROJECT}/databases/(default)/documents/${p}`;

async function commit(writes) {
  for (let i = 0; i < writes.length; i += 400) {
    const r = await fetch(`${BASE}:commit`, { method: "POST", headers: H, body: JSON.stringify({ writes: writes.slice(i, i + 400) }) });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  }
}

const ids = Array.from({ length: N }, (_, i) => `sim${String(i + 1).padStart(2, "0")}`);

if (process.argv.includes("--sil")) {
  const w = [];
  for (const id of ids) {
    w.push({ delete: name(`board/${id}`) }, { delete: name(`users/${id}`) });
    for (const t of DEFAULT_TASKS) w.push({ delete: name(`users/${id}/claims/${t.id}`) });
  }
  await commit(w);
  console.log(`${N} sahte oyuncu silindi.`);
  process.exit(0);
}

// Ekipler: 2-5 kisi, toplam 70
const teams = [];
let left = N, ti = 0;
while (left > 0) {
  let size = 2 + Math.floor(rnd() * 4);
  if (left - size === 1) size += 1;
  size = Math.min(size, left);
  teams.push({ name: TEAMS[ti++ % TEAMS.length], size });
  left -= size;
}
const teamOf = teams.flatMap((t) => Array(t.size).fill(t.name));

const squares = DEFAULT_TASKS.map(({ id, order }) => ({ id, order }));
const start = Date.now() - 6 * 3600_000;
const writes = [];
let floors = Array(8).fill(0);
ids.forEach((id, i) => {
  const nm = `${pick(FIRST)} ${pick(LAST)}`;
  const team = teamOf[i];
  const r = (n) => Math.floor(rnd() * n);
  const avatar = { e: FACES[r(FACES.length)], c: r(26), h: rnd() < 0.3 ? 0 : r(20), f: r(6), r: rnd() < 0.5 ? 0 : r(12) };
  // oyuncunun hizi: cogu orta, birkaci cok hizli
  const skill = rnd() ** 1.6;
  const doneCount = Math.round(4 + skill * 21);
  // oyuncular hat kovalar: rastgele hatlari sirayla doldur, kalanini rastgele gorevlerle tamamla
  const lineOrder = bingoLines(25).sort(() => rnd() - 0.5);
  const seen = new Set();
  const order = [];
  for (const l of lineOrder) for (const i of l) if (!seen.has(i)) { seen.add(i); order.push(squares[i]); }
  for (const s of [...squares].sort(() => rnd() - 0.5)) if (!seen.has(s.order)) { seen.add(s.order); order.push(s); }
  const claims = {};
  order.slice(0, doneCount).forEach((s, k) => {
    const ms = start + Math.floor((k + 1) * (6 * 3600_000 / (doneCount + 2)) * (0.6 + rnd() * 0.8));
    const status = rnd() < 0.85 ? "approved" : "pending";
    claims[s.id] = { status, ms };
    writes.push({ update: { name: name(`users/${id}/claims/${s.id}`), fields: fields({
      status, createdAt: new Date(ms), media: "none", byStaff: true, reviewerName: "Simülasyon",
    }) } });
  });
  const p = towerProgress(squares, claims, (c) => c.ms);
  floors[Math.min(7, p.lines)]++;
  writes.push({ update: { name: name(`users/${id}`), fields: fields({ name: nm, firstName: nm.split(" ")[0], lastName: nm.split(" ").slice(1).join(" ") || "Sim", nick: nm.split(" ")[0] + (i % 100), team, email: "", photoURL: "", instagram: "", createdAt: new Date(start) }) } });
  writes.push({ update: { name: name(`board/${id}`), fields: fields({ name: nm.split(" ")[0] + (i % 100), team, avatar, lines: p.lines, lineTimes: p.lineTimes, approved: p.approved, updatedAt: new Date() }) } });
});

try {
  await commit(writes);
} catch (e) {
  console.error("Emulator'e yazilamadi (npm run emulators acik mi?):", e.message);
  process.exit(1);
}
console.log(`${N} sahte oyuncu, ${teams.length} ekip (${teams.map((t) => t.size).join("+")}) yazildi.`);
console.log("Katlara dagilim (0=baslangic):", floors.map((n, k) => `${k}:${n}`).join("  "));

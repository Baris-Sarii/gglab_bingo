// Saf (Firebase'siz) oyun mantigi: Node'da test edilebilsin diye ayri dosya.

// Kart sayisina gore kolon sayisi: 25 -> 5, 16 -> 4, 9 -> 3
export function gridCols(n) {
  return Math.max(2, Math.ceil(Math.sqrt(n)));
}

// Bingo sayilan cizgiler (kart indeksleri).
// Kural: "Soldan saga 5'li bir hatti duz veya capraz olarak tamamla" -> satirlar + iki capraz.
// columns=true ise sutunlar da sayilir (ayarlardan acilir).
export function bingoLines(n, { columns = false } = {}) {
  if (n < 2) return [];
  const cols = gridCols(n);
  const rows = Math.ceil(n / cols);
  const lines = [];
  for (let r = 0; r < rows; r++) {
    const l = [];
    for (let c = 0; c < cols; c++) if (r * cols + c < n) l.push(r * cols + c);
    if (l.length === cols) lines.push(l);
  }
  if (columns) {
    for (let c = 0; c < cols; c++) {
      const l = [];
      for (let r = 0; r < rows; r++) if (r * cols + c < n) l.push(r * cols + c);
      if (l.length === rows) lines.push(l);
    }
  }
  if (n === cols * cols) {
    lines.push(Array.from({ length: cols }, (_, i) => i * cols + i));
    lines.push(Array.from({ length: cols }, (_, i) => i * cols + (cols - 1 - i)));
  }
  return lines;
}

// Bir gorev "dolu" sayilir mi? Reddedilenler bos sayilir. approvedOnly: yalnizca onaylananlar.
export function isFilled(claim, approvedOnly = false) {
  if (!claim) return false;
  return approvedOnly ? claim.status === "approved" : claim.status !== "rejected";
}

// squares: siralanmis gorevler, claims: {squareId: claim}
export function findBingos(squares, claims, opts = {}) {
  const filled = squares.map((s) => isFilled(claims[s.id], opts.approvedOnly));
  return bingoLines(squares.length, opts).filter((l) => l.every((i) => filled[i]));
}

// Bingoya en az kac gorev kaldi (bingo varsa 0, cizgi yoksa null)
export function cardsToBingo(squares, claims, opts = {}) {
  const filled = squares.map((s) => isFilled(claims[s.id], opts.approvedOnly));
  const lines = bingoLines(squares.length, opts);
  if (!lines.length) return null;
  return Math.min(...lines.map((l) => l.filter((i) => !filled[i]).length));
}

// Ilk bingonun zamani (ms): tamamlanan cizgiler icinde, cizginin son gorevinin zamani en erken olan.
// getMs: claim -> ms. Bingo yoksa null.
export function firstBingoAt(squares, claims, getMs, opts = {}) {
  let best = null;
  for (const line of findBingos(squares, claims, opts)) {
    let max = 0;
    for (const i of line) {
      const m = getMs(claims[squares[i].id]);
      if (!m) { max = Infinity; break; } // sunucu saati henuz yazilmadi
      max = Math.max(max, m);
    }
    if (max !== Infinity && (best === null || max < best)) best = max;
  }
  return best;
}

// Oyun su an oynanabilir mi? (elle ac/kapa + opsiyonel baslangic/bitis zamani, ms)
export function isGameOpen(settings, now = Date.now()) {
  if (!settings.gameOpen) return false;
  if (settings.openAt && now < settings.openAt) return false;
  if (settings.closeAt && now >= settings.closeAt) return false;
  return true;
}

// Puan: onaylanan gorev 100, bekleyen 50 (yonetim CSV/siralama icin; oyuncu ekraninda gosterilmez).
export function score(claims) {
  let s = 0;
  for (const c of Object.values(claims)) {
    if (c.status === "approved") s += 100;
    else if (c.status === "pending") s += 50;
  }
  return s;
}
export const pad4 = (n) => String(Math.min(9999, Math.max(0, n))).padStart(4, "0");

// Video baglantisi: yalnizca http(s)
export function cleanUrl(input) {
  const v = String(input || "").trim();
  if (!v) return "";
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href.slice(0, 500) : null;
  } catch { return null; }
}

export function cleanInstagram(input) {
  return String(input || "").trim().replace(/^@+/, "").replace(/[^A-Za-z0-9._]/g, "").slice(0, 30);
}

// Yonetici paneli: her oyuncu icin ozet satiri
// users: [{uid, name, ...}], claimsByUser: {uid: {squareId: claim}}
export function scoreboard(users, claimsByUser, squares, getMs, opts = {}) {
  return users.map((u) => {
    const claims = claimsByUser[u.uid] || {};
    const vals = squares.map((s) => claims[s.id]).filter(Boolean);
    const approved = vals.filter((c) => c.status === "approved").length;
    const pending = vals.filter((c) => c.status === "pending").length;
    const rejected = vals.filter((c) => c.status === "rejected").length;
    const bingoAt = firstBingoAt(squares, claims, getMs, opts);
    const verifiedAt = firstBingoAt(squares, claims, getMs, { ...opts, approvedOnly: true });
    return { ...u, approved, pending, rejected, filled: approved + pending, bingoAt, verifiedAt, score: score(claims) };
  }).sort((a, b) =>
    (a.verifiedAt ?? Infinity) - (b.verifiedAt ?? Infinity)
    || (a.bingoAt ?? Infinity) - (b.bingoAt ?? Infinity)
    || b.approved - a.approved
    || b.filled - a.filled
    || String(a.name).localeCompare(String(b.name), "tr"));
}

// Kazananlar: onayli bingosu olanlar, onayli bingo zamanina gore
export function winners(rows, count = 10) {
  return rows.filter((r) => r.verifiedAt != null)
    .sort((a, b) => a.verifiedAt - b.verifiedAt)
    .slice(0, count);
}

// CSV (Excel Turkce karakterler icin BOM ile)
export function toCsv(rows) {
  const esc = (v) => {
    const s = String(v ?? "");
    return /[",;\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"` : s;
  };
  return "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}

// ---- Bingo Kulesi ----
// Her onayli bingo hatti = kulede bir kat. Hattin zamani: hattaki son gorevin gonderilme zamani
// (gorevli onayi gecikse bile oyuncu haksizliga ugramasin). lineTimes: artan sirada.
// Kule 5 katli: Baslangic + 1..5. kat. 5. bingodan sonrakiler kat eklemez.
export const TOWER_TOP = 5;

export function towerProgress(squares, claims, getMs, opts = {}) {
  const lines = findBingos(squares, claims, { ...opts, approvedOnly: true });
  const lineTimes = lines.map((line) => Math.max(...line.map((i) => getMs(claims[squares[i].id]) || 0)))
    .sort((a, b) => a - b).slice(0, TOWER_TOP);
  const approved = squares.filter((s) => claims[s.id]?.status === "approved").length;
  return { lines: lineTimes.length, lineTimes, approved };
}

// Kat sayisi: en fazla 5 (kartta daha az hat varsa o kadar)
export const towerFloors = (n, opts = {}) => Math.min(TOWER_TOP, bingoLines(n, opts).length);

// Siralama: cok bingo once; esitse o sayiya daha erken ulasan once; sonra onayli gorev, sonra ad.
export function rankTower(entries) {
  const reach = (e) => (e.lines > 0 ? e.lineTimes?.[e.lines - 1] ?? Infinity : Infinity);
  return [...entries].sort((a, b) => (b.lines || 0) - (a.lines || 0)
    || reach(a) - reach(b)
    || (b.approved || 0) - (a.approved || 0)
    || String(a.name || "").localeCompare(String(b.name || ""), "tr"));
}

// Onay kuyrugu onceligi: bu gonderi onaylaninca oyuncu bingo yapiyor mu?
// 2 = oyuncunun ILK bingosu, 1 = yeni bir bingo daha, 0 = bingo tamamlamaz.
// squares: sirali gorev listesi, userClaims: { gorevId: claim }
export function reviewPriority(sqId, squares, userClaims, opts = {}) {
  const idx = squares.findIndex((s) => s.id === sqId);
  if (idx < 0) return 0;
  const ok = (i) => userClaims?.[squares[i]?.id]?.status === "approved";
  const lines = bingoLines(squares.length, opts);
  const completes = lines.some((l) => l.includes(idx) && l.every((i) => i === idx || ok(i)));
  if (!completes) return 0;
  const hasBingo = lines.some((l) => l.every(ok));
  return hasBingo ? 1 : 2;
}

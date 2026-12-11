// Saf oyun mantigi testleri: node test/unit.mjs
import * as AV from "../src/components/avatarData.js";
import assert from "node:assert/strict";
import { isProfane, hasLinkOrContact } from "../src/moderation.js";
import {
  bingoLines, findBingos, cardsToBingo, firstBingoAt, isGameOpen, score, pad4,
  cleanUrl, cleanInstagram, scoreboard, winners, toCsv, gridCols, towerProgress, towerFloors, rankTower, reviewPriority,
} from "../src/logic.js";
import { DEFAULT_TASKS, kindOf, needsImage } from "../src/tasks.js";

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("  ✓", name); };
const sq = Array.from({ length: 25 }, (_, i) => ({ id: `g${String(i + 1).padStart(2, "0")}` }));
const C = (status, ms) => ({ status, createdAt: { toMillis: () => ms } });
const ms = (c) => c?.createdAt?.toMillis?.() ?? null;
const fill = (idx, status = "pending", base = 1000) => Object.fromEntries(idx.map((i, k) => [sq[i].id, C(status, base + k)]));

t("25 gorevde 7 hat: 5 satir + 2 capraz", () => {
  const l = bingoLines(25);
  assert.equal(l.length, 7);
  assert.deepEqual(l[0], [0, 1, 2, 3, 4]);
  assert.deepEqual(l[5], [0, 6, 12, 18, 24]);
  assert.deepEqual(l[6], [4, 8, 12, 16, 20]);
});
t("sutunlar ayarla acilir", () => assert.equal(bingoLines(25, { columns: true }).length, 12));
t("sutun varsayilan olarak bingo degil", () => {
  assert.equal(findBingos(sq, fill([0, 5, 10, 15, 20])).length, 0);
  assert.equal(findBingos(sq, fill([0, 5, 10, 15, 20]), { columns: true }).length, 1);
});
t("satir bingo", () => assert.equal(findBingos(sq, fill([5, 6, 7, 8, 9])).length, 1));
t("capraz bingo", () => assert.equal(findBingos(sq, fill([4, 8, 12, 16, 20])).length, 1));
t("reddedilen gorev hatti bozar", () => {
  const c = fill([0, 1, 2, 3, 4]); c.g03 = C("rejected", 5);
  assert.equal(findBingos(sq, c).length, 0);
  assert.equal(cardsToBingo(sq, c), 1);
});
t("approvedOnly: bekleyen sayilmaz", () => {
  const c = fill([0, 1, 2, 3, 4], "approved"); c.g05 = C("pending", 9);
  assert.equal(findBingos(sq, c).length, 1);
  assert.equal(findBingos(sq, c, { approvedOnly: true }).length, 0);
});
t("cardsToBingo bos kartta 5", () => assert.equal(cardsToBingo(sq, {}), 5));
t("firstBingoAt en erken tamamlanan hat", () => {
  const c = { ...fill([0, 1, 2, 3, 4], "pending", 5000), ...fill([4, 8, 12, 16, 20], "pending", 100) };
  // capraz: g05 hem satirda hem caprazda; caprazin son zamani g05'in zamani olur
  const row = Math.max(...[0, 1, 2, 3, 4].map((i) => ms(c[sq[i].id])));
  const diag = Math.max(...[4, 8, 12, 16, 20].map((i) => ms(c[sq[i].id])));
  assert.equal(firstBingoAt(sq, c, ms), Math.min(row, diag));
  assert.equal(firstBingoAt(sq, {}, ms), null);
});
t("isGameOpen", () => {
  assert.equal(isGameOpen({ gameOpen: false }), false);
  assert.equal(isGameOpen({ gameOpen: true, openAt: 2000 }, 1000), false);
  assert.equal(isGameOpen({ gameOpen: true, closeAt: 2000 }, 2000), false);
  assert.equal(isGameOpen({ gameOpen: true, openAt: 1, closeAt: 3 }, 2), true);
});
t("skor ve pad4", () => {
  assert.equal(score({ a: C("approved"), b: C("pending"), c: C("rejected") }), 150);
  assert.equal(pad4(150), "0150");
  assert.equal(pad4(123456), "9999");
});
t("cleanUrl", () => {
  assert.equal(cleanUrl(""), "");
  assert.equal(cleanUrl(" https://youtu.be/x "), "https://youtu.be/x");
  assert.equal(cleanUrl("javascript:alert(1)"), null);
  assert.equal(cleanUrl("not a url"), null);
});
t("cleanInstagram", () => {
  assert.equal(cleanInstagram("@@gg.lab_01 "), "gg.lab_01");
  assert.equal(cleanInstagram("a b<c>"), "abc");
});
t("scoreboard ve kazananlar: onayli bingo once", () => {
  const users = [{ uid: "a", name: "Ayşe" }, { uid: "b", name: "Bora" }, { uid: "c", name: "Can" }];
  const by = {
    a: fill([0, 1, 2, 3, 4], "pending", 10),   // erken ama onaysiz
    b: fill([5, 6, 7, 8, 9], "approved", 50),  // onayli
    c: fill([0, 6, 12, 18, 24], "approved", 30), // daha erken onayli capraz
  };
  const rows = scoreboard(users, by, sq, ms);
  assert.deepEqual(rows.map((r) => r.uid), ["c", "b", "a"]);
  assert.deepEqual(winners(rows).map((r) => r.uid), ["c", "b"]);
  assert.equal(rows[2].pending, 5);
});
t("CSV: BOM, tirnak ve formul enjeksiyonu", () => {
  const s = toCsv([["a,b", '"x"', "=SUM(1)", "Şule"]]);
  assert.ok(s.startsWith("\uFEFF"));
  assert.ok(s.includes('"a,b"') && s.includes('"""x"""') && s.includes(`"'=SUM(1)"`) && s.includes("Şule"));
});
t("varsayilan kart: 25 gorev, 11 SARI, 5x5", () => {
  assert.equal(DEFAULT_TASKS.length, 25);
  assert.equal(gridCols(25), 5);
  assert.equal(DEFAULT_TASKS.filter((x) => x.story).length, 11);
  assert.equal(new Set(DEFAULT_TASKS.map((x) => x.id)).size, 25);
  for (const x of DEFAULT_TASKS) assert.ok(x.title.length <= 28 && x.text && ["none", "photo", "shot", "video"].includes(x.kind));
  // kanit yalnizca gorev metni istiyorsa: 5 kanitsiz (gorevli bakar), 6 video, 14 fotograf/ekran goruntusu
  const by = (k) => DEFAULT_TASKS.filter((x) => x.kind === k).map((x) => x.order + 1);
  assert.deepEqual(by("none"), [5, 7, 14, 18, 21]);
  assert.deepEqual(by("video"), [2, 8, 9, 15, 16, 25]);
  assert.equal(DEFAULT_TASKS.filter((x) => needsImage(x)).length, 14);
  assert.equal(kindOf({}), "photo");
  assert.equal(kindOf({ kind: "tuhaf" }), "photo");
  // SARI (story) kutular, yeni dizilimde (1-tabanli)
  assert.deepEqual(DEFAULT_TASKS.filter((x) => x.story).map((x) => x.order + 1), [3, 5, 6, 10, 11, 12, 13, 17, 19, 24, 25]);
});
console.log(`\n${n} birim testi gecti.`);t("kule: onayli hat = kat, zaman = hattin son gonderimi", () => {
  const sq = Array.from({ length: 25 }, (_, i) => ({ id: "s" + i }));
  const cl = {};
  const put = (i, status, ms) => { cl["s" + i] = { status, ms }; };
  [0, 1, 2, 3, 4].forEach((i) => put(i, "approved", 100 + i));      // 1. satir, son gonderim 104
  [0, 6, 12, 18, 24].forEach((i) => put(i, "approved", 50 + i));    // capraz, son gonderim 74 (s0 = 50 uzerine yazar)
  put(5, "pending", 1); [7, 8, 9].forEach((i) => put(i, "approved", 300)); // 2. satir bekleyenle -> sayilmaz
  const p = towerProgress(sq, cl, (c) => c.ms);
  assert.equal(p.lines, 2);
  assert.deepEqual(p.lineTimes, [74, 104]);
  assert.equal(p.approved, 12);
  assert.equal(towerFloors(25), 5);
  // 7 hattin hepsi onayli olsa bile kule 5. katta durur
  const all = Object.fromEntries(sq.map((s) => [s.id, { status: "approved", ms: 1 }]));
  assert.equal(towerProgress(sq, all, (c) => c.ms).lines, 5);
  assert.equal(towerProgress(sq, all, (c) => c.ms).lineTimes.length, 5);
  assert.equal(towerFloors(25, { columns: true }), 5);
});
t("kule siralamasi: cok bingo, sonra erken ulasan", () => {
  const r = rankTower([
    { name: "C", lines: 1, lineTimes: [500], approved: 9 },
    { name: "A", lines: 2, lineTimes: [100, 900], approved: 10 },
    { name: "B", lines: 2, lineTimes: [300, 400], approved: 10 },
    { name: "D", lines: 0, lineTimes: [], approved: 12 },
    { name: "E", lines: 1, lineTimes: [200], approved: 5 },
  ]).map((x) => x.name);
  assert.deepEqual(r, ["B", "A", "E", "C", "D"]);
});
t("onay kuyrugu: bingo tamamlayan gonderi one cikar", () => {
  const sq = Array.from({ length: 25 }, (_, i) => ({ id: "s" + i }));
  const cl = { s0: { status: "approved" }, s1: { status: "approved" }, s2: { status: "approved" }, s3: { status: "approved" }, s4: { status: "pending" }, s9: { status: "pending" } };
  assert.equal(reviewPriority("s4", sq, cl), 2); // ilk bingo
  assert.equal(reviewPriority("s9", sq, cl), 0); // hat tamamlamaz
  for (const i of [5, 6, 7, 8]) cl["s" + i] = { status: "approved" };
  cl.s4.status = "approved";
  assert.equal(reviewPriority("s9", sq, cl), 1); // ikinci bingo
  assert.equal(reviewPriority("s20", sq, {}), 0);
  assert.equal(reviewPriority("yok", sq, cl), 0);
});
t("avatar: sinirlar kurallarla ayni, eski avatarlar gecerli, rastgele hep gecerli", () => {
  // firestore.rules.template avatarOk ile ayni olmali
  assert.deepEqual(AV.AV_LIMITS, { c: 26, h: 20, f: 6, r: 12 });
  assert.ok(AV.validAvatar({ e: "🦊", c: 11, h: 9 }));
  assert.ok(!AV.validAvatar({ e: "🦊", c: 26, h: 0 }));
  assert.ok(!AV.validAvatar({ e: "x", c: 0, h: 0 }));
  for (let i = 0; i < 200; i++) assert.ok(AV.validAvatar(AV.randomAvatar()));
  assert.equal(AV.AV_FACES.slice(0, 16).join(""), "🦊🐱🐼🐸🐙🦉🐧🦄🐲🤖👾👽🐵🐯🐨🦖");
});
t("varsayilan kart: 12 hattin her birinde her tur (gorevli, gorsel, video) ve en az 2 story", () => {
  assert.equal(DEFAULT_TASKS.length, 25);
  const cls = (sq) => (kindOf(sq) === "none" ? "none" : kindOf(sq) === "video" ? "video" : "img");
  const lines = [];
  for (let r = 0; r < 5; r++) lines.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
  for (let c = 0; c < 5; c++) lines.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
  lines.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
  for (const l of lines) {
    const ts = l.map((i) => DEFAULT_TASKS[i]);
    for (const k of ["none", "img", "video"]) assert.ok(ts.some((x) => cls(x) === k), `hat ${l} : ${k} yok`);
    assert.ok(ts.filter((x) => x.story).length >= 2, `hat ${l} : 2'den az story`);
  }
  assert.equal(bingoLines(25, { columns: true }).length, 12);
});
t("uygunsuz ifade filtresi: kotulari yakalar, masum kelimeleri engellemez", () => {
  for (const x of ["siktir git", "S1kt1r", "AMK", "orospu cocugu", "fuck you", "sh1t", "Nigga", "porno", "siiiktir", "s i k t i r", "Yarrak"]) assert.ok(isProfane(x), x);
  for (const x of ["Sikici", "Amina", "Amca", "Ayşe Yılmaz", "Sıkıntı", "Pixel Pirates", "Bug Hunters", "Shiitake", "Class", "Assistant", "Dickson", "Cunta", "Akdeniz GGJ", "Serkan", "Kankalar"]) assert.ok(!isProfane(x), x);
  assert.ok(hasLinkOrContact("www.site.com") && hasLinkOrContact("ali@x.com") && hasLinkOrContact("05321234567"));
  assert.ok(!hasLinkOrContact("Pixel Pirates 2") && !hasLinkOrContact("masa 12"));
});
console.log(`
${n} birim testi gecti.`);

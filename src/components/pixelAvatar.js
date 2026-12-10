// Piksel sanati avatar: 16x16 izgarada katmanlar (GG Lab'e ozel, harici varlik yok).
// Veri (v:2): s ten, hs sac modeli, hc sac rengi, e gozler, m agiz, g gozluk/maske, h aksesuar, t tisort, b arka plan
// Katman sembolleri: . bos, K kontur, W beyaz, S ten, s ten golgesi, H sac, h sac golgesi, T tisort, t tisort golgesi,
// R kirmizi, Y sari, B mavi, D koyu, P mor, O turuncu, G gri

export const SKINS = ["#ffdbac", "#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#5c3a1e", "#8fd694", "#9ab8ff"];
export const SKIN_NAMES = ["Açık", "Buğday", "Bal", "Esmer", "Kahve", "Koyu", "Yeşil uzaylı", "Mavi uzaylı"];
export const HAIR_COLORS = ["#1b1b1f", "#4a2c1a", "#8b5a2b", "#e3c16f", "#e8e8ee", "#c0392b", "#ff7ab6", "#4d7cff", "#3ddc97", "#8b5cf6"];
export const PALETTE = ["#f47c20", "#ffa24d", "#4d7cff", "#8b5cf6", "#22c55e", "#ef4444", "#06b6d4", "#ec4899", "#eab308", "#14b8a6", "#64748b", "#10214d"];
const FIXED = { K: "#14141c", W: "#ffffff", R: "#e5484d", Y: "#ffd23f", B: "#3b82f6", D: "#2b2d42", P: "#a855f7", O: "#f97316", G: "#9ca3af" };

const BASE = [
  "................",
  "................",
  "................",
  ".....KKKKKK.....",
  "....KSSSSSSK....",
  "...KSSSSSSSSK...",
  "...KSSSSSSSSK...",
  "...KSSSSSSSSK...",
  "...KSSSSSSSSK...",
  "...KSSSSSSSSK...",
  "....KSSSSSSK....",
  ".....KKssKK.....",
  "......KssK......",
  "...KKTTTTTTKK...",
  "..KTTTTttTTTTK..",
  "..KTTTTttTTTTK..",
];

// [ad, {satir: "16 karakter"}]
export const HAIRS = [
  ["Kel", {}],
  ["Kısa", { 3: ".....HHHHHH.....", 4: "....HHHHHHHH....", 5: "...KHSSSSSSHK..." }],
  ["Uzun", { 2: "......HHHH......", 3: ".....HHHHHH.....", 4: "....HHHHHHHH....", 5: "...HHSSSSSSHH...", 6: "..HH........HH..", 7: "..HH........HH..", 8: "..HH........HH..", 9: "..HH........HH..", 10: "..HH........HH..", 11: "..HH........HH..", 12: "..HH........HH.." }],
  ["Kabarık", { 1: ".....HHHHHH.....", 2: "...HHHHHHHHHH...", 3: "..HHHHHHHHHHHH..", 4: "..HHHHhHHhHHHH..", 5: "..HHSSSSSSSSHH..", 6: "..HH........HH..", 7: "..HH........HH..", 8: "...H........H..." }],
  ["Diken", { 1: "....H..H..H.....", 2: "....HH.HH.HH....", 3: ".....HHHHHH.....", 4: "....HHHHHHHH...." }],
  ["Yana taralı", { 3: ".....HHHHHH.....", 4: "....HHHHHHHH....", 5: "...KHHHHHSSSK..." }],
  ["At kuyruğu", { 3: ".....HHHHHH.....", 4: "....HHHHHHHH....", 5: "...KHSSSSSSHKHH.", 6: ".............HH.", 7: ".............HH.", 8: "..............H." }],
  ["Topuz", { 0: "......HHHH......", 1: ".....HHhhHH.....", 2: "......HHHH......", 3: ".....HHHHHH.....", 4: "....HHHHHHHH....", 5: "...KHSSSSSSHK..." }],
  ["Mohawk", { 0: ".......HH.......", 1: ".......HH.......", 2: ".......HH.......", 3: ".....KHHHHK....." }],
  ["Kâküllü", { 3: ".....HHHHHH.....", 4: "....HHHHHHHH....", 5: "...KHHHHHHHHK..." }],
  ["Örgülü", { 3: ".....HHHHHH.....", 4: "....HHHHHHHH....", 5: "...HHSSSSSSHH...", 6: "...H........H...", 7: "...H........H...", 8: "...h........h...", 9: "...H........H...", 10: "...H........H...", 11: "...h........h...", 12: "...H........H...", 13: "..HHH......HHH.." }],
  ["Dalgalı", { 2: "....H.HHHH.H....", 3: "....HHHHHHHH....", 4: "...HHHHhHHHHH...", 5: "...HHSSSSSSHH...", 6: "...H........H...", 7: "..HH........HH..", 8: "...H........H..." }],
];

export const EYES = [
  ["Nokta", { 7: ".....K....K....." }],
  ["Uzun", { 6: ".....K....K.....", 7: ".....K....K....." }],
  ["Parlak", { 6: ".....WK..WK.....", 7: ".....KK..KK....." }],
  ["Mutlu", { 6: ".....K....K.....", 7: "....K.K..K.K...." }],
  ["Uykulu", { 7: "....KK....KK...." }],
  ["Göz kırpan", { 6: ".....K..........", 7: ".....K...KK....." }],
  ["Ciddi", { 6: "....KK....KK....", 7: ".....K....K....." }],
  ["Şaşkın", { 6: "....KWK..KWK....", 7: "....KKK..KKK...." }],
];

export const MOUTHS = [
  ["Gülümseme", { 9: "......K..K......", 10: ".......KK......." }],
  ["Düz", { 9: "......KKKK......" }],
  ["Kahkaha", { 9: "......KWWK......", 10: ".......KK......." }],
  ["Şaşkın", { 9: ".......KK.......", 10: ".......KK......." }],
  ["Dil", { 9: "......KKKK......", 10: ".......RR......." }],
  ["Üzgün", { 9: ".......KK.......", 10: "......K..K......" }],
  ["Sırıtma", { 9: ".........K......", 10: "......KKK......." }],
  ["Bıyık", { 8: "......HHHH......", 9: ".....H....H.....", 10: ".......KK......." }],
];

export const GLASSES = [
  ["Yok", {}],
  ["Gözlük", { 6: "....KKKKKKKK....", 7: "....K.K..K.K...." }],
  ["Güneş gözlüğü", { 6: "...KKKKKKKKKK...", 7: "....DDD..DDD....", 8: ".....DD..DD....." }],
  ["Piksel gözlük", { 6: "...KKKKKKKKKK...", 7: "....KWKK.KWKK..." }],
  ["Kahraman maskesi", { 6: "...PPPPPPPPPP...", 7: "...PP.PPPP.PP..." }],
  ["Monokl", { 6: ".........YYY....", 7: ".........Y.Y....", 8: "...........Y....", 9: "...........Y...." }],
  ["VR gözlük", { 6: "...DDDDDDDDDD...", 7: "...DBBBBBBBBD...", 8: "...DDDDDDDDDD..." }],
  ["Allık", { 8: "....RR....RR...." }],
];

export const HATS = [
  ["Yok", {}],
  ["Taç", { 1: "....Y..YY..Y....", 2: "....YYYYYYYY....", 3: "....YRYYYYBY...." }],
  ["Kulaklık", { 2: ".....DDDDDD.....", 3: "....D......D....", 4: "...D........D...", 6: "..DD........DD..", 7: "..DO........OD..", 8: "..DD........DD.." }],
  ["Kep", { 2: ".....RRRRRR.....", 3: "....RRRRRRRR....", 4: "....RRRRRRRRRRR." }],
  ["Bere", { 1: ".......W........", 2: ".....BBBBBB.....", 3: "....BBBBBBBB....", 4: "...BWBWBWBWBB..." }],
  ["Silindir", { 0: ".....DDDDDD.....", 1: ".....DDDDDD.....", 2: ".....DRRRRD.....", 3: "...DDDDDDDDDD..." }],
  ["Mezuniyet", { 1: "...DDDDDDDDDD...", 2: ".....DDDDDD.....", 3: ".....DDDDDDY....", 4: "...........Y...." }],
  ["Boynuz", { 1: "...R........R...", 2: "...RR......RR...", 3: "....R......R...." }],
  ["Hale", { 0: "....YYYYYYYY....", 1: "...Y........Y...", 2: "....YYYYYYYY...." }],
  ["Kedi kulağı", { 1: "....P......P....", 2: "....PP....PP....", 3: "....PPP..PPP...." }],
  ["Bandana", { 4: "...OOOOOOOOOO...", 5: "...OWOOWOOWOOO.." }],
];

export const AV_LIMITS = { s: SKINS.length, hs: HAIRS.length, hc: HAIR_COLORS.length, e: EYES.length, m: MOUTHS.length, g: GLASSES.length, h: HATS.length, t: PALETTE.length, b: PALETTE.length };

// Rengi koyulastir (golge)
function shade(hex, f = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.round(v * f).toString(16).padStart(2, "0");
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

// Katmanlari birlestirip ayni renkli yatay serileri dikdortgen yapar
export function pixelRects(a) {
  const skin = SKINS[a.s], hair = HAIR_COLORS[a.hc], shirt = PALETTE[a.t];
  const col = { ...FIXED, S: skin, s: shade(skin, 0.8), H: hair, h: shade(hair, 0.7), T: shirt, t: shade(shirt, 0.75) };
  const grid = BASE.map((r) => r.split(""));
  const paint = (layer) => {
    for (const [y, row] of Object.entries(layer)) {
      for (let x = 0; x < 16; x++) if (row[x] && row[x] !== ".") grid[y][x] = row[x];
    }
  };
  // sira: sac, gozler, agiz, gozluk, aksesuar (sac arkadaki kismi yuz uzerine tasmaz cunku yuzde '.' birakildi)
  paint(HAIRS[a.hs][1]); paint(EYES[a.e][1]); paint(MOUTHS[a.m][1]); paint(GLASSES[a.g][1]); paint(HATS[a.h][1]);
  const rects = [];
  for (let y = 0; y < 16; y++) {
    let x = 0;
    while (x < 16) {
      const ch = grid[y][x];
      if (ch === ".") { x++; continue; }
      let w = 1;
      while (x + w < 16 && grid[y][x + w] === ch) w++;
      rects.push({ x, y, w, c: col[ch] || "#000" });
      x += w;
    }
  }
  return rects;
}

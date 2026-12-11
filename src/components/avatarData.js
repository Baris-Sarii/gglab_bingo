// Avatar verisi (saf JS: hem React hem 3D kule hem testler kullanir)
// Veri: { e: karakter emojisi, c: arka plan, h: aksesuar, f?: cerceve, r?: rozet }
// Eski avatarlar ({ e, c<12, h<10 }) aynen gecerli: listelerin basi degismedi, yeniler sona eklendi.

export const AV_FACES = [
  "🦊", "🐱", "🐼", "🐸", "🐙", "🦉", "🐧", "🦄", "🐲", "🤖", "👾", "👽", "🐵", "🐯", "🐨", "🦖",
  "🐶", "🐰", "🐻", "🐮", "🐷", "🐔", "🦁", "🐺", "🦝", "🐹", "🐳", "🦈", "🐝", "🦋", "🐢", "🦀",
  "🦩", "🦔", "👻", "🎃", "💀", "🤡", "🧙", "🧛", "🧜", "🥷", "🦸", "🧚", "🍕", "🍩", "🌮", "🌵",
];

// 0-17 duz renk, 18-25 iki renkli gecis
export const AV_BGS = [
  "#f47c20", "#ffa24d", "#4d7cff", "#8b5cf6", "#22c55e", "#ef4444", "#06b6d4", "#ec4899", "#eab308", "#14b8a6", "#64748b", "#10214d",
  "#84cc16", "#f43f5e", "#0ea5e9", "#d946ef", "#a16207", "#1e293b",
  ["#f47c20", "#8b5cf6"], ["#06b6d4", "#3b82f6"], ["#ec4899", "#f59e0b"], ["#22c55e", "#14b8a6"],
  ["#ef4444", "#7c3aed"], ["#0f172a", "#4d7cff"], ["#facc15", "#fb7185"], ["#10b981", "#6366f1"],
];
export const bgCss = (b) => (Array.isArray(b) ? `linear-gradient(135deg, ${b[0]}, ${b[1]})` : b);

export const AV_HATS = ["", "👑", "🎧", "🕶️", "🧢", "🎓", "🎩", "⭐", "🔥", "🪐", "🌸", "🎀", "🪖", "👒", "🍀", "🎈", "🌈", "💡", "🍄", "🪶"];
export const AV_HAT_NAMES = ["Yok", "Taç", "Kulaklık", "Gözlük", "Şapka", "Kep", "Silindir", "Yıldız", "Ateş", "Gezegen",
  "Çiçek", "Kurdele", "Miğfer", "Hasır şapka", "Yonca", "Balon", "Gökkuşağı", "Fikir", "Mantar", "Tüy"];
export const HAT_ON_EYES = 3; // gozluk yuzun ustune oturur
// Her aksesuarin avatar kutusundaki yeri: x, y = merkez (0..1, kutuya gore), s = boyut (kutunun orani), r = egim (derece).
// Karakter emojisi kutunun ortasinda ~%56 boyutunda: kafa ustu y≈0.24, gozler y≈0.46.
export const HAT_POS = [
  null,
  { x: 0.5, y: 0.17, s: 0.4, r: 0 },    // Taç: kafanin tepesinde
  { x: 0.5, y: 0.47, s: 0.8, r: 0 },    // Kulaklık: kafayi sarar, kulaklar yanlarda
  { x: 0.5, y: 0.45, s: 0.44, r: 0 },   // Gözlük: gozlerin ustunde
  { x: 0.47, y: 0.2, s: 0.46, r: -12 }, // Şapka (kasket): hafif yana
  { x: 0.5, y: 0.16, s: 0.48, r: -6 },  // Kep (mezuniyet)
  { x: 0.5, y: 0.1, s: 0.46, r: 0 },    // Silindir
  { x: 0.8, y: 0.16, s: 0.32, r: 15 },  // Yıldız: sag ust kose
  { x: 0.5, y: 0.1, s: 0.38, r: 0 },    // Ateş: kafanin ustunde alev
  { x: 0.8, y: 0.17, s: 0.34, r: 0 },   // Gezegen: sag ustte yorungede
  { x: 0.74, y: 0.22, s: 0.32, r: 10 }, // Çiçek: kulak ustunde
  { x: 0.73, y: 0.2, s: 0.34, r: 12 },  // Kurdele: yana takili
  { x: 0.5, y: 0.17, s: 0.52, r: 0 },   // Miğfer
  { x: 0.5, y: 0.16, s: 0.58, r: -4 },  // Hasır şapka: genis kenarli
  { x: 0.27, y: 0.22, s: 0.3, r: -18 }, // Yonca: sol kulak ustu
  { x: 0.84, y: 0.12, s: 0.34, r: 8 },  // Balon: sag ustte ucuyor
  { x: 0.58, y: 0.14, s: 0.48, r: 0 },  // Gökkuşağı: kafanin ustunde kavis
  { x: 0.5, y: 0.04, s: 0.32, r: 0 },   // Fikir: kafanin ustunde ampul
  { x: 0.5, y: 0.14, s: 0.42, r: 0 },   // Mantar: sapka gibi
  { x: 0.7, y: 0.2, s: 0.36, r: 20 },  // Tüy: yana takili
];

export const AV_FRAMES = ["Yumuşak kare", "Daire", "Altıgen", "Kalkan", "Yaprak", "Sekizgen"];
export const AV_BADGES = ["", "🎮", "⚡", "🔥", "💎", "🎨", "🎵", "💻", "🏆", "❤️", "🚀", "🌟"];

export const AV_LIMITS = { c: AV_BGS.length, h: AV_HATS.length, f: AV_FRAMES.length, r: AV_BADGES.length };

const pick = (n) => Math.floor(Math.random() * n);
export function randomAvatar() {
  return {
    e: AV_FACES[pick(AV_FACES.length)], c: pick(AV_BGS.length),
    h: Math.random() < 0.3 ? 0 : pick(AV_HATS.length), f: pick(AV_FRAMES.length),
    r: Math.random() < 0.5 ? 0 : pick(AV_BADGES.length),
  };
}
const idx = (v, n, opt) => (v === undefined ? opt : Number.isInteger(v) && v >= 0 && v < n);
export const validAvatar = (a) => !!a && typeof a === "object" && AV_FACES.includes(a.e)
  && idx(a.c, AV_BGS.length, false) && idx(a.h, AV_HATS.length, false) && idx(a.f, AV_FRAMES.length, true) && idx(a.r, AV_BADGES.length, true);

// Cerceve sekilleri (0..1 kare icinde noktalar); 0 ve 1 CSS border-radius ile cizilir
export const FRAME_POLYS = {
  2: [[0.5, 0], [0.95, 0.25], [0.95, 0.75], [0.5, 1], [0.05, 0.75], [0.05, 0.25]],
  3: [[0.05, 0.04], [0.95, 0.04], [0.95, 0.5], [0.5, 1], [0.05, 0.5]],
  5: [[0.3, 0], [0.7, 0], [1, 0.3], [1, 0.7], [0.7, 1], [0.3, 1], [0, 0.7], [0, 0.3]],
};
export const frameClip = (f) => (FRAME_POLYS[f] ? `polygon(${FRAME_POLYS[f].map(([x, y]) => `${x * 100}% ${y * 100}%`).join(",")})` : "none");

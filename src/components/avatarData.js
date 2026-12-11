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

export const AV_HATS = ["", "👑", "🎧", "🕶️", "🧢", "🎓", "🎩", "⭐", "🔥", "🪐", "🌸", "🎀", "🪖", "👒", "🍀", "🎈", "🌈", "💡", "🍄", "🪶"]; // secici adlari ve sayi icin; cizim vektorle
export const AV_HAT_NAMES = ["Yok", "Taç", "Kulaklık", "Gözlük", "Şapka", "Kep", "Silindir", "Yıldız", "Ateş", "Gezegen",
  "Çiçek", "Kurdele", "Miğfer", "Hasır şapka", "Yonca", "Balon", "Gökkuşağı", "Fikir", "Mantar", "Tüy"];
// Aksesuarlarin cizimi: accessories.js (vektor, avatar kutusuna gore yerlesik)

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

// Uygunsuz ifade denetimi (ad, soyad, takma ad, ekip, not, Instagram adi).
// Amac: acik kufur ve nefret soylemini baslangicta engellemek. Kelime listesi sinirlidir ve istemcide calisir;
// bu yuzden tek basina yeterli sayilmaz: gorevliler "Oyuncuyu engelle" ile ve ret sebepleriyle ikinci katmandir.
//
// Yontem: metin kucuk harfe cevrilir, Turkce harfler sadelestirilir, rakam/sembol numaralari ("s1kt1r", "@mk")
// harfe cevrilir, tekrar eden harfler teke indirilir. Sonra KELIME bazinda karsilastirilir (tam eslesme ya da
// belirli kok + ek). Boylece "sikici", "amca", "hasta" gibi masum sozcukler yanlis engellenmez.

const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i", "€": "e", "£": "l" };

export function squash(word) {
  return String(word || "")
    .toLocaleLowerCase("tr")
    .replace(/[çÇ]/g, "c").replace(/[ğĞ]/g, "g").replace(/[ıİ]/g, "i").replace(/[öÖ]/g, "o").replace(/[şŞ]/g, "s").replace(/[üÜ]/g, "u")
    .replace(/[0134578@$!€£]/g, (ch) => LEET[ch])
    .replace(/[^a-z]/g, "")
    .replace(/(.)\1+/g, "$1"); // "siiiktir" -> "siktir"
}

// Tam eslesme gereken kelimeler (kisa ya da baska anlam tasiyabilenler)
const EXACT_RAW = [
  "amk", "aq", "amq", "sik", "sikik", "pust", "gavat", "ibne", "kahpe", "kaltak",
  "dick", "cock", "pussy", "penis", "vagina", "nazi", "slut", "whore", "fag", "porn", "porno", "cunt", "cunts",
];

// Koku bu olan her kelime engellenir (ek alabilen agir ifadeler). "Amina", "Sikici" gibi masum sozcukler kasten yok.
const PREFIX_RAW = [
  "orospu", "siktir", "sikerim", "sikeyim", "siktim", "yarrak", "amcik", "aminakoy", "amininam", "ananisik", "ananinam",
  "gotveren", "pezevenk", "pickurusu", "ibneler", "kahpeler", "serefsiz", "haysiyetsiz",
  "fuck", "shit", "bitch", "asshole", "nigg", "fagg", "hitler", "motherf", "bastard", "retard",
];

// Listeler de ayni sadelestirmeden gecer ("yarrak" -> "yarak" gibi tekrar eden harfler)
const EXACT = new Set(EXACT_RAW.map(squash));
const PREFIX = PREFIX_RAW.map(squash);
const SAFE = new Set(["shitake"]); // "shiitake" mantari

export function isProfane(text) {
  const tokens = String(text || "").split(/[\s,.;:/\\|+\-_*"'`~^&%#=<>()[\]{}?]+/).filter(Boolean);
  for (const t of tokens) {
    const w = squash(t);
    if (!w) continue;
    if (SAFE.has(w)) continue;
    if (EXACT.has(w)) return true;
    if (PREFIX.some((p) => w.startsWith(p))) return true;
  }
  // Harfler arasina bosluk/nokta konarak aldatilmis ("s i k t i r"): bitisik hali agir ifade mi?
  const glued = squash(String(text || ""));
  if (glued.length >= 6 && PREFIX.some((p) => p.length >= 6 && glued.includes(p))) return true;
  return false;
}

// Baglanti ve iletisim bilgisi (ad/takma ad/ekip/notta istenmez: reklam, spam, kisisel veri)
export function hasLinkOrContact(text) {
  const s = String(text || "");
  return /https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|io|gg|me|ly|xyz|tr)\b|\b\d{10,}\b|[\w.+-]+@[\w-]+\.\w+/i.test(s);
}

export const BAD_WORD_MSG = "Lütfen uygun bir ifade kullan. Bu metin yayınlanamaz.";
export const BAD_LINK_MSG = "Bağlantı, e-posta ya da telefon numarası yazma.";

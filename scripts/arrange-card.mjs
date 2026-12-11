// Kart dizilimi bulucu: her satir/sutun/capraz her kategoriden TAM bir gorev + en az 2 story.
// Kullanim: node scripts/arrange-card.mjs cikti.txt  -> src/tasks.js icindeki DEFAULT_TASKS govdesi (gorev listesi bu dosyanin basinda)
import fs from "node:fs";

const U = "Instagram'da story paylaş. (@akdenizgamejam etiketleyerek)";
// [kategori, simge, kisa ad, metin, story, tur]
const D = [
  ["KODSAL", "💬", "Dramatik commit", "Kodda veya commit mesajında kendine veya ekibine yazdığın en dramatik/komik yorum satırını göster.", false, "none"],
  ["KODSAL", "🐱", "Gizli kedi/ördek", "Oyununuza tema ile uzaktan yakından alakası olmayan gizli bir \"kedi\" veya \"ördek\" görseli/modeli sakla.", true, "none"],
  ["KODSAL", "🔊", "Saçma ses efekti", "Kendi sesinle kaydettiğin en saçma ses efektini (patlama, zıplama veya hasar alma sesi) oyuna ekle ve videosunu çek.", false, "video"],
  ["KODSAL", "🟥", "Konsol sanatı", "Hata ayıklarken (debug) ekranda beliren kıpkırmızı konsol hatalarının (en az 10+ hata) SANATSAL bir fotoğrafını çek.", true, "photo"],
  ["KODSAL", "🥚", "Easter egg", "Oyununuza hiçbir mantığı olmayan gizli bir \"Easter Egg\" (örneğin alakasız bir köşede duran karpuz veya meme görseli) ekle ve ekran görüntüsünü al.", true, "shot"],

  ["EKİPSEL", "🥤", "Bardak kulesi", "Masanızda boşalmış en az 8 kahve/enerji içeceği/su şişesinden oluşan \"kuleyi\" fotoğrafla.", true, "photo"],
  ["EKİPSEL", "🪑", "Ekstrem oturuş", "Bilgisayar başında ekstrem bir oturuş pozisyonuna (sandalyeye ters oturma, bağdaş kurma vb.) geçmiş birini bul ve fotoğrafla.", false, "photo"],
  ["EKİPSEL", "🕶️", "Hacker modu", "Gecenin ilerleyen saatlerinde güneş gözlüğü ve kapüşonla \"hacker\" moduna girmiş bir katılımcıyla selfie çek.", false, "photo"],
  ["EKİPSEL", "🛌", "Hayatı sorgulayan", "Yere veya masaya uzanıp tavana bakarak hayatı sorgulayan bir ekip arkadaşını fotoğrafla.", true, "photo"],
  ["EKİPSEL", "😴", "Uyuyan kulak", "Uyuyakalan bir ekip arkadaşına elinle kulak yaparak selfie çek.", false, "photo"],

  ["ICEBREAKER", "🎮", "Misafir testçi", "Hiç tanımadığın başka bir ekibin masasına gidip oyunlarını test et ve o anın fotoğrafını çek.", false, "photo"],
  ["ICEBREAKER", "✊", "Taş-kağıt-makas", "Başka bir ekiple 5'te biten \"taş-kağıt-makas\" turnuvası yap ve \"kazan\"dığın anı videoya al.", false, "video"],
  ["ICEBREAKER", "🧑‍🏫", "Mentor anı", "Alandaki bir mentoru masanıza çağırıp fikrinizi anlatırken (veya mentorun şaşkın bakışını) fotoğrafla.", false, "photo"],
  ["ICEBREAKER", "🗣️", "Tek cümle puan", "Tanımadığın 3 farklı kişiden kendi oyun fikrinizi tek cümleyle puanlamasını iste (video).", false, "video"],
  ["ICEBREAKER", "👕", "En yaratıcı üst", "Etkinlikteki en yaratıcı veya en komik tişörtü/sweatshirt'ü giyen kişiyi bul ve kıyafetinin fotoğrafını çek.", true, "photo"],

  ["VIDEO CHALLENGE", "🙆", "Senkron esneme", "Masadan kalkıp 15 saniye boyunca tüm ekiple senkronize şekilde esneme/ısınma hareketi yap (video).", false, "video"],
  ["VIDEO CHALLENGE", "🏀", "Çöp basketi", "Çöp kutusuna en az 2 metre uzaktan kağıt topu tek seferde basket at (video).", false, "video"],
  ["VIDEO CHALLENGE", "👀", "Bakışma yarışı", "Ekip arkadaşlarından biriyle 20 saniye boyunca göz kırpmadan bakışma yarışı yap (video).", false, "video"],
  ["VIDEO CHALLENGE", "🍾", "Bottle flip", "Bir su şişesini 3 kez art arda havaya atıp dik indirmeyi (bottle flip) başar (video).", false, "video"],
  ["VIDEO CHALLENGE", "💪", "Sağlıklı geliştirici", "Alandaki boş bir alanda veya koridorda 10 şınav veya 25 squat çekerek \"sağlıklı geliştirici\" olduğunu kanıtla (video).", false, "video"],

  ["SOSYAL MEDYA", "👣", "Adım sayar", `Telefonundaki adım sayarın 48 saat içinde 5.000 adımı geçtiğini veya 500 adımın altında kaldığını gösteren ekran görüntüsünü ${U}`, true, "shot"],
  ["SOSYAL MEDYA", "🤳", "Ekip selfiesi", `O anki çalışma ortamını ekibinle birlikte selfie çekerek ${U}`, true, "photo"],
  ["SOSYAL MEDYA", "📱", "Grup sohbeti", `Ekip WhatsApp/Discord grubunuzdaki en bağlamından kopuk, komik mesajın ekran görüntüsünü ${U}`, true, "shot"],
  ["SOSYAL MEDYA", "🤖", "YZ eleştirisi", `Yapay zekaya oyununuzun fikrini sorup, ağır bir şekilde eleştirmesini isteyip aldığın en absürt, komik veya hüsrana uğratıcı cevabın ekran görüntüsünü ${U}`, true, "shot"],
  ["SOSYAL MEDYA", "🎨", "1 dk Paint logo", `Kendi oyununuzun logosunu veya kapak görselini Paint'te 1 dakikada baştan çizip ekran kaydı alarak hızlandırılmış bir video olarak ${U}`, true, "video"],
];
const CATS = ["KODSAL", "EKİPSEL", "ICEBREAKER", "VIDEO CHALLENGE", "SOSYAL MEDYA"];

const LINES = [];
for (let r = 0; r < 5; r++) LINES.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
for (let c = 0; c < 5; c++) LINES.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);

// deterministik karistirma
let seed = 27;
const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
const combos = (n, k) => { const out = []; const rec = (s, c) => { if (c.length === k) { out.push(c); return; } for (let i = s; i < n; i++) rec(i + 1, [...c, i]); }; rec(0, []); return out; };

const storyCount = CATS.map((c) => D.filter((t) => t[0] === c && t[4]).length); // [3,2,1,0,5]
const sols = [];
for (let a = 1; a < 5; a++) for (let b = 1; b < 5; b++) {
  if ((a + b) % 5 === 0 || a === b) continue; // satir/sutun/2 capraz hepsinde 5 farkli sembol
  const sym = Array.from({ length: 25 }, (_, i) => (a * ((i / 5) | 0) + b * (i % 5)) % 5);
  for (const p of perms([0, 1, 2, 3, 4])) { // sembol -> kategori
    const cells = CATS.map((_, ci) => sym.map((s, i) => (p[s] === ci ? i : -1)).filter((i) => i >= 0));
    // her kategorinin story hucrelerini sec
    const choices = cells.map((cs, ci) => combos(5, storyCount[ci]).map((idx) => idx.map((k) => cs[k])));
    for (const c0 of choices[0]) for (const c1 of choices[1]) for (const c2 of choices[2]) {
      const st = new Set([...c0, ...c1, ...c2, ...cells[4]]);
      const per = LINES.map((l) => l.filter((i) => st.has(i)).length);
      if (per.every((x) => x >= 2)) sols.push({ p, a, b, cells, st, per });
    }
  }
}
console.log("cozum sayisi:", sols.length);
if (!sols.length) process.exit(1);
// en dengeli (en az 3'luk ve toplam sapmasi en dusuk) cozumleri sec, biri rastgele
const score = (s) => s.per.reduce((t, x) => t + (x - 2) ** 2, 0);
const best = Math.min(...sols.map(score));
const top = sols.filter((s) => score(s) === best);
console.log("en dengeli:", top.length, "story/hat:", top[0].per.join(" "));
const pick = top[(rnd() * top.length) | 0];

// yerlestir: kategori icinde story gorevler story hucrelere, digerleri digerlerine (karisik)
const grid = new Array(25);
CATS.forEach((cat, ci) => {
  const tasks = D.filter((t) => t[0] === cat);
  const sc = shuffle(pick.cells[ci].filter((i) => pick.st.has(i)));
  const nc = shuffle(pick.cells[ci].filter((i) => !pick.st.has(i)));
  const ts = shuffle(tasks.filter((t) => t[4])), tn = shuffle(tasks.filter((t) => !t[4]));
  ts.forEach((t, k) => (grid[sc[k]] = t));
  tn.forEach((t, k) => (grid[nc[k]] = t));
});
// dogrulama
for (const l of LINES) {
  const cs = l.map((i) => grid[i][0]);
  if (new Set(cs).size !== 5) throw new Error("kategori tekrar: " + cs);
  if (l.filter((i) => grid[i][4]).length < 2) throw new Error("story az");
}
const short = { KODSAL: "KOD", "EKİPSEL": "EKP", ICEBREAKER: "ICE", "VIDEO CHALLENGE": "VID", "SOSYAL MEDYA": "SOS" };
for (let r = 0; r < 5; r++) console.log(grid.slice(r * 5, r * 5 + 5).map((t) => `${short[t[0]]}${t[4] ? "★" : " "} ${t[2]}`.padEnd(24)).join("|"));

// tasks.js govdesi
const q = (s) => JSON.stringify(s);
const lines = grid.map((t, i) => `  T(${q(t[1])}, ${q(t[2])}, ${q(t[3])}, ${t[4]}, ${q(t[5])}, ${q(t[0])}),` + ((i + 1) % 5 === 0 && i < 24 ? "\n" : ""));
fs.writeFileSync(process.argv[2] || "layout-out.txt", lines.join("\n") + "\n");
console.log("yazildi");
